// Prekių gidas: visa svetainės logika. Šio failo keisti nereikia, atnaujinami tik duomenys.
// Duomenys: duomenys/sarasai.json (kurie sąrašai rodomi) + duomenys/<sąrašas>.json (prekės).
// Adresai: /               – pradžia (visų galiojančių sąrašų kortelės)
//          /?s=<sąrašas>   – vienas sąrašas, pvz. /?s=2026-12-01-kur-pigiausia
//          /?s=visos       – visų galiojančių sąrašų prekės kartu, be pasikartojimų

const $ = s => document.querySelector(s);
const WD_NOM = ['sekmadienis','pirmadienis','antradienis','trečiadienis','ketvirtadienis','penktadienis','šeštadienis'];
const WD_ACC = ['sekmadienį','pirmadienį','antradienį','trečiadienį','ketvirtadienį','penktadienį','šeštadienį'];
const WD_GEN = ['sekmadienio','pirmadienio','antradienio','trečiadienio','ketvirtadienio','penktadienio','šeštadienio'];
const WD_SHORT = ['sekm.','pirm.','antr.','treč.','ketv.','penkt.','šešt.'];
const MON = ['sausio','vasario','kovo','balandžio','gegužės','birželio','liepos','rugpjūčio','rugsėjo','spalio','lapkričio','gruodžio'];
// Fiksuotos tinklų spalvos (nekeisti, žr. README)
const DOTS = {IKI: '🟡', Maxima: '🔴', Lidl: '🔵', Rimi: '🟠', Norfa: '🟢', 'Aibė': '🟤'};
const dot = ch => DOTS[ch] || '⚪';

// Šiandienos data Lietuvos laiku, formatu YYYY-MM-DD
const today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Vilnius'}).format(new Date());
const dt = s => new Date(s + 'T12:00:00Z');
const wd = s => dt(s).getUTCDay();
const md = s => s.slice(5).replace('-', '.');
const addDays = (s, n) => { const d = dt(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const tomorrow = addDays(today, 1);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : (n % 10 === 0 || (n % 100 > 10 && n % 100 < 20)) ? c : b;

function when(p) {
  const a = p.nuo, b = p.iki;
  if (a === b) {
    if (a === today) return {t: 'Tik šiandien', c: 'hot'};
    if (a === tomorrow) return {t: 'Tik rytoj, ' + md(a), c: 'soon'};
    return {t: 'Tik ' + WD_ACC[wd(a)] + ', ' + md(a), c: 'soon'};
  }
  if (a > today) return {t: md(a) + '–' + md(b), c: 'soon'};
  if (b === today) return {t: 'Paskutinė diena šiandien', c: 'hot'};
  const left = Math.round((dt(b) - dt(today)) / 864e5);
  if (left <= 6) return {t: 'Iki ' + WD_GEN[wd(b)] + ', ' + md(b), c: ''};
  return {t: 'Iki ' + md(b), c: ''};
}
function group(p) {
  if (p.nuo > today) return p.nuo === tomorrow ? 'Nuo rytojaus' : 'Vėliau';
  if (p.nuo === p.iki || p.iki === today) return 'Tik šiandien';
  return 'Galioja dabar';
}
const ORDER = ['Tik šiandien', 'Galioja dabar', 'Nuo rytojaus', 'Vėliau'];
function rangeText(a, b) {
  const near = s => Math.round((dt(s) - dt(today)) / 864e5) <= 6;
  if (b < today) return 'baigėsi';
  if (a > today) return a === b ? 'tik ' + WD_ACC[wd(a)] : 'nuo ' + (a === tomorrow ? 'rytojaus' : WD_GEN[wd(a)]);
  if (b === today) return 'galioja tik šiandien';
  return 'galioja iki ' + (near(b) ? WD_GEN[wd(b)] : md(b));
}

// ---------- Duomenų įkėlimas ----------
async function getJSON(url) {
  const r = await fetch(url, {cache: 'no-cache'});
  if (!r.ok) throw new Error(url + ': ' + r.status);
  return r.json();
}
function meta(slug, d) {
  const ps = d.prekes;
  return {
    slug, d, data: d.data, zyme: d.zyme, antraste: d.antraste, aprasas: d.aprasas, n: ps.length,
    nuo: ps.map(p => p.nuo).sort()[0],
    iki: d.galioja_iki || ps.map(p => p.iki).sort().pop(),
    tinklai: [...new Set(ps.map(p => p.tinklas))].sort((a, b) => a.localeCompare(b, 'lt')),
  };
}
// Visų sąrašų prekės be pasikartojimų (ta pati prekė keliuose sąrašuose rodoma kartą)
function merge(guides) {
  const words = s => new Set((s.toLowerCase().match(/[a-ząčęėįšųūž]{4,}/g) || []));
  const norm = s => s.toLowerCase().replace(/[^a-z0-9ąčęėįšųūž]/g, '');
  const out = [];
  for (const g of guides) for (const p of g.d.prekes) {
    const q = {...p, gidas_iki: g.iki};
    const dup = out.find(v => v.tinklas === q.tinklas && (norm(v.preke) === norm(q.preke) ||
      (v.kaina === q.kaina && v.nuo === q.nuo && v.iki === q.iki && [...words(v.preke)].filter(w => words(q.preke).has(w)).length >= 2)));
    if (dup) dup.gidas_iki = dup.gidas_iki > q.gidas_iki ? dup.gidas_iki : q.gidas_iki;
    else out.push(q);
  }
  return out;
}

// ---------- Kortelės ----------
const ALL_CARD = '<a class="gcard all" href="/?s=visos"><span class="gz">Visi sąrašai kartu</span><b>Visos galiojančios prekės</b><p>Visų galiojančių sąrašų prekės viename pirkinių sąraše, be pasikartojimų.</p></a>';
function cardsHtml(list, long) {
  return list.map(g => `<a class="gcard" href="/?s=${encodeURIComponent(g.slug)}"><span class="gz">${esc(g.zyme)} · ${rangeText(g.nuo, g.iki)}</span><b>${esc(g.antraste)}</b>${long && g.aprasas ? `<p>${esc(g.aprasas)}</p>` : ''}<span class="gm">${g.tinklai.map(dot).join('')} ${g.n} ${plural(g.n, 'prekė', 'prekės', 'prekių')}</span></a>`).join('');
}

// ---------- Sąrašo puslapis ----------
const KEY = 'pg-pazymeta'; // bendros varnelės visiems sąrašams
let checked = new Set();
try { checked = new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...checked])); } catch (e) {} };
const tick = '<svg viewBox="0 0 16 16" fill="none" stroke="#FFD23F" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';
let D, items = [], filter = 'Visi';

