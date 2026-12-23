(function () {
  'use strict';

  var STORAGE_KEY = 'finanze-personali-data';
  var ACCENT = 'var(--accent)';
  var NEGATIVE = 'var(--negative)';
  var WARN = 'var(--warn)';
  // Sfondo dell'header: separato da ACCENT perché nel tema scuro il verde acceso usato per
  // bottoni/link non ha abbastanza contrasto con il testo chiaro se diventa uno sfondo pieno.
  var HEADER_BG = 'var(--header-bg)';

  // ---------- tema ----------
  // Chiave separata (non nel blob principale) così lo script anti-flash in index.html
  // può leggerla in modo sincrono, prima ancora che app.js venga caricato.
  var THEME_KEY = 'finanze-tema';
  var THEMES = [
    { id: 'verde', label: 'Verde', swatch: ['#F6F5F2', '#1F6F5C'] },
    { id: 'blu', label: 'Blu notte', swatch: ['#F2F5F8', '#1A5DA6'] },
    { id: 'scuro', label: 'Scuro', swatch: ['#16191A', '#33A382'] },
    { id: 'minimal', label: 'Minimal', swatch: ['#FAFAF9', '#3B5B52'] }
  ];
  function systemPrefersDark() {
    try { return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { return false; }
  }
  function getThemePref() {
    try { return window.localStorage.getItem(THEME_KEY) || 'auto'; } catch (e) { return 'auto'; }
  }
  function resolveTheme(pref) {
    if (THEMES.some(function (t) { return t.id === pref; })) return pref;
    return systemPrefersDark() ? 'scuro' : 'verde';
  }
  function applyTheme(pref) {
    try {
      document.documentElement.setAttribute('data-theme', resolveTheme(pref));
      // la barra in alto del telefono prende lo stesso colore dello sfondo dell'app
      var sfondo = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
      if (sfondo) Array.prototype.forEach.call(document.querySelectorAll('meta[name="theme-color"]'), function (m) { m.content = sfondo; });
    } catch (e) {}
  }
  function setThemePref(pref) {
    try { window.localStorage.setItem(THEME_KEY, pref); } catch (e) {}
    applyTheme(pref);
  }

  var CATEGORY_PALETTE = ['#B3413A', '#1F6F5C', '#C97C3D', '#6B5CA5', '#3B6EA5', '#B5548B', '#5B8C3A', '#B08900', '#6B6862', '#2F4F4F'];

  var ICONS = {
    home: 'M4 11 L12 4 L20 11 M6 10 V20 H18 V10 M10 20 V14 H14 V20',
    cart: 'M4 5 H6 L8 15 H18 L20 8 H7 M8 15 L6.5 19 H18',
    car: 'M4 16 H20 M5 16 L6.5 10 H17.5 L19 16 M9 10 L10 7 H14 L15 10 M5.4 18 A1.6 1.6 0 1 0 8.6 18 A1.6 1.6 0 1 0 5.4 18 M15.4 18 A1.6 1.6 0 1 0 18.6 18 A1.6 1.6 0 1 0 15.4 18',
    heart: 'M12 20 C12 20 4 14.5 4 9 C4 6 6.2 4 9 4 C10.5 4 11.6 4.8 12 6 C12.4 4.8 13.5 4 15 4 C17.8 4 20 6 20 9 C20 14.5 12 20 12 20 Z',
    coffee: 'M4 8 H16 V15 A4 4 0 0 1 12 19 H8 A4 4 0 0 1 4 15 Z M16 9 H18 A2.5 2.5 0 0 1 18 14 H16 M6 4 V6 M9 4 V6 M12 4 V6',
    gift: 'M4 9 H20 V12 H4 Z M5 12 H19 V20 H5 Z M12 9 V20 M12 9 C10 9 8.5 7.5 9.5 6 C10.5 4.5 12 6 12 9 M12 9 C14 9 15.5 7.5 14.5 6 C13.5 4.5 12 6 12 9',
    book: 'M4 6 C4 5 5 4 7 4 H12 V19 H7 C5 19 4 20 4 19 Z M20 6 C20 5 19 4 17 4 H12 V19 H17 C19 19 20 20 20 19 Z',
    moneybag: 'M12 4 L9 8 H15 Z M6 8 H18 L19 20 A2 2 0 0 1 17 22 H7 A2 2 0 0 1 5 20 Z'
  };
  var ICON_LIST = ['home', 'cart', 'car', 'heart', 'coffee', 'gift', 'book', 'moneybag'];

  function makeDefaultCategories(list, prefix) {
    return list.map(function (pair, i) {
      return { id: prefix + i, name: pair[0], color: CATEGORY_PALETTE[i % CATEGORY_PALETTE.length], icon: pair[1] };
    });
  }

  // Categorie "neutre": spostamenti di soldi tuoi (giroconti, acquisto/vendita titoli).
  // Aggiornano il saldo del conto ma NON contano come entrate/uscite nei totali.
  var NEUTRAL_EXPENSE_NAMES = ['giroconti', 'investimenti'];
  var NEUTRAL_INCOME_NAMES = ['giroconti', 'vendita titoli'];
  function isNeutralDefaultName(name, type) {
    var list = type === 'entrata' ? NEUTRAL_INCOME_NAMES : NEUTRAL_EXPENSE_NAMES;
    return list.indexOf(String(name || '').toLowerCase().trim()) > -1;
  }

  var DEFAULT_EXPENSE_CATEGORIES = makeDefaultCategories([
    ['Salute', 'heart'], ['Svago', ''], ['Casa', 'home'], ['Bar', 'coffee'], ['Formazione', 'book'],
    ['Regali', 'gift'], ['Spesa', 'cart'], ['Famiglia', ''], ['Sport', ''], ['Trasporti', 'car'],
    ['Ristoranti', ''], ['Investimenti', 'moneybag'], ['Prestiti', ''], ['Abbonamenti', ''],
    ['Abbigliamento', ''], ['Tech', ''], ['Giroconti', ''], ['Altro', '']
  ], 'e').map(function (c) { if (isNeutralDefaultName(c.name, 'uscita')) c.neutral = true; return c; });

  var DEFAULT_INCOME_CATEGORIES = makeDefaultCategories([
    ['Stipendio', 'moneybag'], ['Freelance', ''], ['Regalo', 'gift'], ['Interessi', ''],
    ['Vendite online', 'cart'], ['Investimenti', 'moneybag'], ['Vendita titoli', ''], ['Giroconti', ''], ['Altro', '']
  ], 'i').map(function (c) { if (isNeutralDefaultName(c.name, 'entrata')) c.neutral = true; return c; });

  var APP_VERSION = '4.0';
  var DATA_VERSION = 2;
  var BACKUP_REMINDER_DAYS = 30;

  var RECUR_LABELS = {
    daily: 'Ogni giorno', weekly: 'Ogni settimana', monthly: 'Ogni mese', quarterly: 'Ogni 3 mesi',
    semiannual: 'Ogni 6 mesi', yearly: 'Ogni anno', custom: 'Personalizzato'
  };
  var CUSTOM_UNIT_LABELS = { days: 'giorni', weeks: 'settimane', months: 'mesi' };

  var PERSIST_KEYS = ['accounts', 'debts', 'upcoming', 'portfolio', 'portfolios', 'transactions', 'goal', 'expenseCategories', 'incomeCategories',
    'twelveDataApiKey', 'alphaVantageApiKey', 'history', 'transferLog', 'lastBackupAt', 'dataVersion', 'cassettaKey'];
  // Chiavi API: restano sul telefono, non finiscono mai nel file di backup.
  var SECRET_KEYS = ['twelveDataApiKey', 'alphaVantageApiKey', 'cassettaKey'];

  var CRYPTO_ID_MAP = {
    btc: 'bitcoin', bitcoin: 'bitcoin',
    eth: 'ethereum', ethereum: 'ethereum',
    xrp: 'ripple', ripple: 'ripple',
    dot: 'polkadot', polkadot: 'polkadot',
    near: 'near',
    ada: 'cardano', cardano: 'cardano',
    sol: 'solana', solana: 'solana',
    doge: 'dogecoin', dogecoin: 'dogecoin',
    usdt: 'tether', tether: 'tether',
    usdc: 'usd-coin',
    bnb: 'binancecoin',
    ltc: 'litecoin', litecoin: 'litecoin',
    link: 'chainlink', chainlink: 'chainlink',
    hbar: 'hedera-hashgraph', hedera: 'hedera-hashgraph'
  };

  function defaultState() {
    return {
      accounts: [],
      debts: [],
      upcoming: [],
      portfolio: [],
      portfolios: [{ id: 1, name: 'Portafoglio 1' }],
      transactions: [],
      goal: { label: 'Fondo emergenza', target: 0, current: 0 },
      expenseCategories: DEFAULT_EXPENSE_CATEGORIES,
      incomeCategories: DEFAULT_INCOME_CATEGORIES,
      history: [], transferLog: [], lastBackupAt: null, dataVersion: DATA_VERSION,
      themePref: getThemePref(),
      alphaVantageApiKey: '', avKeyInput: '',
      monthViewKey: '', showBudgets: false, showAddHistory: false, newHistoryMonth: '', newHistoryValue: '',
      updateReady: false,

      period: 'mese', periodOffset: 0, txShowAll: false, customFrom: '', customTo: '', txCategoryFilter: '',
      editGoal: false, goalTargetInput: '', goalCurrentInput: '',

      showAddAccount: false, newAccountName: '', newAccountBank: '', newAccountBalance: '',
      editingAccountId: null, editAccountBalanceInput: '',
      showTransfer: false, transferFrom: '', transferTo: '', transferAmount: '',

      showAddDebt: false, newDebtPerson: '', newDebtAmount: '', newDebtKind: 'devo', newDebtDue: '', newDebtExclude: false,

      showAddPayment: false, newPaymentLabel: '', newPaymentAmount: '', newPaymentDate: '',
      newPaymentCategory: '', newPaymentRecurrence: 'none',
      newPaymentAccountId: '', newPaymentTime: '', newPaymentEndDate: '', newPaymentCustomValue: '1', newPaymentCustomUnit: 'months',

      pendingDelete: null,
      editingUpcomingId: null, editPaymentLabel: '', editPaymentAmount: '', editPaymentDate: '',
      editPaymentCategory: '', editPaymentRecurrence: 'none',
      editPaymentAccountId: '', editPaymentTime: '', editPaymentEndDate: '', editPaymentCustomValue: '1', editPaymentCustomUnit: 'months',

      showSettings: false,
      vista: 'riepilogo', txErrore: '', editingDebtId: null,

      showAddHolding: false, newHoldingName: '', newHoldingValue: '', newHoldingChange: '', newHoldingPortfolioId: '1',
      newHoldingTicker: '', newHoldingQty: '', newHoldingAssetType: 'stock', newHoldingInvested: '',
      showAddPortfolio: false, newPortfolioName: '',
      editingHoldingId: null, editHoldingName: '', editHoldingValue: '', editHoldingChange: '',
      editHoldingTicker: '', editHoldingQty: '', editHoldingAssetType: 'stock', editHoldingInvested: '',

      showImportHoldings: false, importHoldingsBusy: false, importHoldingsError: '', importHoldingsSuccess: '', importHoldingsRows: [],

      twelveDataApiKey: '', showPriceSettings: false, priceKeyInput: '',
      priceRefreshBusy: false, priceRefreshStatus: '',

      showAddTx: false, newTxCategory: '', newTxAmount: '', newTxType: 'uscita', newTxDate: '', newTxNote: '', newTxAccountId: '',
      editingTxId: null, editTxCategory: '', editTxAmount: '', editTxType: 'uscita', editTxDate: '', editTxNote: '', editTxAccountId: '',
      showImport: false, importBusy: false, importError: '', importSuccess: '', importRows: [],
      showCreateCat: false, managingCategories: false,
      newCatName: '', newCatColor: CATEGORY_PALETTE[0], newCatIcon: '',
      editingCatId: null, editingCatType: null,
      mergingCatId: null, mergingCatType: null, mergeTargetId: '',

      showResetConfirm: false, resetCodeInput: '', resetError: '',
      backupError: '', backupPreview: null,

      cassettaKey: '', cassettaKeyInput: '', cassettaStato: '', cassettaAvviso: null
    };
  }

  var RESET_CODE = '20831';
  // Caselle il cui valore cambia subito quello che si vede altrove nella pagina.
  var LIVE_FIELDS = { customFrom: true, customTo: true };

  var state = defaultState();
  var ultimoTesto = null; // l'ultimo testo letto o scritto da questa finestra (vedi riallinea)

  (function load() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      ultimoTesto = raw;
      if (raw) {
        var saved = JSON.parse(raw);
        PERSIST_KEYS.forEach(function (k) {
          if (saved[k] !== undefined) state[k] = saved[k];
        });
        if (saved.dataVersion === undefined) state.dataVersion = 1; // dati di una versione precedente
      }
    } catch (e) {}
    migrate();
    postDuePayments();
    save();
  })();
  applyTheme(state.themePref); // lo script in index.html lo fa già prima del disegno; questo copre i casi in cui manca

  // Quando un pagamento futuro arriva a scadenza (oggi o prima), lo trasforma da solo in un
  // movimento vero e proprio tra le uscite, aggiornando il saldo del conto collegato se c'è.
  // Se è ricorrente, resta comunque tra i "pagamenti futuri" ma con la data spostata alla
  // prossima scadenza; se non lo è (o la ricorrenza è finita), sparisce da lì perché ormai
  // è diventato un movimento. Viene controllato una volta ad ogni apertura dell'app.
  function postDuePayments() {
    var now = new Date();
    var startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var newTx = [];
    var accounts = state.accounts;
    var upcoming = [];
    var posted = false;

    state.upcoming.forEach(function (u) {
      var recurrence = u.recurrence || 'none';
      var endDate = u.endDate ? new Date(u.endDate + 'T23:59:59') : null;
      var d = giornoLocale(u.date);
      var guard = 0;
      var alive = true;
      while (alive && d <= startOfDay && guard < 3000) {
        var accId = u.accountId || null;
        // L'id dipende solo dal pagamento e dal giorno: se telefono e computer registrano lo stesso pagamento
        // (ognuno all'apertura), con la sincronizzazione diventano un solo movimento invece di due.
        newTx.push({
          id: 'auto-' + u.id + '-' + isoFromDate(d), category: u.category, amount: Number(u.amount) || 0, type: 'uscita',
          date: isoFromDate(d), note: u.label || 'Pagamento futuro', accountId: accId
        });
        if (accId) {
          accounts = accounts.map(function (a) { return a.id === accId ? Object.assign({}, a, { balance: a.balance - (Number(u.amount) || 0) }) : a; });
        }
        posted = true;
        if (recurrence === 'none' || recurrence === '') { alive = false; break; }
        var next = advanceDate(d, recurrence, u.customValue, u.customUnit);
        if (!next) { alive = false; break; }
        d = next;
        guard++;
        if (endDate && d > endDate) { alive = false; }
      }
      if (alive) upcoming.push(Object.assign({}, u, { date: isoFromDate(d) }));
    });

    if (posted) {
      state.transactions = state.transactions.concat(newTx);
      state.accounts = accounts;
      state.upcoming = upcoming;
    }
  }

  // Aggiorna i dati salvati con versioni precedenti dell'app.
  function migrate() {
    if (!Array.isArray(state.history)) state.history = [];
    if (!Array.isArray(state.transferLog)) state.transferLog = [];
    if (!Array.isArray(state.accounts)) state.accounts = [];
    if (!Array.isArray(state.transactions)) state.transactions = [];
    ricalcolaSaldi(); // v3.3: ai conti senza saldo di partenza lo si ricava dal saldo attuale (nessun numero cambia)
    if (typeof state.alphaVantageApiKey !== 'string') state.alphaVantageApiKey = '';
    if (typeof state.cassettaKey !== 'string') state.cassettaKey = '';
    if ((state.dataVersion || 1) < 2) {
      // v2: giroconti e compravendita titoli non contano più come spese/entrate
      var fix = function (list, type, extraNames) {
        list = (list || []).map(function (c) {
          if (c.neutral === undefined && isNeutralDefaultName(c.name, type)) return Object.assign({}, c, { neutral: true });
          return c;
        });
        extraNames.forEach(function (name) {
          var exists = list.some(function (c) { return c.name.toLowerCase() === name.toLowerCase(); });
          if (!exists) list.push({ id: uid(), name: name, color: '#6B6862', icon: '', neutral: true });
        });
        return list;
      };
      state.expenseCategories = fix(state.expenseCategories, 'uscita', ['Giroconti']);
      state.incomeCategories = fix(state.incomeCategories, 'entrata', ['Giroconti', 'Vendita titoli']);
      state.dataVersion = 2;
    }
  }

  // ---------- storico patrimonio ----------
  function monthKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1); }
  function computeTotals(s) {
    var acc = s.accounts.filter(function (a) { return !a.excludeFromTotal; }).reduce(function (sum, a) { return sum + Number(a.balance || 0); }, 0);
    var port = s.portfolio.reduce(function (sum, h) { return sum + Number(h.value || 0); }, 0);
    var debt = s.debts.filter(function (d) { return d.kind === 'devo' && !d.excludeFromTotal; }).reduce(function (sum, d) { return sum + Number(d.amount || 0); }, 0);
    var cred = s.debts.filter(function (d) { return d.kind === 'mi deve' && !d.excludeFromTotal; }).reduce(function (sum, d) { return sum + Number(d.amount || 0); }, 0);
    return { acc: acc, port: port, debt: debt, cred: cred, nw: acc + port + cred - debt };
  }
  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  // Una "foto" per mese: il valore del mese corrente si aggiorna finché il mese non finisce.
  function updateHistorySnapshot() {
    var s = state;
    if (!s.accounts.length && !s.portfolio.length && !s.debts.length) return;
    var t = computeTotals(s);
    var key = monthKey();
    var snap = { m: key, d: isoFromDate(new Date()), acc: round2(t.acc), port: round2(t.port), cred: round2(t.cred), debt: round2(t.debt), nw: round2(t.nw) };
    var hist = s.history || [];
    var idx = -1;
    for (var i = 0; i < hist.length; i++) { if (hist[i].m === key) { idx = i; break; } }
    if (idx > -1) {
      var old = hist[idx];
      if (!old.manual && old.nw === snap.nw && old.acc === snap.acc && old.port === snap.port && old.d === snap.d) return;
      hist = hist.slice(); hist[idx] = snap;
    } else {
      hist = hist.concat([snap]).sort(function (a, b) { return a.m < b.m ? -1 : 1; });
    }
    s.history = hist;
  }

  // ---------- saldi dei conti ----------
  // Dalla v3.3 il saldo di un conto NON è più un numero che ogni operazione sposta: è sempre
  // saldo di partenza (startBalance) + entrate − uscite dei suoi movimenti. Così, se telefono e computer
  // aggiungono movimenti allo stesso conto, dopo la sincronizzazione il saldo torna giusto da solo
  // (prima vinceva l'ultimo saldo salvato e i movimenti dell'altro dispositivo potevano "sparire" dal saldo).
  function sommaMovimenti(accId, tx) {
    var t = 0;
    (tx || state.transactions).forEach(function (m) { if (m.accountId === accId) t += (m.type === 'entrata' ? 1 : -1) * (Number(m.amount) || 0); });
    return t;
  }
  function ricalcolaSaldi() {
    var cambiato = false;
    var accounts = (state.accounts || []).map(function (a) {
      var somma = sommaMovimenti(a.id);
      var start = typeof a.startBalance === 'number' ? a.startBalance : round2((Number(a.balance) || 0) - somma);
      var saldo = round2(start + somma);
      if (start === a.startBalance && saldo === a.balance) return a;
      cambiato = true;
      return Object.assign({}, a, { startBalance: start, balance: saldo });
    });
    if (cambiato) state.accounts = accounts;
  }
  // porta il saldo calcolato di un conto a un valore preciso, cambiando solo il saldo di partenza
  function impostaSaldo(accounts, accId, valore, tx) {
    return accounts.map(function (a) {
      if (a.id !== accId) return a;
      var start = round2(valore - sommaMovimenti(a.id, tx));
      return Object.assign({}, a, { startBalance: start, balance: round2(valore) });
    });
  }

  function save() {
    try {
      ricalcolaSaldi();
      updateHistorySnapshot();
      var data = {};
      PERSIST_KEYS.forEach(function (k) { data[k] = state[k]; });
      var testo = JSON.stringify(data);
      window.localStorage.setItem(STORAGE_KEY, testo);
      ultimoTesto = testo;
    } catch (e) { return; }
    try { dopoSalvataggio(); } catch (e) { /* la sincronizzazione non deve mai impedire di salvare */ }
  }

  // Se nel browser ci sono dati diversi dagli ultimi letti o scritti qui, li ha cambiati un'altra finestra
  // (la dashboard "La mia giornata", o questa stessa app aperta due volte): si rileggono, altrimenti il prossimo
  // salvataggio cancellerebbe quelle modifiche. Sul telefono le pagine in secondo piano possono non ricevere
  // l'avviso "storage": per questo si controlla anche quando si torna qui.
  function riallinea() {
    var raw = window.localStorage.getItem(STORAGE_KEY), saved = null;
    if (raw === null || raw === ultimoTesto) return;
    try { saved = JSON.parse(raw); } catch (e) { return; }
    if (!saved || !Array.isArray(saved.accounts) || !Array.isArray(saved.transactions)) return;
    ultimoTesto = raw;
    PERSIST_KEYS.forEach(function (k) { if (saved[k] !== undefined) state[k] = saved[k]; });
    migrate();
    if (document.readyState !== 'loading') ridisegnaConCalma();
  }
  window.addEventListener('storage', function (e) { if (e.key === STORAGE_KEY || e.key === null) riallinea(); });
  window.addEventListener('pageshow', riallinea);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') riallinea(); });

  // ---------- ponte con la sincronizzazione (sincronizzazione.js, un modulo a parte) ----------
  // La sincronizzazione legge e sostituisce solo i dati salvati (PERSIST_KEYS), mai lo stato dello schermo
  // (moduli aperti, testo che stai scrivendo). Le chiavi API restano sempre e solo su questo dispositivo.
  var dopoSalvataggio = function () {};
  var sincro = null; // impostato da sincronizzazione.js con collega(), sincronizza(), scollega(), stato(), daInviare()
  window.LeMieFinanze = {
    leggi: function () {
      var d = {};
      PERSIST_KEYS.forEach(function (k) { d[k] = state[k]; });
      return d;
    },
    scrivi: function (d) {
      if (!d || !Array.isArray(d.accounts) || !Array.isArray(d.transactions)) return;
      PERSIST_KEYS.forEach(function (k) {
        if (SECRET_KEYS.indexOf(k) > -1 || k === 'lastBackupAt' || k === 'dataVersion') return;
        if (d[k] !== undefined) state[k] = d[k];
      });
      migrate();
      save();
      ridisegnaConCalma();
    },
    quandoSalva: function (fn) { dopoSalvataggio = fn; },
    collegaSincro: function (s) { sincro = s; ridisegnaConCalma(); },
    ridisegna: function () { if (document.readyState !== 'loading') ridisegnaConCalma(); }
  };

  // ---------- helpers ----------
  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Il formattatore si crea una volta sola: crearlo ad ogni numero rallentava il ridisegno.
  var FORMATO_EURO = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2, useGrouping: true });
  function fmt(n) { return FORMATO_EURO.format(n || 0).replace('-', '−'); }
  // un importo da rimettere in una casella: 2.6 → "2,60"
  function perCasella(n) { return (Number(n) || 0).toFixed(2).replace('.', ','); }
  // "2026-12-23" → mezzanotte del 23 dicembre QUI. new Date('2026-12-23') dà invece la mezzanotte di Londra, cioè
  // l'una di notte in Italia: per questo un pagamento che scadeva oggi veniva registrato solo domani.
  function giornoLocale(iso) {
    var p = String(iso || '').slice(0, 10).split('-');
    return p.length === 3 ? new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])) : new Date(iso);
  }
  function fmtDate(d) {
    return new Date(d).toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  var uidSeq = 0;
  function uid() { uidSeq = ((uidSeq || 0) + 1) % 1000; return Date.now() * 1000 + uidSeq; }

  function numVal(v) {
    if (v === '' || v == null) return NaN;
    return parseAmountStr(String(v));
  }

  function catMeta(categories, name) {
    var found = null;
    for (var i = 0; i < categories.length; i++) { if (categories[i].name === name) { found = categories[i]; break; } }
    var label = (name || '?').trim();
    if (!found) return { color: '#A6A39B', initials: label.slice(0, 2).toUpperCase(), iconD: null };
    var iconD = found.icon && ICONS[found.icon] ? ICONS[found.icon] : null;
    return { color: found.color, initials: found.name.trim().slice(0, 2).toUpperCase(), iconD: iconD };
  }
  function avatarHtml(meta, size) {
    var inner = meta.iconD
      ? '<svg width="' + Math.round(size * 0.5) + '" height="' + Math.round(size * 0.5) + '" viewBox="0 0 24 24" fill="none"><path d="' + meta.iconD + '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      : esc(meta.initials);
    return '<div class="avatar" style="width:' + size + 'px;height:' + size + 'px;background:' + meta.color + ';font-size:' + Math.round(size * 0.36) + 'px;">' + inner + '</div>';
  }
  // ---------- conferma prima di eliminare ----------
  // Il primo tocco su X / Elimina non cancella: al posto del pulsante compare
  // "Eliminare …? Sì, elimina / No". Solo "Sì, elimina" esegue la cancellazione.
  var DELETE_CONFIRM = {
    'remove-account': 'questo conto? I suoi movimenti restano',
    'remove-tx': 'questo movimento?',
    'remove-debt': 'questa voce?',
    'remove-upcoming': 'questo pagamento futuro?',
    'remove-holding': 'questa posizione?',
    'remove-portfolio': 'questo portafoglio e tutte le sue posizioni?',
    'remove-category': 'questa categoria?',
    'remove-history': 'questo mese dallo storico?'
  };
  function pendingDeleteSelector(p) {
    var sel = '[data-action="' + p.action + '"]';
    if (p.id != null) sel += '[data-id="' + String(p.id).replace(/"/g, '') + '"]';
    if (p.key != null) sel += '[data-key="' + String(p.key).replace(/"/g, '') + '"]';
    if (p.cattype != null) sel += '[data-cattype="' + String(p.cattype).replace(/"/g, '') + '"]';
    return sel;
  }
  function showDeleteConfirm() {
    var p = state.pendingDelete;
    if (!p) return;
    var btn = document.querySelector(pendingDeleteSelector(p));
    if (!btn) { state.pendingDelete = null; return; }
    var box = document.createElement('span');
    box.className = 'confirm-delete';
    box.innerHTML = '<span>Eliminare ' + esc(DELETE_CONFIRM[p.action] || '?') + '</span>' +
      '<span class="confirm-delete-btn"><button type="button" class="btn btn-ghost" data-action="cancel-delete">No</button>' +
      '<button type="button" class="btn btn-pericolo" data-action="confirm-delete">Sì, elimina</button></span>';
    btn.replaceWith(box);
    // se il pulsante è dentro una sezione richiudibile, la lascia aperta per mostrare la conferma
    var det = box.closest('details'); if (det) det.open = true;
  }

  function xIcon() {
    return '<svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M1 1L11 11M11 1L1 11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
  }

  // ---------- import helpers (CSV / Excel / PDF) ----------
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (document.querySelector('script[data-src="' + src + '"]')) { resolve(); return; }
      var s = document.createElement('script');
      s.crossOrigin = 'anonymous'; // risposta CORS: il service worker la può salvare per l'uso offline
      s.src = src; s.dataset.src = src;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('Impossibile caricare la libreria necessaria (' + src + ').')); };
      document.head.appendChild(s);
    });
  }

  function pad2(n) { n = String(n); return n.length < 2 ? '0' + n : n; }
  function isoFromDate(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

  function parseFlexibleDate(str) {
    str = String(str).trim();
    var m = str.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/);
    if (m) return m[1] + '-' + pad2(m[2]) + '-' + pad2(m[3]);
    m = str.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    if (m) {
      var d = m[1], mo = m[2], y = m[3];
      if (y.length === 2) y = (parseInt(y, 10) > 70 ? '19' : '20') + y;
      return y + '-' + pad2(mo) + '-' + pad2(d);
    }
    return null;
  }

  function looksLikeAmount(str) {
    var s = String(str).trim().replace(/[€$\s]/g, '');
    if (!s) return false;
    return /^-?\d{1,3}(\.\d{3})*(,\d{1,2})?$/.test(s) || /^-?\d{1,3}(,\d{3})*(\.\d{1,2})?$/.test(s) || /^-?\d+([.,]\d{1,2})?$/.test(s);
  }
  function parseAmountStr(str) {
    var s = String(str).trim().replace(/[€$\s]/g, '');
    if (s.indexOf(',') > -1 && s.indexOf('.') > -1) {
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
      else s = s.replace(/,/g, '');
    } else if (s.indexOf(',') > -1) {
      s = s.replace(',', '.');
    }
    return parseFloat(s);
  }
  function numOrZero(v) {
    var n = parseAmountStr(v || '');
    return isNaN(n) ? 0 : n;
  }
  function indexByNames(header) {
    var map = {};
    (header || []).forEach(function (h, i) {
      var key = String(h == null ? '' : h).toLowerCase().trim();
      if (key && map[key] === undefined) map[key] = i;
    });
    return map;
  }

  var CATEGORY_KEYWORDS = {
    'Spesa': ['supermerc', 'esselunga', 'conad', 'coop ', 'carrefour', 'lidl', 'eurospin', 'md ', 'pam ', 'despar', 'iper'],
    'Ristoranti': ['ristorante', 'pizzeria', 'trattoria', 'sushi', 'mcdonald', 'burger', 'osteria'],
    'Bar': ['bar ', 'caffe', 'caffè', 'cafe', 'starbucks'],
    'Trasporti': ['benzina', 'carburant', ' eni ', ' esso ', ' q8 ', 'autostrad', 'atm ', 'trenitalia', 'italo', 'uber', 'taxi', 'telepass'],
    'Casa': ['affitto', 'condominio', 'enel', 'eni gas', 'a2a', 'iren', 'tim ', 'vodafone', 'wind tre', 'fastweb', 'mutuo', 'iliad'],
    'Salute': ['farmacia', 'ospedale', 'medico', 'dentista', 'parafarmacia'],
    'Svago': ['cinema', 'netflix', 'spotify', 'sky ', 'disney', 'teatro'],
    'Abbonamenti': ['abbonamento', 'canone', 'subscription'],
    'Stipendio': ['stipendio', 'salario', 'retribuzione'],
    'Regali': ['regalo', 'regali'],
    'Abbigliamento': ['zara', 'h&m', 'oviesse', 'abbigliamento'],
    'Tech': ['apple store', 'amazon', 'mediaworld', 'unieuro']
  };
  function guessCategory(desc, categories) {
    var d = (' ' + (desc || '') + ' ').toLowerCase();
    for (var catName in CATEGORY_KEYWORDS) {
      var kws = CATEGORY_KEYWORDS[catName];
      for (var i = 0; i < kws.length; i++) {
        if (d.indexOf(kws[i]) > -1) {
          var match = null;
          for (var j = 0; j < categories.length; j++) { if (categories[j].name === catName) { match = categories[j]; break; } }
          if (match) return match.name;
        }
      }
    }
    for (var k = 0; k < categories.length; k++) {
      if (categories[k].name && d.indexOf(categories[k].name.toLowerCase()) > -1) return categories[k].name;
    }
    var altro = null;
    for (var m = 0; m < categories.length; m++) { if (categories[m].name === 'Altro') { altro = categories[m]; break; } }
    return altro ? altro.name : (categories[0] ? categories[0].name : 'Altro');
  }

  function parseCSV(text) {
    var lines = text.replace(/^﻿/, '').split(/\r\n|\n/).filter(function (l) { return l.trim().length; });
    if (!lines.length) return [];
    var firstLine = lines[0];
    var delim = (firstLine.split(';').length > firstLine.split(',').length) ? ';' : ',';
    return lines.map(function (line) {
      var cells = [], cur = '', inQuotes = false;
      for (var i = 0; i < line.length; i++) {
        var ch = line[i];
        if (inQuotes) {
          if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else { inQuotes = false; } }
          else cur += ch;
        } else {
          if (ch === '"') inQuotes = true;
          else if (ch === delim) { cells.push(cur); cur = ''; }
          else cur += ch;
        }
      }
      cells.push(cur);
      return cells.map(function (c) { return c.trim(); });
    });
  }

  function parsePDFLines(lines) {
    var dateRe = /(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})/;
    var amountRe = /(-?\d{1,3}(?:[.,]\d{3})*[.,]\d{2})(?!\d)/g;
    var rows = [];
    lines.forEach(function (line) {
      var dm = line.match(dateRe);
      if (!dm) return;
      var amounts = line.match(amountRe);
      if (!amounts || !amounts.length) return;
      var amountStr = amounts[amounts.length - 1];
      var desc = line.replace(dm[0], '').replace(amountStr, '').trim();
      rows.push([dm[0], desc, amountStr]);
    });
    return rows;
  }

  function readCSVFile(file) {
    return file.text().then(function (text) { return [{ name: null, rows: parseCSV(text) }]; });
  }
  function readXLSXFile(file) {
    return loadScript('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js').then(function () {
      return file.arrayBuffer();
    }).then(function (buf) {
      var wb = window.XLSX.read(buf, { type: 'array', cellDates: true });
      return wb.SheetNames.map(function (sn) {
        return { name: sn, rows: window.XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: '' }) };
      });
    });
  }
  function readPDFFile(file) {
    var PDFJS_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
    var PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
    return loadScript(PDFJS_URL).then(function () {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
      return file.arrayBuffer();
    }).then(function (buf) {
      return window.pdfjsLib.getDocument({ data: buf }).promise;
    }).then(function (pdf) {
      var pagePromises = [];
      var _loop = function (i) {
        pagePromises.push(pdf.getPage(i).then(function (page) {
          return page.getTextContent().then(function (tc) {
            var lines = {};
            tc.items.forEach(function (it) {
              var y = Math.round(it.transform[5]);
              if (!lines[y]) lines[y] = [];
              lines[y].push(it.str);
            });
            return Object.keys(lines).map(Number).sort(function (a, b) { return b - a; }).map(function (y) { return lines[y].join(' '); });
          });
        }));
      };
      for (var i = 1; i <= pdf.numPages; i++) _loop(i);
      return Promise.all(pagePromises);
    }).then(function (pagesLines) {
      var allLines = [];
      pagesLines.forEach(function (pl) { allLines = allLines.concat(pl); });
      return [{ name: null, rows: parsePDFLines(allLines) }];
    });
  }

  function rowsToImportItems(rows, categories) {
    var items = [];
    rows.forEach(function (row) {
      if (!row || row.length < 2) return;
      var dateVal = null, dateCellIdx = -1;
      row.forEach(function (cell, i) {
        if (dateVal !== null) return;
        if (cell instanceof Date) { dateVal = isoFromDate(cell); dateCellIdx = i; return; }
        var str = String(cell == null ? '' : cell).trim();
        if (!str) return;
        var d = parseFlexibleDate(str);
        if (d) { dateVal = d; dateCellIdx = i; }
      });
      if (dateVal === null) return;

      var allCats = categories.expenseCategories.concat(categories.incomeCategories);
      var amountVal = null, amountCellIdx = -1, typeWordVal = null, explicitCatIdx = -1, explicitCatName = null;
      row.forEach(function (cell, i) {
        if (i === dateCellIdx || cell instanceof Date) return;
        var str = String(cell == null ? '' : cell).trim();
        if (!str) return;
        var lower = str.toLowerCase();
        if (/^uscita$|^spesa$|^debit$|^dare$/.test(lower)) typeWordVal = 'uscita';
        else if (/^entrata$|^income$|^credit$|^avere$/.test(lower)) typeWordVal = 'entrata';
        if (explicitCatName === null) {
          for (var ci = 0; ci < allCats.length; ci++) {
            if (allCats[ci].name.toLowerCase() === lower) { explicitCatName = allCats[ci].name; explicitCatIdx = i; break; }
          }
        }
        if (looksLikeAmount(str)) {
          var n = parseAmountStr(str);
          if (!isNaN(n)) { amountVal = n; amountCellIdx = i; }
        }
      });
      if (amountVal === null) return;

      var descParts = [];
      row.forEach(function (cell, i) {
        if (i === dateCellIdx || i === amountCellIdx || i === explicitCatIdx) return;
        var str = String(cell == null ? '' : cell).trim();
        if (!str) return;
        var lower = str.toLowerCase();
        if (/^uscita$|^spesa$|^debit$|^dare$|^entrata$|^income$|^credit$|^avere$/.test(lower)) return;
        descParts.push(str);
      });
      var desc = descParts.join(' ').slice(0, 140);
      var type = typeWordVal || (amountVal < 0 ? 'uscita' : 'entrata');
      var absAmount = Math.abs(amountVal);
      var catList = type === 'entrata' ? categories.incomeCategories : categories.expenseCategories;
      var explicitValidForType = explicitCatName && catList.some(function (c) { return c.name === explicitCatName; });
      var cat = explicitValidForType ? explicitCatName : guessCategory(desc, catList);
      items.push({ kind: 'tx', date: dateVal, note: desc, amount: String(absAmount.toFixed(2)).replace('.', ','), type: type, category: cat, accountName: '', accountChoice: '', include: true });
    });
    return items;
  }

  // ---------- header-aware import (Excel/CSV exports with explicit columns) ----------
  function excelSerialToISO(n) {
    var utcDays = Math.floor(n - 25569);
    return isoFromDate(new Date(utcDays * 86400000));
  }
  function cellToISODate(cell) {
    if (cell instanceof Date) return isoFromDate(cell);
    if (typeof cell === 'number') return excelSerialToISO(cell);
    var str = String(cell == null ? '' : cell).trim();
    if (/^\d+(\.\d+)?$/.test(str)) return excelSerialToISO(parseFloat(str));
    return parseFlexibleDate(str);
  }

  function detectHeaderMap(headerRow) {
    var map = {};
    (headerRow || []).forEach(function (cell, i) {
      var h = String(cell == null ? '' : cell).toLowerCase().trim();
      if (map.date === undefined && /^date|^data/.test(h)) { map.date = i; return; }
      if (map.category === undefined && /^categor/.test(h)) { map.category = i; return; }
      if (map.account === undefined && /^account|^conto/.test(h)) { map.account = i; return; }
      if (map.outgoing === undefined && /^outgoing/.test(h)) { map.outgoing = i; return; }
      if (map.incoming === undefined && /^incoming/.test(h)) { map.incoming = i; return; }
      if (map.type === undefined && /^type$|^tipo$/.test(h)) { map.type = i; return; }
      if (map.note === undefined && /comment|nota|note|descrizione/.test(h)) { map.note = i; return; }
      if (/amount in default currency/.test(h)) { map.amount = i; return; }
      if (map.amount === undefined && /amount|importo/.test(h)) { map.amount = i; return; }
    });
    return map;
  }

  function classifySheet(sheetName, rows) {
    if (!rows || !rows.length) return null;
    var headerIdx = -1, map = null, kind = null;
    for (var i = 0; i < Math.min(rows.length, 20); i++) {
      var headerLower = (rows[i] || []).map(function (h) { return String(h == null ? '' : h).toLowerCase().trim(); });
      if (headerLower.indexOf('datetime') > -1 && headerLower.indexOf('account_type') > -1 && headerLower.indexOf('counterparty_iban') > -1) {
        headerIdx = i; kind = 'tx-traderepublic'; break;
      }
      if (headerLower.indexOf('operazione') > -1 && headerLower.indexOf('dettagli') > -1) {
        headerIdx = i; kind = 'tx-isybank'; break;
      }
      var candidate = detectHeaderMap(rows[i]);
      var candTransfer = candidate.outgoing !== undefined && candidate.incoming !== undefined && candidate.date !== undefined;
      var candTx = !candTransfer && candidate.date !== undefined && candidate.amount !== undefined;
      if (candTransfer || candTx) { headerIdx = i; map = candidate; kind = candTransfer ? 'transfer' : 'tx'; break; }
    }
    if (headerIdx === -1) return { kind: 'generic', rows: rows };
    if (kind === 'tx-traderepublic' || kind === 'tx-isybank') {
      return { kind: kind, headerRow: rows[headerIdx], rows: rows.slice(headerIdx + 1) };
    }
    var lowerName = (sheetName || '').toLowerCase();
    var forcedType = null;
    if (/expense|spes|uscit/.test(lowerName)) forcedType = 'uscita';
    else if (/income|entrat/.test(lowerName)) forcedType = 'entrata';
    return { kind: kind, map: map, rows: rows.slice(headerIdx + 1), forcedType: forcedType };
  }

  function buildTxItemsFromTradeRepublicRows(rows, headerRow, categories) {
    var idx = indexByNames(headerRow);
    var items = [];
    rows.forEach(function (row) {
      var rowCat = cellStr(row, idx.category).toUpperCase();
      if (rowCat === 'DELIVERY') return;
      var amt = numOrZero(cellStr(row, idx.amount)) + numOrZero(cellStr(row, idx.fee)) + numOrZero(cellStr(row, idx.tax));
      if (!amt) return;
      var dateVal = cellStr(row, idx.date);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) return;
      var type = amt >= 0 ? 'entrata' : 'uscita';
      var absAmount = Math.abs(amt);
      var rowType = cellStr(row, idx.type).toUpperCase();
      var name = cellStr(row, idx.name);
      var desc = cellStr(row, idx.description);
      var counterparty = cellStr(row, idx.counterparty_name);
      var note, category;
      if (rowCat === 'TRADING') {
        note = (name + ' ' + desc).trim();
        category = type === 'entrata' ? 'Vendita titoli' : 'Investimenti';
      } else {
        note = (desc || counterparty || name).replace(/null$/i, '').trim();
        var catList = type === 'entrata' ? categories.incomeCategories : categories.expenseCategories;
        if (rowType === 'CARD_TRANSACTION' || rowType === 'CARD_TRANSACTION_INTERNATIONAL') category = guessCategory(note, catList);
        else if (rowType === 'INTEREST_PAYMENT') category = 'Interessi';
        else if (rowType === 'DIVIDEND' || rowType === 'BENEFITS_SAVEBACK' || rowType === 'STOCKPERK') category = 'Investimenti';
        else if (/TRANSFER|CUSTOMER_INBOUND|CUSTOMER_OUTBOUND|MANUAL_CASH_TRANSFER/.test(rowType)) category = 'Giroconti';
        else category = 'Altro';
      }
      items.push({ kind: 'tx', date: dateVal, note: note.slice(0, 140), amount: String(absAmount.toFixed(2)).replace('.', ','), type: type, category: category, accountName: 'Trade Republic', accountChoice: '', include: true });
    });
    return items;
  }

  function buildTxItemsFromIsybankRows(rows, headerRow, categories) {
    var idx = indexByNames(headerRow);
    var items = [];
    rows.forEach(function (row) {
      var dateVal = cellToISODate(row[idx.data]);
      if (!dateVal) return;
      var amt = numOrZero(cellStr(row, idx.importo));
      if (!amt) return;
      var type = amt >= 0 ? 'entrata' : 'uscita';
      var absAmount = Math.abs(amt);
      var operazione = cellStr(row, idx.operazione);
      var dettagli = cellStr(row, idx.dettagli);
      var combined = (operazione + ' ' + dettagli).toLowerCase();
      var category;
      if (combined.indexOf('trade republic') > -1) category = 'Giroconti';
      else {
        var catList = type === 'entrata' ? categories.incomeCategories : categories.expenseCategories;
        category = guessCategory(operazione + ' ' + dettagli, catList);
      }
      items.push({ kind: 'tx', date: dateVal, note: operazione.slice(0, 140), amount: String(absAmount.toFixed(2)).replace('.', ','), type: type, category: category, accountName: 'Isybank', accountChoice: '', include: true });
    });
    return items;
  }

  function cellStr(row, idx) {
    if (idx === undefined) return '';
    var v = row[idx];
    return String(v == null ? '' : v).trim();
  }

  var CATEGORY_ALIASES = {
    'other': 'Altro',
    'home': 'Casa',
    'health': 'Salute',
    'groceries': 'Spesa',
    'education': 'Formazione',
    'transportation': 'Trasporti',
    'leisure': 'Svago',
    'gifts': 'Regali',
    'gift': 'Regalo',
    'paycheck': 'Stipendio',
    'interest': 'Interessi',
    'vinted': 'Vendite online',
    'workout': 'Sport',
    'pasto fuori': 'Ristoranti',
    'prestito': 'Prestiti'
  };
  function resolveImportCategory(rawCategory, catList) {
    if (!rawCategory) return null;
    var lower = rawCategory.toLowerCase();
    var i;
    for (i = 0; i < catList.length; i++) {
      if (catList[i].name.toLowerCase() === lower) return catList[i].name;
    }
    var alias = CATEGORY_ALIASES[lower];
    if (alias) {
      for (i = 0; i < catList.length; i++) {
        if (catList[i].name.toLowerCase() === alias.toLowerCase()) return catList[i].name;
      }
      return alias;
    }
    return rawCategory;
  }

  function buildTxItemsFromMappedSheet(sheet, categories) {
    var items = [];
    sheet.rows.forEach(function (row) {
      var dateVal = cellToISODate(row[sheet.map.date]);
      if (!dateVal) return;
      var amountVal = parseAmountStr(cellStr(row, sheet.map.amount));
      if (isNaN(amountVal) || amountVal === 0) return;
      var typeVal = sheet.forcedType;
      if (!typeVal && sheet.map.type !== undefined) {
        var tCell = cellStr(row, sheet.map.type).toLowerCase();
        if (/uscita|spesa|debit|dare|expense/.test(tCell)) typeVal = 'uscita';
        else if (/entrata|income|credit|avere/.test(tCell)) typeVal = 'entrata';
      }
      if (!typeVal) typeVal = amountVal < 0 ? 'uscita' : 'entrata';
      var absAmount = Math.abs(amountVal);
      var rawCategory = cellStr(row, sheet.map.category);
      var rawNote = cellStr(row, sheet.map.note);
      var rawAccount = cellStr(row, sheet.map.account);
      var catList = typeVal === 'entrata' ? categories.incomeCategories : categories.expenseCategories;
      var cat = resolveImportCategory(rawCategory, catList) || guessCategory(rawNote, catList);
      items.push({ kind: 'tx', date: dateVal, note: rawNote, amount: String(absAmount.toFixed(2)).replace('.', ','), type: typeVal, category: cat, accountName: rawAccount, accountChoice: '', include: true });
    });
    return items;
  }

  function buildTransferItemsFromMappedSheet(sheet) {
    var items = [];
    sheet.rows.forEach(function (row) {
      var dateVal = cellToISODate(row[sheet.map.date]);
      if (!dateVal) return;
      var amountVal = parseAmountStr(cellStr(row, sheet.map.amount));
      if (isNaN(amountVal) || amountVal === 0) return;
      var fromName = cellStr(row, sheet.map.outgoing);
      var toName = cellStr(row, sheet.map.incoming);
      if (!fromName || !toName) return;
      var note = cellStr(row, sheet.map.note);
      items.push({ kind: 'transfer', date: dateVal, note: note, amount: String(Math.abs(amountVal).toFixed(2)).replace('.', ','), fromAccountName: fromName, toAccountName: toName, fromAccountChoice: '', toAccountChoice: '', include: true });
    });
    return items;
  }

  function canonicalAccountName(raw) {
    var s = String(raw || '').trim();
    if (!s) return '';
    if (s === s.toUpperCase() && s.length <= 5) return s;
    return s.replace(/\S+/g, function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); });
  }
  function findAccountByName(name, accounts) {
    var lower = name.toLowerCase();
    for (var i = 0; i < accounts.length; i++) { if (accounts[i].name.toLowerCase() === lower) return accounts[i]; }
    return null;
  }
  function resolveAccountChoiceDefault(name, accounts) {
    if (!name) return '';
    var canon = canonicalAccountName(name);
    var existing = findAccountByName(canon, accounts);
    return existing ? String(existing.id) : ('new:' + canon);
  }

  function buildImportItemsFromSheets(sheetsResult, categories, accountsSnapshot) {
    var items = [];
    sheetsResult.forEach(function (sheet) {
      if (!sheet.rows || !sheet.rows.length) return;
      var classified = classifySheet(sheet.name, sheet.rows);
      if (!classified) return;
      if (classified.kind === 'tx') items = items.concat(buildTxItemsFromMappedSheet(classified, categories));
      else if (classified.kind === 'transfer') items = items.concat(buildTransferItemsFromMappedSheet(classified));
      else if (classified.kind === 'tx-traderepublic') items = items.concat(buildTxItemsFromTradeRepublicRows(classified.rows, classified.headerRow, categories));
      else if (classified.kind === 'tx-isybank') items = items.concat(buildTxItemsFromIsybankRows(classified.rows, classified.headerRow, categories));
      else items = items.concat(rowsToImportItems(classified.rows, categories));
    });
    items.forEach(function (item) {
      if (item.kind === 'tx' && item.accountName) item.accountChoice = resolveAccountChoiceDefault(item.accountName, accountsSnapshot);
      else if (item.kind === 'transfer') {
        item.fromAccountChoice = resolveAccountChoiceDefault(item.fromAccountName, accountsSnapshot);
        item.toAccountChoice = resolveAccountChoiceDefault(item.toAccountName, accountsSnapshot);
      }
    });
    return items;
  }

  // ---------- controllo doppioni all'import ----------
  function normNote(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function amountKey(v) { var n = typeof v === 'number' ? v : numVal(v); return isNaN(n) ? '0.00' : Math.abs(n).toFixed(2); }
  function txWeakKey(date, amount, type) { return date + '|' + amountKey(amount) + '|' + type; }
  function txStrongKey(date, amount, type, note) { return txWeakKey(date, amount, type) + '|' + normNote(note); }
  function transferKey(r) { return r.date + '|' + amountKey(r.amount) + '|' + normNote(r.fromAccountName) + '>' + normNote(r.toAccountName); }

  // Segna le righe già presenti nei movimenti salvati. Usa un conteggio, così due caffè
  // identici nello stesso giorno restano entrambi importabili se in app ce n'è uno solo.
  function markImportDuplicates(items, transactions, transferLog) {
    var strong = {}, weak = {}, transfers = {};
    transactions.forEach(function (t) {
      var sk = txStrongKey(t.date, t.amount, t.type, t.note), wk = txWeakKey(t.date, t.amount, t.type);
      strong[sk] = (strong[sk] || 0) + 1;
      weak[wk] = (weak[wk] || 0) + 1;
    });
    (transferLog || []).forEach(function (k) { transfers[k] = (transfers[k] || 0) + 1; });
    // prima i match esatti, poi quelli "simili" (stessa data, importo e tipo)
    items.forEach(function (it) {
      if (it.kind === 'transfer') {
        var tk = transferKey(it);
        if (transfers[tk]) { transfers[tk]--; it.dup = 'exact'; it.include = false; }
        return;
      }
      var sk = txStrongKey(it.date, it.amount, it.type, it.note), wk = txWeakKey(it.date, it.amount, it.type);
      if (strong[sk]) { strong[sk]--; weak[wk]--; it.dup = 'exact'; it.include = false; }
    });
    items.forEach(function (it) {
      if (it.kind === 'transfer' || it.dup) return;
      var wk = txWeakKey(it.date, it.amount, it.type);
      if (weak[wk] > 0) { weak[wk]--; it.dup = 'similar'; it.include = false; }
    });
    return items;
  }

  function collectNewAccountOptions(importRows) {
    var seen = {}, list = [];
    importRows.forEach(function (r) {
      [r.accountChoice, r.fromAccountChoice, r.toAccountChoice].forEach(function (c) {
        if (c && c.indexOf('new:') === 0 && !seen[c]) { seen[c] = true; list.push(c); }
      });
    });
    return list;
  }
  function accountSelectOptions(existingAccounts, newAccountChoices, selected) {
    var opts = '<option value=""' + (selected === '' ? ' selected' : '') + '>Nessun conto</option>';
    existingAccounts.forEach(function (a) {
      var v = String(a.id);
      opts += '<option value="' + v + '"' + (selected === v ? ' selected' : '') + '>' + esc(a.name) + '</option>';
    });
    newAccountChoices.forEach(function (c) {
      opts += '<option value="' + esc(c) + '"' + (selected === c ? ' selected' : '') + '>+ Nuovo conto: ' + esc(c.slice(4)) + '</option>';
    });
    return opts;
  }

  // ---------- state update ----------
  function update(partial) {
    Object.assign(state, partial);
    save();
    renderPreserveFocus();
  }
  function toggle(field) {
    var p = {}; p[field] = !state[field];
    if (field === 'showAddTx' && p[field] && !state.newTxAccountId && state.accounts.length) {
      p.newTxAccountId = String(state.accounts[0].id);
    }
    if (field === 'showAddTx') { p.txErrore = ''; if (p[field]) p.newTxDate = dataDelPeriodo(); }
    if (field === 'showAddDebt') p.editingDebtId = null;
    update(p);
  }

  function controllaTx(importo, categoria, data) {
    var n = numVal(importo);
    if (isNaN(n) || n === 0) return 'Scrivi l\'importo';
    if (!categoria) return 'Scegli una categoria';
    if (!data) return 'Scegli il giorno';
    return '';
  }

  // Il giorno da proporre per un nuovo movimento: quello che si sta guardando.
  // Giorno passato = quel giorno; settimana, mese o anno passati = il loro ultimo giorno; altrimenti oggi.
  function dataDelPeriodo() {
    var ora = new Date(), oggi = new Date(ora.getFullYear(), ora.getMonth(), ora.getDate()), isoOggi = isoFromDate(oggi);
    if (state.vista !== 'movimenti') return isoOggi;
    if (state.period === 'custom') return state.customTo && state.customTo < isoOggi ? state.customTo : isoOggi;
    var off = state.periodOffset || 0;
    return off < 0 ? isoFromDate(shiftedRange(state.period, off, oggi).end) : isoOggi;
  }

  // ---------- mutations ----------
  var App = {
    setField: function (field, value) {
      state[field] = value;
      if (field === 'newTxType') state.newTxCategory = '';
      if (field === 'editTxType') {
        var list = value === 'entrata' ? state.incomeCategories : state.expenseCategories;
        if (!list.some(function (c) { return c.name === state.editTxCategory; })) state.editTxCategory = list.length ? list[0].name : '';
      }
      save();
      renderPreserveFocus();
    },
    setChecked: function (field, checked) { var p = {}; p[field] = checked; update(p); },
    toggle: toggle,
    pickPeriod: function (key) {
      if (key === state.period && !state.periodOffset) return;
      var cambia = key !== state.period;
      update({ period: key, periodOffset: 0, txShowAll: false });
      if (cambia) animaElenco();
    },
    // Sposta il periodo mostrato: -1 = quello prima (ieri, settimana scorsa...), +1 = quello dopo. Mai oltre oggi.
    shiftPeriod: function (delta) {
      if (state.period === 'custom') return;
      var next = Math.min(0, (state.periodOffset || 0) + delta);
      if (next === (state.periodOffset || 0)) return;
      update({ periodOffset: next, txShowAll: false, editingTxId: null });
    },
    pickMonth: function (key) { update({ monthViewKey: key }); },
    addHistory: function () {
      var m = state.newHistoryMonth, v = numVal(state.newHistoryValue);
      if (!/^\d{4}-\d{2}$/.test(m) || isNaN(v) || m >= monthKey()) return;
      var hist = (state.history || []).filter(function (h) { return h.m !== m; });
      hist.push({ m: m, d: m + '-28', acc: null, port: null, cred: null, debt: null, nw: round2(v), manual: true });
      hist.sort(function (a, b) { return a.m < b.m ? -1 : 1; });
      update({ history: hist, newHistoryMonth: '', newHistoryValue: '', showAddHistory: false });
    },
    removeHistory: function (m) {
      update({ history: (state.history || []).filter(function (h) { return !(h.m === m && h.manual); }) });
    },
    toggleBudgets: function () { update({ showBudgets: !state.showBudgets, managingCategories: false, showCreateCat: false, editingCatId: null }); },
    filterTxCategory: function (name) { update({ txCategoryFilter: state.txCategoryFilter === name ? '' : name }); },
    clearTxCategoryFilter: function () { update({ txCategoryFilter: '' }); },

    toggleEditGoal: function () {
      update({ editGoal: !state.editGoal, goalTargetInput: perCasella(state.goal.target), goalCurrentInput: perCasella(state.goal.current) });
    },
    saveGoal: function () {
      update({ goal: { label: state.goal.label, target: numVal(state.goalTargetInput) || 0, current: numVal(state.goalCurrentInput) || 0 }, editGoal: false });
    },

    addAccount: function () {
      var name = state.newAccountName.trim();
      var bank = state.newAccountBank.trim();
      // Il nome è facoltativo: se manca, si usa la banca (che quindi deve esserci).
      if ((!name && !bank) || state.newAccountBalance === '') return;
      update({
        accounts: state.accounts.concat([{ id: uid(), name: name || bank, bank: bank, balance: numVal(state.newAccountBalance) || 0, startBalance: numVal(state.newAccountBalance) || 0, excludeFromTotal: false }]),
        newAccountName: '', newAccountBank: '', newAccountBalance: '', showAddAccount: false
      });
    },
    removeAccount: function (id) { update({ accounts: state.accounts.filter(function (a) { return a.id !== id; }), editingAccountId: null }); },
    toggleExcludeAccount: function (id) {
      update({ accounts: state.accounts.map(function (a) { return a.id === id ? Object.assign({}, a, { excludeFromTotal: !a.excludeFromTotal }) : a; }) });
    },
    startEditBalance: function (id) {
      var acc = state.accounts.find(function (a) { return a.id === id; });
      update({ editingAccountId: id, editAccountBalanceInput: perCasella(acc ? acc.balance : 0) });
    },
    saveEditBalance: function (id) {
      var val = numVal(state.editAccountBalanceInput);
      if (isNaN(val)) { update({ editingAccountId: null }); return; }
      // "Modifica saldo": si sposta il saldo di partenza, i movimenti restano come sono
      update({ accounts: impostaSaldo(state.accounts, id, val), editingAccountId: null, editAccountBalanceInput: '' });
    },

    toggleTransfer: function () { update({ showTransfer: !state.showTransfer, transferFrom: '', transferTo: '', transferAmount: '' }); },
    doTransfer: function () {
      var amt = numVal(state.transferAmount);
      if (!state.transferFrom || !state.transferTo || state.transferFrom === state.transferTo || !amt || amt <= 0) return;
      // il giroconto diventa due movimenti "Giroconti" (fuori dai totali): resta traccia e i saldi tornano sempre
      var da = state.accounts.find(function (a) { return String(a.id) === String(state.transferFrom); });
      var a2 = state.accounts.find(function (a) { return String(a.id) === String(state.transferTo); });
      if (!da || !a2) return;
      var oggi = isoFromDate(new Date());
      var assicura = function (lista) {
        return lista.some(function (c) { return c.name === 'Giroconti'; }) ? lista : lista.concat([{ id: uid(), name: 'Giroconti', color: '#6B6862', icon: '', neutral: true }]);
      };
      update({
        expenseCategories: assicura(state.expenseCategories), incomeCategories: assicura(state.incomeCategories),
        transactions: state.transactions.concat([
          { id: uid(), category: 'Giroconti', amount: round2(amt), type: 'uscita', date: oggi, note: 'Giroconto verso ' + a2.name, accountId: da.id },
          { id: uid(), category: 'Giroconti', amount: round2(amt), type: 'entrata', date: oggi, note: 'Giroconto da ' + da.name, accountId: a2.id }
        ]),
        showTransfer: false, transferFrom: '', transferTo: '', transferAmount: ''
      });
    },

    addDebt: function () {
      if (!state.newDebtPerson || state.newDebtAmount === '') return;
      update({
        debts: state.debts.concat([{ id: uid(), person: state.newDebtPerson, amount: numVal(state.newDebtAmount) || 0, kind: state.newDebtKind, due: state.newDebtDue, excludeFromTotal: !!state.newDebtExclude }]),
        newDebtPerson: '', newDebtAmount: '', newDebtKind: 'devo', newDebtDue: '', newDebtExclude: false, showAddDebt: false
      });
    },
    removeDebt: function (id) { update({ debts: state.debts.filter(function (d) { return d.id !== id; }), editingDebtId: null }); },
    startEditDebt: function (id) {
      var d = state.debts.find(function (x) { return x.id === id; });
      if (!d) return;
      update({ editingDebtId: id, showAddDebt: false, newDebtPerson: d.person, newDebtAmount: perCasella(d.amount), newDebtKind: d.kind, newDebtDue: d.due || '', newDebtExclude: !!d.excludeFromTotal });
    },
    saveEditDebt: function (id) {
      if (!state.newDebtPerson || state.newDebtAmount === '') return;
      update({
        debts: state.debts.map(function (d) {
          return d.id === id ? Object.assign({}, d, { person: state.newDebtPerson, amount: numVal(state.newDebtAmount) || 0, kind: state.newDebtKind, due: state.newDebtDue, excludeFromTotal: !!state.newDebtExclude }) : d;
        }),
        newDebtPerson: '', newDebtAmount: '', newDebtKind: 'devo', newDebtDue: '', newDebtExclude: false, editingDebtId: null
      });
    },
    toggleExcludeDebt: function (id) {
      update({ debts: state.debts.map(function (d) { return d.id === id ? Object.assign({}, d, { excludeFromTotal: !d.excludeFromTotal }) : d; }) });
    },

    addPayment: function () {
      if (!state.newPaymentLabel || state.newPaymentAmount === '' || !state.newPaymentDate) return;
      update({
        upcoming: state.upcoming.concat([{
          id: uid(), label: state.newPaymentLabel, amount: numVal(state.newPaymentAmount) || 0, date: state.newPaymentDate,
          category: state.newPaymentCategory, recurrence: state.newPaymentRecurrence,
          accountId: state.newPaymentAccountId ? Number(state.newPaymentAccountId) : null,
          time: state.newPaymentTime, endDate: state.newPaymentEndDate,
          customValue: state.newPaymentCustomValue, customUnit: state.newPaymentCustomUnit
        }]),
        newPaymentLabel: '', newPaymentAmount: '', newPaymentDate: '', newPaymentCategory: '', newPaymentRecurrence: 'none',
        newPaymentAccountId: '', newPaymentTime: '', newPaymentEndDate: '', newPaymentCustomValue: '1', newPaymentCustomUnit: 'months',
        showAddPayment: false
      });
    },
    removeUpcoming: function (id) { update({ upcoming: state.upcoming.filter(function (u) { return u.id !== id; }), editingUpcomingId: null }); },
    startEditUpcoming: function (id) {
      var u = state.upcoming.find(function (x) { return x.id === id; });
      if (!u) return;
      update({
        editingUpcomingId: id, editPaymentLabel: u.label, editPaymentAmount: perCasella(u.amount), editPaymentDate: u.date,
        editPaymentCategory: u.category || '', editPaymentRecurrence: u.recurrence || 'none',
        editPaymentAccountId: u.accountId ? String(u.accountId) : '', editPaymentTime: u.time || '', editPaymentEndDate: u.endDate || '',
        editPaymentCustomValue: u.customValue || '1', editPaymentCustomUnit: u.customUnit || 'months'
      });
    },
    cancelEditUpcoming: function () { update({ editingUpcomingId: null }); },
    saveEditUpcoming: function (id) {
      if (!state.editPaymentLabel || state.editPaymentAmount === '' || !state.editPaymentDate) return;
      var upcoming = state.upcoming.map(function (u) {
        if (u.id !== id) return u;
        return Object.assign({}, u, {
          label: state.editPaymentLabel, amount: numVal(state.editPaymentAmount) || 0, date: state.editPaymentDate,
          category: state.editPaymentCategory, recurrence: state.editPaymentRecurrence,
          accountId: state.editPaymentAccountId ? Number(state.editPaymentAccountId) : null,
          time: state.editPaymentTime, endDate: state.editPaymentEndDate,
          customValue: state.editPaymentCustomValue, customUnit: state.editPaymentCustomUnit
        });
      });
      update({ upcoming: upcoming, editingUpcomingId: null });
    },
    pickPaymentCategory: function (name, modo) { var k = modo === 'edit' ? 'editPaymentCategory' : 'newPaymentCategory', p = {}; p[k] = state[k] === name ? '' : name; update(p); },

    addHolding: function () {
      if (!state.newHoldingName || state.newHoldingValue === '') return;
      var pid = parseFloat(state.newHoldingPortfolioId) || (state.portfolios[0] && state.portfolios[0].id) || 1;
      update({
        portfolio: state.portfolio.concat([{
          id: uid(), name: state.newHoldingName, value: numVal(state.newHoldingValue) || 0, changePct: numVal(state.newHoldingChange) || 0, portfolioId: pid,
          ticker: state.newHoldingTicker.trim().toUpperCase(), quantity: state.newHoldingQty === '' ? null : (numVal(state.newHoldingQty) || 0), assetType: state.newHoldingAssetType,
          invested: state.newHoldingInvested === '' ? null : (numVal(state.newHoldingInvested) || 0)
        }]),
        newHoldingName: '', newHoldingValue: '', newHoldingChange: '', newHoldingTicker: '', newHoldingQty: '', newHoldingAssetType: 'stock', newHoldingInvested: '', showAddHolding: false
      });
    },
    removeHolding: function (id) { update({ portfolio: state.portfolio.filter(function (h) { return h.id !== id; }), editingHoldingId: null }); },
    startEditHolding: function (id) {
      var h = state.portfolio.find(function (x) { return x.id === id; });
      if (!h) return;
      update({
        editingHoldingId: id, editHoldingName: h.name, editHoldingValue: perCasella(h.value), editHoldingChange: String(h.changePct).replace('.', ','),
        editHoldingTicker: h.ticker || '', editHoldingQty: h.quantity != null ? String(h.quantity).replace('.', ',') : '', editHoldingAssetType: h.assetType || 'stock',
        editHoldingInvested: h.invested != null ? String(h.invested).replace('.', ',') : ''
      });
    },
    cancelEditHolding: function () { update({ editingHoldingId: null }); },
    saveEditHolding: function (id) {
      var name = state.editHoldingName.trim();
      if (!name) return;
      update({
        portfolio: state.portfolio.map(function (h) {
          return h.id === id ? Object.assign({}, h, {
            name: name, value: numVal(state.editHoldingValue) || 0, changePct: numVal(state.editHoldingChange) || 0,
            ticker: state.editHoldingTicker.trim().toUpperCase(), quantity: state.editHoldingQty === '' ? null : (numVal(state.editHoldingQty) || 0), assetType: state.editHoldingAssetType,
            invested: state.editHoldingInvested === '' ? null : (numVal(state.editHoldingInvested) || 0)
          }) : h;
        }),
        editingHoldingId: null, editHoldingName: '', editHoldingValue: '', editHoldingChange: '', editHoldingTicker: '', editHoldingQty: '', editHoldingAssetType: 'stock', editHoldingInvested: ''
      });
    },
    toggleAddPortfolio: function () { update({ showAddPortfolio: !state.showAddPortfolio }); },
    addPortfolio: function () {
      var name = state.newPortfolioName.trim();
      if (!name) return;
      var id = uid();
      update({ portfolios: state.portfolios.concat([{ id: id, name: name }]), newPortfolioName: '', showAddPortfolio: false, newHoldingPortfolioId: String(id) });
    },
    removePortfolio: function (id) {
      if (state.portfolios.length <= 1) return;
      update({
        portfolios: state.portfolios.filter(function (p) { return p.id !== id; }),
        portfolio: state.portfolio.filter(function (h) { return h.portfolioId !== id; })
      });
    },


    togglePriceSettings: function () { update({ showPriceSettings: !state.showPriceSettings, priceKeyInput: state.twelveDataApiKey, avKeyInput: state.alphaVantageApiKey }); },
    savePriceKey: function () { update({ twelveDataApiKey: state.priceKeyInput.trim(), alphaVantageApiKey: state.avKeyInput.trim(), showPriceSettings: false }); },

    handleHoldingsImportFile: function (file) {
      if (!file) return;
      update({ importHoldingsBusy: true, importHoldingsError: '', importHoldingsSuccess: '', importHoldingsRows: [] });
      file.text().then(function (text) {
        var rows = parseCSV(text);
        if (!rows.length) throw new Error('File vuoto.');
        var header = rows[0].map(function (h) { return h.toLowerCase().trim(); });
        var idx = {
          portfolio: header.indexOf('portafoglio'), name: header.indexOf('nome'), ticker: header.indexOf('ticker'),
          type: header.indexOf('tipo'), qty: header.indexOf('quantita') > -1 ? header.indexOf('quantita') : header.indexOf('quantità'),
          value: header.indexOf('valore'), change: header.indexOf('variazione'),
          invested: header.indexOf('investito') > -1 ? header.indexOf('investito') : header.indexOf('carico')
        };
        if (idx.name === -1 || idx.value === -1) throw new Error('Il file deve avere almeno le colonne "Nome" e "Valore".');
        var items = rows.slice(1).filter(function (r) { return r.length > 1 && r[idx.name]; }).map(function (r) {
          var typeRaw = idx.type > -1 ? r[idx.type].toLowerCase().trim() : 'stock';
          return {
            portfolioName: idx.portfolio > -1 && r[idx.portfolio] ? r[idx.portfolio].trim() : 'Portafoglio importato',
            name: r[idx.name].trim(),
            ticker: idx.ticker > -1 ? r[idx.ticker].trim().toUpperCase() : '',
            assetType: /crypto/.test(typeRaw) ? 'crypto' : 'stock',
            qty: idx.qty > -1 ? r[idx.qty].trim() : '',
            value: idx.value > -1 ? r[idx.value].trim() : '0',
            change: idx.change > -1 ? r[idx.change].trim() : '0',
            invested: idx.invested > -1 && r[idx.invested] ? r[idx.invested].trim() : '',
            include: true
          };
        });
        if (!items.length) throw new Error('Nessuna riga valida trovata.');
        update({ importHoldingsBusy: false, importHoldingsRows: items });
      }).catch(function (err) {
        update({ importHoldingsBusy: false, importHoldingsError: err.message || 'Errore nella lettura del file.' });
      });
    },
    setImportHoldingField: function (idx, field, value) {
      var rows = state.importHoldingsRows.slice();
      if (!rows[idx]) return;
      rows[idx] = Object.assign({}, rows[idx], (function () { var o = {}; o[field] = value; return o; })());
      state.importHoldingsRows = rows;
      save();
      renderPreserveFocus();
    },
    toggleImportHoldingRow: function (idx) {
      var rows = state.importHoldingsRows.slice();
      if (!rows[idx]) return;
      rows[idx] = Object.assign({}, rows[idx], { include: !rows[idx].include });
      update({ importHoldingsRows: rows });
    },
    removeImportHoldingRow: function (idx) {
      update({ importHoldingsRows: state.importHoldingsRows.filter(function (_, i) { return i !== idx; }) });
    },
    confirmImportHoldings: function () {
      var included = state.importHoldingsRows.filter(function (r) { return r.include; });
      if (!included.length) { update({ importHoldingsRows: [] }); return; }

      var portfolios = state.portfolios.slice();
      var portfolioIdByName = {};
      portfolios.forEach(function (p) { portfolioIdByName[p.name.toLowerCase()] = p.id; });
      function resolvePortfolio(name) {
        var key = name.toLowerCase();
        if (portfolioIdByName[key]) return portfolioIdByName[key];
        var p = { id: uid(), name: name };
        portfolios.push(p);
        portfolioIdByName[key] = p.id;
        return p.id;
      }

      var newHoldings = included.map(function (r) {
        return {
          id: uid(), name: r.name, value: numVal(r.value) || 0, changePct: numVal(r.change) || 0,
          portfolioId: resolvePortfolio(r.portfolioName), ticker: r.ticker, assetType: r.assetType,
          quantity: r.qty === '' ? null : (numVal(r.qty) || 0),
          invested: !r.invested ? null : (numVal(r.invested) || 0)
        };
      });

      update({
        portfolios: portfolios, portfolio: state.portfolio.concat(newHoldings),
        showImportHoldings: true, importHoldingsRows: [], importHoldingsError: '',
        importHoldingsSuccess: newHoldings.length + ' posizioni aggiunte.'
      });
    },

    refreshPrices: function () {
      var trackable = state.portfolio.filter(function (h) { return h.ticker && h.quantity != null && h.assetType; });
      if (!trackable.length) {
        update({ priceRefreshStatus: 'Nessuna posizione con ticker e quantità impostati. Modifica una posizione per aggiungerli.' });
        return;
      }
      update({ priceRefreshBusy: true, priceRefreshStatus: '' });

      var isEuSuffix = function (t) { return /\.[A-Z]{2,4}$/.test(t); };
      var cryptoHoldings = trackable.filter(function (h) { return h.assetType === 'crypto'; });
      var avHoldings = trackable.filter(function (h) { return h.assetType === 'stock' && isEuSuffix(h.ticker); });
      var tdHoldings = trackable.filter(function (h) { return h.assetType === 'stock' && !isEuSuffix(h.ticker); });
      var notes = [];
      var failed = [];

      var cryptoPromise = Promise.resolve({});
      if (cryptoHoldings.length) {
        var ids = [];
        var idSeen = {};
        cryptoHoldings.forEach(function (h) {
          var id = CRYPTO_ID_MAP[h.ticker.toLowerCase()] || h.ticker.toLowerCase();
          if (!idSeen[id]) { idSeen[id] = true; ids.push(id); }
        });
        cryptoPromise = fetch('https://api.coingecko.com/api/v3/simple/price?ids=' + encodeURIComponent(ids.join(',')) + '&vs_currencies=eur&include_24hr_change=true')
          .then(function (r) { if (!r.ok) throw new Error('CoinGecko: ' + r.status); return r.json(); })
          .then(function (data) {
            var byId = {};
            cryptoHoldings.forEach(function (h) {
              var id = CRYPTO_ID_MAP[h.ticker.toLowerCase()] || h.ticker.toLowerCase();
              if (data[id]) byId[h.id] = { price: data[id].eur, changePct: data[id].eur_24h_change };
              else failed.push(h.ticker);
            });
            return byId;
          }).catch(function () { notes.push('CoinGecko non raggiungibile.'); return {}; });
      }

      // Twelve Data: azioni/ETF USA (piano gratuito), con conversione in euro
      var tdPromise = Promise.resolve({});
      if (tdHoldings.length) {
        if (!state.twelveDataApiKey) {
          notes.push('Per ' + tdHoldings.map(function (h) { return h.ticker; }).join(', ') + ' serve la chiave Twelve Data (o usa un ticker europeo, es. VWCE.DEX).');
        } else {
          var key = state.twelveDataApiKey;
          var symbols = [];
          var symSeen = {};
          tdHoldings.forEach(function (h) { if (!symSeen[h.ticker]) { symSeen[h.ticker] = true; symbols.push(h.ticker); } });
          tdPromise = fetch('https://api.twelvedata.com/quote?symbol=' + encodeURIComponent(symbols.join(',')) + '&apikey=' + encodeURIComponent(key))
            .then(function (r) { return r.json(); })
            .then(function (data) {
              var quotes = {};
              symbols.forEach(function (sym) {
                var q = symbols.length > 1 ? data[sym] : data;
                if (q && q.close && !q.code) quotes[sym] = { price: parseFloat(q.close), changePct: parseFloat(q.percent_change), currency: (q.currency || 'USD').toUpperCase() };
              });
              var currencies = {};
              Object.keys(quotes).forEach(function (sym) { if (quotes[sym].currency !== 'EUR') currencies[quotes[sym].currency] = true; });
              var fxList = Object.keys(currencies);
              return Promise.all(fxList.map(function (cur) {
                return fetch('https://api.twelvedata.com/exchange_rate?symbol=' + encodeURIComponent(cur + '/EUR') + '&apikey=' + encodeURIComponent(key))
                  .then(function (r) { return r.json(); })
                  .then(function (fx) { return [cur, fx && fx.rate ? parseFloat(fx.rate) : NaN]; })
                  .catch(function () { return [cur, NaN]; });
              })).then(function (pairs) {
                var rates = { EUR: 1 };
                pairs.forEach(function (p) { rates[p[0]] = p[1]; });
                var byId = {};
                tdHoldings.forEach(function (h) {
                  var q = quotes[h.ticker];
                  if (!q) { failed.push(h.ticker); return; }
                  var rate = rates[q.currency];
                  if (isNaN(rate)) { failed.push(h.ticker + ' (cambio ' + q.currency + ')'); return; }
                  byId[h.id] = { price: q.price * rate, changePct: q.changePct };
                });
                return byId;
              });
            }).catch(function () { notes.push('Twelve Data non raggiungibile.'); return {}; });
        }
      }

      // Alpha Vantage: ETF/azioni europee (es. VWCE.DEX). Una richiesta per ticker, in sequenza.
      var avPromise = Promise.resolve({});
      if (avHoldings.length) {
        if (!state.alphaVantageApiKey) {
          notes.push('Per ' + avHoldings.map(function (h) { return h.ticker; }).join(', ') + ' serve la chiave Alpha Vantage (Impostazioni prezzi).');
        } else {
          var avSymbols = [];
          var avSeen = {};
          avHoldings.forEach(function (h) { if (!avSeen[h.ticker]) { avSeen[h.ticker] = true; avSymbols.push(h.ticker); } });
          var avQuotes = {};
          var limited = false;
          var wait = function (ms) { return new Promise(function (res) { setTimeout(res, ms); }); };
          avPromise = avSymbols.reduce(function (chain, sym, i) {
            return chain.then(function () {
              if (limited) return null;
              return (i > 0 ? wait(1200) : Promise.resolve()).then(function () {
                return fetch('https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=' + encodeURIComponent(sym) + '&apikey=' + encodeURIComponent(state.alphaVantageApiKey));
              }).then(function (r) { return r.json(); }).then(function (data) {
                if (data && (data.Note || data.Information)) { limited = true; return; }
                var q = data && data['Global Quote'];
                var price = q ? parseFloat(q['05. price']) : NaN;
                if (!isNaN(price)) avQuotes[sym] = { price: price, changePct: parseFloat(String(q['10. change percent'] || '').replace('%', '')) };
              }).catch(function () {});
            });
          }, Promise.resolve()).then(function () {
            if (limited) notes.push('Alpha Vantage: limite di richieste raggiunto (25 al giorno sul piano gratuito). Riprova domani.');
            var byId = {};
            avHoldings.forEach(function (h) { if (avQuotes[h.ticker]) byId[h.id] = avQuotes[h.ticker]; else if (!limited) failed.push(h.ticker); });
            return byId;
          });
        }
      }

      Promise.all([cryptoPromise, tdPromise, avPromise]).then(function (results) {
        var all = Object.assign({}, results[0] || {}, results[1] || {}, results[2] || {});
        var updatedCount = 0;
        var today = isoFromDate(new Date());
        var portfolio = state.portfolio.map(function (h) {
          var r = all[h.id];
          if (!r || r.price == null || isNaN(r.price)) return h;
          updatedCount++;
          return Object.assign({}, h, { value: round2(r.price * h.quantity), changePct: isNaN(r.changePct) ? h.changePct : r.changePct, priceUpdatedAt: today });
        });
        var status = updatedCount + ' posizion' + (updatedCount === 1 ? 'e aggiornata' : 'i aggiornate') + ' su ' + trackable.length + '.';
        if (failed.length) status += ' Prezzo non trovato per: ' + failed.join(', ') + ' (controlla il ticker).';
        if (notes.length) status += ' ' + notes.join(' ');
        update({ portfolio: portfolio, priceRefreshBusy: false, priceRefreshStatus: status });
      });
    },

    vaiA: function (vista) {
      if (state.vista === vista) { window.scrollTo({ top: 0, behavior: ridotto() ? 'auto' : 'smooth' }); return; }
      posizioni[state.vista] = window.scrollY;
      state.pendingDelete = null;
      update({ vista: vista });
      window.scrollTo(0, posizioni[vista] || 0);
    },
    // Chiude il pannello aperto dal basso, qualunque sia. Quello che si era scritto resta fino al salvataggio.
    chiudiFoglio: function () {
      if (state.editingDebtId != null) Object.assign(state, { newDebtPerson: '', newDebtAmount: '', newDebtKind: 'devo', newDebtDue: '', newDebtExclude: false });
      update({ showSettings: false, showAddTx: false, editingTxId: null, showAddAccount: false, showTransfer: false, editingAccountId: null,
        showAddDebt: false, editingDebtId: null, showAddPayment: false, editingUpcomingId: null, showAddHolding: false, editingHoldingId: null,
        showAddPortfolio: false, showCreateCat: false, managingCategories: false, txErrore: '', pendingDelete: null });
    },
    pickTxType: function (tipo, modo) {
      if (modo === 'edit') App.setField('editTxType', tipo); else if (state.newTxType !== tipo) App.setField('newTxType', tipo);
    },
    pickTxDate: function (iso, modo) { var p = {}; p[modo === 'edit' ? 'editTxDate' : 'newTxDate'] = iso; update(p); },
    pickTxCategory: function (name, modo) { var p = { txErrore: '' }; p[modo === 'edit' ? 'editTxCategory' : 'newTxCategory'] = name; update(p); },
    addTx: function () {
      var errore = controllaTx(state.newTxAmount, state.newTxCategory, state.newTxDate);
      if (errore) { update({ txErrore: errore }); return; }
      var amt = numVal(state.newTxAmount);
      var accountId = state.newTxAccountId ? Number(state.newTxAccountId) : null;
      var accounts = accountId ? state.accounts.map(function (a) {
        return a.id === accountId ? Object.assign({}, a, { balance: a.balance + (state.newTxType === 'entrata' ? amt : -amt) }) : a;
      }) : state.accounts;
      update({
        transactions: state.transactions.concat([{ id: uid(), category: state.newTxCategory, amount: amt, type: state.newTxType, date: state.newTxDate, note: state.newTxNote, accountId: accountId }]),
        accounts: accounts,
        newTxCategory: '', newTxAmount: '', newTxType: 'uscita', newTxDate: '', newTxNote: '', newTxAccountId: '', showAddTx: false,
        txErrore: '', showCreateCat: false, managingCategories: false
      });
      var u = state.transactions[state.transactions.length - 1];
      avviso('Salvato: ' + u.category + ' ' + fmt(u.amount) + ', ' + giornoParlato(u.date).toLowerCase());
    },
    removeTx: function (id) {
      var tx = state.transactions.find(function (t) { return t.id === id; });
      var accounts = state.accounts;
      if (tx && tx.accountId) {
        accounts = state.accounts.map(function (a) {
          return a.id === tx.accountId ? Object.assign({}, a, { balance: a.balance - (tx.type === 'entrata' ? tx.amount : -tx.amount) }) : a;
        });
      }
      update({ transactions: state.transactions.filter(function (t) { return t.id !== id; }), accounts: accounts, editingTxId: null });
      avviso('Movimento eliminato');
    },
    startEditTx: function (id) {
      var t = state.transactions.find(function (x) { return x.id === id; });
      if (!t) return;
      update({
        txErrore: '', editingTxId: id, editTxCategory: t.category, editTxAmount: perCasella(t.amount), editTxType: t.type,
        editTxDate: t.date, editTxNote: t.note || '', editTxAccountId: t.accountId ? String(t.accountId) : ''
      });
    },
    cancelEditTx: function () { update({ editingTxId: null }); },
    saveEditTx: function (id) {
      var old = state.transactions.find(function (t) { return t.id === id; });
      if (!old) return;
      var errore = controllaTx(state.editTxAmount, state.editTxCategory, state.editTxDate);
      if (errore) { update({ txErrore: errore }); return; }
      var newAmt = numVal(state.editTxAmount);
      var newAccountId = state.editTxAccountId ? Number(state.editTxAccountId) : null;
      var newType = state.editTxType;

      var accounts = state.accounts.map(function (a) {
        var bal = a.balance;
        var touched = false;
        if (a.id === old.accountId) { bal -= (old.type === 'entrata' ? old.amount : -old.amount); touched = true; }
        if (a.id === newAccountId) { bal += (newType === 'entrata' ? newAmt : -newAmt); touched = true; }
        return touched ? Object.assign({}, a, { balance: bal }) : a;
      });

      var transactions = state.transactions.map(function (t) {
        return t.id === id ? Object.assign({}, t, { category: state.editTxCategory, amount: newAmt, type: newType, date: state.editTxDate, note: state.editTxNote, accountId: newAccountId, daControllare: false }) : t;
      });

      update({ transactions: transactions, accounts: accounts, editingTxId: null, txErrore: '', showCreateCat: false, managingCategories: false });
      avviso('Modifica salvata');
    },

    toggleCreateCat: function () {
      update({ showCreateCat: !state.showCreateCat, editingCatId: null, editingCatType: null, newCatName: '', newCatColor: CATEGORY_PALETTE[0], newCatIcon: '' });
    },
    pickCatColor: function (color) { update({ newCatColor: color }); },
    pickCatIcon: function (icon) { update({ newCatIcon: icon }); },
    toggleManageCategories: function () { update({ managingCategories: !state.managingCategories, showBudgets: false, showCreateCat: false, editingCatId: null }); },
    startEditCategory: function (id, type) {
      var key = type === 'income' ? 'incomeCategories' : 'expenseCategories';
      var cat = state[key].find(function (c) { return c.id == id; });
      if (!cat) return;
      update({ editingCatId: cat.id, editingCatType: type, newCatName: cat.name, newCatColor: cat.color, newCatIcon: cat.icon || '', showCreateCat: true });
    },
    deleteCategory: function (id, type) {
      var key = type === 'income' ? 'incomeCategories' : 'expenseCategories';
      var p = {}; p[key] = state[key].filter(function (c) { return c.id != id; });
      update(p);
    },
    toggleCategoryNeutral: function (id, type) {
      var key = type === 'income' ? 'incomeCategories' : 'expenseCategories';
      var p = {}; p[key] = state[key].map(function (c) { return c.id == id ? Object.assign({}, c, { neutral: !c.neutral }) : c; });
      update(p);
    },
    setCategoryBudget: function (id, raw) {
      var v = String(raw || '').trim() === '' ? 0 : numVal(raw);
      if (isNaN(v) || v < 0) v = 0;
      update({ expenseCategories: state.expenseCategories.map(function (c) { return c.id == id ? Object.assign({}, c, { budget: round2(v) }) : c; }) });
    },
    startMergeCategory: function (id, type) { update({ mergingCatId: id, mergingCatType: type, mergeTargetId: '' }); },
    cancelMergeCategory: function () { update({ mergingCatId: null, mergingCatType: null, mergeTargetId: '' }); },
    confirmMergeCategory: function () {
      if (!state.mergeTargetId || String(state.mergeTargetId) === String(state.mergingCatId)) return;
      var key = state.mergingCatType === 'income' ? 'incomeCategories' : 'expenseCategories';
      var list = state[key];
      var source = list.find(function (c) { return c.id == state.mergingCatId; });
      var target = list.find(function (c) { return c.id == state.mergeTargetId; });
      if (!source || !target) return;
      var transactions = state.transactions.map(function (t) { return t.category === source.name ? Object.assign({}, t, { category: target.name }) : t; });
      var upcoming = state.upcoming.map(function (u) { return u.category === source.name ? Object.assign({}, u, { category: target.name }) : u; });
      var partial = {}; partial[key] = list.filter(function (c) { return c.id !== source.id; });
      update(Object.assign(partial, { transactions: transactions, upcoming: upcoming, mergingCatId: null, mergingCatType: null, mergeTargetId: '' }));
    },
    saveCategory: function () {
      var name = state.newCatName.trim();
      if (!name) return;
      if (state.editingCatId != null) {
        var key = state.editingCatType === 'income' ? 'incomeCategories' : 'expenseCategories';
        var updated = state[key].map(function (c) { return c.id == state.editingCatId ? Object.assign({}, c, { name: name, color: state.newCatColor, icon: state.newCatIcon }) : c; });
        var p = {}; p[key] = updated;
        update(Object.assign(p, { newCatName: '', newCatColor: CATEGORY_PALETTE[0], newCatIcon: '', showCreateCat: false, editingCatId: null, editingCatType: null }));
        return;
      }
      var cat = { id: uid(), name: name, color: state.newCatColor, icon: state.newCatIcon };
      var isExpense = state.newTxType !== 'entrata';
      var partial = isExpense ? { expenseCategories: state.expenseCategories.concat([cat]) } : { incomeCategories: state.incomeCategories.concat([cat]) };
      update(Object.assign(partial, { newTxCategory: name, newCatName: '', newCatColor: CATEGORY_PALETTE[0], newCatIcon: '', showCreateCat: false }));
    },

    exportCSV: function () {
      try {
        var rows = [['Data', 'Categoria', 'Tipo', 'Importo', 'Nota', 'Conto', 'Fuori dai totali']];
        var isNeutral = neutralChecker(state);
        state.transactions.slice().sort(function (a, b) { return new Date(a.date) - new Date(b.date); }).forEach(function (t) {
          var acc = t.accountId ? state.accounts.find(function (a) { return a.id === t.accountId; }) : null;
          rows.push([t.date, t.category, t.type, String(t.amount).replace('.', ','), t.note || '', acc ? acc.name : '', isNeutral(t) ? 'si' : '']);
        });
        var csv = rows.map(function (r) { return r.map(function (cell) { return '"' + String(cell).replace(/"/g, '""') + '"'; }).join(';'); }).join('\r\n');
        var blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = 'movimenti.csv';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } catch (e) {}
    },
    printPage: function () { try { window.print(); } catch (e) {} },

    exportBackup: function () {
      try {
        var data = {};
        PERSIST_KEYS.forEach(function (k) { if (SECRET_KEYS.indexOf(k) === -1) data[k] = state[k]; });
        var nowIso = new Date().toISOString();
        data.lastBackupAt = nowIso;
        var payload = { app: 'le-mie-finanze', version: 2, exportedAt: nowIso, data: data };
        var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        var d = new Date();
        a.href = url; a.download = 'le-mie-finanze-backup-' + d.toISOString().slice(0, 10) + '.json';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        update({ lastBackupAt: nowIso });
      } catch (e) {}
    },
    handleBackupFile: function (file) {
      if (!file) return;
      update({ backupError: '', backupPreview: null });
      file.text().then(function (text) {
        var parsed;
        try { parsed = JSON.parse(text); } catch (e) { throw new Error('Il file non è un JSON valido.'); }
        if (!parsed || !parsed.data || !Array.isArray(parsed.data.accounts) || !Array.isArray(parsed.data.transactions)) {
          throw new Error('Questo file non sembra un backup di Le Mie Finanze.');
        }
        update({
          backupPreview: {
            data: parsed.data,
            exportedAt: parsed.exportedAt || null,
            summary: parsed.data.accounts.length + ' conti, ' + parsed.data.transactions.length + ' movimenti, ' + (parsed.data.portfolio || []).length + ' posizioni'
          }
        });
      }).catch(function (err) {
        update({ backupError: err.message || 'Errore nella lettura del file.' });
      });
    },
    cancelRestoreBackup: function () { update({ backupPreview: null, backupError: '' }); },
    confirmRestoreBackup: function () {
      if (!state.backupPreview) return;
      var data = state.backupPreview.data;
      var keepSecrets = {};
      SECRET_KEYS.forEach(function (k) { keepSecrets[k] = state[k]; });
      var fresh = defaultState();
      Object.keys(state).forEach(function (k) { delete state[k]; });
      Object.assign(state, fresh);
      PERSIST_KEYS.forEach(function (k) { if (data[k] !== undefined) state[k] = data[k]; });
      if (data.dataVersion === undefined) state.dataVersion = 1;
      // le chiavi API del telefono restano quelle attuali, a meno che il backup (vecchio formato) ne contenga una
      SECRET_KEYS.forEach(function (k) { if (!state[k]) state[k] = keepSecrets[k] || ''; });
      migrate();
      state.backupPreview = null;
      save();
      render();
    },

    toggleResetConfirm: function () { update({ showResetConfirm: !state.showResetConfirm, resetCodeInput: '', resetError: '' }); },
    closeSettings: function () { App.chiudiFoglio(); },
    pickTheme: function (pref) {
      pref = (pref === 'auto' || THEMES.some(function (t) { return t.id === pref; })) ? pref : 'auto';
      setThemePref(pref);
      update({ themePref: pref });
    },
    confirmReset: function () {
      if (state.resetCodeInput !== RESET_CODE) {
        state.resetError = 'Codice errato.';
        renderPreserveFocus();
        return;
      }
      var fresh = defaultState();
      Object.keys(state).forEach(function (k) { delete state[k]; });
      Object.assign(state, fresh);
      save();
      render();
    },

    handleImportFile: function (fileList) {
      var files = Array.prototype.slice.call(fileList || []);
      if (!files.length) return;
      update({ importBusy: true, importError: '', importSuccess: '', importRows: [] });
      var categories = { expenseCategories: state.expenseCategories, incomeCategories: state.incomeCategories };
      var accountsSnapshot = state.accounts;
      var unsupported = [];
      var readers = files.map(function (file) {
        var name = file.name.toLowerCase();
        if (/\.csv$/.test(name)) return readCSVFile(file);
        if (/\.xlsx$|\.xls$/.test(name)) return readXLSXFile(file);
        if (/\.pdf$/.test(name)) return readPDFFile(file);
        unsupported.push(file.name);
        return Promise.resolve([]);
      });

      Promise.all(readers).then(function (results) {
        var sheetsResult = [];
        results.forEach(function (sheets) { sheetsResult = sheetsResult.concat(sheets); });
        var items = buildImportItemsFromSheets(sheetsResult, categories, accountsSnapshot);
        if (!items.length) {
          var msg = 'Non ho trovato movimenti riconoscibili in questi file. Controlla il formato oppure inseriscili a mano.';
          if (unsupported.length) msg = 'Formato non supportato: ' + unsupported.join(', ') + '. Usa CSV, Excel (.xlsx) o PDF.';
          update({ importBusy: false, importError: msg });
          return;
        }
        markImportDuplicates(items, state.transactions, state.transferLog);
        update({ importBusy: false, importRows: items });
      }).catch(function (err) {
        update({ importBusy: false, importError: 'Errore durante la lettura del file: ' + (err && err.message ? err.message : err) });
      });
    },
    setImportField: function (idx, field, value) {
      var rows = state.importRows.slice();
      if (!rows[idx]) return;
      var updated = Object.assign({}, rows[idx]);
      updated[field] = value;
      if (field === 'type') {
        var list = value === 'entrata' ? state.incomeCategories : state.expenseCategories;
        var stillValid = list.some(function (c) { return c.name === updated.category; });
        if (!stillValid) updated.category = guessCategory(updated.note, list);
      }
      rows[idx] = updated;
      state.importRows = rows;
      save();
      renderPreserveFocus();
    },
    toggleImportRow: function (idx) {
      var rows = state.importRows.slice();
      if (!rows[idx]) return;
      rows[idx] = Object.assign({}, rows[idx], { include: !rows[idx].include });
      update({ importRows: rows });
    },
    removeImportRow: function (idx) {
      update({ importRows: state.importRows.filter(function (_, i) { return i !== idx; }) });
    },
    confirmImport: function () {
      var included = state.importRows.filter(function (r) { return r.include; });
      if (!included.length) { update({ importRows: [] }); return; }

      var accounts = state.accounts.slice();
      var newAccountIdByChoice = {};
      function resolveAccount(choice) {
        if (!choice) return null;
        if (choice.indexOf('new:') === 0) {
          if (newAccountIdByChoice[choice]) return newAccountIdByChoice[choice];
          var acc = { id: uid(), name: choice.slice(4), bank: '', balance: 0, excludeFromTotal: false };
          accounts.push(acc);
          newAccountIdByChoice[choice] = acc.id;
          return acc.id;
        }
        var found = accounts.find(function (a) { return String(a.id) === choice; });
        return found ? found.id : null;
      }

      var expenseCategories = state.expenseCategories.slice();
      var incomeCategories = state.incomeCategories.slice();
      function resolveCategory(name, type) {
        var list = type === 'entrata' ? incomeCategories : expenseCategories;
        var found = list.find(function (c) { return c.name.toLowerCase() === name.toLowerCase(); });
        if (found) return found.name;
        var cat = { id: uid(), name: name, color: CATEGORY_PALETTE[list.length % CATEGORY_PALETTE.length], icon: '' };
        if (isNeutralDefaultName(name, type)) cat.neutral = true;
        list.push(cat);
        return cat.name;
      }

      var newTx = [];
      var balanceDelta = {};
      var skippedTransfers = 0;
      var appliedTransfers = 0;
      var transferLog = (state.transferLog || []).slice();

      included.forEach(function (r) {
        if (r.kind === 'transfer') {
          var fromId = resolveAccount(r.fromAccountChoice);
          var toId = resolveAccount(r.toAccountChoice);
          var tamt = numVal(r.amount) || 0;
          if (!fromId || !toId || fromId === toId || tamt <= 0) { skippedTransfers++; return; }
          balanceDelta[fromId] = (balanceDelta[fromId] || 0) - tamt;
          balanceDelta[toId] = (balanceDelta[toId] || 0) + tamt;
          transferLog.push(transferKey(r));
          appliedTransfers++;
          return;
        }
        var accountId = resolveAccount(r.accountChoice);
        var amt = numVal(r.amount) || 0;
        var categoryName = resolveCategory(r.category || 'Altro', r.type);
        newTx.push({ id: uid(), category: categoryName, amount: amt, type: r.type, date: r.date, note: r.note, accountId: accountId });
        if (accountId) balanceDelta[accountId] = (balanceDelta[accountId] || 0) + (r.type === 'entrata' ? amt : -amt);
      });

      accounts = accounts.map(function (a) {
        return balanceDelta[a.id] ? Object.assign({}, a, { balance: a.balance + balanceDelta[a.id] }) : a;
      });

      var summary = newTx.length + ' movimenti importati';
      if (appliedTransfers > 0) summary += ', ' + appliedTransfers + ' giroconti applicati';
      if (skippedTransfers > 0) summary += ' (' + skippedTransfers + ' giroconti saltati per conto mancante)';
      var skippedDup = state.importRows.filter(function (r) { return r.dup && !r.include; }).length;
      if (skippedDup > 0) summary += '. ' + skippedDup + ' doppioni non importati';

      update({
        transferLog: transferLog.slice(-2000),
        accounts: accounts,
        expenseCategories: expenseCategories,
        incomeCategories: incomeCategories,
        transactions: state.transactions.concat(newTx),
        showImport: true, importRows: [], importError: '', importSuccess: summary
      });
    }
  };
  window.App = App;

  // ---------- render ----------
  // Restituisce una funzione che dice se un movimento è "neutro" (giroconto, compravendita titoli).
  function neutralChecker(s) {
    var set = {};
    s.expenseCategories.forEach(function (c) { if (c.neutral) set['uscita|' + c.name] = true; });
    s.incomeCategories.forEach(function (c) { if (c.neutral) set['entrata|' + c.name] = true; });
    return function (t) { return !!set[t.type + '|' + t.category]; };
  }
  function sumAmount(list) { return list.reduce(function (sum, t) { return sum + Number(t.amount || 0); }, 0); }

  // ---------- movimento (v4.0) ----------
  // Due strumenti: una molla scritta qui per tutto ciò che si trascina col dito (pannelli e periodi), perché può essere
  // presa e invertita a metà; Anime.js v5 (librerie/, licenza MIT) per numeri, barre, linee ed elenchi.
  // Se la libreria manca, o il telefono chiede "riduci movimento", l'app funziona uguale, solo ferma.
  function ridotto() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  var posizioni = {};        // a che punto era lo scorrimento di ogni sezione
  var occupatoFinoA = 0;     // fino a quando sta girando un'animazione d'ingresso

  // smorz 1 = nessun rimbalzo; risposta = secondi per arrivare. v = velocità di partenza in px/s, quella del dito.
  function molla(o) {
    var x = o.da, v = o.v || 0, fermo = false, ultimo = null;
    if (ridotto()) { o.passo(o.a); if (o.fine) o.fine(); return function () { return 0; }; }
    var w = 2 * Math.PI / (o.risposta || 0.35), k = w * w, c = 2 * (o.smorz || 1) * w;
    function giro(t) {
      if (fermo) return;
      var dt = ultimo === null ? 1 / 60 : Math.min(0.05, (t - ultimo) / 1000); ultimo = t;
      for (var n = Math.ceil(dt * 240), h = dt / n; n > 0; n--) { v += (-k * (x - o.a) - c * v) * h; x += v * h; }
      if (Math.abs(x - o.a) < 0.4 && Math.abs(v) < 12) { fermo = true; o.passo(o.a); if (o.fine) o.fine(); return; }
      o.passo(x);
      requestAnimationFrame(giro);
    }
    requestAnimationFrame(giro);
    return function () { fermo = true; return v; }; // ferma e dice a che velocità andava
  }
  function elastico(oltre, misura) { return oltre * misura * 0.55 / (misura + 0.55 * Math.abs(oltre)); }
  function proietta(v) { return v / 1000 * 0.998 / 0.002; } // dove si fermerebbe un lancio a questa velocità
  function velocita(storia, adesso) { // px al secondo negli ultimi 100 ms; zero se il dito si era già fermato
    var b = storia[storia.length - 1], a = b;
    if (adesso - b.t > 80) return 0;
    for (var i = storia.length - 1; i >= 0 && b.t - storia[i].t <= 100; i--) a = storia[i];
    return b.t > a.t ? (b.p - a.p) / (b.t - a.t) * 1000 : 0;
  }

  // --- pannello dal basso (comportamento ispirato a Smooth Drawer di Kokonut UI) ---
  var foglio = { id: null, y: 0, stop: null };
  function posaFoglio(y, velo) {
    foglio.y = y;
    velo = velo || document.querySelector('#app .foglio-velo');
    if (!velo) return;
    var f = velo.firstElementChild, h = f.offsetHeight || 1;
    f.style.transform = Math.abs(y) < 0.5 ? '' : 'translate3d(0,' + y.toFixed(1) + 'px,0)';
    velo.style.setProperty('--velo', Math.max(0, Math.min(1, 1 - y / h)).toFixed(3));
  }
  function fermaFoglio() { var v = foglio.stop ? foglio.stop() : 0; foglio.stop = null; return v; }
  function dopoFoglio(vecchio, idPrima, scroll) {
    var velo = document.querySelector('#app .foglio-velo'), id = velo ? velo.dataset.foglio : null;
    document.documentElement.classList.toggle('con-foglio', !!velo);
    if (id === idPrima) {
      if (velo) { velo.querySelector('.foglio-corpo').scrollTop = scroll; posaFoglio(foglio.y, velo); }
      return;
    }
    var v = fermaFoglio(), yPrima = foglio.y;
    if (vecchio && !ridotto()) { // quello che si chiude scende per la strada da cui era salito
      vecchio.classList.add('uscente'); vecchio.inert = true; vecchio.setAttribute('aria-hidden', 'true');
      Array.prototype.forEach.call(vecchio.querySelectorAll('[data-field],[data-action]'), function (n) { n.removeAttribute('data-field'); n.removeAttribute('data-action'); });
      document.body.appendChild(vecchio);
      var f = vecchio.firstElementChild, h = f.offsetHeight;
      molla({ da: yPrima, a: h, v: Math.max(0, v || foglio.lancio || 0), risposta: 0.32, passo: function (y) { f.style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0)'; vecchio.style.setProperty('--velo', Math.max(0, 1 - y / h).toFixed(3)); }, fine: function () { vecchio.remove(); } });
    }
    foglio.lancio = 0; foglio.id = id;
    if (!velo) { foglio.y = 0; return; }
    var alto = velo.firstElementChild.offsetHeight;
    if (!ridotto()) { posaFoglio(alto, velo); foglio.stop = molla({ da: alto, a: 0, risposta: 0.36, passo: posaFoglio, fine: function () { foglio.stop = null; } }); }
    else posaFoglio(0, velo);
    // si parte scrivendo l'importo
    if (id === 'tx' || id === 'giroconto' || id === 'nuovo-conto' || id === 'debito' || id === 'pagamento') {
      var primo = velo.querySelector('.importone input'); if (primo) primo.focus({ preventScroll: true });
    }
  }
  function ascoltaFoglio() {
    var presa = null;
    document.addEventListener('pointerdown', function (e) {
      var p = e.target.closest && e.target.closest('#app .foglio-presa');
      if (!p || e.target.closest('button') || e.button > 0) return;
      fermaFoglio();
      presa = { id: e.pointerId, da: e.clientY - foglio.y, storia: [{ p: e.clientY, t: e.timeStamp }] };
      try { p.setPointerCapture(e.pointerId); } catch (x) {}
    });
    document.addEventListener('pointermove', function (e) {
      if (!presa || e.pointerId !== presa.id) return;
      presa.storia.push({ p: e.clientY, t: e.timeStamp }); if (presa.storia.length > 12) presa.storia.shift();
      var y = e.clientY - presa.da;
      posaFoglio(y < 0 ? elastico(y, 300) : y);
    });
    var lascia = function (e) {
      if (!presa || e.pointerId !== presa.id) return;
      var v = e.type === 'pointercancel' ? 0 : velocita(presa.storia, e.timeStamp); presa = null;
      var velo = document.querySelector('#app .foglio-velo'); if (!velo) return;
      if (foglio.y + proietta(v) > velo.firstElementChild.offsetHeight * 0.5) { foglio.lancio = v; App.chiudiFoglio(); return; }
      foglio.stop = molla({ da: foglio.y, a: 0, v: v, smorz: Math.abs(v) > 200 ? 0.8 : 1, risposta: 0.3, passo: posaFoglio, fine: function () { foglio.stop = null; } });
    };
    document.addEventListener('pointerup', lascia);
    document.addEventListener('pointercancel', lascia);
  }

  // --- periodi: il contenuto segue il dito, poi quello nuovo entra dal lato giusto (ispirato a Swipe Tabs di Kokonut UI) ---
  // Verso sinistra = periodo precedente (ieri, settimana scorsa...), verso destra = successivo.
  var striscia = { x: 0, stop: null, copia: null, passoCopia: 0 };
  function posaStriscia(x) {
    striscia.x = x;
    var el = document.querySelector('.striscia-corpo:not(.copia)'); if (!el) return;
    var t = Math.abs(x) < 0.5 ? '' : 'translate3d(' + x.toFixed(1) + 'px,0,0)';
    el.style.transform = t;
    if (striscia.copia) striscia.copia.style.transform = 'translate3d(' + (x + striscia.passoCopia).toFixed(1) + 'px,0,0)';
  }
  function fermaStriscia() {
    var v = striscia.stop ? striscia.stop() : 0; striscia.stop = null;
    if (striscia.copia) { striscia.copia.remove(); striscia.copia = null; }
    return v;
  }
  function cambiaPeriodo(delta, v) {
    var next = Math.min(0, (state.periodOffset || 0) + delta);
    if (state.period === 'custom' || next === (state.periodOffset || 0)) { tornaStriscia(v); return; }
    var prima = document.querySelector('.striscia-corpo:not(.copia)'), xPrima = striscia.x;
    fermaStriscia();
    silenzioNumeri = true;
    App.shiftPeriod(delta);
    silenzioNumeri = false;
    var box = document.querySelector('.striscia');
    if (!box || !prima || ridotto() || state.vista !== 'movimenti') { posaStriscia(0); return; }
    var W = box.offsetWidth + 24;
    prima.classList.add('copia'); prima.setAttribute('aria-hidden', 'true'); prima.inert = true;
    Array.prototype.forEach.call(prima.querySelectorAll('[data-action],[data-num]'), function (n) { n.removeAttribute('data-action'); n.removeAttribute('data-num'); });
    box.appendChild(prima);
    striscia.copia = prima; striscia.passoCopia = delta < 0 ? -W : W;
    var da = xPrima - striscia.passoCopia;
    posaStriscia(da);
    striscia.stop = molla({ da: da, a: 0, v: v || 0, risposta: 0.36, passo: posaStriscia, fine: function () { fermaStriscia(); posaStriscia(0); } });
  }
  function tornaStriscia(v) {
    if (!striscia.x) return;
    striscia.stop = molla({ da: striscia.x, a: 0, v: v || 0, risposta: 0.3, passo: posaStriscia, fine: function () { striscia.stop = null; } });
  }
  function ascoltaStriscia() {
    var g = null;
    document.addEventListener('touchstart', function (e) {
      g = null;
      if (e.touches.length !== 1 || !e.target.closest || state.period === 'custom') return;
      if (!e.target.closest('[data-swipe="period"]') || e.target.closest('input, select, textarea, [data-noswipe]')) return;
      var t = e.touches[0];
      g = { x: t.clientX, y: t.clientY, da: 0, preso: false, storia: [{ p: t.clientX, t: e.timeStamp }] };
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!g) return;
      var t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
      if (!g.preso) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { g = null; return; } // sta scorrendo la pagina
        if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
        g.preso = true; fermaStriscia(); g.da = g.x + (dx < 0 ? -10 : 10) - striscia.x;
      }
      g.storia.push({ p: t.clientX, t: e.timeStamp }); if (g.storia.length > 12) g.storia.shift();
      var x = t.clientX - g.da;
      // oltre oggi non c'è niente: il contenuto resiste
      posaStriscia(x > 0 && !(state.periodOffset < 0) ? elastico(x, 160) : x);
    }, { passive: true });
    var fine = function (e) {
      if (!g) return;
      var preso = g.preso, v = e.type === 'touchcancel' ? 0 : velocita(g.storia, e.timeStamp); g = null;
      if (!preso) return;
      var arrivo = striscia.x + proietta(v) * 0.5, soglia = 90;
      if (e.type !== 'touchcancel' && Math.abs(arrivo) > soglia && (v === 0 || (v < 0) === (arrivo < 0))) cambiaPeriodo(arrivo < 0 ? -1 : 1, v);
      else tornaStriscia(v);
    };
    document.addEventListener('touchend', fine, { passive: true });
    document.addEventListener('touchcancel', fine, { passive: true });
  }

  // --- numeri che scorrono dal valore vecchio al nuovo ("Numeri che contano" del catalogo) ---
  var numeri = {}, silenzioNumeri = false;
  function animaNumeri() {
    var A = window.anime, fermo = !A || ridotto() || silenzioNumeri;
    Array.prototype.forEach.call(document.querySelectorAll('[data-num]'), function (el) {
      var k = el.dataset.num, val = Number(el.dataset.val), n = numeri[k];
      if (!n) { numeri[k] = n = { v: val, a: val, anim: null }; if (k !== 'nw' || fermo || !val) return; n.v = 0; }
      else if (n.a === val && !n.anim) return;
      if (n.a === val && n.anim) { el.textContent = testoCifra(n.v, el.dataset.segno); return; }
      if (n.anim) { n.anim.pause(); n.anim = null; }
      n.a = val;
      if (fermo || !el.offsetParent) { n.v = val; return; }
      scorri(k, n);
    });
    function scorri(k, n) {
      var scrivi = function () { var e = document.querySelector('#app [data-num="' + k + '"]'); if (e) e.textContent = testoCifra(n.v, e.dataset.segno); };
      scrivi();
      n.anim = A.animate(n, { v: n.a, duration: k === 'nw' && n.v === 0 ? 1100 : 650, ease: 'outExpo', onUpdate: scrivi, onComplete: function () { n.v = n.a; n.anim = null; scrivi(); } });
    }
  }

  // --- ingressi: schede una dopo l'altra, barre che crescono, linea che si disegna ---
  function pulisci(lista) { Array.prototype.forEach.call(lista, function (el) { el.style.opacity = ''; el.style.transform = ''; el.style.transformOrigin = ''; }); }
  function animaVista() {
    var A = window.anime, vista = document.querySelector('.vista.attiva');
    if (!A || !vista || ridotto()) return;
    var blocchi = Array.prototype.filter.call(vista.children, function (b) { return b.getBoundingClientRect().top < window.innerHeight; });
    if (blocchi.length) A.animate(blocchi, { opacity: [0, 1], translateY: [14, 0], delay: A.stagger(50), duration: 480, ease: 'outExpo', onComplete: function () { pulisci(blocchi); } });
    occupatoFinoA = performance.now() + 700;
    animaGrafici(vista);
  }
  function animaElenco() {
    var A = window.anime; if (!A || ridotto()) return;
    var righe = Array.prototype.slice.call(document.querySelectorAll('.registro .voce'), 0, 14);
    if (righe.length) A.animate(righe, { opacity: [0, 1], translateY: [10, 0], delay: A.stagger(22), duration: 360, ease: 'outExpo', onComplete: function () { pulisci(righe); } });
    var s = document.querySelector('.striscia'); if (s) animaGrafici(s);
  }
  var osservatore = null;
  function animaGrafici(dentro) {
    var A = window.anime; if (!A || ridotto() || !window.IntersectionObserver) return;
    if (osservatore) osservatore.disconnect();
    osservatore = new IntersectionObserver(function (voci) {
      voci.forEach(function (v) { if (v.isIntersecting) { osservatore.unobserve(v.target); faiGrafico(v.target, true); } });
    }, { threshold: 0.2 });
    Array.prototype.forEach.call(dentro.querySelectorAll('[data-anima]'), function (el) { faiGrafico(el, false); osservatore.observe(el); });
  }
  // via = false: mette il grafico al punto di partenza; via = true: lo anima fino a quello vero
  function faiGrafico(el, via) {
    var A = window.anime, tipo = el.dataset.anima, pezzi;
    if (tipo === 'righe' || tipo === 'barre') {
      pezzi = el.querySelectorAll(tipo === 'righe' ? '.bar-fill' : '.colonna'); if (!pezzi.length) return;
      var asse = tipo === 'righe' ? 'scaleX' : 'scaleY', p = {};
      Array.prototype.forEach.call(pezzi, function (b) { b.style.transformOrigin = tipo === 'righe' ? 'left center' : 'center bottom'; if (!via) b.style.transform = asse + '(0)'; });
      if (!via) return;
      p[asse] = [0, 1]; p.duration = tipo === 'righe' ? 700 : 800; p.delay = A.stagger(tipo === 'righe' ? 45 : 22); p.ease = 'outExpo'; p.onComplete = function () { pulisci(pezzi); };
      A.animate(pezzi, p);
    } else if (tipo === 'linea') {
      var linea = el.querySelector('.andamento'), punti = el.querySelectorAll('.punto'), area = el.querySelector('.area'); if (!linea) return;
      var L = linea.getTotalLength();
      if (!via) { linea.style.strokeDasharray = L; linea.style.strokeDashoffset = L; area.style.opacity = 0; Array.prototype.forEach.call(punti, function (c) { c.style.transform = 'scale(0)'; }); return; }
      A.createTimeline({ onComplete: function () { linea.style.strokeDasharray = ''; linea.style.strokeDashoffset = ''; pulisci(punti); area.style.opacity = ''; } })
        .add(linea, { strokeDashoffset: [L, 0], duration: 1000, ease: 'inOutQuad' })
        .add(area, { opacity: [0, 1], duration: 500, ease: 'outQuad' }, '-=400')
        .add(punti, { scale: [0, 1], duration: 380, delay: A.stagger(60), ease: 'outQuart' }, '-=700');
    }
  }
  // la pastiglia dei selettori (Giorno, Settimana...) scivola dalla voce vecchia alla nuova
  function misuraSegmenti() {
    var m = {};
    Array.prototype.forEach.call(document.querySelectorAll('#app [data-segmenti]'), function (b) { var a = b.querySelector('.attivo'); if (a && a.offsetWidth) m[b.dataset.segmenti] = { x: a.offsetLeft, w: a.offsetWidth, scorso: b.scrollLeft }; });
    return m;
  }
  function animaSegmenti(prima) {
    Array.prototype.forEach.call(document.querySelectorAll('#app [data-segmenti]'), function (b) {
      var p = prima[b.dataset.segmenti], a = b.querySelector('.attivo'); if (!p || !a || !a.offsetWidth) return;
      b.scrollLeft = p.scorso;
      if (p.x === a.offsetLeft || ridotto() || !a.animate) return;
      a.animate([{ '--sx': (p.x - a.offsetLeft) + 'px', '--sw': p.w / a.offsetWidth }, { '--sx': '0px', '--sw': 1 }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  }

  // ---------- avvisi brevi ----------
  var timerAvviso = null;
  function avviso(testo) {
    var box = document.getElementById('avvisi');
    if (!box) { box = document.createElement('div'); box.id = 'avvisi'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    box.textContent = testo; box.classList.add('visibile');
    try { if (navigator.vibrate && !ridotto()) navigator.vibrate(10); } catch (e) {}
    clearTimeout(timerAvviso); timerAvviso = setTimeout(function () { box.classList.remove('visibile'); }, 2600);
  }

  // ---------- tasto Indietro del telefono ----------
  // Con un pannello aperto lo chiude; da un'altra sezione torna al Riepilogo; dal Riepilogo esce dall'app.
  var guardia = !!(window.history.state && window.history.state.finanze), ignoraIndietro = false;
  function sistemaIndietro() {
    var serve = !!foglioAperto(state) || state.vista !== 'riepilogo';
    try {
      if (serve && !guardia) { window.history.pushState({ finanze: 1 }, ''); guardia = true; }
      else if (!serve && guardia) { guardia = false; ignoraIndietro = true; window.history.back(); }
    } catch (e) {}
  }
  window.addEventListener('popstate', function () {
    if (ignoraIndietro) { ignoraIndietro = false; return; }
    if (!guardia) return;
    guardia = false;
    if (foglioAperto(state)) App.chiudiFoglio();
    else if (state.vista !== 'riepilogo') App.vaiA('riepilogo');
  });

  // ---------- pezzi comuni dell'interfaccia (v4.0) ----------
  var VISTE = [
    { id: 'riepilogo', nome: 'Riepilogo', titolo: 'Le Mie Finanze', icona: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/>' },
    { id: 'movimenti', nome: 'Movimenti', titolo: 'Movimenti', icona: '<path d="M7 4v15"/><path d="m3.5 15.5 3.5 3.5 3.5-3.5"/><path d="M17 20V5"/><path d="m13.5 8.5 3.5-3.5 3.5 3.5"/>' },
    { id: 'conti', nome: 'Conti', titolo: 'Conti', icona: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10.5h18"/><path d="M7 15h3"/>' },
    { id: 'futuri', nome: 'Futuri', titolo: 'Pagamenti futuri', icona: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17"/><path d="M8 3v4"/><path d="M16 3v4"/>' }
  ];
  function icona(interno, misura) {
    return '<svg width="' + (misura || 22) + '" height="' + (misura || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + interno + '</svg>';
  }
  // Un importo che, quando cambia, scorre dal valore vecchio al nuovo (vedi animaNumeri).
  function cifra(chiave, valore, segno) {
    return '<span class="cifra" data-num="' + chiave + '" data-val="' + round2(valore) + '"' + (segno ? ' data-segno="1"' : '') + '>' + testoCifra(valore, segno) + '</span>';
  }
  function testoCifra(v, segno) { return (segno && round2(v) > 0 ? '+' : '') + fmt(round2(v)); }
  function campo(etichetta, controllo) {
    return '<label class="campo"><span class="campo-nome">' + etichetta + '</span>' + controllo + '</label>';
  }
  function giornoParlato(iso) {
    var ora = new Date(), oggi = new Date(ora.getFullYear(), ora.getMonth(), ora.getDate()), d = giornoLocale(iso);
    var diff = Math.round((oggi - d) / 86400000);
    if (diff === 0) return 'Oggi';
    if (diff === 1) return 'Ieri';
    if (diff === -1) return 'Domani';
    var t = d.toLocaleDateString('it-IT', d.getFullYear() === oggi.getFullYear() ? { weekday: 'short', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' }).replace('.', '');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function segmenti(nome, voci, attiva, attributi) {
    return '<div class="segmenti" data-segmenti="' + nome + '" data-noswipe="1" role="group">' + voci.map(function (v) {
      return '<button type="button" class="segmento' + (v.key === attiva ? ' attivo' : '') + '" aria-pressed="' + (v.key === attiva) + '" ' + attributi(v) + '><span>' + v.label + '</span></button>';
    }).join('') + '</div>';
  }
  function rigaVoce(o) {
    return '<button type="button" class="voce' + (o.classe ? ' ' + o.classe : '') + '" data-action="' + o.azione + '" data-id="' + esc(String(o.id)) + '">' + (o.prima || '') +
      '<span class="voce-testo"><span class="voce-titolo">' + o.titolo + '</span>' + (o.sotto ? '<span class="voce-sotto">' + o.sotto + '</span>' : '') + '</span>' +
      '<span class="voce-fine"><span class="voce-importo"' + (o.colore ? ' style="color:' + o.colore + ';"' : '') + '>' + o.importo + '</span>' + (o.sottoImporto ? '<span class="voce-sotto">' + o.sottoImporto + '</span>' : '') + '</span></button>';
  }
  function eliminaBtn(azione, id) {
    return '<button type="button" class="btn btn-elimina" data-action="' + azione + '" data-id="' + esc(String(id)) + '">Elimina</button>';
  }

  function renderSchede(s) {
    var voce = function (v) {
      var attiva = s.vista === v.id;
      return '<button type="button" class="scheda-btn' + (attiva ? ' attiva' : '') + '" data-action="vai" data-vista="' + v.id + '"' + (attiva ? ' aria-current="page"' : '') + '>' + icona(v.icona) + '<span>' + v.nome + '</span></button>';
    };
    return '<nav class="schede" aria-label="Sezioni"><div class="schede-interno">' + voce(VISTE[0]) + voce(VISTE[1]) +
      '<button type="button" class="piu" data-action="toggle" data-field="showAddTx" aria-label="Aggiungi movimento">' + icona('<path d="M12 5v14"/><path d="M5 12h14"/>', 26) + '</button>' +
      voce(VISTE[2]) + voce(VISTE[3]) + '</div></nav>';
  }

  // ---------- pannelli che salgono dal basso ----------
  // Uno solo alla volta. Restituisce null se non ce n'è nessuno aperto.
  function foglioAperto(s) {
    var trova = function (lista, id) { return id == null ? null : lista.find(function (x) { return x.id === id; }); };
    var x;
    if (s.showSettings) return { id: 'impostazioni', titolo: 'Impostazioni', corpo: renderThemePanel(s) + renderSyncPanel(s) + renderCassettaPanel(s) + renderBackupPanel(s) + renderResetPanel(s) };
    if ((x = trova(s.transactions, s.editingTxId))) return foglioTx(s, x);
    if (s.showAddTx) return foglioTx(s, null);
    if ((x = trova(s.accounts, s.editingAccountId))) return foglioConto(s, x);
    if (s.showAddAccount) return foglioNuovoConto(s);
    if (s.showTransfer) return foglioGiroconto(s);
    if ((x = trova(s.debts, s.editingDebtId))) return foglioDebito(s, x);
    if (s.showAddDebt) return foglioDebito(s, null);
    if ((x = trova(s.upcoming, s.editingUpcomingId))) return foglioPagamento(s, x);
    if (s.showAddPayment) return foglioPagamento(s, null);
    if ((x = trova(s.portfolio, s.editingHoldingId))) return foglioPosizione(s, x);
    if (s.showAddHolding) return foglioPosizione(s, null);
    if (s.showAddPortfolio) return { id: 'portafoglio', titolo: 'Nuovo portafoglio', corpo: campo('Nome', '<input class="text-input" type="text" data-field="newPortfolioName" value="' + esc(s.newPortfolioName) + '" placeholder="Es. Binance, Directa">'), piede: '<button type="button" class="btn btn-primary btn-largo" data-action="add-portfolio">Crea portafoglio</button>' };
    return null;
  }
  function renderFoglio(f) {
    if (!f) return '';
    return '<div class="foglio-velo modal-backdrop" data-foglio="' + f.id + '"><section class="foglio" role="dialog" aria-modal="true" aria-label="' + esc(f.titolo) + '">' +
      '<header class="foglio-presa"><span class="foglio-maniglia"></span><h2>' + f.titolo + '</h2>' +
      '<button type="button" class="tondo-btn" data-action="close-settings" aria-label="Chiudi">' + xIcon() + '</button></header>' +
      '<div class="foglio-corpo">' + f.corpo + '</div>' + (f.piede ? '<footer class="foglio-piede">' + f.piede + '</footer>' : '') + '</section></div>';
  }

  function opzioniConti(s, scelto, vuoto) {
    return '<option value="">' + (vuoto || 'Nessun conto') + '</option>' + s.accounts.map(function (a) { return '<option value="' + a.id + '"' + (String(scelto) === String(a.id) ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join('');
  }
  function opzioni(coppie, scelto) {
    return coppie.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (scelto === p[0] ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('');
  }
  function campoImporto(field, valore, segnaposto) {
    return '<label class="importone"><span class="solo-lettori">Importo in euro</span><input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" data-field="' + field + '" value="' + esc(valore) + '" placeholder="' + (segnaposto || '0,00') + '"><span aria-hidden="true">€</span></label>';
  }
  function grigliaCategorie(lista, scelta, azione, modo, nuova) {
    return '<div class="categorie">' + lista.map(function (c) {
      var attiva = scelta === c.name;
      return '<button type="button" class="categoria' + (attiva ? ' attiva' : '') + '" aria-pressed="' + attiva + '" data-action="' + azione + '" data-cat="' + esc(c.name) + '"' + (modo ? ' data-modo="' + modo + '"' : '') + ' style="--tinta:' + esc(c.color) + ';">' +
        avatarHtml(catMeta(lista, c.name), 44) + '<span>' + esc(c.name) + '</span></button>';
    }).join('') + (nuova ? '<button type="button" class="categoria" data-action="toggle-create-cat"><span class="avatar categoria-nuova">' + icona('<path d="M12 6v12"/><path d="M6 12h12"/>', 20) + '</span><span>Nuova</span></button>' : '') + '</div>';
  }
  // Oggi, Ieri oppure un giorno qualsiasi. Le etichette si aggiornano anche mentre si sceglie dal calendario.
  function sceltaGiorno(field, valore, modo) {
    var ora = new Date(), oggi = isoFromDate(ora), ieri = isoFromDate(new Date(ora.getFullYear(), ora.getMonth(), ora.getDate() - 1));
    var pill = function (iso, nome) { return '<button type="button" class="pillola' + (valore === iso ? ' attiva' : '') + '" aria-pressed="' + (valore === iso) + '" data-action="pick-tx-date" data-iso="' + iso + '" data-modo="' + modo + '">' + nome + '</button>'; };
    var altro = valore && valore !== oggi && valore !== ieri;
    return '<div class="giorni" role="group" aria-label="Giorno">' + pill(oggi, 'Oggi') + pill(ieri, 'Ieri') +
      '<label class="pillola pillola-data' + (altro ? ' attiva' : '') + '"><span data-giorno-scelto>' + (altro ? giornoParlato(valore) : 'Altro giorno') + '</span><input type="date" data-field="' + field + '" value="' + esc(valore) + '" aria-label="Scegli il giorno"></label></div>';
  }
  function aggiornaGiorno(input) {
    var box = input.closest('.giorni'); if (!box) return;
    var comune = false;
    Array.prototype.forEach.call(box.querySelectorAll('[data-iso]'), function (b) { var si = b.dataset.iso === input.value; if (si) comune = true; b.classList.toggle('attiva', si); b.setAttribute('aria-pressed', si); });
    var altro = !!input.value && !comune;
    box.querySelector('.pillola-data').classList.toggle('attiva', altro);
    box.querySelector('[data-giorno-scelto]').textContent = altro ? giornoParlato(input.value) : 'Altro giorno';
  }

  function foglioTx(s, t) {
    var modo = t ? 'edit' : 'new', tipo = t ? s.editTxType : s.newTxType, cat = t ? s.editTxCategory : s.newTxCategory;
    var lista = tipo === 'entrata' ? s.incomeCategories : s.expenseCategories;
    var pre = t ? 'editTx' : 'newTx';
    var corpo = segmenti('tipo', [{ key: 'uscita', label: 'Uscita' }, { key: 'entrata', label: 'Entrata' }], tipo, function (v) { return 'data-action="pick-tx-type" data-tipo="' + v.key + '" data-modo="' + modo + '"'; }) +
      campoImporto(pre + 'Amount', s[pre + 'Amount']) +
      (s.txErrore ? '<div class="errore" role="alert">' + esc(s.txErrore) + '</div>' : '') +
      (t && t.daControllare ? '<div class="da-controllare">Categoria messa in automatico: controlla se è giusta e salva</div>' : '') +
      sceltaGiorno(pre + 'Date', s[pre + 'Date'], modo) +
      grigliaCategorie(lista, cat, 'pick-tx-category', modo, true) +
      (s.showCreateCat ? renderCreateCat(s) : '') +
      campo('Conto', '<select class="text-input" data-field="' + pre + 'AccountId">' + opzioniConti(s, s[pre + 'AccountId']) + '</select>') +
      campo('Nota', '<input class="text-input" type="text" autocomplete="off" enterkeyhint="done" data-field="' + pre + 'Note" value="' + esc(s[pre + 'Note']) + '" placeholder="Dove, con chi, per cosa">') +
      '<div><button type="button" class="btn-link" data-action="toggle-manage-cats">' + (s.managingCategories ? 'Chiudi gestione categorie' : 'Gestisci categorie') + '</button></div>' +
      (s.managingCategories ? renderManageCategories(s) : '');
    return { id: t ? 'mod-tx' : 'tx', titolo: t ? 'Modifica movimento' : 'Nuovo movimento', corpo: corpo,
      piede: t ? eliminaBtn('remove-tx', t.id) + '<button type="button" class="btn btn-primary btn-largo" data-action="save-edit-tx" data-id="' + esc(String(t.id)) + '">Salva</button>'
        : '<button type="button" class="btn btn-primary btn-largo" data-action="add-tx">Salva movimento</button>' };
  }

  function foglioConto(s, a) {
    return { id: 'conto', titolo: esc(a.name), piede: eliminaBtn('remove-account', a.id) + '<button type="button" class="btn btn-primary btn-largo" data-action="save-edit-balance" data-id="' + a.id + '">Salva saldo</button>',
      corpo: campoImporto('editAccountBalanceInput', s.editAccountBalanceInput) +
        '<p class="nota-foglio">Scrivi il saldo vero del conto. I movimenti restano come sono</p>' +
        '<label class="campo campo-spunta"><span class="campo-nome">Escludi dal totale</span><input type="checkbox" class="interruttore" data-action="toggle-exclude" data-id="' + a.id + '" ' + (a.excludeFromTotal ? 'checked' : '') + '></label>' };
  }
  function foglioNuovoConto(s) {
    return { id: 'nuovo-conto', titolo: 'Nuovo conto', piede: '<button type="button" class="btn btn-primary btn-largo" data-action="add-account">Aggiungi conto</button>',
      corpo: campoImporto('newAccountBalance', s.newAccountBalance) +
        campo('Banca', '<input class="text-input" type="text" data-field="newAccountBank" value="' + esc(s.newAccountBank) + '" placeholder="Es. Revolut">') +
        campo('Nome', '<input class="text-input" type="text" data-field="newAccountName" value="' + esc(s.newAccountName) + '" placeholder="Facoltativo">') };
  }
  function foglioGiroconto(s) {
    return { id: 'giroconto', titolo: 'Giroconto', piede: '<button type="button" class="btn btn-primary btn-largo" data-action="do-transfer">Trasferisci</button>',
      corpo: campoImporto('transferAmount', s.transferAmount) +
        campo('Da', '<select class="text-input" data-field="transferFrom">' + opzioniConti(s, s.transferFrom, 'Scegli il conto') + '</select>') +
        campo('A', '<select class="text-input" data-field="transferTo">' + opzioniConti(s, s.transferTo, 'Scegli il conto') + '</select>') +
        '<p class="nota-foglio">Sposta soldi tra due tuoi conti: non conta come spesa o entrata</p>' };
  }
  function foglioDebito(s, d) {
    return { id: d ? 'mod-debito' : 'debito', titolo: d ? 'Modifica voce' : 'Debito o credito',
      piede: d ? eliminaBtn('remove-debt', d.id) + '<button type="button" class="btn btn-primary btn-largo" data-action="save-edit-debt" data-id="' + d.id + '">Salva</button>' : '<button type="button" class="btn btn-primary btn-largo" data-action="add-debt">Aggiungi</button>',
      corpo: segmenti('debito', [{ key: 'devo', label: 'Devo' }, { key: 'mi deve', label: 'Mi deve' }], s.newDebtKind, function (v) { return 'data-action="pick-debt-kind" data-tipo="' + v.key + '"'; }) +
        campoImporto('newDebtAmount', s.newDebtAmount) +
        campo('Persona', '<input class="text-input" type="text" data-field="newDebtPerson" value="' + esc(s.newDebtPerson) + '" placeholder="Nome">') +
        campo('Scadenza', '<input class="text-input" type="date" data-field="newDebtDue" value="' + esc(s.newDebtDue) + '">') +
        '<label class="campo campo-spunta"><span class="campo-nome">Escludi dal totale</span><input type="checkbox" class="interruttore" data-field="newDebtExclude" data-action="toggle" ' + (s.newDebtExclude ? 'checked' : '') + '></label>' };
  }
  function foglioPagamento(s, u) {
    var pre = u ? 'editPayment' : 'newPayment', ric = s[pre + 'Recurrence'];
    var corpo = campoImporto(pre + 'Amount', s[pre + 'Amount']) +
      campo('Descrizione', '<input class="text-input" type="text" data-field="' + pre + 'Label" value="' + esc(s[pre + 'Label']) + '" placeholder="Es. Affitto">') +
      campo('Giorno', '<input class="text-input" type="date" data-field="' + pre + 'Date" value="' + esc(s[pre + 'Date']) + '">') +
      campo('Ora', '<input class="text-input" type="time" data-field="' + pre + 'Time" value="' + esc(s[pre + 'Time']) + '">') +
      campo('Si ripete', '<select class="text-input" data-field="' + pre + 'Recurrence">' + opzioni([['none', 'Mai'], ['daily', 'Ogni giorno'], ['weekly', 'Ogni settimana'], ['monthly', 'Ogni mese'], ['quarterly', 'Ogni 3 mesi'], ['semiannual', 'Ogni 6 mesi'], ['yearly', 'Ogni anno'], ['custom', 'Personalizzato']], ric) + '</select>') +
      (ric === 'custom' ? '<div class="campo"><span class="campo-nome">Ogni</span><span class="campo-doppio"><input class="text-input" type="text" inputmode="numeric" data-field="' + pre + 'CustomValue" value="' + esc(s[pre + 'CustomValue']) + '" aria-label="Numero"><select class="text-input" data-field="' + pre + 'CustomUnit" aria-label="Unità">' + opzioni([['days', 'Giorni'], ['weeks', 'Settimane'], ['months', 'Mesi']], s[pre + 'CustomUnit']) + '</select></span></div>' : '') +
      (ric !== 'none' ? campo('Fino al', '<input class="text-input" type="date" data-field="' + pre + 'EndDate" value="' + esc(s[pre + 'EndDate']) + '">') : '') +
      campo('Conto', '<select class="text-input" data-field="' + pre + 'AccountId">' + opzioniConti(s, s[pre + 'AccountId']) + '</select>') +
      grigliaCategorie(s.expenseCategories, s[pre + 'Category'], 'pick-payment-category', u ? 'edit' : 'new', false);
    return { id: u ? 'mod-pagamento' : 'pagamento', titolo: u ? 'Modifica pagamento' : 'Nuovo pagamento futuro', corpo: corpo,
      piede: u ? eliminaBtn('remove-upcoming', u.id) + '<button type="button" class="btn btn-primary btn-largo" data-action="save-edit-upcoming" data-id="' + esc(String(u.id)) + '">Salva</button>' : '<button type="button" class="btn btn-primary btn-largo" data-action="add-payment">Aggiungi pagamento</button>' };
  }
  function foglioPosizione(s, h) {
    var pre = h ? 'editHolding' : 'newHolding';
    var testo = function (nome, f, ph, num) { return campo(nome, '<input class="text-input" type="text"' + (num ? ' inputmode="decimal"' : '') + ' data-field="' + pre + f + '" value="' + esc(s[pre + f]) + '" placeholder="' + ph + '">'); };
    return { id: h ? 'mod-posizione' : 'posizione', titolo: h ? 'Modifica posizione' : 'Nuova posizione',
      piede: h ? eliminaBtn('remove-holding', h.id) + '<button type="button" class="btn btn-primary btn-largo" data-action="save-edit-holding" data-id="' + h.id + '">Salva</button>' : '<button type="button" class="btn btn-primary btn-largo" data-action="add-holding">Aggiungi posizione</button>',
      corpo: campoImporto(pre + 'Value', s[pre + 'Value']) +
        testo('Nome', 'Name', 'Es. FTSE All-World') +
        (h ? '' : campo('Portafoglio', '<select class="text-input" data-field="newHoldingPortfolioId">' + opzioni(s.portfolios.map(function (p) { return [String(p.id), p.name]; }), String(s.newHoldingPortfolioId)) + '</select>')) +
        testo('Investito', 'Invested', 'Quanto hai pagato in totale', true) + testo('Variazione %', 'Change', '0', true) +
        '<p class="nota-foglio">Per aggiornare il prezzo da solo servono tipo, ticker e quantità</p>' +
        campo('Tipo', '<select class="text-input" data-field="' + pre + 'AssetType">' + opzioni([['stock', 'Azione o ETF'], ['crypto', 'Crypto']], s[pre + 'AssetType']) + '</select>') +
        testo('Ticker', 'Ticker', 'Es. VWCE.DEX, BTC') + testo('Quantità', 'Qty', '0', true) };
  }

  function render() {
    var s = state;

    var totals = computeTotals(s);
    var totalAccounts = totals.acc, totalPortfolio = totals.port, totalDebt = totals.debt, totalCredit = totals.cred;
    var netWorth = totals.nw;
    var goalPct = s.goal.target > 0 ? Math.min(100, (s.goal.current / s.goal.target) * 100) : 0;
    var isNeutral = neutralChecker(s);

    var now = new Date();
    var startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var ranges = {
      giorno: startOfDay,
      settimana: new Date(startOfDay.getTime() - 6 * 86400000),
      mese: new Date(now.getFullYear(), now.getMonth(), 1),
      anno: new Date(now.getFullYear(), 0, 1)
    };
    var rangeStart = s.period === 'custom' ? (s.customFrom ? new Date(s.customFrom) : new Date(2000, 0, 1)) : (ranges[s.period] || ranges.mese);
    var rangeEnd = s.period === 'custom' && s.customTo ? new Date(s.customTo + 'T23:59:59') : new Date(now.getTime() + 86400000);
    var off = s.period === 'custom' ? 0 : (s.periodOffset || 0);
    if (off < 0) {
      var pr = shiftedRange(ranges[s.period] ? s.period : 'mese', off, startOfDay);
      rangeStart = pr.start; rangeEnd = pr.end;
    }

    var curMonth = monthKey(now);
    var monthTx = s.transactions.filter(function (t) { return String(t.date).slice(0, 7) === curMonth && !isNeutral(t); });
    var monthlyIncome = sumAmount(monthTx.filter(function (t) { return t.type === 'entrata'; }));
    var monthlyExpense = sumAmount(monthTx.filter(function (t) { return t.type === 'uscita'; }));

    var periodTx = s.transactions.filter(function (t) { var d = new Date(t.date); return d >= rangeStart && d <= rangeEnd; });
    var periodReal = periodTx.filter(function (t) { return !isNeutral(t); });
    var periodNeutral = periodTx.filter(isNeutral);
    var periodIncome = sumAmount(periodReal.filter(function (t) { return t.type === 'entrata'; }));
    var periodExpense = sumAmount(periodReal.filter(function (t) { return t.type === 'uscita'; }));
    var periodNet = periodIncome - periodExpense;
    var periodMoved = sumAmount(periodNeutral.filter(function (t) { return t.type === 'uscita'; })) - sumAmount(periodNeutral.filter(function (t) { return t.type === 'entrata'; }));
    var maxBar = Math.max(periodIncome, periodExpense, 1);

    var urgentDays = s.upcoming.map(function (u) {
      var eff = nextOccurrence(u, startOfDay);
      return eff ? { u: u, eff: eff, days: Math.round((eff - startOfDay) / 86400000) } : null;
    }).filter(Boolean);
    var urgent = urgentDays.filter(function (x) { return x.days <= 7; });
    var urgentTotal = urgent.reduce(function (sum, x) { return sum + Number(x.u.amount || 0); }, 0);

    var f = foglioAperto(s), titolo = VISTE.find(function (v) { return v.id === s.vista; }).titolo;
    var vista = function (id, dentro) { return '<div class="vista' + (s.vista === id ? ' attiva' : '') + '" data-vista-corpo="' + id + '">' + dentro + '</div>'; };
    var html = '<div class="page"' + (f ? ' inert' : '') + '><div class="wrap">' +
      '<header class="testata"><h1>' + titolo + '</h1><button type="button" class="tondo-btn" data-action="toggle" data-field="showSettings" aria-label="Impostazioni">' + gearIcon() + '</button></header>' +
      renderUpdateBanner(s) + renderSyncBanner() + renderCassettaBanner(s) + '<main>' +
      vista('riepilogo', renderHeader(s, netWorth, totalAccounts, totalPortfolio, totalDebt, totalCredit, urgent.length, urgentTotal, goalPct) +
        renderBackupReminder(s) + renderInsights(s, totalAccounts, totalDebt, monthlyIncome, monthlyExpense, isNeutral) + renderNetWorthHistory(s) + renderMonthly(s, isNeutral) +
        '<p class="piede-app">I dati restano sul tuo dispositivo &middot; v' + APP_VERSION + '</p>') +
      vista('movimenti', renderTxSection(s, periodTx, periodIncome, periodExpense, periodNet, maxBar, isNeutral, periodMoved)) +
      vista('conti', renderAccounts(s) + renderDebts(s) + renderPortfolios(s, totalPortfolio)) +
      vista('futuri', renderUpcoming(s, urgentDays, startOfDay)) +
      '</main></div></div>' + renderSchede(s) + renderFoglio(f);

    // le sezioni richiudibili (<details>) che erano aperte restano aperte dopo il ridisegno
    var root = document.getElementById('app');
    var chiaveDet = function (sm) { return (sm.querySelector('.indice-nome') || sm).textContent; };
    var openDetails = {}, segPrima = misuraSegmenti();
    Array.prototype.forEach.call(root.querySelectorAll('details > summary'), function (sm) { openDetails[chiaveDet(sm)] = sm.parentNode.open; });
    var veloPrima = root.querySelector('.foglio-velo'), idPrima = veloPrima ? veloPrima.dataset.foglio : null;
    var scrollFoglio = veloPrima ? veloPrima.querySelector('.foglio-corpo').scrollTop : 0;
    if (veloPrima && (!f || f.id !== idPrima)) veloPrima.remove(); // si stacca prima, così può scendere mentre il resto cambia
    root.innerHTML = html;
    Array.prototype.forEach.call(root.querySelectorAll('details > summary'), function (sm) { if (openDetails[chiaveDet(sm)]) sm.parentNode.open = true; });
    showDeleteConfirm();
    dopoFoglio(veloPrima, idPrima, scrollFoglio);
    if (striscia.x) posaStriscia(striscia.x);
    animaSegmenti(segPrima);
    animaNumeri();
    if (vistaDisegnata !== s.vista) { vistaDisegnata = s.vista; animaVista(); }
    sistemaIndietro();
  }
  var vistaDisegnata = null;
  // Per i ridisegni che non partono da un tocco (sincronizzazione, avvisi): aspettano la fine dell'animazione d'ingresso.
  var ridisegnoInAttesa = null;
  function ridisegnaConCalma() {
    var manca = occupatoFinoA - performance.now();
    if (manca <= 0) { renderPreserveFocus(); return; }
    if (!ridisegnoInAttesa) ridisegnoInAttesa = setTimeout(function () { ridisegnoInAttesa = null; renderPreserveFocus(); }, manca + 20);
  }

  function gearIcon() {
    return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 8.5A3.5 3.5 0 1 0 12 15.5 3.5 3.5 0 1 0 12 8.5 Z M12 2 L12 4.5 M12 19.5 L12 22 M4.2 4.2 L6 6 M18 18 L19.8 19.8 M2 12 L4.5 12 M19.5 12 L22 12 M4.2 19.8 L6 18 M18 6 L19.8 4.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }



  function daysSince(iso) { return iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86400000) : null; }
  function renderBackupReminder(s) {
    var hasData = s.transactions.length || s.accounts.length || s.portfolio.length;
    if (!hasData) return '';
    var days = daysSince(s.lastBackupAt);
    if (days !== null && days < BACKUP_REMINDER_DAYS) return '';
    var msg = days === null ? 'Non hai ancora fatto un backup: i dati esistono solo su questo telefono.' : 'L\'ultimo backup è di ' + days + ' giorni fa.';
    return '<div class="card" style="flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:14px 16px;border-color:rgba(var(--warn-rgb),0.4);background:rgba(var(--warn-rgb),0.08);">' +
      '<div style="font-size:13px;"><strong>Backup</strong> &middot; ' + msg + '</div>' +
      '<button class="btn btn-dark" data-action="export-backup">Esporta ora</button></div>';
  }
  function renderUpdateBanner(s) {
    if (!s.updateReady) return '';
    return '<div class="card" style="flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:12px 16px;">' +
      '<div style="font-size:13px;">È disponibile una nuova versione dell\'app.</div>' +
      '<button class="btn btn-primary" data-action="reload-app">Aggiorna</button></div>';
  }

  function themeSwatchSvg(bg, accent) {
    return '<svg viewBox="0 0 34 34" width="34" height="34">' +
      '<path d="M17,1 A16,16 0 0,0 17,33 Z" fill="' + bg + '"/>' +
      '<path d="M17,1 A16,16 0 0,1 17,33 Z" fill="' + accent + '"/>' +
      '<circle cx="17" cy="17" r="15.25" fill="none" stroke="rgba(0,0,0,0.15)" stroke-width="1.5"/></svg>';
  }
  function renderThemePanel(s) {
    var current = s.themePref || 'auto';
    var chosen = THEMES.filter(function (t) { return t.id === current; })[0];
    var label = chosen ? chosen.label : 'Auto — segue il tema del telefono';
    var btn = function (id, title, bg, accent) {
      var active = current === id;
      return '<button type="button" class="theme-swatch" data-action="pick-theme" data-theme="' + id + '" title="' + esc(title) + '" ' +
        'style="border:' + (active ? '2px solid var(--accent)' : '2px solid transparent') + ';">' + themeSwatchSvg(bg, accent) + '</button>';
    };
    var buttons = btn('auto', 'Auto (segue il telefono)', '#F6F5F2', '#16191A') +
      THEMES.map(function (t) { return btn(t.id, t.label, t.swatch[0], t.swatch[1]); }).join('');
    return '<div class="card">' +
      '<div class="section-title">Aspetto</div>' +
      '<div class="muted" style="font-size:12px;">' + esc(label) + '</div>' +
      '<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;">' + buttons + '</div>' +
      '</div>';
  }

  // Telefono e computer: sincronizzazione con Google Drive (vedi sincronizzazione.js)
  function syncWhen(ms) {
    var d = new Date(ms), now = new Date();
    var day = function (x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); };
    var g = Math.round((day(now) - day(d)) / 86400000);
    var ora = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    return (g === 0 ? 'oggi' : g === 1 ? 'ieri' : 'il ' + d.getDate() + '/' + (d.getMonth() + 1)) + ' alle ' + ora;
  }
  function renderSyncPanel(s) {
    if (!sincro || !sincro.disponibile) return '';
    var st = sincro.stato();
    var html = '<div class="card"><div class="section-title">Telefono e computer</div>';
    if (st.fase === 'spento') {
      html += '<div class="muted" style="font-size:12px;">Accedi con Google per avere gli stessi conti, movimenti e portafogli sul telefono e sul computer. I dati vanno in una cartella nascosta del tuo Google Drive, riservata a queste app: non vedono gli altri tuoi file. Le chiavi API restano su questo dispositivo.</div>' +
        '<div><button class="btn btn-primary" data-action="sync-connect">Accedi con Google</button></div>';
    } else {
      var riga = st.fase === 'in-corso' ? 'Sincronizzo…'
        : st.fase === 'errore' ? esc(st.errore)
        : st.fase === 'da-riconnettere' ? 'L\'accesso a Google è scaduto (dura un\'ora)' + (sincro.daInviare() ? ': ci sono modifiche da inviare' : '') + '.'
        : st.ultima ? 'Sincronizzato ' + syncWhen(st.ultima) + '.' : '';
      if (st.email) html += '<div class="muted" style="font-size:12px;">Collegato come <strong>' + esc(st.email) + '</strong>. Usa lo stesso account sugli altri dispositivi.</div>';
      if (riga) html += '<div style="font-size:13px;font-weight:600;" role="status">' + riga + '</div>';
      html += '<div class="muted" style="font-size:12px;">I saldi dei conti si uniscono conto per conto: se cambi lo stesso conto su due dispositivi mentre uno è senza connessione, resta l\'ultima modifica. Con la connessione attiva si allineano da soli dopo pochi secondi.</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">' +
        '<button class="btn btn-dark" data-action="sync-now"' + (st.fase === 'in-corso' ? ' disabled' : '') + '>Sincronizza adesso</button>' +
        '<button class="btn-link" data-action="sync-disconnect">Scollega questo dispositivo</button></div>';
    }
    return html + '</div>';
  }
  // in cima alla pagina, quando l'accesso a Google è scaduto
  // ---------- cassetta delle spese da Claude ----------
  // Gabriele scrive le spese a Claude in chat; Claude le mette in una "cassetta" su Cloudflare
  // (codice in cassetta/worker.js) e l'app le preleva da sola alla prima apertura con internet.
  // La chiave per leggerla resta solo su questo dispositivo (come le chiavi API: niente backup, niente sincronizzazione).
  var CASSETTA_URL = 'https://cassetta-finanza.debartologabriele2005-e41.workers.dev';
  var cassettaOccupata = false, cassettaUltimo = 0;

  // Aggiunge i movimenti arrivati dalla cassetta. Ogni movimento ha un id fisso ("c-…"): se c'è già
  // (per esempio portato da un altro dispositivo con la sincronizzazione) non viene aggiunto di nuovo.
  // Per i pagamenti arrivati dalle notifiche della carta: la categoria si prende da come Gabriele ha già
  // classificato quell'esercente (il movimento più recente con lo stesso nome), poi dalle parole chiave.
  // Se non si capisce resta "Altro" e il movimento è segnato "da controllare" (il controllo serale lo ricorda).
  function chiaveEsercente(nota) {
    return String(nota || '').toLowerCase().replace(/[0-9*#_.,;:()\/\\-]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 2).join(' ');
  }
  function indovinaCategoria(nota, tipo, tx, lista) {
    var k = chiaveEsercente(nota);
    if (k) {
      var simili = tx.filter(function (t) { return t.type === tipo && !t.daControllare && chiaveEsercente(t.note) === k; })
        .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
      if (simili.length && lista.some(function (c) { return c.name === simili[0].category; })) return { nome: simili[0].category, sicura: true };
    }
    var g = guessCategory(nota, lista);
    var d = (' ' + (nota || '') + ' ').toLowerCase();
    var daParola = Object.keys(CATEGORY_KEYWORDS).some(function (c) { return c === g && CATEGORY_KEYWORDS[c].some(function (w) { return d.indexOf(w) > -1; }); }) ||
      (g !== 'Altro' && d.indexOf(g.toLowerCase()) > -1);
    return { nome: g, sicura: daParola };
  }

  function aggiungiDaCassetta(movimenti) {
    var tx = state.transactions.slice(), accounts = state.accounts.slice();
    var exp = state.expenseCategories.slice(), inc = state.incomeCategories.slice();
    var aggiunti = [], ids = [];
    var stesso = function (a, b) { return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(); };
    var upcoming = state.upcoming.slice();
    var saldi = [];
    (movimenti || []).forEach(function (m) {
      if (!m || !m.id) return;
      ids.push(m.id);
      var txId = 'c-' + m.id;
      // già arrivato (anche come pagamento futuro, o già diventato movimento alla scadenza): si salta
      if (tx.some(function (t) { return t.id === txId || String(t.id).indexOf('auto-' + txId + '-') === 0; })) return;
      if (upcoming.some(function (u) { return u.id === txId; })) return;
      if (m.genere === 'saldo') {
        // saldo vero del conto (da estratto conto): si applica alla fine, dopo tutti i movimenti di questo giro
        var accS = accounts.find(function (a) { return stesso(a.name, m.conto) || stesso(a.bank, m.conto); });
        if (!accS) {
          // conto nuovo (es. Revolut): lo si crea a zero, poi il saldo lo porta al valore giusto
          accS = { id: uid(), name: String(m.conto).trim(), bank: String(m.conto).trim(), balance: 0, startBalance: 0, excludeFromTotal: false };
          accounts = accounts.concat([accS]);
        }
        saldi.push({ id: accS.id, valore: round2(m.importo), differenza: m.differenza || null, mid: m.id, nome: accS.name });
        return;
      }
      if (m.genere === 'correzione') {
        // cambia la categoria di un movimento già nell'app (es. uno "da controllare")
        var i = tx.findIndex(function (t) { return t.id === m.rif; });
        if (i === -1) return;
        var vecchio = tx[i];
        var listaC = vecchio.type === 'entrata' ? inc : exp;
        var c = listaC.find(function (x) { return stesso(x.name, m.categoria); });
        if (!c) { c = { id: uid(), name: String(m.categoria).trim(), color: CATEGORY_PALETTE[listaC.length % CATEGORY_PALETTE.length], icon: '' }; listaC.push(c); }
        tx[i] = Object.assign({}, vecchio, { category: c.name, daControllare: false });
        aggiunti.push({ nota: (vecchio.note || vecchio.category) + ' → ' + c.name, importo: vecchio.amount, tipo: vecchio.type, conto: '', correzione: true });
        return;
      }
      var pagamento = m.genere === 'pagamento';
      var tipo = pagamento ? 'uscita' : (m.tipo === 'entrata' ? 'entrata' : 'uscita');
      var importo = round2(m.importo);
      if (!(importo > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(m.data || '')) return;
      var lista = tipo === 'entrata' ? inc : exp;
      var controllare = false;
      if (m.indovina) {
        var ind = indovinaCategoria(m.nota, tipo, tx, lista);
        m = Object.assign({}, m, { categoria: ind.nome });
        controllare = !ind.sicura;
      }
      var cat = lista.find(function (c) { return stesso(c.name, m.categoria); });
      if (!cat) {
        cat = { id: uid(), name: String(m.categoria || 'Altro').trim() || 'Altro', color: CATEGORY_PALETTE[lista.length % CATEGORY_PALETTE.length], icon: '' };
        lista.push(cat);
      }
      var acc = m.conto ? accounts.find(function (a) { return stesso(a.name, m.conto) || stesso(a.bank, m.conto); }) : null;
      var accId = acc ? acc.id : null;
      if (pagamento) {
        // da pagare più avanti: va tra i Pagamenti futuri; il giorno della scadenza diventa un movimento da solo
        upcoming.push({ id: txId, label: m.nota || cat.name, amount: importo, date: m.data, category: cat.name, recurrence: 'none',
          accountId: accId, time: '', endDate: '', customValue: '1', customUnit: 'months', daClaude: true });
        aggiunti.push({ nota: m.nota || cat.name, importo: importo, tipo: tipo, conto: acc ? acc.name : '', scadenza: m.data });
        return;
      }
      if (accId) {
        accounts = accounts.map(function (a) { return a.id === accId ? Object.assign({}, a, { balance: round2(a.balance + (tipo === 'entrata' ? importo : -importo)) }) : a; });
      }
      var nuovo = { id: txId, category: cat.name, amount: importo, type: tipo, date: m.data, note: m.nota || '', accountId: accId, daClaude: true };
      if (controllare) nuovo.daControllare = true;
      tx.push(nuovo);
      aggiunti.push({ nota: (m.nota || cat.name) + (m.indovina ? ' (' + cat.name + (controllare ? ', da controllare' : '') + ')' : ''), importo: importo, tipo: tipo, conto: acc ? acc.name : '' });
    });
    saldi.forEach(function (x) {
      var acc = accounts.find(function (a) { return a.id === x.id; });
      var start = typeof acc.startBalance === 'number' ? acc.startBalance : round2((Number(acc.balance) || 0) - sommaMovimenti(acc.id, state.transactions));
      var scarto = round2(x.valore - (start + sommaMovimenti(acc.id, tx)));
      if (x.differenza && Math.abs(scarto) >= 0.01) {
        // lo scarto diventa un movimento vero (es. "Libri ai mercatini" pagati in contanti e mai segnati)
        var tipoD = scarto < 0 ? 'uscita' : 'entrata';
        var listaD = tipoD === 'entrata' ? inc : exp;
        var catD = listaD.find(function (c) { return stesso(c.name, x.differenza.categoria); });
        if (!catD) { catD = { id: uid(), name: String(x.differenza.categoria).trim(), color: CATEGORY_PALETTE[listaD.length % CATEGORY_PALETTE.length], icon: '' }; listaD.push(catD); }
        tx.push({ id: 'c-' + x.mid + '-diff', category: catD.name, amount: Math.abs(scarto), type: tipoD, date: x.differenza.data, note: x.differenza.nota || '', accountId: acc.id, daClaude: true });
        aggiunti.push({ nota: (x.differenza.nota || catD.name) + ' (' + x.nome + ')', importo: Math.abs(scarto), tipo: tipoD, conto: x.nome });
      }
      accounts = impostaSaldo(accounts, x.id, x.valore, tx);
      aggiunti.push({ nota: 'Saldo di ' + x.nome + ' allineato al conto vero', importo: x.valore, tipo: 'entrata', conto: '', saldo: true });
    });
    return { tx: tx, accounts: accounts, exp: exp, inc: inc, upcoming: upcoming, aggiunti: aggiunti, ids: ids };
  }

  function chiamaCassetta(percorso, corpo) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var t = ctrl ? setTimeout(function () { ctrl.abort(); }, 10000) : null;
    return fetch(CASSETTA_URL + percorso, {
      method: 'POST', cache: 'no-store',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + state.cassettaKey },
      body: JSON.stringify(corpo), signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (t) clearTimeout(t);
      return r.json().catch(function () { return {}; }).then(function (j) { return { stato: r.status, j: j }; });
    }, function (e) { if (t) clearTimeout(t); throw e; });
  }

  function controllaCassetta(forza) {
    if (!state.cassettaKey || cassettaOccupata) return;
    if (!forza && Date.now() - cassettaUltimo < 20000) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { if (forza) update({ cassettaStato: 'Sei senza connessione: riprovo alla prossima apertura.' }); return; }
    cassettaOccupata = true; cassettaUltimo = Date.now();
    var nomi = function (l) { return l.map(function (c) { return c.name; }); };
    var nomeConto = function (id) { var a = id ? state.accounts.find(function (x) { return x.id === id; }) : null; return a ? a.name : ''; };
    var limite = isoFromDate(new Date(Date.now() - 60 * 86400000));
    // per Claude: cosa è già programmato o segnato, così non propone doppioni (le bollette lette dalla posta)
    chiamaCassetta('/prendi', {
      conti: state.accounts.map(function (a) { return a.name; }),
      saldi: state.accounts.map(function (a) { return { nome: a.name, importo: a.balance, escluso: !!a.excludeFromTotal }; }),
      categorie: { uscita: nomi(state.expenseCategories), entrata: nomi(state.incomeCategories) },
      pagamenti: state.upcoming.map(function (u) {
        return { nome: u.label, importo: u.amount, data: u.date, categoria: u.category || '', conto: nomeConto(u.accountId), ricorrenza: u.recurrence || 'none', fino: u.endDate || '' };
      }),
      movimenti: state.transactions.filter(function (t) { return String(t.date) >= limite; })
        .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); }).slice(0, 600)
        .map(function (t) { return { id: String(t.id), data: t.date, tipo: t.type, importo: t.amount, categoria: t.category, conto: nomeConto(t.accountId), nota: t.note || '', controllare: !!t.daControllare }; })
    }).then(function (r) {
      if (r.stato === 401) { cassettaOccupata = false; update({ cassettaStato: 'La chiave non è giusta: controllala nelle impostazioni.' }); return; }
      if (r.stato !== 200 || !Array.isArray(r.j.movimenti)) { cassettaOccupata = false; update({ cassettaStato: 'La cassetta non risponde bene (' + r.stato + '): riprovo più tardi.' }); return; }
      var ora = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
      if (!r.j.movimenti.length) { cassettaOccupata = false; update({ cassettaStato: 'Controllata alle ' + ora + ': niente di nuovo.' }); return; }
      var esito = aggiungiDaCassetta(r.j.movimenti);
      var p = { cassettaStato: 'Controllata alle ' + ora + ': ' + (esito.aggiunti.length === 1 ? '1 voce aggiunta.' : esito.aggiunti.length + ' voci aggiunte.') };
      if (esito.aggiunti.length) {
        Object.assign(p, { transactions: esito.tx, accounts: esito.accounts, expenseCategories: esito.exp, incomeCategories: esito.inc, upcoming: esito.upcoming, cassettaAvviso: esito.aggiunti });
        Object.assign(state, p);
        postDuePayments(); // un pagamento già scaduto diventa subito movimento
        p = {};
      }
      update(p);
      // solo dopo averli salvati si tolgono dalla cassetta; se questo passo non riesce, al prossimo giro
      // tornano ma vengono saltati perché il loro id è già tra i movimenti
      // dopo aver aggiunto qualcosa si rimanda subito l'elenco aggiornato (così il controllo serale vede i "da controllare")
      var ancora = esito.aggiunti.length > 0;
      return chiamaCassetta('/fatto', { ids: esito.ids }).then(function () { cassettaOccupata = false; if (ancora) controllaCassetta(true); }, function () { cassettaOccupata = false; });
    }).catch(function () {
      cassettaOccupata = false;
      update({ cassettaStato: 'Non riesco a raggiungere la cassetta: riprovo alla prossima apertura.' });
    });
  }

  function renderCassettaBanner(s) {
    var a = s.cassettaAvviso;
    if (!a || !a.length) return '';
    var righe = a.slice(0, 6).map(function (m) {
      if (m.correzione) return '<li>Categoria corretta: ' + esc(m.nota) + '</li>';
      if (m.saldo) return '<li>' + esc(m.nota) + ': <strong>' + fmt(m.importo) + '</strong></li>';
      return '<li>' + esc(m.nota) + ' &middot; <strong>' + (m.tipo === 'entrata' ? '+' : '−') + fmt(m.importo) + '</strong>' + (m.conto ? ' <span class="muted">(' + esc(m.conto) + ')</span>' : '') +
        (m.scadenza ? ' <span class="muted">&middot; programmato per il ' + esc(fmtDate(m.scadenza)) + '</span>' : '') + '</li>';
    }).join('') + (a.length > 6 ? '<li class="muted">e altri ' + (a.length - 6) + '</li>' : '');
    return '<div class="card" role="status" style="padding:14px 16px;gap:8px;border-color:rgba(var(--accent-rgb),0.4);background:rgba(var(--accent-rgb),0.07);">' +
      '<div class="row"><div style="font-size:13px;font-weight:600;">Aggiunti da Claude: ' + (a.length === 1 ? '1 voce' : a.length + ' voci') + '</div>' +
      '<button class="icon-btn" data-action="chiudi-avviso-cassetta" aria-label="Chiudi avviso">' + xIcon() + '</button></div>' +
      '<ul style="margin:0;padding-left:18px;font-size:13px;display:flex;flex-direction:column;gap:3px;">' + righe + '</ul></div>';
  }

  function renderCassettaPanel(s) {
    var html = '<div class="card"><div class="section-title">Spese da Claude</div>' +
      '<div class="muted" style="font-size:12px;">Scrivi le spese a Claude in chat: lui le mette in una cassetta e l\'app le aggiunge da sola tra i movimenti la prossima volta che la apri con internet. La chiave resta solo su questo dispositivo.</div>';
    if (!s.cassettaKey) {
      html += '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">' +
        '<input class="text-input" type="password" autocomplete="off" data-field="cassettaKeyInput" value="' + esc(s.cassettaKeyInput) + '" placeholder="Chiave per leggere" style="flex:1 1 180px;">' +
        '<button class="btn btn-primary" data-action="cassetta-salva-chiave">Salva</button></div>';
    } else {
      if (s.cassettaStato) html += '<div style="font-size:13px;font-weight:600;" role="status">' + esc(s.cassettaStato) + '</div>';
      html += '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">' +
        '<button class="btn btn-dark" data-action="cassetta-controlla">Controlla adesso</button>' +
        '<button class="btn-link" data-action="cassetta-togli-chiave">Togli la chiave da questo dispositivo</button></div>';
    }
    return html + '</div>';
  }

  function renderSyncBanner() {
    if (!sincro || !sincro.disponibile || sincro.stato().fase !== 'da-riconnettere') return '';
    return '<div class="card" style="flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:12px 16px;border-style:dashed;">' +
      '<div style="font-size:13px;">' + (sincro.daInviare() ? 'Hai modifiche da sincronizzare.' : 'Sincronizza per vedere le novità dagli altri dispositivi.') + '</div>' +
      '<button class="btn btn-dark" data-action="sync-now">Sincronizza</button></div>';
  }

  function renderBackupPanel(s) {
    var html = '<div class="card">' +
      '<div class="section-title">Backup</div>' +
      '<div class="muted" style="font-size:12px;">Esporta un file con tutti i tuoi dati (conti, movimenti, debiti, pagamenti, portafogli, categorie, storico) per non perderli se cambi telefono o cancelli i dati del browser. Le chiavi API non vengono incluse. Il file contiene i tuoi dati finanziari: tienilo in un posto privato.</div>' +
      '<div style="font-size:12px;">Ultimo backup: <strong>' + (s.lastBackupAt ? fmtDate(s.lastBackupAt) : 'mai') + '</strong></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">' +
      '<button class="btn btn-primary" data-action="export-backup">Esporta backup (.json)</button>' +
      '<label class="btn btn-ghost" style="cursor:pointer;">Importa backup<input type="file" accept=".json" data-action="import-backup-file" style="display:none;"></label>' +
      '</div>';
    if (s.backupError) html += '<div style="color:' + NEGATIVE + ';font-size:12px;">' + esc(s.backupError) + '</div>';
    if (s.backupPreview) {
      html += '<div style="border:1px solid ' + WARN + ';border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;">' +
        '<div style="font-size:13px;font-weight:600;">Sostituire i dati attuali con questo backup?</div>' +
        '<div class="muted" style="font-size:12px;">Contiene: ' + esc(s.backupPreview.summary) + (s.backupPreview.exportedAt ? ' &middot; esportato il ' + fmtDate(s.backupPreview.exportedAt) : '') + '. I dati attuali verranno sovrascritti.</div>' +
        '<div style="display:flex;gap:10px;"><button class="btn btn-dark" data-action="confirm-restore-backup">Sostituisci</button><button class="btn btn-ghost" data-action="cancel-restore-backup">Annulla</button></div>' +
        '</div>';
    }
    html += '</div>';
    return html;
  }

  function renderResetPanel(s) {
    if (!s.showResetConfirm) {
      return '<div style="text-align:center;padding-top:4px;"><button class="btn-link" data-action="toggle-reset-confirm" style="color:' + NEGATIVE + ';">Reimposta tutti i dati</button></div>';
    }
    return '<div style="border:1px solid ' + NEGATIVE + ';border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:10px;">' +
      '<div style="font-size:13px;font-weight:600;color:' + NEGATIVE + ';">Questo cancella conti, movimenti, debiti, pagamenti futuri e portafogli. Non si può annullare.</div>' +
      '<div class="muted" style="font-size:12px;">Per confermare inserisci il codice di sicurezza.</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">' +
      '<input class="text-input" type="password" inputmode="numeric" data-field="resetCodeInput" value="' + esc(s.resetCodeInput) + '" placeholder="Codice" style="width:120px;">' +
      '<button class="btn btn-dark" style="background:' + NEGATIVE + ';" data-action="confirm-reset">Cancella tutto</button>' +
      '<button class="btn btn-ghost" data-action="toggle-reset-confirm">Annulla</button>' +
      '</div>' +
      (s.resetError ? '<div style="color:' + NEGATIVE + ';font-size:12px;">' + esc(s.resetError) + '</div>' : '') +
      '</div>';
  }

  function advanceDate(d, recurrence, customValue, customUnit) {
    if (recurrence === 'daily') return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    if (recurrence === 'weekly') return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7);
    if (recurrence === 'monthly') return new Date(d.getFullYear(), d.getMonth() + 1, d.getDate());
    if (recurrence === 'quarterly') return new Date(d.getFullYear(), d.getMonth() + 3, d.getDate());
    if (recurrence === 'semiannual') return new Date(d.getFullYear(), d.getMonth() + 6, d.getDate());
    if (recurrence === 'yearly') return new Date(d.getFullYear() + 1, d.getMonth(), d.getDate());
    if (recurrence === 'custom') {
      var n = Math.max(1, parseInt(customValue, 10) || 1);
      if (customUnit === 'days') return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
      if (customUnit === 'weeks') return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n * 7);
      return new Date(d.getFullYear(), d.getMonth() + n, d.getDate());
    }
    return null;
  }

  function nextOccurrence(u, startOfDay) {
    var d = giornoLocale(u.date);
    var recurrence = u.recurrence || 'none';
    if (recurrence === 'none' || recurrence === '') return d;
    var endDate = u.endDate ? new Date(u.endDate + 'T23:59:59') : null;
    var guard = 0;
    while (d < startOfDay && guard < 3000) {
      var next = advanceDate(d, recurrence, u.customValue, u.customUnit);
      if (!next) break;
      d = next;
      guard++;
      if (endDate && d > endDate) return null;
    }
    if (endDate && d > endDate) return null;
    return d;
  }

  function renderHeader(s, netWorth, totalAccounts, totalPortfolio, totalDebt, totalCredit, urgentCount, urgentTotal, goalPct) {
    var stat = function (nome, valore, vista) {
      return '<button type="button" class="hero-voce" data-action="vai" data-vista="' + vista + '"><span>' + nome + '</span><strong>' + valore + '</strong></button>';
    };
    // confronto con l'ultimo mese salvato nello storico
    var chiave = monthKey(), prec = (s.history || []).filter(function (h) { return h.m < chiave; }).sort(function (a, b) { return a.m < b.m ? 1 : -1; })[0];
    var diff = prec ? round2(netWorth - prec.nw) : 0;
    var goalEdit = s.editGoal
      ? '<div class="hero-modifica">' +
        '<input class="text-input" type="text" inputmode="decimal" data-field="goalCurrentInput" value="' + esc(s.goalCurrentInput) + '" placeholder="Attuale" aria-label="Quanto hai messo da parte">' +
        '<span>di</span>' +
        '<input class="text-input" type="text" inputmode="decimal" data-field="goalTargetInput" value="' + esc(s.goalTargetInput) + '" placeholder="Obiettivo" aria-label="Obiettivo">' +
        '<button class="btn" data-action="save-goal" style="background:var(--surface);color:var(--ink);">Salva</button></div>'
      : '';
    return '<section class="hero">' +
      '<div><div class="hero-nome">Patrimonio netto</div><div class="hero-totale" style="--cifre:' + Math.max(10, fmt(netWorth).length) + ';">' + cifra('nw', netWorth) + '</div>' +
      (prec ? '<div class="hero-nome">' + (diff >= 0 ? '+' : '−') + fmt(Math.abs(diff)) + ' da ' + monthLabel(prec.m, true).replace(/ \d+$/, '') + '</div>' : '') + '</div>' +
      '<div class="hero-voci">' + stat('Conti', cifra('conti', totalAccounts), 'conti') + stat('Portafoglio', cifra('port', totalPortfolio), 'conti') +
      stat('Devo', cifra('devo', totalDebt), 'conti') + stat('Mi devono', cifra('cred', totalCredit), 'conti') + '</div>' +
      '<button type="button" class="hero-riga" data-action="vai" data-vista="futuri"><span>' + (urgentCount ? (urgentCount === 1 ? '1 pagamento' : urgentCount + ' pagamenti') + ' nei prossimi 7 giorni' : 'Nessun pagamento nei prossimi 7 giorni') + '</span>' + (urgentCount ? '<strong>' + fmt(urgentTotal) + '</strong>' : '') + '</button>' +
      '<div class="hero-obiettivo"><div class="row"><span class="hero-ob-nome">' + esc(s.goal.label) + '</span><button class="btn-link" data-action="toggle-edit-goal">' + (s.editGoal ? 'Annulla' : 'Modifica') + '</button></div>' + goalEdit +
      '<div class="hero-barra"><div class="bar-fill" style="width:' + goalPct + '%;"></div></div>' +
      '<div class="row hero-nome"><span>' + fmt(s.goal.current) + ' di ' + fmt(s.goal.target) + '</span><span>' + Math.round(goalPct) + '%</span></div></div>' +
      '</section>';
  }

  // Una riga: nome, valore e giudizio. Il consiglio si apre toccandola.
  function insightCard(title, value, status, color, bg, tip) {
    return '<details class="indice"><summary><span class="indice-nome">' + title + '</span><span class="indice-valore">' + value + '</span><span class="indice-stato"><i style="background:' + color + ';"></i>' + status + '</span></summary><p>' + tip + '</p></details>';
  }

  function monthExpenseByCategory(s, key, isNeutral) {
    var by = {};
    s.transactions.forEach(function (t) {
      if (t.type !== 'uscita' || String(t.date).slice(0, 7) !== key || isNeutral(t)) return;
      by[t.category] = (by[t.category] || 0) + Number(t.amount || 0);
    });
    return by;
  }

  function renderInsights(s, totalAccounts, totalDebt, monthlyIncome, monthlyExpense, isNeutral) {
    var cards = [];
    if (monthlyExpense > 0) {
      var months = totalAccounts / monthlyExpense;
      if (months >= 6) cards.push(insightCard('Fondo di emergenza', months.toFixed(1).replace('.', ',') + ' mesi', 'Ottimo', ACCENT, 'rgba(var(--accent-rgb),0.1)', 'Hai una riserva solida per gli imprevisti: puoi destinare il resto a risparmio o investimenti.'));
      else if (months >= 3) cards.push(insightCard('Fondo di emergenza', months.toFixed(1).replace('.', ',') + ' mesi', 'Adeguato', WARN, 'rgba(var(--warn-rgb),0.1)', 'Un obiettivo comune è arrivare a coprire 6 mesi di spese prima di investire tutto il resto.'));
      else cards.push(insightCard('Fondo di emergenza', months.toFixed(1).replace('.', ',') + ' mesi', 'Basso', NEGATIVE, 'rgba(var(--negative-rgb),0.1)', 'Prima regola di base: costruisci un fondo di emergenza di 3-6 mesi di spese, tenuto liquido.'));
    } else {
      cards.push(insightCard('Fondo di emergenza', '&mdash;', 'N/D', 'var(--muted)', 'var(--divider)', 'Registra qualche uscita mensile per calcolare quanti mesi di spese copri con la liquidità.'));
    }
    if (monthlyIncome > 0) {
      var rate = (monthlyIncome - monthlyExpense) / monthlyIncome * 100;
      if (rate < 0) cards.push(insightCard('Risparmio del mese', rate.toFixed(0) + '%', 'Attenzione', NEGATIVE, 'rgba(var(--negative-rgb),0.1)', 'Questo mese le uscite superano le entrate: rivedi le voci di spesa più alte.'));
      else if (rate >= 20) cards.push(insightCard('Risparmio del mese', rate.toFixed(0) + '%', 'Ottimo', ACCENT, 'rgba(var(--accent-rgb),0.1)', 'Un tasso di risparmio del 20% o più è un ottimo punto di partenza per investire con regolarità. Gli acquisti di titoli contano come risparmio, non come spesa.'));
      else if (rate >= 10) cards.push(insightCard('Risparmio del mese', rate.toFixed(0) + '%', 'Buono', WARN, 'rgba(var(--warn-rgb),0.1)', 'Sei sulla buona strada: prova ad avvicinarti al 20% di risparmio sul reddito.'));
      else cards.push(insightCard('Risparmio del mese', rate.toFixed(0) + '%', 'Basso', NEGATIVE, 'rgba(var(--negative-rgb),0.1)', '"Prima paga te stesso": prova a mettere da parte una quota fissa appena arriva lo stipendio.'));
    } else {
      cards.push(insightCard('Risparmio del mese', '&mdash;', 'N/D', 'var(--muted)', 'var(--divider)', 'Registra un’entrata questo mese per calcolare quanto riesci a risparmiare.'));
    }
    if (totalDebt <= 0) cards.push(insightCard('Debiti', fmt(0), 'A posto', ACCENT, 'rgba(var(--accent-rgb),0.1)', 'Nessun debito aperto: la liquidità in eccesso può andare a risparmio o investimenti.'));
    else if (totalDebt > totalAccounts) cards.push(insightCard('Debiti', fmt(totalDebt), 'Priorità', NEGATIVE, 'rgba(var(--negative-rgb),0.1)', 'I debiti superano la liquidità disponibile: prima di investire, valuta di saldarli, specie se a tasso alto.'));
    else cards.push(insightCard('Debiti', fmt(totalDebt), 'Da monitorare', WARN, 'rgba(var(--warn-rgb),0.1)', 'Hai debiti aperti: un debito "cattivo" (tasso alto, beni che si svalutano) va saldato prima di investire.'));

    var budgeted = s.expenseCategories.filter(function (c) { return Number(c.budget) > 0; });
    if (budgeted.length) {
      var spentNow = monthExpenseByCategory(s, monthKey(), isNeutral);
      var over = budgeted.filter(function (c) { return (spentNow[c.name] || 0) > Number(c.budget); });
      var near = budgeted.filter(function (c) { var v = spentNow[c.name] || 0; return v <= Number(c.budget) && v >= Number(c.budget) * 0.8; });
      if (over.length) cards.push(insightCard('Budget del mese', over.length + ' su ' + budgeted.length + ' sforati', 'Attenzione', NEGATIVE, 'rgba(var(--negative-rgb),0.1)', 'Sforati: ' + over.map(function (c) { return esc(c.name); }).join(', ') + '. Dettaglio in "Mese per mese".'));
      else if (near.length) cards.push(insightCard('Budget del mese', near.length + ' vicini al limite', 'Da monitorare', WARN, 'rgba(var(--warn-rgb),0.1)', 'Oltre l\'80%: ' + near.map(function (c) { return esc(c.name); }).join(', ') + '.'));
      else cards.push(insightCard('Budget del mese', 'Tutto nei limiti', 'Ottimo', ACCENT, 'rgba(var(--accent-rgb),0.1)', budgeted.length + (budgeted.length === 1 ? ' categoria' : ' categorie') + ' con budget, nessuna sforata.'));
    }

    return '<div class="card"><h2 class="section-title">Salute finanziaria</h2><div class="indici">' + cards.join('') + '</div></div>';
  }

  function renderTxSection(s, periodTx, periodIncome, periodExpense, periodNet, maxBar, isNeutral, periodMoved) {
    var periodi = segmenti('periodo', [{ key: 'giorno', label: 'Giorno' }, { key: 'settimana', label: 'Settimana' }, { key: 'mese', label: 'Mese' }, { key: 'anno', label: 'Anno' }, { key: 'custom', label: 'Intervallo' }],
      s.period, function (v) { return 'data-action="pick-period" data-key="' + v.key + '"'; });
    var customRange = s.period === 'custom'
      ? '<div class="intervallo"><label>Dal<input class="text-input" type="date" data-field="customFrom" value="' + esc(s.customFrom) + '"></label><label>al<input class="text-input" type="date" data-field="customTo" value="' + esc(s.customTo) + '"></label></div>' : '';

    var allCats = s.expenseCategories.concat(s.incomeCategories);
    var expenseByCat = {};
    periodTx.filter(function (t) { return t.type === 'uscita' && !isNeutral(t); }).forEach(function (t) { expenseByCat[t.category] = (expenseByCat[t.category] || 0) + Number(t.amount || 0); });
    var topCats = Object.keys(expenseByCat).map(function (name) { return [name, expenseByCat[name]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6);
    var maxCatVal = topCats.length ? Math.max(1, topCats[0][1]) : 1;
    var topCatsHtml = topCats.length > 1 || s.txCategoryFilter ? (
      '<div class="gruppo" data-anima="righe"><div class="gruppo-nome">Dove spendo di più</div>' +
      topCats.map(function (pair) {
        var meta = catMeta(allCats, pair[0]), active = s.txCategoryFilter === pair[0];
        return '<button type="button" class="riga-cat' + (active ? ' attiva' : '') + '" aria-pressed="' + active + '" data-action="filter-tx-category" data-cat="' + esc(pair[0]) + '">' + avatarHtml(meta, 28) +
          '<span class="riga-cat-corpo"><span class="row"><span class="riga-cat-nome">' + esc(pair[0]) + '</span><span class="cifra">' + fmt(pair[1]) + '</span></span>' +
          '<span class="bar-track"><span class="bar-fill" style="background:' + meta.color + ';width:' + (pair[1] / maxCatVal * 100) + '%;"></span></span></span></button>';
      }).join('') + '</div>'
    ) : '';
    var filterNotice = s.txCategoryFilter ? '<div class="row avviso-filtro"><span>Solo <strong>' + esc(s.txCategoryFilter) + '</strong></span><button class="btn-link" data-action="clear-tx-category-filter">Mostra tutto</button></div>' : '';
    var txSource = s.txCategoryFilter ? periodTx.filter(function (t) { return t.category === s.txCategoryFilter; }) : periodTx;

    var TX_PAGE = 100;
    var txMore = (!s.txShowAll && txSource.length > TX_PAGE)
      ? '<div style="text-align:center;padding:12px 0 0;"><button class="btn btn-ghost" data-action="toggle" data-field="txShowAll">Mostra tutti i ' + txSource.length + ' movimenti</button></div>' : '';
    var off = s.periodOffset || 0;
    var freccia = function (delta, spento, aria) {
      return '<button type="button" class="tondo-btn" data-action="shift-period" data-delta="' + delta + '" aria-label="' + aria + '"' + (spento ? ' disabled' : '') + '>' + icona(delta < 0 ? '<path d="m14.5 6-6 6 6 6"/>' : '<path d="m9.5 6 6 6-6 6"/>', 20) + '</button>';
    };
    var conto = txSource.length + (txSource.length === 1 ? ' movimento' : ' movimenti');
    var periodNav = s.period === 'custom' ? '' :
      '<div class="periodo-nav">' + freccia(-1, false, 'Periodo precedente') + '<div aria-live="polite"><strong>' + esc(periodNavLabel(s.period, off)) + '</strong><span>' + conto + '</span></div>' + freccia(1, off >= 0, 'Periodo successivo') + '</div>';

    // elenco raggruppato per giorno, come un registro: a destra il netto della giornata
    var ordinati = txSource.map(function (t, i) { return { t: t, i: i }; }).sort(function (a, b) { return a.t.date < b.t.date ? 1 : a.t.date > b.t.date ? -1 : b.i - a.i; })
      .slice(0, s.txShowAll ? txSource.length : TX_PAGE).map(function (x) { return x.t; });
    var nettoGiorno = {}, quanti = {}; // il netto si mostra solo se quel giorno ci sono almeno due movimenti
    txSource.forEach(function (t) { quanti[t.date] = (quanti[t.date] || 0) + 1; if (!isNeutral(t)) nettoGiorno[t.date] = (nettoGiorno[t.date] || 0) + (t.type === 'entrata' ? 1 : -1) * Number(t.amount || 0); });
    var giorno = null, txList = '';
    ordinati.forEach(function (t) {
      if (t.date !== giorno) {
        if (giorno !== null) txList += '</div>';
        giorno = t.date;
        txList += '<div class="giornata">' + (s.period === 'giorno' ? '' : '<div class="giornata-testa"><span>' + giornoParlato(t.date) + '</span><i></i><span class="cifra">' + (nettoGiorno[t.date] === undefined || quanti[t.date] < 2 ? '' : testoCifra(nettoGiorno[t.date], true)) + '</span></div>');
      }
      var neutral = isNeutral(t);
      var acc = t.accountId ? s.accounts.find(function (a) { return a.id === t.accountId; }) : null;
      var auto = String(t.id).indexOf('auto-') === 0;
      var nota = t.note === 'Aggiunto automaticamente da un pagamento futuro' ? '' : String(t.note || '').trim();
      var sotto = [];
      if (t.daControllare) sotto.push('<span class="controlla">Categoria da controllare</span>');
      if (nota) sotto.push(esc(t.category));
      if (acc) sotto.push(esc(acc.name));
      if (auto) sotto.push('pagamento programmato');
      if (neutral) sotto.push('fuori dai totali');
      txList += rigaVoce({ azione: 'start-edit-tx', id: t.id, prima: avatarHtml(catMeta(allCats, t.category), 36), titolo: esc(nota || t.category), sotto: sotto.join(' · '),
        importo: (t.type === 'entrata' ? '+' : '−') + fmt(t.amount), colore: neutral ? 'var(--muted)' : (t.type === 'entrata' ? ACCENT : 'var(--ink)') });
    });
    if (giorno !== null) txList += '</div>';
    var vuoto = '<div class="vuoto"><p>Nessun movimento ' + (s.period === 'giorno' && off === 0 ? 'oggi' : 'in questo periodo') + '</p><button type="button" class="btn btn-ghost" data-action="toggle" data-field="showAddTx">Aggiungi movimento</button></div>';

    var barra = function (nome, chiave, valore, colore) {
      return '<div class="flusso"><span>' + nome + '</span><span class="bar-track"><span class="bar-fill" style="background:' + colore + ';width:' + (valore / maxBar * 100) + '%;"></span></span><strong>' + cifra(chiave, valore) + '</strong></div>';
    };
    return '<div class="card card-periodo" data-swipe="period">' + periodi + customRange + periodNav +
      '<div class="striscia"><div class="striscia-corpo">' +
      '<div class="totali" data-anima="righe"><div class="netto"><span>Netto</span><strong style="color:' + (periodNet >= 0 ? ACCENT : NEGATIVE) + ';">' + cifra('net', periodNet, true) + '</strong></div>' +
      barra('Entrate', 'ent', periodIncome, ACCENT) + barra('Uscite', 'usc', periodExpense, NEGATIVE) +
      (Math.abs(periodMoved) >= 0.005 ? '<div class="flusso flusso-extra" title="Giroconti e acquisti o vendite di titoli: non sono spese, quindi restano fuori da entrate e uscite"><span>' + (periodMoved >= 0 ? 'Investito o spostato' : 'Rientrato da investimenti') + '</span><strong>' + fmt(Math.abs(periodMoved)) + '</strong></div>' : '') + '</div>' +
      topCatsHtml + filterNotice + '<div class="registro">' + (txList || vuoto) + txMore + '</div></div></div></div>' +
      '<div class="card card-strumenti"><details' + (s.showImport ? ' open' : '') + '><summary>Importa, esporta, stampa</summary><div class="strumenti">' +
      '<button class="btn btn-ghost" data-action="toggle" data-field="showImport">Importa</button><button class="btn btn-ghost" data-action="export-csv">Esporta CSV</button><button class="btn btn-ghost" data-action="print-page">Stampa o PDF</button></div>' + renderImportPanel(s) + '</details></div>';
  }

  // ---------- mese per mese ----------
  function lastMonthKeys(n) {
    var now = new Date(), keys = [];
    for (var i = n - 1; i >= 0; i--) keys.push(monthKey(new Date(now.getFullYear(), now.getMonth() - i, 1)));
    return keys;
  }
  // Inizio e fine di un periodo passato (off < 0): giorno, settimana (7 giorni), mese o anno.
  function shiftedRange(period, off, startOfDay) {
    var y = startOfDay.getFullYear(), m = startOfDay.getMonth(), d = startOfDay.getDate(), start, next;
    if (period === 'giorno') { start = new Date(y, m, d + off); next = new Date(y, m, d + off + 1); }
    else if (period === 'settimana') { start = new Date(y, m, d - 6 + off * 7); next = new Date(y, m, d + 1 + off * 7); }
    else if (period === 'anno') { start = new Date(y + off, 0, 1); next = new Date(y + off + 1, 0, 1); }
    else { start = new Date(y, m + off, 1); next = new Date(y, m + off + 1, 1); }
    return { start: start, end: new Date(next.getTime() - 1) };
  }
  function periodNavLabel(period, off) {
    var now = new Date(), sod = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
    var short = function (dt) { return dt.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }).replace('.', ''); };
    if (period === 'giorno') {
      if (off === 0) return 'Oggi';
      if (off === -1) return 'Ieri';
      return cap(new Date(sod.getFullYear(), sod.getMonth(), sod.getDate() + off).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, ''));
    }
    if (period === 'settimana') {
      if (off === 0) return 'Ultimi 7 giorni';
      var r = shiftedRange('settimana', off, sod);
      return short(r.start) + ' – ' + short(r.end);
    }
    if (period === 'anno') return String(sod.getFullYear() + off);
    return cap(new Date(sod.getFullYear(), sod.getMonth() + off, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }));
  }
  function prevMonthKey(key) {
    var y = parseInt(key.slice(0, 4), 10), m = parseInt(key.slice(5, 7), 10);
    return monthKey(new Date(y, m - 2, 1));
  }
  function monthLabel(key, long) {
    var d = new Date(parseInt(key.slice(0, 4), 10), parseInt(key.slice(5, 7), 10) - 1, 1);
    return long ? d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }) : d.toLocaleDateString('it-IT', { month: 'short' }).replace('.', '');
  }
  function fmtCompact(n) {
    var a = Math.abs(n);
    if (a >= 1000) return (n / 1000).toLocaleString('it-IT', { maximumFractionDigits: a >= 10000 ? 0 : 1 }) + 'k';
    return Math.round(n).toLocaleString('it-IT');
  }
  // Barra con angoli arrotondati solo in cima (appoggiata alla linea di base).
  function barPath(x, y, w, h, r) {
    if (h <= 0) return '';
    r = Math.min(r, w / 2, h);
    return 'M' + x + ',' + (y + h) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h) + 'Z';
  }
  function niceMax(v) {
    if (v <= 0) return 100;
    var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10));
    var steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    for (var i = 0; i < steps.length; i++) if (steps[i] * p >= v) return steps[i] * p;
    return 10 * p;
  }

  function renderMonthly(s, isNeutral) {
    var keys = lastMonthKeys(12);
    var byMonth = {};
    keys.forEach(function (k) { byMonth[k] = { inc: 0, exp: 0 }; });
    var hasAny = false;
    s.transactions.forEach(function (t) {
      var k = String(t.date).slice(0, 7);
      if (!byMonth[k] || isNeutral(t)) return;
      hasAny = true;
      if (t.type === 'entrata') byMonth[k].inc += Number(t.amount || 0); else byMonth[k].exp += Number(t.amount || 0);
    });
    var sel = keys.indexOf(s.monthViewKey) > -1 ? s.monthViewKey : keys[keys.length - 1];
    var prev = prevMonthKey(sel);

    var head = '<div class="row" style="flex-wrap:wrap;"><h2 class="section-title">Mese per mese</h2>' +
      '<div style="display:flex;gap:14px;font-size:12px;color:var(--muted);align-items:center;">' +
      '<span style="display:flex;align-items:center;gap:6px;"><span style="width:10px;height:10px;border-radius:3px;background:' + ACCENT + ';"></span>Entrate</span>' +
      '<span style="display:flex;align-items:center;gap:6px;"><span style="width:10px;height:10px;border-radius:3px;background:' + NEGATIVE + ';"></span>Uscite</span></div></div>';

    if (!hasAny) {
      return '<div class="card">' + head + '<div class="muted" style="font-size:13px;">Quando avrai movimenti in più mesi, qui vedrai l\'andamento degli ultimi 12 mesi e il confronto tra categorie.</div></div>';
    }

    // grafico a barre: entrate e uscite affiancate per ogni mese
    var W = 360, H = 180, padL = 34, padR = 4, padT = 8, padB = 22;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var max = 0;
    keys.forEach(function (k) { max = Math.max(max, byMonth[k].inc, byMonth[k].exp); });
    max = niceMax(max);
    var y = function (v) { return padT + plotH - (v / max) * plotH; };
    var groupW = plotW / keys.length;
    var barW = Math.max(5, Math.min(14, groupW / 2 - 3));
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="Entrate e uscite degli ultimi 12 mesi" data-anima="barre" style="display:block;font-family:\'Public Sans\',sans-serif;">';
    [0, 0.5, 1].forEach(function (f) {
      var gy = y(max * f);
      svg += '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + gy + '" y2="' + gy + '" stroke="var(--border)" stroke-width="1"' + (f === 0 ? '' : ' stroke-dasharray="3 4"') + '/>';
      svg += '<text x="' + (padL - 6) + '" y="' + (gy + 4) + '" text-anchor="end" font-size="11" fill="var(--muted)">' + fmtCompact(max * f) + '</text>';
    });
    keys.forEach(function (k, i) {
      var gx = padL + i * groupW;
      var cx = gx + groupW / 2;
      var d = byMonth[k];
      var isSel = k === sel;
      if (isSel) svg += '<rect x="' + (gx + 1) + '" y="' + padT + '" width="' + (groupW - 2) + '" height="' + plotH + '" rx="6" fill="var(--divider)"/>';
      svg += '<path class="colonna" d="' + barPath(cx - barW - 1, y(d.inc), barW, padT + plotH - y(d.inc), 4) + '" fill="' + ACCENT + '"/>';
      svg += '<path class="colonna" d="' + barPath(cx + 1, y(d.exp), barW, padT + plotH - y(d.exp), 4) + '" fill="' + NEGATIVE + '"/>';
      svg += '<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="' + (isSel ? 'var(--ink)' : 'var(--muted)') + '" font-weight="' + (isSel ? '700' : '400') + '">' + monthLabel(k) + '</text>';
      // area cliccabile più grande della barra, con tooltip nativo
      svg += '<rect data-action="pick-month" data-key="' + k + '" x="' + gx + '" y="0" width="' + groupW + '" height="' + H + '" fill="transparent" style="cursor:pointer;"><title>' + monthLabel(k, true) + ' — Entrate ' + fmt(d.inc) + ' · Uscite ' + fmt(d.exp) + ' · Netto ' + fmt(d.inc - d.exp) + '</title></rect>';
    });
    svg += '</svg>';

    // dettaglio del mese selezionato
    var cur = byMonth[sel] || { inc: 0, exp: 0 };
    var prevData = byMonth[prev];
    if (!prevData) {
      prevData = { inc: 0, exp: 0 };
      s.transactions.forEach(function (t) { if (String(t.date).slice(0, 7) === prev && !isNeutral(t)) { if (t.type === 'entrata') prevData.inc += Number(t.amount || 0); else prevData.exp += Number(t.amount || 0); } });
    }
    var net = cur.inc - cur.exp;
    var rate = cur.inc > 0 ? Math.round(net / cur.inc * 100) : null;
    var expDelta = cur.exp - prevData.exp;
    var tile = function (label, value, color, sub) {
      return '<div style="background:var(--surface-2);border-radius:12px;padding:12px 14px;"><div class="muted" style="font-size:12px;">' + label + '</div><div style="font-size:17px;font-weight:600;margin-top:4px;color:' + (color || 'var(--ink)') + ';">' + value + '</div>' + (sub ? '<div class="muted" style="font-size:11px;margin-top:2px;">' + sub + '</div>' : '') + '</div>';
    };
    var tiles = '<div class="grid-fit" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;">' +
      tile('Entrate', cifra('m-ent', cur.inc), ACCENT) +
      tile('Uscite', cifra('m-usc', cur.exp), NEGATIVE, prevData.exp > 0 ? (expDelta >= 0 ? '+' : '−') + fmt(Math.abs(expDelta)) + ' vs ' + monthLabel(prev) : '') +
      tile('Netto', cifra('m-net', net, true), net >= 0 ? ACCENT : NEGATIVE) +
      tile('Risparmio', rate === null ? '—' : rate + '%', null, 'sulle entrate del mese') +
      '</div>';

    var curCats = monthExpenseByCategory(s, sel, isNeutral);
    var prevCats = monthExpenseByCategory(s, prev, isNeutral);
    var names = {};
    Object.keys(curCats).forEach(function (n) { names[n] = true; });
    Object.keys(prevCats).forEach(function (n) { names[n] = true; });
    s.expenseCategories.forEach(function (c) { if (Number(c.budget) > 0) names[c.name] = true; });
    var allCats = s.expenseCategories.concat(s.incomeCategories);
    var rows = Object.keys(names).map(function (n) { return { name: n, cur: curCats[n] || 0, prev: prevCats[n] || 0 }; })
      .sort(function (a, b) { return b.cur - a.cur || b.prev - a.prev; })
      .map(function (r) {
        var meta = catMeta(allCats, r.name);
        var catObj = s.expenseCategories.find(function (c) { return c.name === r.name; });
        var budget = catObj ? Number(catObj.budget) || 0 : 0;
        var diff = r.cur - r.prev;
        var diffHtml = '';
        if (r.prev > 0 || r.cur > 0) {
          if (Math.abs(diff) < 0.005) diffHtml = '<span class="muted">= ' + monthLabel(prev) + '</span>';
          else diffHtml = '<span style="color:' + (diff > 0 ? NEGATIVE : ACCENT) + ';">' + (diff > 0 ? '▲ +' : '▼ −') + fmt(Math.abs(diff)) + '</span> <span class="muted">vs ' + monthLabel(prev) + '</span>';
        }
        var budgetHtml = '';
        if (budget > 0) {
          var pct = r.cur / budget;
          var bc = pct > 1 ? NEGATIVE : (pct >= 0.8 ? WARN : ACCENT);
          budgetHtml = '<div style="display:flex;align-items:center;gap:8px;margin-top:6px;"><div class="bar-track" style="height:6px;"><div class="bar-fill" style="background:' + bc + ';width:' + Math.min(100, pct * 100) + '%;"></div></div>' +
            '<span style="font-size:11px;white-space:nowrap;color:' + (pct > 1 ? NEGATIVE : 'var(--muted)') + ';">' + (pct > 1 ? 'Sforato: ' : '') + fmt(r.cur) + ' di ' + fmt(budget) + '</span></div>';
        }
        return '<div style="padding:9px 2px;border-bottom:1px solid var(--divider);"><div style="display:flex;align-items:center;gap:10px;">' + avatarHtml(meta, 26) +
          '<div style="flex:1;min-width:0;"><div style="display:flex;justify-content:space-between;gap:8px;"><span style="font-size:14px;font-weight:500;min-width:0;overflow-wrap:anywhere;">' + esc(r.name) + '</span><span class="cifra" style="font-size:14px;font-weight:600;">' + fmt(r.cur) + '</span></div>' +
          '<div style="font-size:11px;margin-top:2px;">' + diffHtml + '</div>' + budgetHtml + '</div></div></div>';
      }).join('');

    return '<div class="card">' + head +
      '<p class="muted testo-vuoto">Tocca un mese per vederne il dettaglio. Giroconti e acquisti di titoli sono esclusi</p>' +
      svg +
      '<div class="mese-scelto">' + monthLabel(sel, true) + '</div>' +
      tiles +
      '<div><div style="font-size:13px;font-weight:600;color:var(--muted);margin-bottom:4px;">Uscite per categoria</div>' + (rows || '<div class="muted" style="font-size:13px;">Nessuna uscita in questo mese.</div>') +
      '<div style="margin-top:10px;"><button class="btn btn-ghost" data-action="toggle-budgets">' + (s.showBudgets ? 'Chiudi categorie e budget' : 'Imposta budget e categorie') + '</button></div>' +
      (s.showBudgets ? ((s.showCreateCat && s.editingCatId != null) ? renderCreateCat(s) : '') + renderManageCategories(s) : '') + '</div>' +
      '</div>';
  }

  // ---------- andamento patrimonio ----------
  function renderNetWorthHistory(s) {
    var hist = (s.history || []).slice().sort(function (a, b) { return a.m < b.m ? -1 : 1; });
    var addForm = s.showAddHistory ? (
      '<div class="form-box" style="align-items:center;">' +
      '<span class="muted" style="font-size:12px;flex-basis:100%;">Aggiungi il patrimonio di un mese passato (es. da un vecchio estratto conto) per avere subito uno storico.</span>' +
      '<input class="text-input" type="month" data-field="newHistoryMonth" value="' + esc(s.newHistoryMonth) + '" max="' + monthKey() + '">' +
      '<input class="text-input" type="text" inputmode="decimal" data-field="newHistoryValue" value="' + esc(s.newHistoryValue) + '" placeholder="Patrimonio €" style="width:130px;">' +
      '<button class="btn btn-dark" data-action="add-history">Salva</button></div>'
    ) : '';
    var addBtn = '<div><button class="btn btn-ghost" data-action="toggle" data-field="showAddHistory">Aggiungi un mese passato</button></div>';
    var title = '<h2 class="section-title">Andamento patrimonio</h2>';

    if (hist.length < 2) {
      return '<div class="card">' + title +
        '<div class="muted" style="font-size:13px;">Lo storico si costruisce da solo: l\'app salva il tuo patrimonio netto una volta al mese. ' +
        (hist.length === 1 ? 'Primo punto salvato: ' + monthLabel(hist[0].m, true) + ' (' + fmt(hist[0].nw) + '). ' : '') +
        'Dal mese prossimo vedrai il grafico, oppure aggiungi a mano qualche mese passato.</div>' + addBtn + addForm + '</div>';
    }

    var ord = function (m) { return parseInt(m.slice(0, 4), 10) * 12 + parseInt(m.slice(5, 7), 10) - 1; };
    var o0 = ord(hist[0].m), o1 = ord(hist[hist.length - 1].m);
    var vals = hist.map(function (h) { return h.nw; });
    var vMax = niceMax(Math.max.apply(null, vals.concat([0])));
    var vMinRaw = Math.min.apply(null, vals.concat([0]));
    var vMin = vMinRaw < 0 ? -niceMax(-vMinRaw) : 0;
    var W = 360, H = 170, padL = 38, padR = 12, padT = 10, padB = 22;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var x = function (m) { return padL + (o1 === o0 ? plotW / 2 : (ord(m) - o0) / (o1 - o0) * plotW); };
    var y = function (v) { return padT + plotH - (v - vMin) / (vMax - vMin) * plotH; };

    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="Patrimonio netto nel tempo" data-anima="linea" style="display:block;font-family:\'Public Sans\',sans-serif;">';
    [vMin, (vMin + vMax) / 2, vMax].forEach(function (v, i) {
      svg += '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--border)" stroke-width="1"' + (i === 0 ? '' : ' stroke-dasharray="3 4"') + '/>';
      svg += '<text x="' + (padL - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="11" fill="var(--muted)">' + fmtCompact(v) + '</text>';
    });
    if (vMin < 0) svg += '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y(0) + '" y2="' + y(0) + '" stroke="var(--faint)" stroke-width="1"/>';
    var line = hist.map(function (h, i) { return (i ? 'L' : 'M') + x(h.m).toFixed(1) + ',' + y(h.nw).toFixed(1); }).join('');
    var base = y(Math.max(0, vMin));
    svg += '<path d="' + line + 'L' + x(hist[hist.length - 1].m).toFixed(1) + ',' + base + 'L' + x(hist[0].m).toFixed(1) + ',' + base + 'Z" class="area" fill="' + ACCENT + '" fill-opacity="0.08"/>';
    svg += '<path class="andamento" d="' + line + '" fill="none" stroke="' + ACCENT + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
    // etichette mesi: al massimo ~7 per non sovrapporle
    var step = Math.max(1, Math.ceil(hist.length / 7));
    hist.forEach(function (h, i) {
      var cx = x(h.m), cy = y(h.nw);
      svg += '<circle class="punto" cx="' + cx + '" cy="' + cy + '" r="4" fill="' + (h.manual ? 'var(--surface)' : ACCENT) + '" stroke="' + (h.manual ? ACCENT : 'var(--surface)') + '" stroke-width="2"/>';
      svg += '<circle cx="' + cx + '" cy="' + cy + '" r="14" fill="transparent"><title>' + monthLabel(h.m, true) + ': ' + fmt(h.nw) + (h.manual ? ' (inserito a mano)' : '') + '</title></circle>';
      if (i % step === 0 || i === hist.length - 1) {
        svg += '<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="var(--muted)">' + monthLabel(h.m) + (h.m.slice(5) === '01' || i === 0 ? ' ' + h.m.slice(2, 4) : '') + '</text>';
      }
    });
    svg += '</svg>';

    var last = hist[hist.length - 1], prev = hist[hist.length - 2], first = hist[0];
    var delta = function (a, b) {
      var d = a - b;
      var pct = b !== 0 ? ' (' + (d >= 0 ? '+' : '') + (d / Math.abs(b) * 100).toFixed(1).replace('.', ',') + '%)' : '';
      return '<span style="color:' + (d >= 0 ? ACCENT : NEGATIVE) + ';font-weight:600;">' + (d >= 0 ? '+' : '−') + fmt(Math.abs(d)) + pct + '</span>';
    };
    var summary = '<div style="display:flex;flex-wrap:wrap;gap:6px 18px;font-size:13px;">' +
      '<span>vs ' + monthLabel(prev.m, true) + ': ' + delta(last.nw, prev.nw) + '</span>' +
      (first !== prev ? '<span>da ' + monthLabel(first.m, true) + ': ' + delta(last.nw, first.nw) + '</span>' : '') + '</div>';

    var rows = hist.slice().reverse().slice(0, 12).map(function (h, i, arr) {
      var older = arr[i + 1];
      return '<div class="list-row" style="padding:7px 2px;"><span style="font-size:13px;text-transform:capitalize;">' + monthLabel(h.m, true) + (h.manual ? ' <span class="muted" style="font-size:11px;text-transform:none;">(a mano)</span>' : '') + '</span>' +
        '<span style="display:flex;align-items:center;gap:10px;font-size:13px;">' + (older ? '<span style="font-size:11px;color:' + (h.nw - older.nw >= 0 ? ACCENT : NEGATIVE) + ';">' + (h.nw - older.nw >= 0 ? '+' : '−') + fmt(Math.abs(h.nw - older.nw)) + '</span>' : '') +
        '<strong>' + fmt(h.nw) + '</strong>' + (h.manual ? '<button class="icon-btn" data-action="remove-history" data-key="' + h.m + '" aria-label="Rimuovi mese">' + xIcon() + '</button>' : '') + '</span></div>';
    }).join('');

    return '<div class="card">' + title + summary + svg +
      '<details><summary style="cursor:pointer;font-size:13px;color:var(--muted);">Valori mese per mese</summary><div style="margin-top:6px;">' + rows + '</div></details>' +
      addBtn + addForm + '</div>';
  }

  function renderImportPanel(s) {
    if (!s.showImport) return '';
    var html = '<div class="form-box" style="flex-direction:column;align-items:stretch;">' +
      '<div class="row" style="align-items:center;"><div style="font-size:14px;font-weight:600;">Importa movimenti da CSV, Excel o PDF</div><button class="btn-link" data-action="toggle" data-field="showImport">Chiudi</button></div>' +
      '<div class="muted" style="font-size:12px;">Funziona con estratti conto (anche export ufficiali di Trade Republic e Isybank), file Excel (anche con fogli Expenses/Income/Transfers) o PDF. Puoi selezionare più file insieme. Le righe vengono proposte per la revisione prima di essere aggiunte. La prima volta serve una connessione a internet per caricare le librerie di lettura.</div>' +
      '<input type="file" accept=".csv,.xlsx,.xls,.pdf" data-action="import-file" multiple style="margin-top:4px;">';
    if (s.importBusy) html += '<div class="muted" style="font-size:13px;">Analisi del file in corso...</div>';
    if (s.importError) html += '<div style="color:' + NEGATIVE + ';font-size:13px;">' + esc(s.importError) + '</div>';
    if (s.importSuccess) html += '<div style="color:' + ACCENT + ';font-size:13px;font-weight:600;">' + esc(s.importSuccess) + '</div>';
    html += '</div>';

    if (!s.importRows.length) return html;

    var newAccOpts = collectNewAccountOptions(s.importRows);
    var dupBadge = function (r) {
      if (!r.dup) return '';
      return r.dup === 'exact'
        ? '<span class="badge" style="background:rgba(var(--negative-rgb),0.1);color:' + NEGATIVE + ';">Già presente</span>'
        : '<span class="badge" style="background:rgba(var(--warn-rgb),0.12);color:var(--warn-ink);" title="Stessa data, importo e tipo di un movimento già salvato">Possibile doppione</span>';
    };
    var dupCount = s.importRows.filter(function (r) { return r.dup; }).length;

    var rows = s.importRows.map(function (r, idx) {
      if (r.kind === 'transfer') {
        return '<div class="list-row" style="flex-wrap:wrap;">' +
          '<input type="checkbox" data-action="toggle-import-row" data-idx="' + idx + '" ' + (r.include ? 'checked' : '') + ' style="margin:0;">' +
          '<span class="badge" style="background:var(--border);color:var(--ink);">Giroconto</span>' + dupBadge(r) +
          '<input class="text-input" type="date" data-import-field="date" data-idx="' + idx + '" value="' + esc(r.date) + '" style="width:132px;">' +
          '<select class="text-input" data-import-field="fromAccountChoice" data-idx="' + idx + '" style="width:140px;">' + accountSelectOptions(s.accounts, newAccOpts, r.fromAccountChoice) + '</select>' +
          '<span class="muted">&rarr;</span>' +
          '<select class="text-input" data-import-field="toAccountChoice" data-idx="' + idx + '" style="width:140px;">' + accountSelectOptions(s.accounts, newAccOpts, r.toAccountChoice) + '</select>' +
          '<input class="text-input" type="text" inputmode="decimal" data-import-field="amount" data-idx="' + idx + '" value="' + esc(r.amount) + '" style="width:90px;">' +
          '<button class="icon-btn" data-action="remove-import-row" data-idx="' + idx + '" aria-label="Rimuovi riga">' + xIcon() + '</button>' +
          '</div>';
      }
      var catList = r.type === 'entrata' ? s.incomeCategories : s.expenseCategories;
      var catNames = catList.map(function (c) { return c.name; });
      var extraCat = r.category && catNames.indexOf(r.category) === -1 ? [r.category] : [];
      var catOptions = catNames.concat(extraCat).map(function (name) {
        return '<option value="' + esc(name) + '"' + (r.category === name ? ' selected' : '') + '>' + esc(name) + (extraCat.indexOf(name) > -1 ? ' (nuova)' : '') + '</option>';
      }).join('');
      return '<div class="list-row" style="flex-wrap:wrap;' + (r.dup && !r.include ? 'opacity:0.6;' : '') + '">' +
        '<input type="checkbox" data-action="toggle-import-row" data-idx="' + idx + '" ' + (r.include ? 'checked' : '') + ' style="margin:0;">' + dupBadge(r) +
        '<input class="text-input" type="date" data-import-field="date" data-idx="' + idx + '" value="' + esc(r.date) + '" style="width:132px;">' +
        '<select class="text-input" data-import-field="type" data-idx="' + idx + '" style="width:88px;"><option value="uscita"' + (r.type === 'uscita' ? ' selected' : '') + '>Uscita</option><option value="entrata"' + (r.type === 'entrata' ? ' selected' : '') + '>Entrata</option></select>' +
        '<select class="text-input" data-import-field="category" data-idx="' + idx + '" style="width:130px;">' + catOptions + '</select>' +
        '<select class="text-input" data-import-field="accountChoice" data-idx="' + idx + '" style="width:140px;">' + accountSelectOptions(s.accounts, newAccOpts, r.accountChoice) + '</select>' +
        '<input class="text-input" type="text" data-import-field="note" data-idx="' + idx + '" value="' + esc(r.note) + '" placeholder="Descrizione" style="flex:1 1 140px;">' +
        '<input class="text-input" type="text" inputmode="decimal" data-import-field="amount" data-idx="' + idx + '" value="' + esc(r.amount) + '" style="width:90px;">' +
        '<button class="icon-btn" data-action="remove-import-row" data-idx="' + idx + '" aria-label="Rimuovi riga">' + xIcon() + '</button>' +
        '</div>';
    }).join('');

    var includedTx = s.importRows.filter(function (r) { return r.include && r.kind !== 'transfer'; }).length;
    var includedTransfer = s.importRows.filter(function (r) { return r.include && r.kind === 'transfer'; }).length;
    var label = 'Importa';
    if (includedTx) label += ' ' + includedTx + ' movimenti';
    if (includedTransfer) label += (includedTx ? ' e ' : ' ') + includedTransfer + ' giroconti';
    if (!includedTx && !includedTransfer) label += ' 0 righe';

    return html + '<div class="form-box" style="flex-direction:column;align-items:stretch;margin-top:10px;">' +
      '<div class="muted" style="font-size:12px;">Controlla e correggi le righe prima di importare: categoria e conto sono proposti automaticamente dove possibile. "+ Nuovo conto" crea il conto al momento dell\'import (senza duplicati se compare più volte).</div>' +
      (dupCount ? '<div style="font-size:12px;color:var(--warn-ink);background:rgba(var(--warn-rgb),0.1);border-radius:8px;padding:8px 10px;">' + dupCount + (dupCount === 1 ? ' riga sembra già presente' : ' righe sembrano già presenti') + ' tra i tuoi movimenti: le ho deselezionate. Spuntale se vuoi importarle comunque.</div>' : '') +
      '<div style="display:flex;flex-direction:column;gap:2px;max-height:360px;overflow:auto;">' + rows + '</div>' +
      '<div><button class="btn btn-primary" data-action="confirm-import">' + label + '</button></div>' +
      '</div>';
  }

  function renderCreateCat(s) {
    var swatches = CATEGORY_PALETTE.map(function (color) {
      return '<button data-action="pick-cat-color" data-color="' + color + '" style="width:22px;height:22px;border-radius:50%;background:' + color + ';border:' + (s.newCatColor === color ? '2px solid var(--ink)' : '2px solid transparent') + ';cursor:pointer;padding:0;"></button>';
    }).join('');
    var iconSwatches = '<button data-action="pick-cat-icon" data-icon="" style="width:30px;height:30px;border-radius:50%;background:var(--surface-2);border:' + (s.newCatIcon === '' ? '2px solid var(--ink)' : '1px solid var(--border)') + ';cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--muted);padding:0;">Aa</button>' +
      ICON_LIST.map(function (key) {
        return '<button data-action="pick-cat-icon" data-icon="' + key + '" style="width:30px;height:30px;border-radius:50%;background:var(--surface-2);border:' + (s.newCatIcon === key ? '2px solid var(--ink)' : '1px solid var(--border)') + ';cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;color:var(--ink);"><svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="' + ICONS[key] + '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
      }).join('');
    return '<div style="display:flex;flex-direction:column;gap:12px;padding:14px;background:var(--surface);border-radius:10px;border:1px solid var(--border);margin-top:10px;">' +
      '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;"><input class="text-input" type="text" data-field="newCatName" value="' + esc(s.newCatName) + '" placeholder="Nome categoria" style="flex:1 1 160px;"><div style="display:flex;gap:7px;">' + swatches + '</div></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;"><span class="muted" style="font-size:12px;">Icona:</span>' + iconSwatches + '</div>' +
      '<div><button class="btn btn-dark" data-action="save-category">' + (s.editingCatId != null ? 'Salva modifiche' : 'Crea categoria') + '</button></div>' +
      '</div>';
  }

  function renderManageCategories(s) {
    var block = function (title, list, type) {
      var rows = list.map(function (c) {
        var meta = { color: c.color, initials: c.name.trim().slice(0, 2).toUpperCase(), iconD: c.icon && ICONS[c.icon] ? ICONS[c.icon] : null };
        if (String(s.mergingCatId) === String(c.id) && s.mergingCatType === type) {
          var otherOptions = list.filter(function (o) { return o.id !== c.id; }).map(function (o) {
            return '<option value="' + o.id + '"' + (String(s.mergeTargetId) === String(o.id) ? ' selected' : '') + '>' + esc(o.name) + '</option>';
          }).join('');
          return '<div class="list-row" style="flex-wrap:wrap;gap:8px;"><span style="font-size:13px;">Unisci "' + esc(c.name) + '" con:</span>' +
            '<select class="text-input" data-field="mergeTargetId" style="width:140px;"><option value="">Scegli...</option>' + otherOptions + '</select>' +
            '<button class="btn-link" data-action="confirm-merge-category">Conferma</button>' +
            '<button class="btn-link" data-action="cancel-merge-category">Annulla</button></div>';
        }
        var extra = '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;width:100%;padding-left:40px;">' +
          '<label style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);cursor:pointer;" title="Per giroconti e compravendita di titoli: il movimento aggiorna il saldo ma non conta come ' + (type === 'income' ? 'entrata' : 'spesa') + '">' +
          '<input type="checkbox" data-action="toggle-cat-neutral" data-id="' + c.id + '" data-cattype="' + type + '" ' + (c.neutral ? 'checked' : '') + ' style="margin:0;">Fuori dai totali</label>' +
          (type === 'expense' ? '<label style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);">Budget al mese <input class="text-input" type="text" inputmode="decimal" data-cat-budget="' + c.id + '" value="' + (Number(c.budget) > 0 ? esc(String(c.budget).replace('.', ',')) : '') + '" placeholder="€" style="width:90px;padding:6px 8px;font-size:14px;"></label>' : '') +
          '</div>';
        return '<div class="list-row" style="flex-wrap:wrap;gap:8px;"><div style="display:flex;align-items:center;gap:10px;">' + avatarHtml(meta, 30) + '<span style="font-size:13px;">' + esc(c.name) + '</span></div>' +
          '<div style="display:flex;gap:10px;"><button class="btn-link" data-action="start-merge-category" data-id="' + c.id + '" data-cattype="' + type + '">Unisci</button>' +
          '<button class="btn-link" data-action="edit-category" data-id="' + c.id + '" data-cattype="' + type + '">Modifica</button>' +
          '<button class="btn-link" data-action="remove-category" data-id="' + c.id + '" data-cattype="' + type + '" style="color:' + NEGATIVE + ';">Elimina</button></div>' + extra + '</div>';
      }).join('');
      return '<div><div style="font-size:12px;font-weight:600;color:var(--muted);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.03em;">' + title + '</div><div style="display:flex;flex-direction:column;gap:2px;">' + rows + '</div></div>';
    };
    return '<div style="display:flex;flex-direction:column;gap:14px;padding:14px;background:var(--surface);border-radius:10px;border:1px solid var(--border);margin-top:10px;">' +
      '<div class="muted" style="font-size:11px;">"Unisci" sposta tutti i movimenti di una categoria in un\'altra e la elimina: utile per accorpare doppioni (es. "Groceries" e "Spesa"). "Fuori dai totali" serve per giroconti e acquisto di titoli: aggiornano il saldo ma non sono spese. Il budget è un tetto mensile, lo vedi in "Mese per mese".</div>' +
      block('Categorie di uscita', s.expenseCategories, 'expense') + block('Categorie di entrata', s.incomeCategories, 'income') + '</div>';
  }

  function renderAccounts(s) {
    var tot = computeTotals(s).acc;
    var righe = s.accounts.map(function (a) {
      var sotto = [];
      if (a.bank && a.bank !== a.name) sotto.push(esc(a.bank));
      if (a.excludeFromTotal) sotto.push('fuori dal totale');
      return rigaVoce({ azione: 'start-edit-balance', id: a.id, classe: Math.abs(a.balance) < 0.005 ? 'spenta' : '', titolo: esc(a.name), sotto: sotto.join(' · '), importo: fmt(a.balance), colore: a.balance <= -0.005 ? NEGATIVE : '' });
    }).join('');
    return '<div class="card"><div class="row"><h2 class="section-title">Conti correnti</h2><strong class="card-totale">' + cifra('conti-tot', tot) + '</strong></div>' +
      (righe ? '<div class="elenco">' + righe + '</div>' : '<p class="muted testo-vuoto">Nessun conto. Aggiungi il primo per collegare i movimenti al saldo</p>') +
      '<div class="azioni"><button class="btn btn-ghost" data-action="toggle" data-field="showAddAccount">Aggiungi conto</button>' + (s.accounts.length > 1 ? '<button class="btn btn-ghost" data-action="toggle" data-field="showTransfer">Giroconto</button>' : '') + '</div></div>';
  }

  function renderDebts(s) {
    var righe = s.debts.map(function (d) {
      var sotto = [];
      if (d.due) sotto.push('entro il ' + fmtDate(d.due));
      if (d.excludeFromTotal) sotto.push('fuori dal totale');
      return rigaVoce({ azione: 'start-edit-debt', id: d.id, titolo: (d.kind === 'devo' ? 'Devo a ' : 'Mi deve ') + esc(d.person), sotto: sotto.join(' · '), importo: fmt(d.amount), colore: d.kind === 'devo' ? NEGATIVE : ACCENT });
    }).join('');
    return '<div class="card"><h2 class="section-title">Debiti e crediti</h2>' + (righe ? '<div class="elenco">' + righe + '</div>' : '<p class="muted testo-vuoto">Nessun debito o credito</p>') +
      '<div class="azioni"><button class="btn btn-ghost" data-action="toggle" data-field="showAddDebt">Aggiungi debito o credito</button></div></div>';
  }

  function renderUpcoming(s, urgentDays, startOfDay) {
    var righe = urgentDays.slice().sort(function (a, b) { return a.eff - b.eff; }).map(function (x) {
      var u = x.u, days = x.days, acc = u.accountId ? s.accounts.find(function (a) { return a.id === u.accountId; }) : null;
      var ric = RECUR_LABELS[u.recurrence] ? (u.recurrence === 'custom' ? 'Ogni ' + (u.customValue || 1) + ' ' + (CUSTOM_UNIT_LABELS[u.customUnit] || 'mesi') : RECUR_LABELS[u.recurrence]) : '';
      var sotto = [];
      if (u.time) sotto.push(esc(u.time));
      if (acc) sotto.push(esc(acc.name));
      if (ric) sotto.push(ric.charAt(0).toLowerCase() + ric.slice(1));
      if (u.endDate) sotto.push('fino al ' + fmtDate(u.endDate));
      var quando = days < 0 ? 'scaduto' : days === 0 ? 'oggi' : days === 1 ? 'domani' : 'tra ' + days + ' giorni';
      return rigaVoce({ azione: 'start-edit-upcoming', id: u.id, titolo: esc(u.label), sotto: sotto.join(' · '), importo: fmt(u.amount),
        prima: '<span class="foglietto' + (days <= 7 ? ' vicino' : '') + '"><b>' + x.eff.getDate() + '</b>' + x.eff.toLocaleDateString('it-IT', { month: 'short' }).replace('.', '') + '</span>',
        sottoImporto: days <= 7 ? '<span class="controlla">' + quando + '</span>' : quando });
    }).join('');
    var mese = urgentDays.filter(function (x) { return x.days <= 30; }).reduce(function (n, x) { return n + Number(x.u.amount || 0); }, 0);
    return '<div class="card">' + (righe ? '<div class="row"><h2 class="section-title">Prossimi 30 giorni</h2><strong class="card-totale">' + cifra('fut', mese) + '</strong></div><div class="elenco">' + righe + '</div>' :
        '<h2 class="section-title">Niente in programma</h2><p class="muted testo-vuoto">Segna affitto, bollette e abbonamenti: il giorno della scadenza diventano movimenti da soli</p>') +
      '<div class="azioni"><button class="btn btn-ghost" data-action="toggle" data-field="showAddPayment">Aggiungi pagamento</button></div></div>';
  }

  function renderPortfolios(s, totalPortfolio) {
    var canRemove = s.portfolios.length > 1;
    var sections = s.portfolios.map(function (p) {
      var items = s.portfolio.filter(function (h) { return h.portfolioId === p.id; });
      var subtotal = items.reduce(function (sum, h) { return sum + Number(h.value || 0); }, 0);
      var holdings = items.map(function (h) {
        var changePct = Number(h.changePct || 0), sotto = [];
        if (h.ticker) sotto.push(esc(h.ticker));
        sotto.push((changePct >= 0 ? '+' : '−') + Math.abs(changePct).toFixed(1).replace('.', ',') + '%' + (h.priceUpdatedAt ? ' il ' + fmtDate(h.priceUpdatedAt) : ''));
        var fineRiga = '';
        if (h.invested != null && Number(h.invested) > 0) {
          var pl = Number(h.value || 0) - Number(h.invested), plPct = Math.abs(pl / Number(h.invested) * 100);
          fineRiga = '<span style="color:' + (pl >= 0 ? ACCENT : NEGATIVE) + ';">' + (pl >= 0 ? '+' : '−') + fmt(Math.abs(pl)) + ' (' + (pl >= 0 ? '+' : '−') + plPct.toFixed(1).replace('.', ',') + '%)</span>';
        }
        return rigaVoce({ azione: 'start-edit-holding', id: h.id, titolo: esc(h.name), sotto: sotto.join(' · '), importo: fmt(h.value), sottoImporto: fineRiga });
      }).join('');
      return '<div class="gruppo"><div class="row"><div class="gruppo-nome">' + esc(p.name) + '</div><span class="cifra muted">' + fmt(subtotal) + '</span>' +
        (canRemove ? '<button class="icon-btn" data-action="remove-portfolio" data-id="' + p.id + '" aria-label="Rimuovi portafoglio">' + xIcon() + '</button>' : '') + '</div>' +
        (holdings ? '<div class="elenco">' + holdings + '</div>' : '<p class="muted testo-vuoto">Nessuna posizione</p>') + '</div>';
    }).join('');

    var priceSettingsBox = s.showPriceSettings ? (
      '<div class="form-box" style="flex-direction:column;align-items:stretch;">' +
      '<div class="muted" style="font-size:12px;line-height:1.5;"><strong>Crypto</strong> (es. BTC, ETH): gratis con CoinGecko, nessuna chiave.<br>' +
      '<strong>ETF e azioni europee</strong> (es. <code>VWCE.DEX</code>, <code>MBG.DEX</code> per Xetra, in euro): chiave gratuita di <a href="https://www.alphavantage.co/support/#api-key" target="_blank" rel="noopener">Alpha Vantage</a> (max 25 richieste al giorno). Metti il suffisso di borsa nel ticker.<br>' +
      '<strong>Azioni/ETF USA</strong> (es. AAPL): chiave gratuita di <a href="https://twelvedata.com/pricing" target="_blank" rel="noopener">Twelve Data</a>; i prezzi in dollari vengono convertiti in euro. Il piano gratuito di Twelve Data non copre le borse europee.<br>' +
      'Il valore diventa prezzo × quantità: imposta ticker e quantità su ogni posizione. Le chiavi restano sul telefono e non finiscono nel backup.</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;"><input class="text-input" type="password" data-field="avKeyInput" value="' + esc(s.avKeyInput) + '" placeholder="Chiave Alpha Vantage (ETF europei)" style="flex:1 1 200px;"></div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;"><input class="text-input" type="password" data-field="priceKeyInput" value="' + esc(s.priceKeyInput) + '" placeholder="Chiave Twelve Data (USA)" style="flex:1 1 200px;"><button class="btn btn-dark" data-action="save-price-key">Salva chiavi</button></div>' +
      '</div>'
    ) : '';

    var refreshRow = '<div class="row" style="flex-wrap:wrap;">' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">' +
      '<button class="btn btn-ghost" data-action="refresh-prices"' + (s.priceRefreshBusy ? ' disabled' : '') + '>' + (s.priceRefreshBusy ? 'Aggiorno...' : 'Aggiorna prezzi') + '</button>' +
      '<button class="btn-link" data-action="toggle-price-settings">Impostazioni prezzi</button>' +
      '</div></div>' +
      (s.priceRefreshStatus ? '<div class="muted" style="font-size:12px;">' + esc(s.priceRefreshStatus) + '</div>' : '') +
      priceSettingsBox;

    var withCost = s.portfolio.filter(function (h) { return h.invested != null && Number(h.invested) > 0; });
    var plSummary = '';
    if (withCost.length) {
      var inv = withCost.reduce(function (sum, h) { return sum + Number(h.invested); }, 0);
      var val = withCost.reduce(function (sum, h) { return sum + Number(h.value || 0); }, 0);
      var plTot = val - inv;
      plSummary = '<div style="font-size:13px;color:var(--muted);margin-top:-8px;">Investito ' + fmt(inv) + ' &middot; ' +
        '<span style="font-weight:600;color:' + (plTot >= 0 ? ACCENT : NEGATIVE) + ';">' + (plTot >= 0 ? 'Guadagno ' : 'Perdita ') + fmt(Math.abs(plTot)) + ' (' + (plTot >= 0 ? '+' : '−') + Math.abs(plTot / inv * 100).toFixed(1).replace('.', ',') + '%)</span>' +
        (withCost.length < s.portfolio.length ? ' <span style="font-size:11px;">su ' + withCost.length + ' posizioni su ' + s.portfolio.length + '</span>' : '') + '</div>';
    }
    return '<div class="card"><div class="row"><h2 class="section-title">Portafogli</h2><strong class="card-totale">' + cifra('port-tot', totalPortfolio) + '</strong></div>' +
      plSummary +
      refreshRow +
      sections +
      '<div class="azioni"><button class="btn btn-ghost" data-action="toggle" data-field="showAddHolding">Aggiungi posizione</button><button class="btn btn-ghost" data-action="toggle" data-field="showAddPortfolio">Nuovo portafoglio</button><button class="btn btn-ghost" data-action="toggle" data-field="showImportHoldings">Importa posizioni</button></div>' +
      renderImportHoldingsPanel(s) + '</div>';
  }

  function renderImportHoldingsPanel(s) {
    if (!s.showImportHoldings) return '';
    var html = '<div class="form-box" style="flex-direction:column;align-items:stretch;margin-top:10px;">' +
      '<div class="row" style="align-items:center;"><div style="font-size:14px;font-weight:600;">Importa posizioni da CSV</div><button class="btn-link" data-action="toggle" data-field="showImportHoldings">Chiudi</button></div>' +
      '<div class="muted" style="font-size:12px;">Colonne: Portafoglio, Nome, Ticker, Tipo (stock/crypto), Quantita, Valore, Variazione, Investito (facoltativa: quanto hai pagato in totale). Le posizioni si aggiungono a quelle esistenti, non le sostituiscono.</div>' +
      '<input type="file" accept=".csv" data-action="import-holdings-file" style="margin-top:4px;">';
    if (s.importHoldingsBusy) html += '<div class="muted" style="font-size:13px;">Analisi del file in corso...</div>';
    if (s.importHoldingsError) html += '<div style="color:' + NEGATIVE + ';font-size:13px;">' + esc(s.importHoldingsError) + '</div>';
    if (s.importHoldingsSuccess) html += '<div style="color:' + ACCENT + ';font-size:13px;font-weight:600;">' + esc(s.importHoldingsSuccess) + '</div>';
    html += '</div>';

    if (!s.importHoldingsRows.length) return html;

    var rows = s.importHoldingsRows.map(function (r, idx) {
      return '<div class="list-row" style="flex-wrap:wrap;">' +
        '<input type="checkbox" data-action="toggle-import-holding-row" data-idx="' + idx + '" ' + (r.include ? 'checked' : '') + ' style="margin:0;">' +
        '<input class="text-input" type="text" data-import-holding-field="portfolioName" data-idx="' + idx + '" value="' + esc(r.portfolioName) + '" placeholder="Portafoglio" style="width:150px;">' +
        '<input class="text-input" type="text" data-import-holding-field="name" data-idx="' + idx + '" value="' + esc(r.name) + '" placeholder="Nome" style="flex:1 1 140px;">' +
        '<input class="text-input" type="text" data-import-holding-field="ticker" data-idx="' + idx + '" value="' + esc(r.ticker) + '" placeholder="Ticker" style="width:80px;">' +
        '<select class="text-input" data-import-holding-field="assetType" data-idx="' + idx + '" style="width:100px;"><option value="stock"' + (r.assetType === 'stock' ? ' selected' : '') + '>Azione/ETF</option><option value="crypto"' + (r.assetType === 'crypto' ? ' selected' : '') + '>Crypto</option></select>' +
        '<input class="text-input" type="text" inputmode="decimal" data-import-holding-field="qty" data-idx="' + idx + '" value="' + esc(r.qty) + '" placeholder="Quantità" style="width:90px;">' +
        '<input class="text-input" type="text" inputmode="decimal" data-import-holding-field="value" data-idx="' + idx + '" value="' + esc(r.value) + '" placeholder="Valore" style="width:90px;">' +
        '<input class="text-input" type="text" inputmode="decimal" data-import-holding-field="change" data-idx="' + idx + '" value="' + esc(r.change) + '" placeholder="Var. %" style="width:80px;">' +
        '<input class="text-input" type="text" inputmode="decimal" data-import-holding-field="invested" data-idx="' + idx + '" value="' + esc(r.invested || '') + '" placeholder="Investito" style="width:90px;">' +
        '<button class="icon-btn" data-action="remove-import-holding-row" data-idx="' + idx + '" aria-label="Rimuovi riga">' + xIcon() + '</button>' +
        '</div>';
    }).join('');
    var includedCount = s.importHoldingsRows.filter(function (r) { return r.include; }).length;

    return html + '<div class="form-box" style="flex-direction:column;align-items:stretch;margin-top:10px;">' +
      '<div style="display:flex;flex-direction:column;gap:2px;max-height:360px;overflow:auto;">' + rows + '</div>' +
      '<div><button class="btn btn-primary" data-action="confirm-import-holdings">Importa ' + includedCount + ' posizioni</button></div>' +
      '</div>';
  }


  // ---------- focus-preserving render + event delegation ----------
  function renderPreserveFocus() {
    var active = document.activeElement;
    var field = active && active.dataset ? active.dataset.field : null;
    var selStart = active && typeof active.selectionStart === 'number' ? active.selectionStart : null;
    var selEnd = active && typeof active.selectionEnd === 'number' ? active.selectionEnd : null;
    render();
    if (field) {
      var el = document.querySelector('[data-field="' + field + '"]');
      if (el) {
        el.focus({ preventScroll: true });
        if (selStart != null && el.setSelectionRange) {
          try { el.setSelectionRange(selStart, selEnd); } catch (e) {}
        }
      }
    }
  }

  function runDelete(p) {
    var numId = p.id !== undefined ? (isNaN(Number(p.id)) ? p.id : Number(p.id)) : null;
    switch (p.action) {
      case 'remove-history': App.removeHistory(p.key); break;
      case 'remove-account': App.removeAccount(numId); break;
      case 'remove-debt': App.removeDebt(numId); break;
      case 'remove-upcoming': App.removeUpcoming(numId); break;
      case 'remove-holding': App.removeHolding(numId); break;
      case 'remove-portfolio': App.removePortfolio(numId); break;
      case 'remove-tx': App.removeTx(numId); break;
      case 'remove-category': App.deleteCategory(p.id, p.cattype); break;
      default: renderPreserveFocus();
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    render();
    // spese scritte a Claude: all'apertura e ogni volta che l'app torna in primo piano
    setTimeout(function () { controllaCassetta(true); }, 900); // dopo l'animazione d'ingresso
    var ultimoGiorno = isoFromDate(new Date());
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return;
      // app rimasta aperta da ieri: i pagamenti che scadono oggi diventano movimenti anche senza chiuderla
      if (isoFromDate(new Date()) !== ultimoGiorno) { ultimoGiorno = isoFromDate(new Date()); postDuePayments(); update({}); }
      controllaCassetta(false);
    });
    window.addEventListener('online', function () { controllaCassetta(false); });

    // In modalità "Auto" segue live il tema del telefono, anche senza ricaricare la pagina.
    try {
      var darkQuery = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
      if (darkQuery && darkQuery.addEventListener) {
        darkQuery.addEventListener('change', function () {
          if (state.themePref === 'auto') applyTheme('auto');
        });
      }
    } catch (e) {}

    document.addEventListener('click', function (e) {
      if (e.target.classList && e.target.classList.contains('modal-backdrop')) { App.closeSettings(); return; }
      var el = e.target.closest('[data-action]');
      var action = el ? el.dataset.action : null;
      if (action === 'confirm-delete' && state.pendingDelete) {
        var pd = state.pendingDelete;
        state.pendingDelete = null;
        runDelete(pd);
        return;
      }
      if (state.pendingDelete) {
        // qualsiasi altro tocco annulla la richiesta di conferma
        state.pendingDelete = null;
        if (action === 'cancel-delete' || !el || !DELETE_CONFIRM[action]) { renderPreserveFocus(); if (!el || action === 'cancel-delete') return; }
      }
      if (!el) return;
      if (DELETE_CONFIRM[action]) {
        var d = el.dataset;
        state.pendingDelete = { action: action, id: d.id, key: d.key, cattype: d.cattype };
        renderPreserveFocus();
        return;
      }
      var id = el.dataset.id;
      var numId = id !== undefined ? (isNaN(Number(id)) ? id : Number(id)) : null;
      switch (action) {
        case 'toggle': App.toggle(el.dataset.field); break;
        case 'pick-period': App.pickPeriod(el.dataset.key); break;
        case 'shift-period': cambiaPeriodo(Number(el.dataset.delta)); break;
        case 'vai': App.vaiA(el.dataset.vista); break;
        case 'pick-tx-type': App.pickTxType(el.dataset.tipo, el.dataset.modo); break;
        case 'pick-tx-date': App.pickTxDate(el.dataset.iso, el.dataset.modo); break;
        case 'pick-debt-kind': App.setField('newDebtKind', el.dataset.tipo); break;
        case 'start-edit-debt': App.startEditDebt(numId); break;
        case 'save-edit-debt': App.saveEditDebt(numId); break;
        case 'pick-month': App.pickMonth(el.dataset.key); break;
        case 'toggle-budgets': App.toggleBudgets(); break;
        case 'add-history': App.addHistory(); break;
        case 'remove-history': App.removeHistory(el.dataset.key); break;
        case 'filter-tx-category': App.filterTxCategory(el.dataset.cat); break;
        case 'clear-tx-category-filter': App.clearTxCategoryFilter(); break;
        case 'toggle-edit-goal': App.toggleEditGoal(); break;
        case 'save-goal': App.saveGoal(); break;
        case 'add-account': App.addAccount(); break;
        case 'remove-account': App.removeAccount(numId); break;
        case 'toggle-exclude': App.toggleExcludeAccount(numId); break;
        case 'toggle-exclude-debt': App.toggleExcludeDebt(numId); break;
        case 'start-edit-balance': App.startEditBalance(numId); break;
        case 'save-edit-balance': App.saveEditBalance(numId); break;
        case 'do-transfer': App.doTransfer(); break;
        case 'add-debt': App.addDebt(); break;
        case 'remove-debt': App.removeDebt(numId); break;
        case 'add-payment': App.addPayment(); break;
        case 'remove-upcoming': App.removeUpcoming(numId); break;
        case 'start-edit-upcoming': App.startEditUpcoming(numId); break;
        case 'cancel-edit-upcoming': App.cancelEditUpcoming(); break;
        case 'save-edit-upcoming': App.saveEditUpcoming(numId); break;
        case 'pick-payment-category': App.pickPaymentCategory(el.dataset.cat, el.dataset.modo); break;
        case 'add-holding': App.addHolding(); break;
        case 'remove-holding': App.removeHolding(numId); break;
        case 'start-edit-holding': App.startEditHolding(numId); break;
        case 'save-edit-holding': App.saveEditHolding(numId); break;
        case 'cancel-edit-holding': App.cancelEditHolding(); break;
        case 'add-portfolio': App.addPortfolio(); break;
        case 'remove-portfolio': App.removePortfolio(numId); break;
        case 'pick-tx-category': App.pickTxCategory(el.dataset.cat, el.dataset.modo); break;
        case 'add-tx': App.addTx(); break;
        case 'remove-tx': App.removeTx(numId); break;
        case 'start-edit-tx': App.startEditTx(numId); break;
        case 'cancel-edit-tx': App.cancelEditTx(); break;
        case 'save-edit-tx': App.saveEditTx(numId); break;
        case 'toggle-create-cat': App.toggleCreateCat(); break;
        case 'toggle-manage-cats': App.toggleManageCategories(); break;
        case 'pick-cat-color': App.pickCatColor(el.dataset.color); break;
        case 'pick-cat-icon': App.pickCatIcon(el.dataset.icon); break;
        case 'save-category': App.saveCategory(); break;
        case 'edit-category': App.startEditCategory(el.dataset.id, el.dataset.cattype); break;
        case 'start-merge-category': App.startMergeCategory(el.dataset.id, el.dataset.cattype); break;
        case 'cancel-merge-category': App.cancelMergeCategory(); break;
        case 'confirm-merge-category': App.confirmMergeCategory(); break;
        case 'remove-category': App.deleteCategory(el.dataset.id, el.dataset.cattype); break;
        case 'toggle-cat-neutral': App.toggleCategoryNeutral(el.dataset.id, el.dataset.cattype); break;
        case 'export-csv': App.exportCSV(); break;
        case 'print-page': App.printPage(); break;
        case 'export-backup': App.exportBackup(); break;
        case 'reload-app': window.location.reload(); break;
        case 'cassetta-salva-chiave': {
          var k = String(state.cassettaKeyInput || '').trim();
          if (!k) break;
          update({ cassettaKey: k, cassettaKeyInput: '', cassettaStato: 'Controllo la cassetta…' });
          controllaCassetta(true);
          break;
        }
        case 'cassetta-controlla': update({ cassettaStato: 'Controllo la cassetta…' }); controllaCassetta(true); break;
        case 'cassetta-togli-chiave': update({ cassettaKey: '', cassettaStato: '' }); break;
        case 'chiudi-avviso-cassetta': update({ cassettaAvviso: null }); break;
        case 'sync-connect': case 'sync-now':
          if (sincro) sincro.collega().then(function (st) { if (st.errore) alert(st.errore); renderPreserveFocus(); });
          break;
        case 'sync-disconnect':
          if (sincro && confirm('Scollegare questo dispositivo da Google? I dati restano qui e sul tuo Drive, ma smettono di sincronizzarsi qui.')) sincro.scollega().then(renderPreserveFocus);
          break;
        case 'confirm-restore-backup': App.confirmRestoreBackup(); break;
        case 'cancel-restore-backup': App.cancelRestoreBackup(); break;
        case 'toggle-reset-confirm': App.toggleResetConfirm(); break;
        case 'close-settings': App.closeSettings(); break;
        case 'pick-theme': App.pickTheme(el.dataset.theme); break;
        case 'refresh-prices': App.refreshPrices(); break;
        case 'toggle-price-settings': App.togglePriceSettings(); break;
        case 'save-price-key': App.savePriceKey(); break;
        case 'toggle-import-holding-row': App.toggleImportHoldingRow(Number(el.dataset.idx)); break;
        case 'remove-import-holding-row': App.removeImportHoldingRow(Number(el.dataset.idx)); break;
        case 'confirm-import-holdings': App.confirmImportHoldings(); break;
        case 'confirm-reset': App.confirmReset(); break;
        case 'toggle-import-row': App.toggleImportRow(Number(el.dataset.idx)); break;
        case 'remove-import-row': App.removeImportRow(Number(el.dataset.idx)); break;
        case 'confirm-import': App.confirmImport(); break;
      }
    });

    ascoltaFoglio();
    ascoltaStriscia();
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && foglioAperto(state)) App.chiudiFoglio(); });

    document.addEventListener('input', function (e) {
      var t = e.target;
      if (!t.dataset) return;
      // Mentre si scrive in una casella NON si ridisegna la pagina: ricostruire tutto ad ogni
      // tasto distruggeva e ricreava la casella stessa, e su telefono la tastiera perdeva lettere.
      // Il valore viene solo memorizzato; la pagina si ridisegna alla prossima azione (Salva, ecc.).
      var typing = t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type !== 'checkbox' && t.type !== 'file');
      if (t.dataset.importField && t.tagName !== 'SELECT') {
        if (typing && state.importRows[Number(t.dataset.idx)]) {
          var rows = state.importRows.slice(), i = Number(t.dataset.idx), upd = Object.assign({}, rows[i]);
          upd[t.dataset.importField] = t.value; rows[i] = upd; state.importRows = rows;
          return;
        }
        App.setImportField(Number(t.dataset.idx), t.dataset.importField, t.value);
        return;
      }
      if (!t.dataset.field || t.type === 'checkbox') return;
      if (typing && !LIVE_FIELDS[t.dataset.field]) { state[t.dataset.field] = t.value; if (t.type === 'date') aggiornaGiorno(t); return; }
      App.setField(t.dataset.field, t.value);
    });
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (t.type === 'checkbox' && t.dataset) {
        if (t.dataset.action === 'toggle-exclude') {
          App.toggleExcludeAccount(isNaN(Number(t.dataset.id)) ? t.dataset.id : Number(t.dataset.id));
        } else if (t.dataset.action === 'toggle-import-row') {
          App.toggleImportRow(Number(t.dataset.idx));
        }
        return;
      }
      if (t.type === 'file' && t.dataset && t.dataset.action === 'import-file') {
        if (t.files && t.files.length) App.handleImportFile(t.files);
        return;
      }
      if (t.type === 'file' && t.dataset && t.dataset.action === 'import-backup-file') {
        if (t.files && t.files[0]) App.handleBackupFile(t.files[0]);
        return;
      }
      if (t.type === 'file' && t.dataset && t.dataset.action === 'import-holdings-file') {
        if (t.files && t.files[0]) App.handleHoldingsImportFile(t.files[0]);
        return;
      }
      if (t.dataset && t.dataset.catBudget) {
        App.setCategoryBudget(t.dataset.catBudget, t.value);
        return;
      }
      if (t.dataset && t.dataset.importHoldingField) {
        App.setImportHoldingField(Number(t.dataset.idx), t.dataset.importHoldingField, t.value);
        return;
      }
      if (t.dataset && t.dataset.importField) {
        App.setImportField(Number(t.dataset.idx), t.dataset.importField, t.value);
        return;
      }
      if (t.tagName === 'SELECT' && t.dataset && t.dataset.field) {
        App.setField(t.dataset.field, t.value);
      }
    });
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      var hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        reg.update().catch(function () {});
      }).catch(function () {});
      // Una nuova versione ha preso il controllo: proponi di ricaricare (solo se c'era già una versione attiva).
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (hadController && !state.updateReady) { state.updateReady = true; renderPreserveFocus(); }
      });
    });
  }
})();
