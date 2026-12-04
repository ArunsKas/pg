// Išdėstymo patikra telefono ekrane: ar kas nors neišlenda už rėmelio ar ekrano
// ir ar tekstai bei mygtukai neužlipa vienas ant kito.
// Funkcija vykdoma puslapyje: page.evaluate(isdestymas)
// Grąžina rastų bėdų sąrašą (tekstu), tuščias sąrašas = viskas gerai.
module.exports = function isdestymas() {
  const T = 1.5; // leidžiama paklaida px
  const out = [];
  const W = document.documentElement.clientWidth;
  const name = el => {
    if (!el || el.nodeType !== 1) return '?';
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    if (el.classList.length) s += '.' + [...el.classList].join('.');
    return s;
  };
  const cs = el => getComputedStyle(el);
  const hidden = el => {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const s = cs(e);
      if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return true;
    }
    return false;
  };
  const scroller = e => { const s = cs(e); return /auto|scroll/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1; };
  // „Rėmelis“: elementas su matomu kraštu, fonu arba apkarpymu
  const isBox = e => {
    const s = cs(e);
    if (e === document.body || e === document.documentElement) return false;
    return parseFloat(s.borderLeftWidth) > 0 || parseFloat(s.borderRightWidth) > 0 ||
      (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent') ||
      s.overflowX !== 'visible';
  };
  // Sluoksnis: artimiausias fixed/sticky/absolute protėvis (skirtingi sluoksniai gali persidengti)
  const layer = e => {
    for (; e && e.nodeType === 1; e = e.parentElement) {
      const p = cs(e).position;
      if (p === 'fixed' || p === 'sticky' || p === 'absolute') return e;
    }
    return null;
  };
  const text = s => s.replace(/\s+/g, ' ').trim().slice(0, 40);

  // 1. Ekrano plotis
  if (document.documentElement.scrollWidth > W + 1)
    out.push(`puslapis platesnis už ekraną (${document.documentElement.scrollWidth} > ${W})`);

  // 2. Tekstai ir valdikliai neišlenda iš savo rėmelio
  const items = []; // {r, el, kind, label}
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (!el || hidden(el) || el.closest('script,style,noscript')) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (r.width > 1 && r.height > 1) items.push({r, el, kind: 't', label: text(n.textContent)});
  }
  for (const el of document.querySelectorAll('button, input, select, textarea, a.btn, svg')) {
    if (hidden(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 1 && r.height > 1) items.push({r, el, kind: 'c', label: text(el.textContent || el.getAttribute('aria-label') || el.placeholder || el.tagName)});
  }
  const seen = new Set();
  for (const it of items) {
    let skip = false, box = null;
    for (let e = it.el.parentElement; e && e !== document.body; e = e.parentElement)
      if (scroller(e)) { skip = true; break; } // horizontaliai slenkama juosta: viduje gali būti plačiau
    if (skip) continue;
    for (let e = it.kind === 'c' ? it.el.parentElement : it.el; e && e !== document.body; e = e.parentElement)
      if (isBox(e)) { box = e; break; }
    const r = it.r;
    if (r.left < -T || r.right > W + T) {
      const k = 'v' + it.label; if (!seen.has(k)) { seen.add(k); out.push(`„${it.label}“ (${name(it.el)}) išlenda už ekrano krašto`); }
      continue;
    }
    if (!box) continue;
    const b = box.getBoundingClientRect();
    if (r.left < b.left - T || r.right > b.right + T || r.top < b.top - T || r.bottom > b.bottom + T) {
      const k = 'b' + it.label + name(box);
      if (!seen.has(k)) { seen.add(k); out.push(`„${it.label}“ (${name(it.el)}) išlenda iš rėmelio ${name(box)}`); }
    }
  }

  // 3. Tekstai ir mygtukai neužlipa vienas ant kito
  const inter = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
  const L = items.map(it => layer(it.el));
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j];
    if (L[i] !== L[j]) continue;
    if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
    if (a.kind === 'c' && b.kind === 'c' && (a.el.tagName === 'svg' || b.el.tagName === 'svg')) continue;
    if (!inter(a.r, b.r)) continue;
    const k = 'o' + a.label + '|' + b.label;
    if (!seen.has(k)) { seen.add(k); out.push(`„${a.label}“ (${name(a.el)}) užlipa ant „${b.label}“ (${name(b.el)})`); }
  }
  // 4. Sąrašo eilutės tvarkingos: kaina dešinėje, širdutė iškart po kaina (ne atskiroje eilutėje),
  //    visų eilučių kainos ir širdutės išlygiuotos vienoje linijoje
  const rows = [...document.querySelectorAll('.row')].filter(r => !hidden(r) && r.querySelector('.pr b'));
  const rights = new Set(), hearts = new Set();
  for (const row of rows) {
    const nm = row.querySelector('.nm'), b = row.querySelector('.pr b'), h = row.querySelector('.heart');
    const lbl = text(nm ? nm.textContent : '');
    const rb = b.getBoundingClientRect(), rn = nm.getBoundingClientRect();
    rights.add(Math.round(rb.right));
    if (rb.top > rn.top + 4) out.push(`„${lbl}“: kaina ne pirmoje eilutėje šalia pavadinimo`);
    if (rb.left < rn.right - 1) out.push(`„${lbl}“: kaina ne dešinėje nuo pavadinimo`);
    if (h) {
      const rh = h.getBoundingClientRect();
      hearts.add(Math.round(rh.right));
      if (rh.top < rb.bottom - 2 || rh.top - rb.bottom > 10) out.push(`„${lbl}“: širdutė ne iškart po kaina`);
      if (Math.abs(rh.right - rb.right) > 8) out.push(`„${lbl}“: širdutė neišlygiuota su kaina dešinėje`);
    }
  }
  const spread = s => s.size ? Math.max(...s) - Math.min(...s) : 0;
  if (spread(rights) > 2) out.push(`kainos eilutėse neišlygiuotos (dešinieji kraštai: ${[...rights].join(', ')})`);
  if (spread(hearts) > 2) out.push(`širdutės eilutėse neišlygiuotos (dešinieji kraštai: ${[...hearts].join(', ')})`);
  return out;
};