function renderList() {
  const chains = [...new Set(items.map(p => p.tinklas))].sort((a, b) => a.localeCompare(b, 'lt'));
  $('#chips').innerHTML = ['Visi', ...chains].map(c => {
    const n = c === 'Visi' ? items.length : items.filter(p => p.tinklas === c).length;
    return `<button class="chip" aria-pressed="${c === filter}" data-c="${esc(c)}">${esc(c)}<small>${n}</small></button>`;
  }).join('');
  let html = '', last = '';
  for (const p of items.filter(p => filter === 'Visi' || p.tinklas === filter)) {
    const g = group(p);
    if (g !== last) { html += `<div class="grp">${g}</div>`; last = g; }
    const w = when(p), on = checked.has(p.id);
    html += `<label class="it${on ? ' done' : ''}" data-id="${p.id}">
      <input type="checkbox"${on ? ' checked' : ''}><span class="cb">${tick}</span>
      <div class="mid">
        <div class="top"><div class="nm">${esc(p.preke)}${p.kiekis ? ` <i>${esc(p.kiekis)}</i>` : ''}</div>
          <div class="pr"><b>${esc(p.kaina)}</b>${p.sena_kaina ? `<s>${esc(p.sena_kaina)}</s>` : ''}${p.vieneto_kaina ? `<span>${esc(p.vieneto_kaina)}</span>` : ''}</div></div>
        <div class="tags"><span class="ch">${esc(p.tinklas)}</span><span class="when ${w.c}">${w.t}</span><span class="${p.kortele ? '' : 'no'}">${p.kortele ? '💳 ' + esc(p.kortele) : 'Be kortelės'}</span></div>
        ${p.pastaba ? `<div class="note">${esc(p.pastaba)}</div>` : ''}
      </div></label>`;
  }
  $('#list').innerHTML = html || '<div class="empty">Šio sąrašo akcijos jau baigėsi. <a href="/">Žiūrėk naujus sąrašus</a>.</div>';
  $('#clear').hidden = checked.size === 0;
  const n = items.filter(p => checked.has(p.id)).length;
  $('#share').textContent = n ? `Išsaugoti telefone (${n})` : 'Išsaugoti telefone';
}

// Tekstas Google Keep: parduotuvė su spalvos tašku, po ja trumpos prekių eilutės
function listText() {
  let sel = items.filter(p => checked.has(p.id));
  if (!sel.length) sel = items.filter(p => filter === 'Visi' || p.tinklas === filter);
  sel = [...sel].sort((a, b) => a.tinklas.localeCompare(b.tinklas, 'lt'));
  const by = {};
  sel.forEach(p => (by[p.tinklas] = by[p.tinklas] || []).push(p));
  return Object.keys(by).map(ch => dot(ch) + ' ▬▬ ' + ch.toUpperCase() + ' ▬▬\n' + by[ch].map(p => {
    const day = p.nuo === p.iki ? ' · tik ' + WD_SHORT[wd(p.nuo)] : p.nuo > today ? ' · nuo ' + WD_SHORT[wd(p.nuo)] : '';
    return dot(ch) + ' ' + (p.trumpai || p.preke) + ' ' + p.kaina + day;
  }).join('\n')).join('\n');
}
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2600); }
async function copy(quiet) {
  const t = listText();
  try { await navigator.clipboard.writeText(t); }
  catch (e) {
    const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0';
    document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove();
  }
  toast(quiet ? 'Sąrašas nukopijuotas. Įklijuok jį į užrašus.' : 'Nukopijuota. Įklijuok į užrašus ar žinutę.');
}

