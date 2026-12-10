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
//   POST /metti   (CHIAVE_SCRIVI) { movimenti: [{ id, genere, data, tipo, importo, categoria, conto, nota }] }
//                 genere "movimento" (predefinito) = spesa già fatta; "pagamento" = da pagare alla data indicata
//                 (finisce tra i Pagamenti futuri e il giorno della scadenza l'app lo trasforma in movimento)
//   POST /togli   (CHIAVE_SCRIVI) { ids: [...] }                       → toglie spese messe per sbaglio
//   GET  /elenco  (CHIAVE_SCRIVI)                                       → quello che l'app ha lasciato (conti, categorie,
//                                                                          pagamenti futuri, movimenti recenti) + spese in attesa + mail già viste
//                 genere "correzione" { id, genere, rif, categoria } = cambia la categoria del movimento rif (id nell'app)
//                 genere "saldo" { id, genere, conto, importo, differenza? } = il saldo vero del conto: l'app si allinea
//                 (se il conto non c'è lo crea; con differenza {data, categoria, nota} lo scarto diventa un movimento)
//   POST /visto   (CHIAVE_SCRIVI) { ids: [...] }                       → segna mail già controllate (ne ricorda 1000)
//   POST /notifica (CHIAVE_SCRIVI) { titolo, testo, conto }             → la notifica di un pagamento con la carta (dal
//                 telefono, con MacroDroid): se è un pagamento diventa un movimento con la categoria da indovinare
//                 nell'app; le ultime 40 notifiche ricevute restano in /elenco ("notifiche") per controllo
//   POST /prendi  (CHIAVE_LEGGI)  { conti, categorie, pagamenti, movimenti } → spese in attesa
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
function controlla(m) {
  if (!m || typeof m !== 'object') return null;
  const id = testo(m.id, 64);
  if (!/^[a-z0-9-]{8,64}$/.test(id)) return null;
  if (m.genere === 'saldo') {
    // saldo vero di un conto (da estratto conto): l'app sposta il saldo di partenza perché torni uguale
    const conto = testo(m.conto, 60), importo = Math.round(Number(m.importo) * 100) / 100;
    if (!conto || !isFinite(importo) || Math.abs(importo) > 100000000) return null;
    const out = { id, genere: 'saldo', conto, importo, messo: new Date().toISOString() };
    // facoltativo: registra la differenza col saldo dell'app come movimento (es. una spesa in contanti mai segnata)
    if (m.differenza && typeof m.differenza === 'object') {
      const d = m.differenza, dataD = testo(d.data, 10), categoria = testo(d.categoria, 60);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dataD) || !categoria) return null;
      out.differenza = { data: dataD, categoria, nota: testo(d.nota, 200) };
    }
    return out;
  }
  if (m.genere === 'correzione') {
    const rif = testo(m.rif, 100), categoria = testo(m.categoria, 60);
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(rif) || !categoria) return null;
    return { id, genere: 'correzione', rif, categoria, messo: new Date().toISOString() };
  }
  const data = testo(m.data, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return null;
  const giorno = new Date(data + 'T12:00:00Z');
  if (isNaN(giorno.getTime()) || giorno.toISOString().slice(0, 10) !== data) return null; // niente 31 febbraio
  const tipo = m.tipo === 'entrata' ? 'entrata' : m.tipo === 'uscita' ? 'uscita' : null;
  if (!tipo) return null;
  const genere = m.genere === 'pagamento' ? 'pagamento' : (m.genere == null || m.genere === 'movimento') ? 'movimento' : null;
  if (!genere || (genere === 'pagamento' && tipo !== 'uscita')) return null;
  const importo = Math.round(Number(m.importo) * 100) / 100;
  if (!isFinite(importo) || importo <= 0 || importo > 1000000) return null;
  const categoria = testo(m.categoria, 60);
  if (!categoria) return null;
  const out = { id, genere, data, tipo, importo, categoria, conto: testo(m.conto, 60), nota: testo(m.nota, 200), messo: new Date().toISOString() };
  if (m.indovina === true) out.indovina = true;
  return out;
}

