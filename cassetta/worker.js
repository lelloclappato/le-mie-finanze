// "Cassetta" delle spese per Le Mie Finanze: Claude ci mette le spese che Gabriele gli scrive in chat,
// l'app le preleva da sola alla prima apertura con internet e le aggiunge tra i movimenti.
//
// Gira su Cloudflare Workers (gratis) e salva le spese in attesa in uno spazio KV collegato col nome CASSETTA.
// Due chiavi segrete, impostate nel pannello di Cloudflare (Impostazioni → Variabili e segreti):
//   CHIAVE_SCRIVI → la usa Claude per mettere spese. Con questa si può solo aggiungere, non leggere.
//   CHIAVE_LEGGI  → la usa l'app (inserita una volta nelle impostazioni, resta sul telefono).
// Nel codice non c'è nessuna chiave: questo file può stare su GitHub senza problemi.
//
// Cosa accetta (tutto il resto viene rifiutato):
//   POST /metti   (CHIAVE_SCRIVI) { movimenti: [{ id, data, tipo, importo, categoria, conto, nota }] }
//   POST /togli   (CHIAVE_SCRIVI) { ids: [...] }                       → toglie spese messe per sbaglio
//   GET  /elenco  (CHIAVE_SCRIVI)                                       → nomi di conti e categorie + spese in attesa
//   POST /prendi  (CHIAVE_LEGGI)  { conti: [...], categorie: { uscita: [...], entrata: [...] } } → spese in attesa
//   POST /fatto   (CHIAVE_LEGGI)  { ids: [...] }                       → l'app le ha aggiunte: si tolgono
//
// Come pubblicarlo: vedi "La cassetta delle spese" nel README dell'app.

const ORIGINI = [/^https:\/\/lelloclappato\.github\.io$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];
const MAX_IN_ATTESA = 500;
const MAX_PER_VOLTA = 50;

function intestazioni(origine) {
  const h = { 'content-type': 'application/json;charset=UTF-8', 'cache-control': 'no-store', vary: 'Origin' };
  if (origine && ORIGINI.some(r => r.test(origine))) {
    h['access-control-allow-origin'] = origine;
    h['access-control-allow-methods'] = 'GET, POST, OPTIONS';
    h['access-control-allow-headers'] = 'authorization, content-type';
    h['access-control-max-age'] = '86400';
  }
  return h;
}
const risposta = (corpo, stato, origine) => new Response(JSON.stringify(corpo), { status: stato, headers: intestazioni(origine) });

