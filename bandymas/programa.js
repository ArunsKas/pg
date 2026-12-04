// Prekių gidas v2: braukiami akcijų sąrašai, paieška „Kur pigiausia?“, asmeninis sąrašas, paslėptos prekės ir sąrašo siuntimas nuoroda.
// Duomenys tie patys: duomenys/sarasai.json + duomenys/<sąrašas>.json (žr. README.md).
// Viskas, ką lankytojas pasirenka, saugoma tik jo naršyklėje (localStorage 'pg2').
// Adresai: #            – pradžia: paieška, baigiasi šiandien/rytoj, atrinkti sąrašai
//          #s-<sąrašas> – vienas atrinktas sąrašas (senas ?s=<sąrašas> irgi veikia)
//          #l-<kodas>   – kieno nors atsiųstas pirkinių sąrašas
//          #mano        – mano sąrašas
//          #paslepta    – paslėptos prekės
{
const $ = s => document.querySelector(s);
const WD_NOM = ['sekmadienis','pirmadienis','antradienis','trečiadienis','ketvirtadienis','penktadienis','šeštadienis'];
const WD_ACC = ['sekmadienį','pirmadienį','antradienį','trečiadienį','ketvirtadienį','penktadienį','šeštadienį'];
const WD_GEN = ['sekmadienio','pirmadienio','antradienio','trečiadienio','ketvirtadienio','penktadienio','šeštadienio'];
const WD_SHORT = ['sekm.','pirm.','antr.','treč.','ketv.','penkt.','šešt.'];
const MON = ['sausio','vasario','kovo','balandžio','gegužės','birželio','liepos','rugpjūčio','rugsėjo','spalio','lapkričio','gruodžio'];
// Fiksuotos tinklų spalvos (nekeisti, žr. README): emoji Keep sąrašui ir atitinkamos spalvos ekranui
const DOTS = {IKI: '🟡', Maxima: '🔴', Lidl: '🔵', Rimi: '🟠', Norfa: '🟢', 'Aibė': '🟤'};
const COLORS = {IKI: '#FFD23F', Maxima: '#E63946', Lidl: '#1F5FD1', Rimi: '#F28C28', Norfa: '#2A9D8F', 'Aibė': '#8B5A2B'};
const dot = ch => DOTS[ch] || '⚪';
const dotHtml = ch => `<i class="dot" style="background:${COLORS[ch] || '#ccc'}"></i>`;

const today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Vilnius'}).format(new Date());
const dt = s => new Date(s + 'T12:00:00Z');
const wd = s => dt(s).getUTCDay();
const md = s => s.slice(5).replace('-', '.');
const addDays = (s, n) => { const d = dt(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const tomorrow = addDays(today, 1);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : (n % 10 === 0 || (n % 100 > 10 && n % 100 < 20)) ? c : b;
const norm = s => s.toLowerCase().replace(/[^a-z0-9ąčęėįšųūž]+/g, '-').replace(/^-|-$/g, '');
const num = s => { const m = /^(\d+(?:,\d+)?)\s*€$/.exec(String(s || '').trim()); return m ? parseFloat(m[1].replace(',', '.')) : null; };
const ICON = {
  check: '<svg viewBox="0 0 16 16" fill="none" stroke="#FFD23F" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3.2 3L13 4.5"/></svg>',
  x: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M5 5l10 10M15 5L5 15"/></svg>',
  undo: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4L3 8l4 4"/><path d="M3 8h9a5 5 0 0 1 0 10H8"/></svg>',
  card: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="2.5" y="4.5" width="15" height="11" rx="2"/><path d="M2.5 8h15M5.5 12.5h3"/></svg>',
  ok: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 10.5l3.5 3.5 7.5-8"/></svg>',
  pen: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 3.5l3 3L7 16H4v-3z"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/></svg>',
  heartOn: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/></svg>',
  plus: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M10 4v12M4 10h12"/></svg>',
};

function when(p) {
  const a = p.nuo, b = p.iki;
  if (b < today) return {t: 'Akcija baigėsi', c: 'gone'};
  if (a === b) {
    if (a === today) return {t: 'Tik šiandien', c: 'hot'};
    if (a === tomorrow) return {t: 'Tik rytoj, ' + md(a), c: 'soon'};
    return {t: 'Tik ' + WD_ACC[wd(a)] + ', ' + md(a), c: 'soon'};
  }
  if (a > today) return {t: 'Nuo ' + (a === tomorrow ? 'rytojaus' : md(a)) + ' iki ' + md(b), c: 'soon'};
  if (b === today) return {t: 'Paskutinė diena šiandien', c: 'hot'};
  if (b === tomorrow) return {t: 'Baigiasi rytoj', c: 'hot'};
  const left = Math.round((dt(b) - dt(today)) / 864e5);
  return {t: 'Iki ' + (left <= 6 ? WD_GEN[wd(b)] + ', ' : '') + md(b), c: ''};
}
function rangeText(a, b) {
  const near = s => Math.round((dt(s) - dt(today)) / 864e5) <= 6;
  if (b < today) return 'baigėsi';
  if (a > today) return a === b ? 'tik ' + WD_ACC[wd(a)] : 'nuo ' + (a === tomorrow ? 'rytojaus' : WD_GEN[wd(a)]);
  if (b === today) return 'galioja tik šiandien';
  return 'galioja iki ' + (near(b) ? WD_GEN[wd(b)] : md(b));
}
// Kaina už vienetą palyginimui: iš vieneto_kaina, iš kainos „0,29 €/kg“ arba apskaičiuota iš kiekio („300 g“, „2 × 400 g“)
const UNIT = {kg: 'kg', g: 'kg', l: 'l', ml: 'l', vnt: 'vnt.'};
function unitPrice(p) {
  const per = s => { const m = /(\d+(?:,\d+)?)\s*€\s*\/\s*([a-ząčęėįšųūž]+)\.?$/i.exec(String(s || '').trim()); return m ? {v: parseFloat(m[1].replace(',', '.')), u: UNIT[m[2].toLowerCase()] || m[2].toLowerCase() + '.'} : null; };
  const a = per(p.vieneto_kaina) || per(p.kaina); if (a) return a;
  const k = num(p.kaina), m = /^(?:(\d+)\s*[×x]\s*)?(\d+(?:,\d+)?)\s*(kg|g|l|ml|vnt)\.?$/i.exec(String(p.kiekis || '').trim());
  if (!k || !m) return null;
  let q = (+m[1] || 1) * parseFloat(m[2].replace(',', '.')); const u = m[3].toLowerCase();
  if (u === 'g' || u === 'ml') q /= 1000;
  return q ? {v: k / q, u: UNIT[u]} : null;
}
const eur = v => v.toFixed(2).replace('.', ',') + ' €';
const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
// ---------- Mėgstamos: ką sekti ateityje ----------
// Mėgstama = žodžių taisyklė, ne konkreti akcija (akcijų id kas savaitę keičiasi).
// Žodis atitinka, kai prekės pavadinime yra žodis su ta pačia pradžia (kava → kavos, sviestas → sviesto),
// bet ne ilgesnis daugiau nei viena raide (pienas ≠ pieniškos, pienelis). Visi taisyklės žodžiai turi būti pavadinime.
const STOP = new Set('ir ar su be is iš su atrinkti atrinktos atrinktas atrinkta įvairių ivairiu rūšių rusiu rūšys rusys šviežias šviezias šviežia sviezia šviežios sviezios lietuviškos lietuviskos lietuviški lietuviski šaldyti saldyti šaldytos saldytos gaminiai produktai prekės prekes vnt kg ml pak maišas maisas rit skalb arba sveriamos sveriami rūšys rusys extra ekstra original classic klasikinis'.split(' ').map(w => fold(w)));
const toks = s => fold(s).split(/[^a-z0-9]+/).filter(Boolean);
const stem = w => w.length <= 4 ? w.slice(0, Math.max(3, w.length - 1)) : w.length <= 6 ? w.slice(0, w.length - 2) : w.slice(0, w.length - 3);
const wordHit = (w, ts) => { const st = stem(w); return ts.some(t => t.startsWith(st) && t.length <= w.length + 1); };
// Papildomos sąlygos (nebūtinos): riebumas %, dydis, žymės („be laktozės“), papildomi žodžiai („pupelės“)
const TAGS = [['be laktozės', 'be laktoz'], ['ekologiškas', 'ekologisk'], ['BIO', 'bio'], ['be glitimo', 'be glitim'], ['be cukraus', 'be cukr'], ['veganiškas', 'vegan'],
  ['lietuviškas', 'lietuvisk'], ['naminis', 'namin'], ['šviežias', 'sviez'], ['šaldytas', 'saldyt'], ['rūkytas', 'rukyt'], ['pilno grūdo', 'pilno grud'], ['be kaulų', 'be kaul'], ['be antibiotikų', 'be antibiotik']];
const pctOf = s => [...String(s || '').matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)].map(m => parseFloat(m[1].replace(',', '.')));
function sizeOf(src) {
  const m = /(?:(\d+)\s*[×x]\s*)?(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l)(?![a-ząčęėįšųūž])/i.exec(String(src || ''));
  if (!m) return null;
  const u = m[3].toLowerCase(), n = parseFloat(m[2].replace(',', '.')) * (u === 'kg' || u === 'l' ? 1000 : 1) * (+m[1] || 1);
  return {v: Math.round(n), f: u === 'kg' || u === 'g' ? 'g' : 'ml', label: m[0].replace(/\s+/g, ' ').trim()};
}
const tagHit = (stemTxt, p) => new RegExp('(^|[^a-z])' + stemTxt).test(fold(p.preke + ' ' + (p.trumpai || '')));
function condHit(c, p) {
  if (c.k === 'pct') return pctOf(p.preke).includes(c.v);
  if (c.k === 'size') { const z = sizeOf(p.kiekis) || sizeOf(p.preke); return !!z && z.v === c.v && z.f === c.f; }
  if (c.k === 'tag') return tagHit(c.v, p);
  if (c.k === 'w') return wordHit(c.v, toks(p.preke + ' ' + (p.trumpai || '')));
  return true;
}
const ruleHit = (r, p) => { if (r.r) return p.rusis === r.r; const ts = toks(p.preke + ' ' + (p.trumpai || '')); return (r.w || []).length > 0 && r.w.every(w => wordHit(w, ts)) && (r.x || []).every(c => condHit(c, p)); };
const keyWords = s => toks(s).filter(w => w.length >= 3 && !/\d/.test(w) && !STOP.has(w));
// Prekės ženklas: leidiniuose rašomas DIDŽIOSIOMIS (PILOS, FARM MILK). Rūšis: kiti trumpo pavadinimo žodžiai (sviestas, apelsinų sultys).
const words = s => String(s || '').split(/[\s,.()/+\-–]+/).map(w => w.replace(/[^\p{L}']/gu, '').replace(/^'+|'+$/g, '')).filter(w => /\p{L}/u.test(w));
const caps = w => w === w.toUpperCase() && w !== w.toLowerCase();
const plain = w => fold(w).replace(/[^a-z]/g, '');
function brandWords(p) {
  return words(p.preke).filter(w => w.length >= 3 && caps(w) && !STOP.has(plain(w))).slice(0, 2);
}
function kindWords(p) {
  const brand = new Set(words(p.preke + ' ' + (p.trumpai || '')).filter(caps).map(plain));
  const pick = src => words(src).filter(w => w.length >= 3 && !brand.has(plain(w)) && !STOP.has(plain(w))).slice(0, 2);
  const k = pick(p.trumpai).length ? pick(p.trumpai) : pick(p.preke);
  return k.map(w => w.toLowerCase());
}
// Pasirinkimai širdutei: „Tik ši prekė“ (ženklas + rūšis) ir „Bet koks …“ (tik rūšis). Rodomas tik tas, kuris tikrai atitinka šią prekę.
function favOptions(p) {
  const kind = kindWords(p), brand = brandWords(p), opts = [];
  const mk = (ws, label, t, d) => { const r = {w: ws.map(plain), label}; if (r.w.length && ruleHit(r, p) && !opts.some(o => o.w.join() === r.w.join())) opts.push({...r, t, d}); };
  if (brand.length && kind.length) mk([...brand, ...kind], brand.join(' ') + ' ' + kind.join(' '), '„' + brand.join(' ') + ' ' + kind.join(' ') + '“', 'Tik šio gamintojo, bet kuriame tinkle');
  if (kind.length) mk(kind, kind.join(' '), '„' + kind.join(' ') + '“, bet kurio gamintojo', 'Visos tokios prekės visuose tinkluose');
  if (!opts.length && brand.length) mk(brand, brand.join(' '), 'Visos „' + brand.join(' ') + '“ prekės', 'Visos šio gamintojo akcijos');
  if (!opts.length) mk(keyWords(p.preke).slice(0, 2), p.preke, 'Ši prekė', p.preke);
  return opts;
}
// Ką dar galima pasirinkti prie širdutės: tik tai, kas parašyta prie šios prekės
function favExtras(p, base) {
  const out = [], used = new Set(base || []);
  for (const v of pctOf(p.preke)) out.push({k: 'pct', v, label: String(v).replace('.', ',') + ' %'});
  const z = sizeOf(p.kiekis) || sizeOf(p.preke); if (z) out.push({k: 'size', v: z.v, f: z.f, label: z.label});
  for (const [label, st] of TAGS) if (tagHit(st, p) && !used.has(plain(label))) out.push({k: 'tag', v: st, label});
  const brand = new Set(words(p.preke + ' ' + (p.trumpai || '')).filter(caps).map(plain));
  const taken = new Set([...used, ...TAGS.flatMap(t => toks(t[0]))]);
  for (const w of words(p.preke).concat(words(p.trumpai))) {
    const pw = plain(w);
    if (out.filter(c => c.k === 'w').length >= 3) break;
    if (pw.length < 4 || brand.has(pw) || STOP.has(pw) || [...taken].some(t => t && (t.startsWith(stem(pw)) || pw.startsWith(stem(t))))) continue;
    taken.add(pw); out.push({k: 'w', v: pw, label: w.toLowerCase()});
  }
  return out.filter(c => condHit(c, p));
}
const favFor = p => (S.fav || []).filter(r => ruleHit(r, p));
const favMatches = () => live().filter(p => favFor(p).length).sort((a, b) => (a.nuo > today) - (b.nuo > today) || a.iki.localeCompare(b.iki));
const favNew = () => { const seen = new Set(S.favSeen || []); return favMatches().filter(p => !seen.has(p.id)); };
// ---------- Grupės ir „Ką perki dažnai“ ----------
// Grupę (grupe) ir pagrindinę rūšį (rusis) kiekvienai prekei įrašome ruošdami sąrašą, todėl čia nieko nespėliojame.
const GRUPES = [['pienas', 'Pienas, kiaušiniai'], ['mesa', 'Mėsa, žuvis'], ['vaisiai', 'Vaisiai, daržovės'], ['bakaleja', 'Bakalėja'],
  ['gerimai', 'Kava, gėrimai'], ['saldyti', 'Šaldyti'], ['namams', 'Namams ir kita']];
const DAZNAI = ['pienas', 'kiaušiniai', 'sviestas', 'varškė', 'grietinė', 'sūris', 'duona', 'vištiena', 'bulvės', 'bananai', 'kava', 'cukrus'];
const RUSYS = [...DAZNAI, 'kiauliena', 'malta mėsa', 'miltai'];
const ACC = {pienas: 'pieną', kiaušiniai: 'kiaušinius', sviestas: 'sviestą', varškė: 'varškę', grietinė: 'grietinę', sūris: 'sūrį', duona: 'duoną',
  vištiena: 'vištieną', kiauliena: 'kiaulieną', 'malta mėsa': 'maltą mėsą', bulvės: 'bulves', bananai: 'bananus', kava: 'kavą', cukrus: 'cukrų', miltai: 'miltus'};
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const pl = (n, a, b, c) => n + ' ' + plural(n, a, b, c);
// Įrašytas žodis → rūšis („kiaušinis“ → kiaušiniai, „sūrio“ → sūris). Kelių žodžių rūšis tik visa („malta mėsa“).
function rusisOf(t) {
  const ft = fold(t).trim().replace(/\s+/g, ' ');
  if (!ft) return null;
  for (const r of RUSYS) {
    const fr = fold(r);
    if (ft === fr) return r;
    if (fr.includes(' ') || ft.includes(' ')) continue;
    if (fr.startsWith(stem(ft)) && Math.abs(fr.length - ft.length) <= 2) return r;
  }
  return null;
}
// Ta pati akcija gali būti keliuose sąrašuose: rodome vieną kartą
const dupKey = p => [p.tinklas, p.rusis || fold(p.preke).replace(/\s+/g, ' '), fold(p.kiekis || ''), p.kaina, p.iki].join('|');
function live() {
  const m = new Map();
  for (const p of ALL) if (!S.hid[p.id] && p.iki >= today) {
    const k = dupKey(p), o = m.get(k);
    if (!o || (o.nuo > today && p.nuo <= today)) m.set(k, p);
  }
  return [...m.values()];
}
const groupItems = key => live().filter(p => p.grupe === key);
const groupsShown = () => GRUPES.map(([k, t]) => ({k, t, n: groupItems(k).length})).filter(g => g.n >= 3);
// Nuolaida procentais: iš senos kainos, „-30 %“, „iki -50 %“, „1+1“
function disc(p) {
  const o = offPct(p); if (o) return o;
  const k = String(p.kaina || '');
  const m = /-(\d+)\s*%/.exec(k); if (m) return +m[1];
  const n = /^(\d+)\s*\+\s*(\d+)$/.exec(k.trim()); if (n) return Math.round(+n[2] / (+n[1] + +n[2]) * 100);
  return 0;
}
// Vienas pasiūlymas taisyklei: pigiausias už kg/l/vnt tarp tos pačios rūšies prekių;
// jei prekės skirtingų tipų (kavos pupelės ir kapsulės) – didžiausia nuolaida; jei nėra kainos už vienetą – mažiausia kaina.
function bestOf(hits) {
  if (!hits.length) return null;
  const types = new Set(hits.map(p => p.palyginimas || ''));
  if (types.size > 1) return [...hits].sort((a, b) => disc(b) - disc(a))[0];
  const u = hits.map(p => ({p, u: unitPrice(p)}));
  if (u.every(x => x.u) && new Set(u.map(x => x.u.u)).size === 1) return u.sort((a, b) => a.u.v - b.u.v)[0].p;
  const priced = hits.filter(p => num(p.kaina) != null);
  if (priced.length === hits.length) return [...priced].sort((a, b) => num(a.kaina) - num(b.kaina))[0];
  return [...hits].sort((a, b) => disc(b) - disc(a))[0];
}
// Pasiūlymai visoms taisyklėms (be pasikartojimų), pirmiau tie, kurie greičiau baigiasi
function picks(shop) {
  const pool = live().filter(p => !shop || p.tinklas === shop), out = [], used = new Set();
  for (const r of S.fav || []) {
    const p = bestOf(pool.filter(q => ruleHit(r, q)));
    if (p && !used.has(p.id)) { used.add(p.id); out.push({r, p}); }
  }
  return out.sort((a, b) => (a.p.nuo > today) - (b.p.nuo > today) || a.p.iki.localeCompare(b.p.iki));
}
const ruleName = r => r.r ? cap(r.r) : r.label;
const newRule = (o) => ({id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: Date.now(), ...o});
function addRusis(r) {
  if ((S.fav || []).some(x => x.r === r)) return false;
  S.fav.push(newRule({r, label: cap(r), w: []}));
  S.favSeen = [...new Set([...(S.favSeen || []), ...favMatches().map(q => q.id)])];
  return true;
}
// Įrašytas žodis: rūšis arba žodžių taisyklė (kaip anksčiau)
function ruleFromText(t) {
  const r = rusisOf(t);
  if (r) return {r, label: cap(r), w: []};
  const w = keyWords(t).length ? keyWords(t) : toks(t).filter(x => x.length >= 2 && !/\d/.test(x));
  const x = pctOf(t).map(v => ({k: 'pct', v, label: String(v).replace('.', ',') + ' %'}));
  const z = sizeOf(t); if (z) x.push({k: 'size', v: z.v, f: z.f, label: z.label});
  const tagStems = TAGS.filter(([, st]) => new RegExp('(^|[^a-z])' + st).test(fold(t)));
  tagStems.forEach(([label, st]) => x.push({k: 'tag', v: st, label}));
  const tagWords = new Set(tagStems.flatMap(([l]) => toks(l)));
  const ww = w.filter(v => !tagWords.has(v) && !/^\d/.test(v));
  if (!ww.length && !x.length) return null;
  return {label: t, w: (ww.length ? ww : w).slice(0, 3), x};
}
// Įdėti kelias prekes vienu kartu (su „Atšaukti“)
function addMany(ps) {
  const todo = ps.filter(p => !inList(p.id));
  if (!todo.length) return 0;
  last = {list: JSON.stringify(S.list), hid: JSON.stringify(S.hid)};
  for (const p of todo) { delete S.hid[p.id]; S.list.push({id: p.id, p: snap(p), t: Date.now()}); }
  save();
  toast('Įdėta ' + pl(todo.length, 'prekė', 'prekės', 'prekių'), true);
  return todo.length;
}
// Mygtukai „Įdėti visas N į sąrašą“ ir „Noriu viską pirkti vienoje parduotuvėje“
function addBar(box, all, redraw) {
  const todo = all.filter(x => !inList(x.p.id));
  const by = {}; for (const x of todo) by[x.p.tinklas] = (by[x.p.tinklas] || 0) + 1;
  const shops = [...new Set(live().filter(p => (S.fav || []).some(r => ruleHit(r, p))).map(p => p.tinklas))].sort((a, b) => a.localeCompare(b, 'lt'));
  const el = document.createElement('div');
  el.className = 'addbar';
  el.innerHTML = todo.length
    ? `<button class="btn main wide" data-addall>${todo.length > 1 ? `Įdėti visas ${todo.length} į sąrašą` : 'Įdėti į sąrašą'}</button>
       <div class="shopline">${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${dotHtml(c)}${esc(c)} ${n}`).join(' · ')}</div>`
    : `<button class="btn wide" disabled>Visos jau sąraše</button>`;
  if (shops.length > 1) el.innerHTML += `<button class="linkbtn" data-one>Noriu viską pirkti vienoje parduotuvėje</button><div class="oneshop" hidden></div>`;
  box.appendChild(el);
  const b = el.querySelector('[data-addall]');
  if (b) b.onclick = () => { addMany(todo.map(x => x.p)); redraw(); };
  const one = el.querySelector('[data-one]');
  if (one) one.onclick = () => {
    const pane = el.querySelector('.oneshop');
    pane.hidden = !pane.hidden;
    pane.innerHTML = `<p class="small">Kurioje parduotuvėje pirksi?</p><div class="shopchips">${shops.map(c => {
      const n = picks(c).length;
      return `<button class="shopchip" data-shop="${esc(c)}">${dotHtml(c)}${esc(c)} <small>${n}</small></button>`;
    }).join('')}</div><p class="small miss" hidden></p>`;
    pane.querySelectorAll('[data-shop]').forEach(sb => sb.onclick = () => {
      const c = sb.dataset.shop, got = picks(c);
      const covered = new Set(got.map(x => x.r.id));
      const missing = (S.fav || []).filter(r => !covered.has(r.id)).map(ruleName);
      const n = addMany(got.map(x => x.p));
      redraw();
      const msg = (n ? '' : 'Visos šios parduotuvės prekės jau sąraše. ') + (missing.length ? esc(c) + ' neturi: ' + missing.map(esc).join(', ') + '.' : '');
      if (msg) { const m = document.querySelector('.addbar .miss') || document.createElement('p'); m.className = 'small miss note'; m.hidden = false; m.textContent = msg; document.querySelector('.addbar')?.appendChild(m); }
    });
  };
}
// Grupės puslapis: tos pačios rūšies prekės kartu, pigiausia už kg/l pažymėta
function grupe(key) {
  const g = GRUPES.find(x => x[0] === key);
  if (!g) { location.hash = ''; return; }
  setTab('akcijos');
  document.title = 'Prekių gidas · ' + g[1];
  const items = groupItems(key);
  const sets = new Map(), rest = [];
  for (const p of items) if (p.rusis) { const k = p.rusis + '|' + (p.palyginimas || ''); (sets.get(k) || sets.set(k, []).get(k)).push(p); } else rest.push(p);
  let html = '';
  for (const [k, ps] of [...sets.entries()].sort((a, b) => b[1].length - a[1].length)) {
    if (ps.length < 2) { rest.push(...ps); continue; }
    const [r, c] = k.split('|');
    const u = ps.map(p => ({p, u: unitPrice(p)}));
    const fair = u.every(x => x.u) && new Set(u.map(x => x.u.u)).size === 1;
    const list = fair ? u.sort((a, b) => a.u.v - b.u.v) : u.sort((a, b) => disc(b.p) - disc(a.p));
    html += `<div class="grp">${esc(cap(r))}${c ? ' · ' + esc(c) : ''}</div>` +
      list.map((x, i) => rowHtml(x.p, 'set', {unit: x.u && !String(x.p.kaina).includes('/') ? eur(x.u.v) + '/' + x.u.u : '', best: fair && i === 0})).join('');
  }
  rest.sort((a, b) => disc(b) - disc(a));
  if (rest.length) html += (html ? '<div class="grp">Kitos akcijos</div>' : '') + rest.map(p => rowHtml(p, 'set')).join('');
  view.innerHTML = steps(1) + `<a class="back" href="#">← Visos akcijos</a>
    <h1>${esc(g[1])}</h1>
    <p class="intro">${items.length ? pl(items.length, 'akcija', 'akcijos', 'akcijų') + ' iš visų mūsų atrinktų sąrašų. Tos pačios rūšies prekės – kartu, pigiausia už kilogramą ar litrą viršuje.' : ''}</p>
    <div class="list">${html || '<div class="empty">Šioje grupėje dabar akcijų nėra.</div>'}</div>`;
  bindRows(null, {right: p => act('add', p), left: p => act('hide', p), redraw: () => grupe(key)}, items);
}
window.pgGrupes = {rusisOf, bestOf, disc, dupKey, picks, plural, live, groupsShown}; // testams
window.pgMegst = {ruleHit, favOptions, favExtras, keyWords, stem, sizeOf}; // testams
const offPct = p => { const a = num(p.kaina), b = num(p.sena_kaina); return a && b && b > a ? Math.round((1 - a / b) * 100) : 0; };
function tagsHtml(p) {
  const w = when(p);
  return `<span class="when ${w.c}">${w.t}</span>${p.kortele ? `<span>${ICON.card}${esc(p.kortele)}</span>` : '<span class="free">Be kortelės</span>'}`;
}
const SNAP = ['tinklas', 'preke', 'trumpai', 'kiekis', 'kaina', 'sena_kaina', 'vieneto_kaina', 'nuo', 'iki', 'kortele', 'pastaba'];
const snap = p => Object.fromEntries(SNAP.filter(k => p[k] != null).map(k => [k, p[k]]));

// ---------- Būsena telefone ----------
const KEY = 'pg2';
let S = {list: [], own: [], hid: {}, view: 'deck', fav: [], favSeen: []};
try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} renderTabs(); };
const inList = id => S.list.some(x => x.id === id);
for (const [id, h] of Object.entries(S.hid)) if (!h.p || h.p.iki < today) delete S.hid[id];
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}

// ---------- Duomenys ----------
let SETS = [], ALL = [];
async function getJSON(url) {
  const r = await fetch(url, {cache: 'no-cache'});
  if (!r.ok) throw new Error(url + ': ' + r.status);
  return r.json();
}
async function load() {
  const pre = window.PG_DATA;
  const idx = pre ? pre.sarasai : (await getJSON('/duomenys/sarasai.json')).sarasai;
  const raw = await Promise.all(idx.map(s => pre ? pre.lists[s] : getJSON('/duomenys/' + s + '.json').catch(e => { console.warn(e); return null; })));
  const byId = new Map();
  SETS = raw.map((d, i) => d && {slug: idx[i], d}).filter(Boolean).map(({slug, d}) => {
    const items = d.prekes.map(p => {
      const id = norm(p.tinklas + '-' + p.preke + '-' + p.nuo);
      if (!byId.has(id)) byId.set(id, {...p, id, old: (p.tinklas + '-' + p.preke).toLowerCase().replace(/[^a-z0-9ąčęėįšųūž]+/g, '-') /* kaip senoje svetainėje */});
      return byId.get(id);
    }).filter(p => p.iki >= today);
    const ps = d.prekes;
    return {slug, d, items, nuo: ps.map(p => p.nuo).sort()[0], iki: d.galioja_iki || ps.map(p => p.iki).sort().pop(),
      tinklai: [...new Set(ps.map(p => p.tinklas))].sort((a, b) => a.localeCompare(b, 'lt'))};
  }).filter(g => g.iki >= today && g.items.length).sort((a, b) => b.d.data.localeCompare(a.d.data));
  ALL = [...byId.values()].filter(p => p.iki >= today);
  // Senos svetainės varnelės (pg-pazymeta) pereina į Mano sąrašą vieną kartą
  try {
    if (!S.migrated) {
      const old = new Set(JSON.parse(localStorage.getItem('pg-pazymeta') || '[]'));
      for (const p of ALL) if (old.has(p.old) && !inList(p.id)) S.list.push({id: p.id, p: snap(p), t: Date.now()});
      S.migrated = 1; save();
    }
  } catch (e) {}
}

// ---------- Veiksmai su atšaukimu ----------
let last = null;
function act(type, p, quiet) {
  last = {type, id: p.id, list: JSON.stringify(S.list), hid: JSON.stringify(S.hid)};
  if (type === 'add') { delete S.hid[p.id]; if (!inList(p.id)) S.list.push({id: p.id, p: snap(p), t: Date.now()}); }
  if (type === 'hide') { S.list = S.list.filter(x => x.id !== p.id); S.hid[p.id] = {p: snap(p), t: Date.now()}; }
  if (type === 'remove') S.list = S.list.filter(x => x.id !== p.id);
  if (type === 'unhide') delete S.hid[p.id];
  save();
  if (!quiet) toast({add: 'Įdėta į sąrašą', hide: 'Paslėpta', remove: 'Išimta iš sąrašo', unhide: 'Grąžinta'}[type], true);
}
function undo() {
  if (!last) return;
  S.list = JSON.parse(last.list); S.hid = JSON.parse(last.hid); last = null;
  save(); toast('Atšaukta'); route();
}
function toast(m, canUndo) {
  const t = $('#toast');
  t.querySelector('span').textContent = m;
  t.querySelector('button').hidden = !canUndo;
  t.classList.add('on'); clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.remove('on'), canUndo ? 4000 : 2400);
}

// ---------- Braukimas ----------
// el juda pirštu; į dešinę > riba = onRight, į kairę = onLeft. Nuo ekrano krašto nepradedama (telefono „atgal“ gestas).
function swipe(el, {onLeft, onRight, onMove, onStart, onEnd, tilt}) {
  let x0, y0, dx = 0, t0, active = false, locked = false, id = null;
  el.addEventListener('pointerdown', e => {
    if (e.button > 0 || e.target.closest('button,input,a')) return;
    if (e.clientX < 24 || e.clientX > innerWidth - 24) return;
    x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); dx = 0; active = true; locked = false; id = e.pointerId;
    el.classList.remove('sw-back', 'sw-fly');
  });
  el.addEventListener('pointermove', e => {
    if (!active || e.pointerId !== id) return;
    const ddx = e.clientX - x0, ddy = e.clientY - y0;
    if (!locked) {
      if (Math.abs(ddy) > 10 && Math.abs(ddy) > Math.abs(ddx)) { active = false; return; }
      if (Math.abs(ddx) < 10) return;
      locked = true; onStart && onStart(); try { el.setPointerCapture(id); } catch (_) {}
    }
    dx = ddx;
    el.style.transform = `translateX(${dx}px)` + (tilt ? ` rotate(${dx / 18}deg)` : '');
    onMove && onMove(dx / el.offsetWidth);
  });
  const end = () => {
    if (!active) return; active = false;
    if (!locked) return;
    setTimeout(() => { locked = false; }, 60);
    const w = el.offsetWidth, v = Math.abs(dx) / Math.max(1, Date.now() - t0);
    if (Math.abs(dx) > w * 0.3 || (Math.abs(dx) > 50 && v > 0.6)) {
      const dir = dx > 0 ? 1 : -1;
      el.classList.add('sw-fly');
      el.style.transform = `translateX(${dir * w * 1.4}px)` + (tilt ? ` rotate(${dir * 20}deg)` : '');
      setTimeout(() => (dir > 0 ? onRight : onLeft)(), 220);
    } else {
      el.classList.add('sw-back'); el.style.transform = ''; onMove && onMove(0); onEnd && onEnd();
    }
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('click', e => { if (locked) { e.preventDefault(); e.stopPropagation(); } }, true);
}

// ---------- Ekranai ----------
const view = $('#view');
function renderTabs() {
  try { const nf = ALL.length ? favNew().length : 0; $('#n-fav').hidden = !nf; $('#n-fav').textContent = nf; } catch (e) {}
  const n = S.list.filter(x => !x.done).length + S.own.filter(x => !x.done).length;
  const h = Object.keys(S.hid).length;
  $('#n-mano').hidden = !n; $('#n-mano').textContent = n;
  if ($('#n-hid')) { $('#n-hid').hidden = !h; $('#n-hid').textContent = h; }
}
function setTab(t) { document.querySelectorAll('nav.tabs a').forEach(a => a.setAttribute('aria-current', a.dataset.t === t ? 'page' : 'false')); }
const seen = g => g.items.filter(p => inList(p.id) || S.hid[p.id]).length;

// ---------- Eiga: 1 Ieškau → 2 Planuoju → 3 Perku ----------
const steps = n => `<nav class="steps" aria-label="Žingsniai">${[['#', 'Ieškau'], ['#mano', 'Planuoju'], ['#perku', 'Perku']].map(([h, t], i) =>
  `<a href="${h}" class="${i + 1 === n ? 'on' : i + 1 < n ? 'past' : ''}"><i>${i + 1}</i>${t}</a>`).join('<span class="sep"></span>')}</nav>`;
const money = v => v.toFixed(2).replace('.', ',') + ' €';
// Suma ir sutaupymas tik toms prekėms, kurių kaina parašyta eurais (be „-25 %“, „1+1“, „€/kg“)
function sums(ps) {
  let sum = 0, save = 0, unknown = 0;
  for (const p of ps) { const a = num(p.kaina), b = num(p.sena_kaina); if (a == null) unknown++; else { sum += a; if (b && b > a) save += b - a; } }
  return {sum, save, unknown};
}
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && location.hash === '#perku') keepAwake(true); });

function home() {
  setTab('akcijos');
  const d = dt(today);
  const all = SETS.length > 1 ? {slug: 'visos', d: {antraste: 'Visos akcijos vienoje vietoje', aprasas: 'Visų sąrašų prekės vienoje vietoje, be pasikartojimų.'}, items: ALL, all: 1} : null;
  const card = g => {
    const s = seen(g), n = g.items.length;
    return `<a class="set${g.all ? ' all' : ''}" href="#s-${esc(g.slug)}">
      <small>${g.all ? 'Viskas viename' : esc(g.d.zyme) + ' · ' + rangeText(g.nuo, g.iki)}</small>
      <b>${esc(g.d.antraste)}</b>${g.d.aprasas ? `<p>${esc(g.d.aprasas)}</p>` : ''}
      <div class="meta"><span>${g.all ? '' : `<span class="dots">${g.tinklai.map(dotHtml).join('')}</span> `}${s ? `${s} iš ${n} peržiūrėta` : `${n} ${plural(n, 'prekė', 'prekės', 'prekių')}`}</span>
      <span class="bar"${s ? '' : ' hidden'}><i style="width:${Math.round(s / n * 100)}%"></i></span></div></a>`;
  };
  const nh = Object.keys(S.hid).length;
  view.innerHTML = steps(1) + `<div class="date">${WD_NOM[d.getUTCDay()]}, ${MON[d.getUTCMonth()]} ${d.getUTCDate()} d.</div>
    <h1>Kur pigiausia?</h1>
    <form class="search" id="search" role="search"><input id="q" type="search" placeholder="Įrašyk prekę, pvz. sviestas" autocomplete="off" enterkeyhint="search" aria-label="Prekės paieška" value="${esc(home.q || '')}"></form>
    <div id="gchips"></div>
    <div id="res"></div>
    <div id="favs"></div>
    <div id="soon"></div>
    <h2 class="h2">Atrinktos akcijos</h2>
    <p class="intro">Atsidaryk sąrašą ir braukyk prekes: į dešinę – pirksiu, į kairę – nereikia. Tavo sąrašas lieka šiame telefone.</p>
    <div class="sets">${SETS.length ? [all, ...SETS].filter(Boolean).map(card).join('') : '<div class="list empty">Naujas akcijas įkelsime netrukus.</div>'}</div>
    ${nh ? `<a class="more" href="#paslepta">Paslėptos prekės (${nh})</a>` : ''}
    <footer>Kainos iš tinklų leidinių, parduotuvėje gali šiek tiek skirtis. Naujausias akcijas pirmiausia rodome <a class="soc" href="https://www.instagram.com/prekiugidas/"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.3" fill="currentColor" stroke="none"/></svg>Instagram</a> ir <a class="soc" href="https://www.facebook.com/profile.php?id=61596909817906"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="currentColor"/><path d="M13.3 22.4v-7.9h2.6l.4-3h-3V9.6c0-.9.3-1.5 1.5-1.5h1.6V5.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.6v3h2.6v7.9z" fill="#FFD23F"/></svg>Facebook</a>.</footer>`;
  const q = $('#q');
  q.oninput = () => { home.q = q.value; homeRes(); };
  $('#search').onsubmit = e => { e.preventDefault(); q.blur(); };
  homeRes(); homeSoon(); homeFav(); homeGroups();
}
// Grupių juosta: visada ta pati tvarka, rodomos tik grupės su bent 3 akcijomis
function homeGroups() {
  const box = $('#gchips'); if (!box) return;
  const gs = groupsShown();
  box.innerHTML = gs.length ? `<nav class="gchips" aria-label="Prekių grupės"><a class="gchip" href="#s-visos">Visos</a>${gs.map(g => `<a class="gchip" href="#g-${g.k}">${esc(g.t)} <small>${g.n}</small></a>`).join('')}</nav>` : '';
}
// Mėgstamų prekių akcijos pradžioje
function homeFav() {
  const box = $('#favs'); if (!box) return;
  if (home.q) { box.innerHTML = ''; return; }
  if (!(S.fav || []).length) {
    box.innerHTML = `<a class="invite" href="#megst"><b>Ką perki dažnai?</b><span>Pažymėk – parodysime čia, kai bus akcijoje.</span><i>›</i></a>`;
    return;
  }
  const all = picks();
  if (!all.length) { box.innerHTML = ''; return; }
  const seen = new Set(S.favSeen || []);
  const show = all.slice(0, 4);
  box.innerHTML = `<h2 class="h2">${ICON.heartOn.replace('<svg', '<svg class="h2i"')}Tavo prekės akcijose <small>${all.length}</small></h2>
    <div class="list">${show.map(x => rowHtml(x.p, 'set', {why: ruleName(x.r), fresh: !seen.has(x.p.id)})).join('')}</div>
    ${all.length > show.length ? `<a class="more" href="#megst">Rodyti visas (${all.length})</a>` : ''}`;
  bindRows(null, {right: p => act('add', p), left: p => act('hide', p), redraw: () => { homeFav(); homeSoon(); homeGroups(); }}, ALL, box);
}
// Akcijos, kurios baigiasi šiandien ir rytoj
function homeSoon() {
  const box = $('#soon'); if (!box) return;
  if (home.q) { box.innerHTML = ''; return; }
  const live = ALL.filter(p => p.nuo <= today && !S.hid[p.id]);
  const part = (day, title) => {
    const list = live.filter(p => p.iki === day).sort((a, b) => a.tinklas.localeCompare(b.tinklas, 'lt'));
    if (!list.length) return '';
    const open = homeSoon.open === day, show = open ? list : list.slice(0, 3);
    return `<h2 class="h2">${title} <small>${list.length}</small></h2><div class="list">${show.map(p => rowHtml(p, 'set')).join('')}</div>
      ${list.length > show.length ? `<button class="more" data-open="${day}">Rodyti visas (${list.length})</button>` : ''}`;
  };
  box.innerHTML = part(today, 'Baigiasi šiandien') + part(tomorrow, 'Baigiasi rytoj');
  box.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { homeSoon.open = b.dataset.open; homeSoon(); });
  bindRows(null, {right: p => act('add', p), left: p => act('hide', p), redraw: homeSoon}, ALL, box);
}
// Paieška tarp atrinktų akcijų: tos pačios rūšies prekės rikiuojamos pagal kainą už kg, l ar vnt.
function homeRes() {
  const box = $('#res'); if (!box) return;
  const words = fold(home.q).split(/[^a-z0-9]+/).filter(w => w.length > 1).map(w => w.length > 5 ? w.slice(0, w.length - 2) : w);
  homeSoon(); homeFav();
  if (!words.length) { box.innerHTML = '<p class="small" style="margin-top:8px">Parodysime, kuriame tinkle šią savaitę pigiausia pagal kainą už kilogramą, litrą ar vienetą.</p>'; return; }
  const r0 = rusisOf(home.q);
  const found = live().filter(p => { const t = fold(p.preke + ' ' + (p.trumpai || '')); return words.every(w => t.includes(w)) || (r0 && p.rusis === r0); });
  if (!found.length) {
    const t = home.q.trim(), rule = ruleFromText(t);
    const already = rule && (S.fav || []).some(x => rule.r ? x.r === rule.r : x.label.toLowerCase() === t.toLowerCase());
    box.innerHTML = `<div class="list empty"><b>Akcijų „${esc(t)}“ dabar nėra.</b>${rule ? (already ? 'Jau seki – parodysime čia, kai atsiras.' : `<button class="btn" id="b-follow">${ICON.heart} Sekti – parodysime čia, kai atsiras</button>`) : 'Pabandyk parašyti trumpiau.'}</div>`;
    const b = $('#b-follow');
    if (b) b.onclick = () => { S.fav.push(newRule(rule)); save(); toast('Seki: ' + t); homeRes(); };
    return;
  }
  const by = {}, other = [];
  for (const p of found) { const u = unitPrice(p); u ? (by[u.u] = by[u.u] || []).push({p, u}) : other.push(p); }
  const name = {kg: 'kilogramą', l: 'litrą', 'vnt.': 'vienetą'};
  let html = '';
  for (const u of Object.keys(by).sort((a, b) => by[b].length - by[a].length)) {
    const list = by[u].sort((a, b) => a.u.v - b.u.v);
    html += `<div class="grp">Kaina už ${name[u] || '1 ' + esc(u)}</div>` +
      list.map((x, i) => rowHtml(x.p, 'set', {unit: eur(x.u.v) + '/' + x.u.u, best: i === 0 && list.length > 1})).join('');
  }
  if (other.length) html += `<div class="grp">Kitos akcijos (nuolaida procentais)</div>` + other.map(p => rowHtml(p, 'set')).join('');
  box.innerHTML = `<p class="small" style="margin-top:8px">Radome ${found.length} ${plural(found.length, 'akciją', 'akcijas', 'akcijų')}. Ieškome tarp mūsų atrinktų šios savaitės akcijų.</p><div class="list">${html}</div>`;
  bindRows(null, {right: p => act('add', p), left: p => act('hide', p), redraw: homeRes}, ALL, box);
}

function setView(slug) {
  setTab('akcijos');
  const g = slug === 'visos' ? {slug, d: {antraste: 'Visos akcijos vienoje vietoje', zyme: 'Viskas viename', saltinis: 'Kainos iš tinklų leidinių. Parduotuvėje gali šiek tiek skirtis.'}, items: ALL}
    : SETS.find(g => g.slug === slug);
  if (!g) { location.hash = ''; return; }
  document.title = 'Prekių gidas · ' + g.d.antraste;
  const head = `<a class="back" href="#">← Visos akcijos</a>
    <h1>${esc(g.d.antraste)}</h1>
    <div class="seg" role="group" aria-label="Rodymas"><button data-v="deck" aria-pressed="${S.view === 'deck'}">Kortelės</button><button data-v="list" aria-pressed="${S.view === 'list'}">Sąrašas</button></div>`;
  const total = g.items.length;
  const queue = g.items.filter(p => !inList(p.id) && !S.hid[p.id]);
  const foot = g.d.saltinis ? `<footer>${esc(g.d.saltinis)}</footer>` : '';
  if (S.view === 'deck') {
    if (!queue.length) {
      const inSet = g.items.filter(p => inList(p.id)).length;
      view.innerHTML = head + `<div class="done-box"><b>Viskas peržiūrėta</b>
        <p>Iš šio sąrašo tavo pirkiniuose ${inSet} ${plural(inSet, 'prekė', 'prekės', 'prekių')}.</p>
        <a class="btn main" href="#mano">Atidaryti mano sąrašą</a><a class="btn" href="#">Kitos akcijos</a></div>
        <button class="act undo more" id="undo-last" ${last ? '' : 'hidden'}>Atšaukti paskutinį</button>` + foot;
    } else {
      const p = queue[0], off = offPct(p), nr = total - queue.length + 1;
      view.innerHTML = head + `<div class="deck">
        ${queue[1] ? '<div class="card next"><div></div></div>' : ''}
        <article class="card" id="card" aria-label="${esc(p.preke)}">
          <div class="top"><span class="ch">${dotHtml(p.tinklas)}${esc(p.tinklas)}</span><span class="topr"><span class="nr">${nr} / ${total}</span><button class="heart${favFor(p).length ? ' on' : ''}" id="b-fav" aria-label="Į mėgstamas">${favFor(p).length ? ICON.heartOn : ICON.heart}</button></span></div>
          <div class="nm">${esc(p.preke)}</div>${p.kiekis ? `<div class="qty">${esc(p.kiekis)}</div>` : ''}
          <div class="price"><b>${esc(p.kaina)}</b>${p.sena_kaina ? `<s>${esc(p.sena_kaina)}</s>` : ''}${off >= 5 ? `<span class="off">−${off} %</span>` : ''}</div>
          ${p.vieneto_kaina ? `<div class="unit">${esc(p.vieneto_kaina)}</div>` : ''}
          <div class="tags">${tagsHtml(p)}</div>
          ${p.pastaba ? `<div class="note">${esc(p.pastaba)}</div>` : ''}
          <span class="stamp add">PIRKSIU</span><span class="stamp hide">NEREIKIA</span>
        </article></div>
        <div class="acts"><button class="act no" id="b-no" aria-label="Nedomina">${ICON.x}Nedomina</button>
          <button class="act undo" id="b-undo" aria-label="Atšaukti" ${last ? '' : 'disabled'}>${ICON.undo}</button>
          <button class="act yes" id="b-yes" aria-label="Į sąrašą">${ICON.plus}Į sąrašą</button></div>
        <p class="hint">Braukyk kortelę: į dešinę – pirksiu, į kairę – nereikia</p>` + foot;
      const c = $('#card'), sa = c.querySelector('.stamp.add'), sh = c.querySelector('.stamp.hide');
      const go = t => { act(t, p, true); setView(slug); };
      swipe(c, {tilt: true, onRight: () => go('add'), onLeft: () => go('hide'),
        onMove: f => { sa.style.opacity = Math.max(0, Math.min(1, f * 3)); sh.style.opacity = Math.max(0, Math.min(1, -f * 3)); }});
      const fly = (dir, t) => { c.classList.add('sw-fly'); c.style.transform = `translateX(${dir * c.offsetWidth * 1.4}px) rotate(${dir * 20}deg)`; setTimeout(() => go(t), 220); };
      $('#b-yes').onclick = () => fly(1, 'add');
      $('#b-no').onclick = () => fly(-1, 'hide');
      $('#b-undo').onclick = undo;
      $('#b-fav').onclick = () => favSheet(p, () => setView(slug));
    }
  } else {
    const shown = g.items.filter(p => !S.hid[p.id]);
    const hidN = total - shown.length;
    view.innerHTML = head + `<div class="list">${shown.map(p => rowHtml(p, 'set')).join('') || '<div class="empty">Visas šio sąrašo prekes paslėpei.</div>'}</div>
      ${hidN ? `<a class="more" href="#paslepta">Paslėpta ${hidN} ${plural(hidN, 'prekė', 'prekės', 'prekių')} · rodyti</a>` : ''}` + foot;
    bindRows(p => S.hid[p.id] ? null : p, {
      right: p => act('add', p), left: p => act('hide', p), redraw: () => setView(slug)}, g.items);
  }
  const ul = $('#undo-last'); if (ul) ul.onclick = undo;
  view.querySelectorAll('.seg button').forEach(b => b.onclick = () => { S.view = b.dataset.v; save(); setView(slug); });
}

function rowHtml(p, mode, extra) {
  const on = inList(p.id), x = extra || {};
  const left = mode === 'set' ? `<button class="ib plus${on ? ' on' : ''}" data-a="toggle" aria-label="${on ? 'Išimti iš sąrašo' : 'Į sąrašą'}">${on ? ICON.ok : ICON.plus}</button>`
    : mode === 'mano' ? `<button class="cb" data-a="done" aria-label="Nupirkta">${ICON.check}</button>` : '';
  const fv = !p.own && mode !== 'view' && mode !== 'hid' && favFor(p).length > 0;
  const heart = p.own || mode === 'view' || mode === 'hid' ? '' : `<button class="heart${fv ? ' on' : ''}" data-a="fav" aria-label="${fv ? 'Mėgstama' : 'Į mėgstamas'}">${fv ? ICON.heartOn : ICON.heart}</button>`;
  const right = mode === 'hid' ? '<button class="btn" data-a="unhide">Grąžinti</button>'
    : mode === 'mano' ? `<button class="ib x" data-a="del" aria-label="Išimti">${ICON.x}</button>` : '';
  const under = mode === 'hid' || mode === 'view' ? '' : `<div class="under r">${mode === 'set' ? '+ PIRKSIU' : '✓ NUPIRKTA'}</div><div class="under l">${mode === 'set' ? 'NEREIKIA ✕' : 'IŠIMTI ✕'}</div>`;
  const body = p.own ? `<div class="mid"><div class="nm">${esc(p.txt)}</div></div>`
    : `<div class="mid"><div class="top"><div class="nm">${esc(p.preke)}${p.kiekis && !fold(p.preke).includes(fold(p.kiekis)) ? ` <i>${esc(p.kiekis)}</i>` : ''}</div>
      <div class="pr"><b>${esc(p.kaina)}</b>${p.sena_kaina || heart ? `<div class="pl">${p.sena_kaina ? `<s>${esc(p.sena_kaina)}</s>` : ''}${heart}</div>` : ''}${x.unit ? `<span>${esc(x.unit)}</span>` : ''}</div></div>
      <div class="tags">${x.why ? `<span class="why">${ICON.heartOn}${esc(x.why)}</span>` : ''}${x.fresh ? '<span class="fresh">Nauja</span>' : ''}${x.best ? '<span class="best">Pigiausia</span>' : ''}${mode === 'mano' || mode === 'view' ? '' : `<span class="ch">${dotHtml(p.tinklas)}${esc(p.tinklas)}</span>`}${tagsHtml(p)}</div></div>`;
  return `<div class="row${on && mode === 'set' ? ' on' : ''}${x.done ? ' bought' : ''}${!p.own && p.iki < today ? ' gone' : ''}" data-id="${esc(p.id)}">${under}<div class="in">${left}${body}${right}</div></div>`;
}
function bindRows(get, h, pool, root) {
  (root || view).querySelectorAll('.row').forEach(r => {
    const p = pool.find(q => q.id === r.dataset.id); if (!p) return;
    const inner = r.querySelector('.in');
    if (h.right || h.left) swipe(inner, {
      onMove: f => {
        r.classList.toggle('dr', f > 0); r.classList.toggle('dl', f < 0);
        // spalva nustatoma ir tiesiogiai, kad veiktų net su sena (talpykloje likusia) stilių versija
        const ur = r.querySelector('.under.r'), ul = r.querySelector('.under.l');
        if (ur) ur.style.visibility = f > 0 ? 'visible' : 'hidden';
        if (ul) ul.style.visibility = f < 0 ? 'visible' : 'hidden';
      },
      // eilutės aukštis užfiksuojamas, kol ją stumi: niekas nešokinėja
      onStart: () => { r.style.height = r.offsetHeight + 'px'; },
      onEnd: () => { r.style.height = ''; },
      onRight: () => { h.right && h.right(p); h.redraw(); },
      // nubraukta eilutė sklandžiai susitraukia, o ne dingsta staigiai
      onLeft: () => { r.classList.add('gone-out'); r.style.height = '0px'; setTimeout(() => { h.left && h.left(p); h.redraw(); }, 180); },
    });
    r.querySelectorAll('[data-a]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      const a = b.dataset.a;
      if (a === 'toggle') inList(p.id) ? act('remove', p) : act('add', p);
      if (a === 'unhide') act('unhide', p);
      if (a === 'fav') return favSheet(p, h.redraw);
      if (a === 'done' || a === 'del') (a === 'done' ? h.right : h.left)(p);
      h.redraw();
    });
  });
}

function mano() {
  setTab('mano');
  document.title = 'Prekių gidas · Planas';
  const items = S.list.map(x => ({...x.p, id: x.id, done: x.done}))
    .sort((a, b) => a.tinklas.localeCompare(b.tinklas, 'lt') || (a.iki < today) - (b.iki < today) || a.iki.localeCompare(b.iki));
  const own = S.own.map(o => ({id: o.id, txt: o.txt, done: o.done, own: 1}));
  const shops = [...new Set(items.map(p => p.tinklas))];
  let html = '';
  for (const ch of shops) {
    const ps = items.filter(p => p.tinklas === ch), m = sums(ps);
    const cards = [...new Set(ps.map(p => p.kortele).filter(Boolean))];
    const soon = ps.filter(p => !p.done && p.iki === today).length;
    html += `<div class="grp shop">${dotHtml(ch)}<b>${esc(ch)}</b><span>${ps.length} ${plural(ps.length, 'prekė', 'prekės', 'prekių')}${m.sum ? ' · apie ' + money(m.sum) : ''}</span></div>`;
    if (cards.length || soon) html += `<div class="remind">${cards.length ? `${ICON.card}<span>Pasiimk: ${cards.map(esc).join(', ')}</span>` : ''}${soon ? `<em>${soon} ${plural(soon, 'akcija baigiasi', 'akcijos baigiasi', 'akcijų baigiasi')} šiandien</em>` : ''}</div>`;
    html += ps.map(p => rowHtml(p, 'mano', {done: p.done})).join('');
  }
  if (own.length) html += `<div class="grp shop">${ICON.pen}<b>Bet kurioje parduotuvėje</b><span>${own.length}</span></div>` + own.map(p => rowHtml(p, 'mano', {done: p.done})).join('');
  const total = items.length + own.length, bought = items.concat(own).filter(p => p.done).length, m = sums(items);
  view.innerHTML = steps(2) + `<h1 style="margin-top:18px">Planas</h1>
    ${total ? `<div class="sum"><div><small>Iš viso, apie</small><b>${m.sum ? money(m.sum) : '–'}</b></div><div><small>Sutaupysi apie</small><b class="g">${m.save ? money(m.save) : '–'}</b></div><div><small>Parduotuvės</small><b>${shops.length}${own.length && !shops.length ? '' : ''}</b></div></div>
    ${m.unknown ? `<p class="small" style="margin-top:8px">Į sumą neįskaičiuota: ${m.unknown} ${plural(m.unknown, 'prekė', 'prekės', 'prekių')} (nuolaida nurodyta procentais arba kaina už kg).</p>` : ''}` : '<p class="intro">Kol kas tuščia.</p>'}
    <form class="add" id="add"><input id="own-txt" placeholder="Pridėk savo, pvz. duona" maxlength="80" autocomplete="off" aria-label="Savas įrašas"><button class="btn main">Pridėti</button></form>
    <div class="list">${html || `<div class="empty"><b>Sąrašas tuščias</b>Atsidaryk <a href="#">akcijas</a> ir braukyk prekes į dešinę. Arba įrašyk savo prekę viršuje.</div>`}</div>
    ${total ? `<a class="btn main wide go" href="#perku">Einu apsipirkti →</a>
    <div class="share"><button class="btn" id="b-link">Siųsti kitam</button><button class="btn" id="b-share">Į Keep</button><button class="btn" id="b-copy">Kopijuoti</button></div>` : ''}
    ${bought ? '<button class="more" id="b-clear">Išimti nupirktas</button>' : ''}
    <p class="small">Sąrašas saugomas tik šiame telefone ir šioje naršyklėje. Kad nedingtų, įsidėk prekiugidas.lt į telefono pradžios ekraną (naršyklės meniu → „Pridėti prie pradžios ekrano“).</p>`;
  const find = id => S.list.find(x => x.id === id) || S.own.find(x => x.id === id);
  const all = items.concat(own);
  bindRows(null, {
    right: p => { const x = find(p.id); if (x) { x.done = !x.done; save(); } },
    left: p => {
      last = {list: JSON.stringify(S.list), hid: JSON.stringify(S.hid), own: JSON.stringify(S.own)};
      S.list = S.list.filter(x => x.id !== p.id); S.own = S.own.filter(x => x.id !== p.id); save(); toast('Išimta iš sąrašo', true);
    },
    redraw: mano}, all);
  $('#add').onsubmit = e => {
    e.preventDefault();
    const t = $('#own-txt').value.trim(); if (!t) return;
    S.own.push({id: 'own-' + Date.now() + Math.random().toString(36).slice(2, 6), txt: t, done: false}); save(); mano();
    $('#own-txt').focus();
  };
  if ($('#b-link')) $('#b-link').onclick = async () => {
    const url = location.href.split('#')[0].split('?')[0] + '#k-' + shortList();
    const n = S.list.filter(x => !x.done).length + S.own.filter(x => !x.done).length;
    const text = `Mano pirkinių sąrašas (${n} ${plural(n, 'prekė', 'prekės', 'prekių')}):`;
    if (navigator.share) {
      try { await navigator.share({title: 'Pirkinių sąrašas', text, url}); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    copy(text + ' ' + url, 'Nuoroda nukopijuota. Įklijuok ją į žinutę.');
  };
  if ($('#b-share')) {
    $('#b-share').onclick = async () => {
      const text = listText();
      if (navigator.share) {
        try { await navigator.share({title: 'Pirkinių sąrašas', text}); return; }
        catch (e) { if (e.name === 'AbortError') return; }
      }
      copy(text, 'Sąrašas nukopijuotas. Įklijuok jį į Keep ar užrašus.');
    };
    $('#b-copy').onclick = () => copy(listText(), 'Nukopijuota. Įklijuok į užrašus ar žinutę.');
  }
  if ($('#b-clear')) $('#b-clear').onclick = () => {
    last = {list: JSON.stringify(S.list), hid: JSON.stringify(S.hid), own: JSON.stringify(S.own)};
    S.list = S.list.filter(x => !x.done); S.own = S.own.filter(x => !x.done); save(); mano(); toast('Nupirktos išimtos', true);
  };
}
// Keep formatas (fiksuotas): '🟡 ▬▬ IKI ▬▬', po juo '🟡 Kopūstai 0,29 €/kg · tik ketv.'
function listText() {
  const items = S.list.filter(x => !x.done).map(x => x.p).sort((a, b) => a.tinklas.localeCompare(b.tinklas, 'lt'));
  const by = {};
  items.forEach(p => (by[p.tinklas] = by[p.tinklas] || []).push(p));
  const parts = Object.keys(by).map(ch => dot(ch) + ' ▬▬ ' + ch.toUpperCase() + ' ▬▬\n' + by[ch].map(p => {
    const day = p.nuo === p.iki ? ' · tik ' + WD_SHORT[wd(p.nuo)] : p.nuo > today ? ' · nuo ' + WD_SHORT[wd(p.nuo)] : '';
    return dot(ch) + ' ' + (p.trumpai || p.preke) + ' ' + p.kaina + day;
  }).join('\n'));
  const own = S.own.filter(o => !o.done);
  if (own.length) parts.push('📝 ▬▬ KITA ▬▬\n' + own.map(o => '📝 ' + o.txt).join('\n'));
  return parts.join('\n');
}
async function copy(t, msg) {
  try { await navigator.clipboard.writeText(t); }
  catch (e) {
    const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0';
    document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (_) {} a.remove();
  }
  toast(msg);
}

// ---------- Sąrašas nuoroda ----------
// Nuorodoje telpa nenupirktos prekės: [tinklas, pavadinimas, kaina, nuo, iki, kortelė, kiekis] ir savi įrašai
// Trumpa nuoroda: kiekviena akcija – 4 ženklų kodas iš jos id (prekės paimamos iš svetainės duomenų),
// savi įrašai – tekstu po kablelio. Pvz. #k-3fz09kq1,Duona,Pienas
const code4 = id => { let h = 2166136261; for (const c of id) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return (h % 1679616).toString(36).padStart(4, '0'); };
function shortList() {
  const ids = S.list.filter(x => !x.done).map(x => code4(x.id)).join('');
  const own = S.own.filter(x => !x.done).map(x => encodeURIComponent(x.txt));
  return [ids, ...own].join(',');
}
function unshortList(code) {
  const [ids, ...own] = code.split(',');
  const map = new Map(ALL.map(p => [code4(p.id), p]));
  const items = [];
  for (let i = 0; i + 4 <= ids.length; i += 4) { const p = map.get(ids.slice(i, i + 4)); if (p && !items.includes(p)) items.push(p); }
  return {items, own: own.map(t => { try { return decodeURIComponent(t); } catch (e) { return t; } }).filter(Boolean).slice(0, 200), missing: ids.length / 4 - items.length};
}
function packList() {
  const i = S.list.filter(x => !x.done).map(x => { const p = x.p; return [p.tinklas, p.trumpai || p.preke, p.kaina, p.nuo, p.iki, p.kortele || '', p.kiekis || '']; });
  const o = S.own.filter(x => !x.done).map(x => x.txt);
  const bytes = new TextEncoder().encode(JSON.stringify({i, o}));
  let bin = ''; bytes.forEach(b => bin += String.fromCharCode(b));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unpackList(code) {
  const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
  const items = (d.i || []).filter(a => Array.isArray(a) && a.length >= 5).slice(0, 200).map(a => {
    const p = {tinklas: String(a[0]), preke: String(a[1]), trumpai: String(a[1]), kaina: String(a[2]), nuo: String(a[3]), iki: String(a[4])};
    if (a[5]) p.kortele = String(a[5]); if (a[6]) p.kiekis = String(a[6]);
    return {...p, id: norm(p.tinklas + '-' + p.preke + '-' + p.nuo)};
  });
  return {items, own: (d.o || []).map(String).slice(0, 200)};
}
function received(code, short) {
  setTab('mano');
  let L;
  try { L = short ? unshortList(code) : unpackList(code); } catch (e) { view.innerHTML = '<div class="list empty" style="margin-top:22px"><b>Nuoroda neveikia</b>Gal ji nukopijuota ne visa? Paprašyk atsiųsti dar kartą.</div>'; return; }
  document.title = 'Prekių gidas · Atsiųstas sąrašas';
  const items = L.items.filter(p => p.iki >= today).sort((a, b) => a.tinklas.localeCompare(b.tinklas, 'lt'));
  const gone = L.items.length - items.length + (L.missing || 0);
  let html = '', ch = '';
  for (const p of items) {
    if (p.tinklas !== ch) { ch = p.tinklas; html += `<div class="grp">${dotHtml(ch)}${esc(ch)}</div>`; }
    html += rowHtml(p, 'view');
  }
  if (L.own.length) html += `<div class="grp">${ICON.pen}Kita</div>` + L.own.map(t => rowHtml({own: 1, txt: t, id: 'x'}, 'view')).join('');
  const n = items.length + L.own.length;
  view.innerHTML = `<h1 style="margin-top:22px">Tau atsiųstas pirkinių sąrašas</h1>
    <p class="intro">${n} ${plural(n, 'prekė', 'prekės', 'prekių')}.${gone ? ` ${gone} ${plural(gone, 'akcija jau baigėsi', 'akcijos jau baigėsi', 'akcijų jau baigėsi')}, jų nerodome.` : ''}</p>
    <div class="list">${html || '<div class="empty">Visos šio sąrašo akcijos jau baigėsi.</div>'}</div>
    ${n ? '<button class="btn main wide" id="b-take">Įsidėti į mano sąrašą</button>' : ''}
    <a class="more" href="#">Ne, ačiū</a>`;
  if ($('#b-take')) $('#b-take').onclick = () => {
    for (const p of items) if (!inList(p.id)) { delete S.hid[p.id]; S.list.push({id: p.id, p: snap(p), t: Date.now()}); }
    for (const t of L.own) if (!S.own.some(o => o.txt.toLowerCase() === t.toLowerCase())) S.own.push({id: 'own-' + Date.now() + Math.random().toString(36).slice(2, 6), txt: t, done: false});
    save(); location.hash = 'mano'; toast('Prekės įdėtos į tavo sąrašą');
  };
}

// Širdutė: ką sekti – būtent šią prekę ar bet kokią tokios rūšies
function favSheet(p, after) {
  const has = favFor(p);
  const close = () => { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; };
  const sh = $('#sheet');
  if (has.length) {
    sh.innerHTML = `<div class="sheet-bg"></div><div class="sheet-box" role="dialog" aria-label="Mėgstama prekė">
      <b>Jau seki</b><p>${has.map(r => '„' + esc(r.label) + '“').join(', ')}. Kai šios prekės bus akcijoje, rodysime jas pradžioje.</p>
      <button class="btn" id="f-del">Nebesekti</button><button class="btn main" id="f-x">Gerai</button></div>`;
    sh.hidden = false;
    $('#f-del').onclick = () => { S.fav = S.fav.filter(r => !has.includes(r)); save(); close(); toast('Nebeseki'); after && after(); };
  } else {
    let opts = favOptions(p);
    if (p.rusis) opts = [{r: p.rusis, w: [], label: cap(p.rusis), t: 'Visą ' + (ACC[p.rusis] || p.rusis), d: 'Bet kurio gamintojo, visuose tinkluose'},
      ...opts.filter(o => o.d !== 'Visos tokios prekės visuose tinkluose').map(o => o.t.startsWith('„') ? {...o, t: 'Tik šį: ' + o.t.slice(1, -1)} : o)];
    let pick = 0;
    const extras = () => opts[pick].r ? [] : favExtras(p, opts[pick].w);
    const draw = () => {
      const ex = extras();
      sh.innerHTML = `<div class="sheet-bg"></div><div class="sheet-box" role="dialog" aria-label="Ką sekti">
        <b>Ką sekti?</b><p>Kai išeis nauji leidiniai, tokias akcijas rodysime pradžioje.</p>
        ${opts.map((o, i) => `<button class="opt" data-i="${i}" aria-pressed="${i === pick}"><strong>${esc(o.t)}</strong><span>${esc(o.d)}</span></button>`).join('')}
        ${ex.length ? `<div class="xh">Dar tiksliau <span>(nebūtina)</span></div><div class="chips">${ex.map((c, i) => `<button class="chipx" data-x="${i}" aria-pressed="false">${esc(c.label)}</button>`).join('')}</div>` : ''}
        <div class="sheet-acts"><button class="btn" id="f-x">Atšaukti</button><button class="btn main" id="f-ok">Sekti</button></div></div>`;
      sh.hidden = false;
      sh.querySelectorAll('.opt').forEach(b => b.onclick = () => { pick = +b.dataset.i; draw(); });
      sh.querySelectorAll('.chipx').forEach(b => b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'));
      $('#f-x').onclick = close; sh.querySelector('.sheet-bg').onclick = close;
      $('#f-ok').onclick = () => {
        const o = opts[pick], x = [...sh.querySelectorAll('.chipx[aria-pressed=true]')].map(b => ex[+b.dataset.x]);
        const label = [o.label, ...x.map(c => c.label)].join(' · ');
        if (o.r) addRusis(o.r); else S.fav.push({id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), label, w: o.w, x, t: Date.now()});
        // jau matomos akcijos nėra „naujos“
        S.favSeen = [...new Set([...(S.favSeen || []), ...favMatches().map(q => q.id)])];
        save(); close(); toast('Įdėta į mėgstamas'); after && after();
      };
    };
    draw();
    return;
  }
  $('#f-x').onclick = close;
  sh.querySelector('.sheet-bg').onclick = close;
}

function megst() {
  setTab('megst');
  document.title = 'Prekių gidas · Mėgstamos';
  const seen = new Set(S.favSeen || []);
  const rules = [...(S.fav || [])].sort((a, b) => b.t - a.t);
  const ticked = DAZNAI.filter(r => rules.some(x => x.r === r));
  const all = picks();
  const open = megst.open || !ticked.length;
  const chips = open
    ? `<div class="daz"><div class="daz-h"><b>Ką perki dažnai?</b><span>Pažymėk – parodysime čia, kai bus akcijoje.</span></div>
        <div class="dazchips">${DAZNAI.map(r => `<button class="dchip" data-r="${esc(r)}" aria-pressed="${ticked.includes(r)}">${ticked.includes(r) ? ICON.ok : ''}${esc(cap(r))}</button>`).join('')}</div>
        ${ticked.length ? '<button class="linkbtn" id="daz-done">Baigti</button>' : ''}</div>`
    : `<button class="daz-line" id="daz-edit"><span><b>Ką perki dažnai:</b> ${ticked.map(cap).map(esc).join(', ')}</span><i>Keisti</i></button>`;
  const now = rules.length ? `<h2 class="h2">Dabar akcijose <small>${all.length}</small></h2>
    <div class="list" id="fav-now">${all.length ? all.map(x => rowHtml(x.p, 'set', {why: ruleName(x.r), fresh: !seen.has(x.p.id)})).join('') : '<div class="empty">Šiuo metu tavo prekių akcijose nėra. Užsuk, kai išeis nauji leidiniai.</div>'}</div>
    <div id="fav-add-bar"></div>` : '';
  view.innerHTML = steps(1) + `<h1 style="margin-top:18px">Mėgstamos</h1>
    ${rules.length ? now + chips : chips}
    <h2 class="h2">Kitos prekės</h2>
    <form class="add" id="fav-add"><input id="fav-txt" placeholder="Pvz. jogurtas arba sviestas 82 %" maxlength="40" autocomplete="off" aria-label="Kokią prekę sekti"><button class="btn main">Sekti</button></form>
    <p class="small" id="fav-pre" aria-live="polite"></p>
    ${rules.length ? `<h2 class="h2">Tavo mėgstamos <small>${rules.length}</small></h2><div class="list rules">${rules.map(r => `<div class="rule"><span>${ICON.heartOn}${esc(ruleName(r))}</span><button class="ib x" data-del="${esc(r.id)}" aria-label="Nebesekti: ${esc(ruleName(r))}">${ICON.x}</button></div>`).join('')}</div>` : ''}
    <p class="small" style="margin-top:14px">Išsaugota tik šiame telefone. Širdutę gali paspausti ir prie bet kurios prekės.</p>`;
  if (rules.length && all.length) addBar($('#fav-add-bar'), all, megst);
  view.querySelectorAll('.dchip').forEach(b => b.onclick = () => {
    const r = b.dataset.r, has = S.fav.find(x => x.r === r);
    if (has) S.fav = S.fav.filter(x => x !== has); else addRusis(r);
    megst.open = true; save(); megst();
  });
  if ($('#daz-done')) $('#daz-done').onclick = () => { megst.open = false; megst(); };
  if ($('#daz-edit')) $('#daz-edit').onclick = () => { megst.open = true; megst(); };
  view.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { S.fav = S.fav.filter(r => r.id !== b.dataset.del); save(); megst(); toast('Nebeseki'); });
  const pre = () => {
    const t = $('#fav-txt').value.trim(), rule = t && ruleFromText(t);
    if (!rule) { $('#fav-pre').textContent = ''; return; }
    const n = live().filter(p => ruleHit(rule, p)).length;
    $('#fav-pre').textContent = n ? 'Rasta dabar: ' + pl(n, 'akcija', 'akcijos', 'akcijų') : 'Dabar akcijų nėra – parodysime, kai atsiras';
  };
  $('#fav-txt').oninput = pre;
  $('#fav-add').onsubmit = e => {
    e.preventDefault();
    const t = $('#fav-txt').value.trim(), rule = t && ruleFromText(t);
    if (!rule) return;
    if (rule.r) { if (!addRusis(rule.r)) { toast('Jau seki: ' + cap(rule.r)); return; } }
    else S.fav.push(newRule(rule));
    save(); megst(); $('#fav-txt').focus();
  };
  bindRows(null, {right: p => act('add', p), left: p => act('hide', p), redraw: megst}, ALL);
  // aplankius skirtuką, dabartinės akcijos nebelaikomos naujomis
  S.favSeen = [...new Set([...(S.favSeen || []), ...favMatches().map(p => p.id)])];
  save();
}

// ---------- Parduotuvėje: ką dar įdėti / kas jau krepšelyje ----------
function perku() {
  setTab('perku');
  document.title = 'Prekių gidas · Parduotuvėje';
  const items = S.list.map(x => ({...x.p, id: x.id, done: x.done}));
  const own = S.own.map(o => ({id: o.id, txt: o.txt, done: o.done, own: 1}));
  const shops = [...new Set(items.map(p => p.tinklas))].sort((a, b) => a.localeCompare(b, 'lt'));
  const ownLeft = own.filter(o => !o.done).length;
  const left = ch => items.filter(p => p.tinklas === ch && !p.done).length + ownLeft;
  if (!shops.includes(S.shop)) S.shop = shops.find(c => left(c)) || shops[0] || null;
  const ch = S.shop;
  const mine = items.filter(p => p.tinklas === ch).concat(own);
  if (!mine.length) {
    view.innerHTML = steps(3) + `<h1 style="margin-top:18px">Parduotuvėje</h1><div class="list empty"><b>Plane nieko nėra</b>Pirmiausia <a href="#">išsirink akcijas</a> ir įsidėk jas į planą.</div>`;
    return;
  }
  const todo = mine.filter(p => !p.done), got = mine.filter(p => p.done);
  const cards = [...new Set(mine.map(p => p.kortele).filter(Boolean))];
  const pct = Math.round(got.length / mine.length * 100);
  const line = p => {
    const name = p.own ? esc(p.txt) : esc(p.trumpai || p.preke);
    const sub = p.own ? '' : `<small>${p.kiekis && !fold(p.trumpai || p.preke).includes(fold(p.kiekis)) ? esc(p.kiekis) + ' · ' : ''}${p.kortele ? esc(p.kortele) : 'be kortelės'}${p.iki === today ? ' · <em>tik šiandien</em>' : ''}</small>`;
    return `<div class="buy${p.done ? ' in' : ''}" data-id="${esc(p.id)}" role="button" tabindex="0" aria-pressed="${!!p.done}">
      <span class="tick">${ICON.ok}</span><span class="bn"><b>${name}</b>${sub}</span>${p.own ? '' : `<span class="bp">${esc(p.kaina)}</span>`}</div>`;
  };
  view.innerHTML = steps(3) + `<div class="shopbar">${shops.map(c => `<button class="shopchip" data-c="${esc(c)}" aria-pressed="${c === ch}">${dotHtml(c)}${esc(c)}${left(c) ? `<small>${left(c)}</small>` : ' ✓'}</button>`).join('')}</div>
    ${cards.length ? `<div class="remind big">${ICON.card}<span>Nepamiršk: ${cards.map(esc).join(', ')}</span></div>` : ''}
    <div class="prog"><b>${todo.length ? `Liko ${todo.length} iš ${mine.length}` : 'Viskas krepšelyje'}</b><span class="bar"><i style="width:${pct}%"></i></span></div>
    ${todo.length ? `<h2 class="h2">Dar įdėti</h2><div class="list buys">${todo.map(line).join('')}</div>` : (() => {
      const m = sums(items.filter(p => p.tinklas === ch)), next = shops.find(c => c !== ch && left(c) > ownLeft);
      return `<div class="done-box"><b>Viskas!</b><p>${esc(ch)} sąrašas nupirktas.${m.save ? ` Sutaupei apie ${money(m.save)}.` : ''}</p>
        ${next ? `<button class="btn main" data-next="${esc(next)}">Toliau: ${esc(next)}</button>` : '<button class="btn main" id="b-fin">Išvalyti nupirktas</button>'}<a class="btn" href="#mano">Grįžti į planą</a></div>`;
    })()}
    ${got.length ? `<h2 class="h2">Jau krepšelyje <small>${got.length}</small></h2><div class="list buys">${got.map(line).join('')}</div>` : ''}
    <p class="hint">Paspausk prekę, kai įsidedi ją į krepšelį. Suklydai? Paspausk dar kartą.</p>`;
  const toggle = id => { const x = S.list.find(q => q.id === id) || S.own.find(q => q.id === id); if (x) { x.done = !x.done; save(); perku(); } };
  view.querySelectorAll('.buy').forEach(el => {
    el.onclick = () => toggle(el.dataset.id);
    el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(el.dataset.id); } };
    if (!el.classList.contains('in')) swipe(el, {onRight: () => toggle(el.dataset.id), onLeft: () => perku()});
  });
  view.querySelectorAll('.shopchip').forEach(b => b.onclick = () => { S.shop = b.dataset.c; save(); perku(); });
  const nx = view.querySelector('[data-next]'); if (nx) nx.onclick = () => { S.shop = nx.dataset.next; save(); scrollTo(0, 0); perku(); };
  if ($('#b-fin')) $('#b-fin').onclick = () => { S.list = S.list.filter(x => !x.done); S.own = S.own.filter(x => !x.done); save(); location.hash = 'mano'; toast('Nupirktos prekės išimtos'); };
}

function paslepta() {
  setTab('paslepta');
  document.title = 'Prekių gidas · Paslėptos';
  const items = Object.entries(S.hid).map(([id, h]) => ({...h.p, id, t: h.t})).sort((a, b) => b.t - a.t);
  view.innerHTML = `<h1 style="margin-top:22px">Paslėptos prekės</h1>
    <p class="intro">Čia prekės, kurias nubraukei į kairę. Pasibaigus akcijai jos dingsta pačios.</p>
    <div class="list">${items.map(p => rowHtml(p, 'hid')).join('') || '<div class="empty"><b>Nieko nepaslėpta</b>Jei prekės nereikia, nubraukyk ją į kairę.</div>'}</div>
    ${items.length > 1 ? '<button class="more" id="b-all">Grąžinti visas</button>' : ''}`;
  bindRows(null, {redraw: paslepta}, items);
  if ($('#b-all')) $('#b-all').onclick = () => { last = {list: JSON.stringify(S.list), hid: JSON.stringify(S.hid)}; S.hid = {}; save(); paslepta(); toast('Visos grąžintos', true); };
}

function route() {
  const h = location.hash.slice(1);
  scrollTo(0, 0);
  keepAwake(h === 'perku');
  if (h.startsWith('s-')) setView(h.slice(2));
  else if (h.startsWith('g-')) grupe(h.slice(2));
  else if (h.startsWith('l-')) received(h.slice(2));
  else if (h.startsWith('k-')) received(h.slice(2), true);
  else if (h === 'mano') mano();
  else if (h === 'paslepta') paslepta();
  else if (h === 'megst') megst();
  else if (h === 'perku') perku();
  else { document.title = 'Prekių gidas · Kur pigiausia?'; home(); }
}

// ---------- Paleidimas ----------
// Kalendoriaus lapelis prie logotipo: „PN / 4“; paspaudus – pilna data ir kas šiandien galioja
const WD_2 = ['SK', 'PR', 'AN', 'TR', 'KT', 'PN', 'ŠT'];
function dayPanel() {
  const b = $('#dday'), pn = $('#dpanel'); if (!b || !pn) return;
  const open = b.getAttribute('aria-expanded') === 'true';
  const now = live().filter(p => p.nuo <= today), ends = now.filter(p => p.iki === today).length;
  pn.innerHTML = `<b>${cap(WD_NOM[wd(today)])}, ${today}</b>
    <span>Šiandien galioja ${pl(now.length, 'akcija', 'akcijos', 'akcijų')}${ends ? `, iš jų ${ends} ${plural(ends, 'baigiasi', 'baigiasi', 'baigiasi')} šiandien` : ''}.</span>`;
  pn.hidden = !open;
}
{ const b = $('#dday');
  if (b) {
    b.innerHTML = `<i>${WD_2[wd(today)]}</i><b>${+today.slice(8)}</b>`; b.hidden = false;
    b.setAttribute('aria-label', 'Šiandien ' + WD_NOM[wd(today)] + ', ' + today + '. Paspausk, kad matytum daugiau');
    b.onclick = () => { b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') === 'true' ? 'false' : 'true'); dayPanel(); };
  } }
$('#toast button').onclick = () => { if (last && last.own) S.own = JSON.parse(last.own); undo(); };
const q = new URLSearchParams(location.search).get('s');
if (q && !location.hash) history.replaceState(null, '', location.pathname + '#s-' + q);
addEventListener('hashchange', route);
renderTabs();
load().then(() => { renderTabs(); route(); dayPanel(); }).catch(e => {
  console.error(e);
  view.innerHTML = '<div class="list empty" style="margin-top:22px">Nepavyko įkelti akcijų. Perkrauk puslapį.</div>';
});
}