// ---- notifiche di pagamento dal telefono ----
// Dal testo di una notifica ("Hai pagato 12,50 € presso EUROSPIN") ricava importo ed esercente.
function numero(t) {
  t = t.replace(/\s/g, '');
  if (t.indexOf(',') > -1) t = t.replace(/\./g, '').replace(',', '.');      // 1.234,56 → 1234.56
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');       // 1.234 → 1234
  return Number(t);
}
const NUM = '(\\d{1,3}(?:[.\\s]\\d{3})*(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';
const RE_IMPORTO = new RegExp('(?:€|eur)\\s*' + NUM + '|' + NUM + '\\s*(?:€|eur\\b)', 'i');
function leggiNotifica(titolo, testo) {
  const tutto = ((titolo || '') + ' · ' + (testo || '')).replace(/\s+/g, ' ').trim();
  const corpo = (testo || titolo || '').replace(/\s+/g, ' ').trim();
  if (/rifiutat|declined|non (è )?riuscit|fallit|negat|insufficient/i.test(tutto)) return { esito: 'ignorata', motivo: 'pagamento non riuscito' };
  // richieste di conferma (3D Secure, codici, accessi): il pagamento vero arriva con un'altra notifica
  if (/autorizz|conferm|approva|codice|otp|password|accesso|login|verifica|sicurezza|3d ?secure/i.test(tutto) && !/hai pagato|pagamento effettuato|addebitat/i.test(tutto))
    return { esito: 'ignorata', motivo: 'richiesta di conferma, non un pagamento' };
  if (/bonifico|accredit|ricevut|incoming|stipendio|interess|dividend|saveback|piano d.accumulo|savings plan/i.test(tutto) && !/rimbors|refund/i.test(tutto))
    return { esito: 'ignorata', motivo: 'non è un pagamento con la carta' };
  const m = RE_IMPORTO.exec(corpo) || RE_IMPORTO.exec(tutto);
  if (!m) return { esito: 'ignorata', motivo: 'importo non trovato' };
  const importo = Math.round(numero(m[1] || m[2]) * 100) / 100;
  if (!isFinite(importo) || importo <= 0 || importo > 100000) return { esito: 'ignorata', motivo: 'importo strano' };
  const tipo = /rimbors|refund|stornat/i.test(tutto) ? 'entrata' : 'uscita';
  // esercente: quello che segue l'importo ("presso X", "da X", "a X"), altrimenti quello che lo precede
  let dopo = corpo.slice(corpo.indexOf(m[0]) + m[0].length);
  dopo = dopo.replace(/^\s*(?:€|eur)?\s*(?:con (?:la )?carta(?: [a-z]+)?\s+)?(?:presso|da|dal|dalla|al|alla|a|at|to|su|bei|in)\s+/i, '');
  dopo = dopo.split(/\s+(?:con (?:la )?carta|alle|il giorno|tramite|via)\b|[.!·|]/i)[0].trim();
  let esercente = dopo;
  if (!esercente || esercente.length < 2) {
    esercente = corpo.slice(0, corpo.indexOf(m[0])).replace(/\b(hai |ha )?(pagato|speso|pagamento( con carta)?|acquisto|transazione|addebito)\b/gi, '').replace(/[\s:\-–·|]+$/, '').trim();
  }
  esercente = esercente.replace(/\s+/g, ' ').slice(0, 60) || (titolo || 'Pagamento con carta').slice(0, 60);
  return { esito: 'movimento', importo, tipo, esercente };
}

async function impronta(testo) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(testo));
  return [...new Uint8Array(h)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}