// confronto delle chiavi senza dare indizi dai tempi di risposta
function stessaChiave(data, attesa) {
  if (!attesa || typeof data !== 'string') return false;
  const a = new TextEncoder().encode(data), b = new TextEncoder().encode(attesa);
  if (a.length !== b.length) return false;
  try { return crypto.subtle.timingSafeEqual(a, b); } catch (e) {
    let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0;
  }
}
function chiaveDa(request) {
  const h = request.headers.get('authorization') || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

const testo = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
export function controlla(m) {
  if (!m || typeof m !== 'object') return null;
  const id = testo(m.id, 64);
  if (!/^[a-z0-9-]{8,64}$/.test(id)) return null;
  const data = testo(m.data, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return null;
  const giorno = new Date(data + 'T12:00:00Z');
  if (isNaN(giorno.getTime()) || giorno.toISOString().slice(0, 10) !== data) return null; // niente 31 febbraio
  const tipo = m.tipo === 'entrata' ? 'entrata' : m.tipo === 'uscita' ? 'uscita' : null;
  if (!tipo) return null;
  const importo = Math.round(Number(m.importo) * 100) / 100;
  if (!isFinite(importo) || importo <= 0 || importo > 1000000) return null;
  const categoria = testo(m.categoria, 60);
  if (!categoria) return null;
  return { id, data, tipo, importo, categoria, conto: testo(m.conto, 60), nota: testo(m.nota, 200), messo: new Date().toISOString() };
}

async function inAttesa(env) {
  const out = [];
  let cursor;
  do {
    const l = await env.CASSETTA.list({ prefix: 'm:', cursor });
    for (const k of l.keys) {
      const v = await env.CASSETTA.get(k.name, 'json');
      if (v) out.push(v);
    }
    cursor = l.list_complete ? null : l.cursor;
  } while (cursor);
  return out.sort((a, b) => (a.data + a.messo).localeCompare(b.data + b.messo));
}

async function leggiCorpo(request) {
  try { return await request.json(); } catch (e) { return null; }
}

export default {
  async fetch(request, env) {
    const origine = request.headers.get('origin');
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: intestazioni(origine) });
    if (!env.CASSETTA || !env.CHIAVE_SCRIVI || !env.CHIAVE_LEGGI) return risposta({ errore: 'non-configurata' }, 500, origine);

    const { pathname } = new URL(request.url);
    const chiave = chiaveDa(request);
    const scrittore = stessaChiave(chiave, env.CHIAVE_SCRIVI);
    const lettore = stessaChiave(chiave, env.CHIAVE_LEGGI);

    if (pathname === '/metti' && request.method === 'POST') {
      if (!scrittore) return risposta({ errore: 'chiave' }, 401, origine);
      const corpo = await leggiCorpo(request);
      const lista = corpo && Array.isArray(corpo.movimenti) ? corpo.movimenti : null;
      if (!lista || !lista.length || lista.length > MAX_PER_VOLTA) return risposta({ errore: 'movimenti' }, 400, origine);
      const buoni = lista.map(controlla);
      const sbagliati = buoni.map((m, i) => (m ? -1 : i)).filter(i => i > -1);
      if (sbagliati.length) return risposta({ errore: 'movimento-non-valido', posizioni: sbagliati }, 400, origine);
      const gia = (await env.CASSETTA.list({ prefix: 'm:' })).keys.length;
      if (gia + buoni.length > MAX_IN_ATTESA) return risposta({ errore: 'cassetta-piena' }, 409, origine);
      for (const m of buoni) await env.CASSETTA.put('m:' + m.id, JSON.stringify(m));
      return risposta({ ok: true, messi: buoni.length, in_attesa: gia + buoni.length }, 200, origine);
    }

    if (pathname === '/togli' && request.method === 'POST') {
      if (!scrittore) return risposta({ errore: 'chiave' }, 401, origine);
      const corpo = await leggiCorpo(request);
      const ids = corpo && Array.isArray(corpo.ids) ? corpo.ids.filter(i => typeof i === 'string' && /^[a-z0-9-]{8,64}$/.test(i)).slice(0, MAX_IN_ATTESA) : [];
      for (const id of ids) await env.CASSETTA.delete('m:' + id);
      return risposta({ ok: true, tolti: ids.length }, 200, origine);
    }

    if (pathname === '/elenco' && request.method === 'GET') {
      if (!scrittore) return risposta({ errore: 'chiave' }, 401, origine);
      const info = await env.CASSETTA.get('info', 'json');
      return risposta({ info: info || null, in_attesa: await inAttesa(env) }, 200, origine);
    }

    if (pathname === '/prendi' && request.method === 'POST') {
      if (!lettore) return risposta({ errore: 'chiave' }, 401, origine);
      const corpo = await leggiCorpo(request);
      if (corpo && Array.isArray(corpo.conti) && corpo.categorie && typeof corpo.categorie === 'object') {
        const nomi = l => (Array.isArray(l) ? l : []).map(x => testo(x, 60)).filter(Boolean).slice(0, 200);
        const info = {
          conti: nomi(corpo.conti),
          categorie: { uscita: nomi(corpo.categorie.uscita), entrata: nomi(corpo.categorie.entrata) },
          aggiornato: new Date().toISOString()
        };
        const vecchio = await env.CASSETTA.get('info');
        const { aggiornato, ...resto } = info;
        let cambiato = true;
        try { if (vecchio) { const { aggiornato: _a, ...v } = JSON.parse(vecchio); cambiato = JSON.stringify(v) !== JSON.stringify(resto); } } catch (e) {}
        // si riscrive solo se è cambiato qualcosa (il piano gratuito ha 1000 scritture al giorno)
        if (cambiato) await env.CASSETTA.put('info', JSON.stringify(info));
      }
      return risposta({ movimenti: await inAttesa(env) }, 200, origine);
    }

    if (pathname === '/fatto' && request.method === 'POST') {
      if (!lettore) return risposta({ errore: 'chiave' }, 401, origine);
      const corpo = await leggiCorpo(request);
      const ids = corpo && Array.isArray(corpo.ids) ? corpo.ids.filter(i => typeof i === 'string' && /^[a-z0-9-]{8,64}$/.test(i)).slice(0, MAX_IN_ATTESA) : [];
      for (const id of ids) await env.CASSETTA.delete('m:' + id);
      return risposta({ ok: true, tolti: ids.length }, 200, origine);
    }

    return risposta({ errore: 'sconosciuto' }, 404, origine);
  }
};