function setupList() {
  document.body.classList.remove('pradzia');
  $('#chips').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    filter = b.dataset.c; renderList();
  });
  $('#list').addEventListener('change', e => {
    const l = e.target.closest('.it'); if (!l) return;
    e.target.checked ? checked.add(l.dataset.id) : checked.delete(l.dataset.id);
    save(); renderList();
  });
  $('#clear').addEventListener('click', () => { checked.clear(); save(); renderList(); });
  $('#copy').addEventListener('click', () => copy());
  $('#share').addEventListener('click', async () => {
    const text = listText();
    if (navigator.share) {
      try { await navigator.share({title: 'Pirkinių sąrašas ' + D.data, text}); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    copy(true);
  });
}

// ---------- Paleidimas ----------
async function main() {
  const slug = new URLSearchParams(location.search).get('s');
  const idx = await getJSON('/duomenys/sarasai.json');
  const loaded = await Promise.all(idx.sarasai.map(s =>
    getJSON('/duomenys/' + s + '.json').then(d => meta(s, d)).catch(e => { console.warn(e); return null; })));
  const guides = loaded.filter(Boolean);
  const active = guides.filter(g => g.iki >= today).sort((a, b) => b.data.localeCompare(a.data));

  if (!slug) { // pradžia
    const d = dt(today);
    $('#date').textContent = WD_NOM[d.getUTCDay()] + ', ' + MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + ' d.';
    $('#intro').textContent = 'Pasirink sąrašą, pasižymėk, ką nori pirkti, ir išsisaugok telefone. Pasibaigusius sąrašus paslepiame patys.';
    $('#cards').innerHTML = active.length ? (active.length > 1 ? ALL_CARD : '') + cardsHtml(active, true)
      : '<div class="list empty">Naujus sąrašus įkelsime netrukus.</div>';
    return;
  }

  if (slug === 'visos') {
    D = {data: active.map(g => g.data).sort().pop() || today, zyme: 'Visi sąrašai', antraste: 'Visos galiojančios prekės',
      aprasas: 'Visų dar galiojančių sąrašų prekės vienoje vietoje. Pasižymėk, ką nori pirkti, ir išsisaugok vieną bendrą sąrašą.',
      saltinis: 'Kainos iš tinklų leidinių. Parduotuvėje gali šiek tiek skirtis.', prekes: merge(active)};
  } else {
    const g = guides.find(g => g.slug === slug);
    if (!g) { location.replace('/'); return; }
    D = g.d;
  }
  items = D.prekes
    .map(p => ({...p, id: (p.tinklas + '-' + p.preke).toLowerCase().replace(/[^a-z0-9ąčęėįšųūž]+/g, '-')}))
    .filter(p => p.iki >= today && (p.gidas_iki || p.iki) >= today)
    .sort((x, y) => ORDER.indexOf(group(x)) - ORDER.indexOf(group(y)) || x.iki.localeCompare(y.iki) || x.tinklas.localeCompare(y.tinklas, 'lt'));

  document.title = 'Prekių gidas · ' + D.antraste;
  $('#date').textContent = slug === 'visos'
    ? 'Visi sąrašai · iš ' + active.length + ' ' + plural(active.length, 'sąrašo', 'sąrašų', 'sąrašų')
    : D.zyme + ' · ' + rangeText((items.length ? items : D.prekes).map(p => p.nuo).sort()[0], D.galioja_iki || (items.length ? items : D.prekes).map(p => p.iki).sort().pop());
  $('#title').textContent = D.antraste;
  $('#intro').textContent = D.aprasas;
  $('#src').textContent = D.saltinis;
  setupList();
  renderList();
  const others = active.filter(g => g.slug !== slug);
  $('#more').hidden = true; $('#more-h').hidden = false;
  if (others.length) { $('#cards').innerHTML = (slug !== 'visos' ? ALL_CARD : '') + cardsHtml(others, false); $('#more').hidden = false; }
}
main().catch(e => {
  console.error(e);
  $('#cards').innerHTML = '<div class="list empty">Nepavyko įkelti sąrašų. Perkrauk puslapį.</div>';
  $('#more').hidden = false;
});