function oggiRoma() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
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
      const visti = (await env.CASSETTA.get('visti', 'json')) || [];
      const notifiche = (await env.CASSETTA.get('notifiche', 'json')) || [];
      return risposta({ info: info || null, in_attesa: await inAttesa(env), visti, notifiche }, 200, origine);
    }

    if (pathname === '/notifica' && request.method === 'POST') {
      if (!scrittore) return risposta({ errore: 'chiave' }, 401, origine);
      const corpo = await leggiCorpo(request);
      const titolo = corpo ? testo(corpo.titolo, 300) : '', testoN = corpo ? testo(corpo.testo, 500) : '';
      if (!titolo && !testoN) return risposta({ errore: 'vuota' }, 400, origine);
      const letta = leggiNotifica(titolo, testoN);
      const data = oggiRoma();
      // la stessa notifica arrivata due volte nello stesso giorno (succede) crea un solo movimento
      const id = 'n-' + await impronta(data + '|' + titolo + '|' + testoN);
      let esito = letta.esito;
      if (letta.esito === 'movimento') {
        const gia = await env.CASSETTA.get('m:' + id);
        const fatte = (await env.CASSETTA.get('notifiche', 'json')) || [];
        if (gia || fatte.some(n => n.id === id && n.esito === 'movimento')) esito = 'doppione';
        else {
          const m = controlla({ id, genere: 'movimento', data, tipo: letta.tipo, importo: letta.importo, categoria: 'Altro',
            conto: corpo && corpo.conto ? corpo.conto : '', nota: letta.esercente, indovina: true });
          if (!m) esito = 'ignorata';
          else await env.CASSETTA.put('m:' + id, JSON.stringify(m));
        }
      }
      const registro = (await env.CASSETTA.get('notifiche', 'json')) || [];
      registro.push({ id, quando: new Date().toISOString(), titolo, testo: testoN, esito, motivo: letta.motivo || '', importo: letta.importo, esercente: letta.esercente });
      await env.CASSETTA.put('notifiche', JSON.stringify(registro.slice(-40)));
      return risposta({ ok: true, esito, importo: letta.importo, esercente: letta.esercente, motivo: letta.motivo }, 200, origine);
    }

    if (pathname === '/visto' && request.method === 'POST') {
      if (!scrittore) return risposta({ errore: 'chiave' }, 401, origine);
      const corpo = await leggiCorpo(request);
      const nuovi = corpo && Array.isArray(corpo.ids) ? corpo.ids.filter(i => typeof i === 'string' && /^[A-Za-z0-9_-]{4,100}$/.test(i)).slice(0, 200) : [];
      if (!nuovi.length) return risposta({ ok: true, visti: 0 }, 200, origine);
      const visti = (await env.CASSETTA.get('visti', 'json')) || [];
      const tutti = [...new Set(visti.concat(nuovi))].slice(-1000);
      await env.CASSETTA.put('visti', JSON.stringify(tutti));
      return risposta({ ok: true, visti: tutti.length }, 200, origine);
    }

    if (pathname === '/prendi' && request.method === 'POST') {
      if (!lettore) return risposta({ errore: 'chiave' }, 401, origine);
      const corpo = await leggiCorpo(request);
      if (corpo && Array.isArray(corpo.conti) && corpo.categorie && typeof corpo.categorie === 'object') {
        const nomi = l => (Array.isArray(l) ? l : []).map(x => testo(x, 60)).filter(Boolean).slice(0, 200);
        const righe = (l, max) => (Array.isArray(l) ? l : []).slice(0, max).filter(x => x && typeof x === 'object').map(x => {
          const o = {};
          for (const k of ['id', 'nome', 'data', 'tipo', 'categoria', 'conto', 'nota', 'ricorrenza', 'fino']) if (typeof x[k] === 'string') o[k] = testo(x[k], 100);
          if (x.controllare === true) o.controllare = true;
          if (isFinite(Number(x.importo))) o.importo = Math.round(Number(x.importo) * 100) / 100;
          return o;
        });
        const info = {
          conti: nomi(corpo.conti),
          categorie: { uscita: nomi(corpo.categorie.uscita), entrata: nomi(corpo.categorie.entrata) },
          saldi: (Array.isArray(corpo.saldi) ? corpo.saldi : []).slice(0, 50).filter(x => x && typeof x === 'object').map(x => ({ nome: testo(x.nome, 60), importo: Math.round(Number(x.importo) * 100) / 100, escluso: x.escluso === true })),
          pagamenti: righe(corpo.pagamenti, 200),
          movimenti: righe(corpo.movimenti, 600),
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
