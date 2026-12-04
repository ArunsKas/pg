// Išdėstymo patikra visuose puslapiuose keliais telefono pločiais.
// Naudojama testai.js, bet galima paleisti ir atskirai (reikia veikiančio serverio):
//   node testai/isdestymo-patikra.js http://127.0.0.1:8765
const isdestymas = require('./isdestymas');

const PLOCIAI = [320, 360, 390, 414];
const BLOCK = /goatcounter|zgo\.at|fonts\.(googleapis|gstatic)/;

// Pripildo sąrašą kaip tikras žmogus: prideda prekes, savo įrašus, mėgstamas, paslepia vieną.
async function pripildyti(browser, base, now, slug) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  await ctx.route(BLOCK, r => r.abort());
  const p = await ctx.newPage(); await p.clock.setFixedTime(now);
  await p.goto(base + '/nauja/#s-visos'); await p.waitForSelector('.seg');
  await p.click('.seg button[data-v=list]'); await p.waitForSelector('.row');
  await p.evaluate(() => {
    const rows = [...document.querySelectorAll('.row')];
    // kas trečia prekė į sąrašą, kad būtų iš kelių parduotuvių
    rows.filter((r, i) => i % 3 === 0).slice(0, 14).forEach(r => r.querySelector('[data-a=toggle]')?.click());
  });
  await p.waitForTimeout(150);
  const s = await p.evaluate(() => JSON.parse(localStorage.getItem('pg2') || '{}'));
  const rnd = () => Math.random().toString(36).slice(2, 8);
  s.own = [
    {id: 'o-' + rnd(), txt: 'Duona'},
    {id: 'o-' + rnd(), txt: 'Ekologiškas natūralus jogurtas su braškėmis ir vaniliniu cukrumi vaikams'},
    {id: 'o-' + rnd(), txt: 'Nebeprisikiškiakopūstlapiaujantiesiems'},
  ];
  // brangi prekė, kad sumos būtų trimženklės
  if (s.list && s.list[0]) { s.list[0].p = {...s.list[0].p, kaina: '129,99 €', sena_kaina: '189,99 €'}; }
  if (s.list && s.list[1]) s.list[1].done = true;
  s.fav = [{id: 'f-' + rnd(), label: 'Pienas', r: 'pienas', w: [], t: 3}, {id: 'f-' + rnd(), label: 'Vištiena', r: 'vištiena', w: [], t: 4}, {id: 'f-' + rnd(), label: 'Kava', w: ['kava'], t: 1}, {id: 'f-' + rnd(), label: 'ROKIŠKIO sviestas', w: ['rokiškio', 'sviestas'], x: [{k: 'pct', v: 82}], t: 2}];
  await ctx.close();
  return s;
}

// Puslapiai ir būsenos, kurias tikriname
function puslapiai(slug) {
  return [
    ['/', null], ['/?s=visos', null], ['/?s=' + slug, null],
    ['/nauja/', null], ['/nauja/#s-' + slug, null], ['/nauja/#s-' + slug, 'list'], ['/nauja/#s-visos', 'list'],
    ['/nauja/#mano', null], ['/nauja/#megst', null], ['/nauja/#paslepta', null], ['/nauja/#s-' + slug, 'sheet'],
    ['/grupes/', null], ['/grupes/#g-mesa', null], ['/grupes/#g-pienas', null], ['/grupes/#megst', null], ['/grupes/#megst', 'daz'], ['/grupes/#s-visos', 'list'],
    ['/bandymas/', null], ['/bandymas/', 'diena'], ['/bandymas/#g-mesa', null], ['/bandymas/#megst', null], ['/bandymas/#megst', 'daz'], ['/bandymas/#s-' + slug, 'list'],
    ['/bandymas/#mano', null], ['/bandymas/#perku', null], ['/bandymas/#perku', 'baigta'], ['/bandymas/#paslepta', null],
    ['/eiga/', null], ['/eiga/#s-' + slug, null], ['/eiga/#s-' + slug, 'list'],
    ['/eiga/#mano', null], ['/eiga/#perku', null], ['/eiga/#perku', 'baigta'], ['/eiga/#megst', null], ['/eiga/#paslepta', null],
  ];
}

async function patikrinti(browser, base, now, slug) {
  const state = await pripildyti(browser, base, now, slug);
  const bedos = [];
  for (const w of PLOCIAI) {
    const ctx = await browser.newContext({viewport: {width: w, height: 760}, isMobile: true, hasTouch: true, deviceScaleFactor: 1});
    await ctx.route(BLOCK, r => r.abort());
    await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('pg2', s); sessionStorage.setItem('seeded', 1); } }, JSON.stringify(state));
    const p = await ctx.newPage(); await p.clock.setFixedTime(now);
    for (const [url, mode] of puslapiai(slug)) {
      await p.goto(base + url); await p.waitForTimeout(250);
      if (mode === 'list' && await p.locator('.seg button[data-v=list]').count()) { await p.click('.seg button[data-v=list]'); await p.waitForTimeout(150); }
      if (mode === 'sheet') { await p.click('.seg button[data-v=list]'); await p.waitForSelector('.row'); await p.locator('.row [data-a=fav]').first().click(); await p.waitForSelector('#sheet .opt'); }
      if (mode === 'diena') { await p.click('#dday'); await p.waitForTimeout(80); }
      if (mode === 'daz' && await p.locator('#daz-edit').count()) { await p.click('#daz-edit'); await p.waitForTimeout(100); }
      if (mode === 'baigta') {
        for (let k = 0; k < 30; k++) { const r = await p.$('.buy:not(.in)'); if (!r) break; await r.click(); await p.waitForTimeout(40); }
      }
      const r = await p.evaluate(isdestymas);
      for (const x of r) bedos.push(`${w}px ${url}${mode ? ' (' + mode + ')' : ''}: ${x}`);
      if (mode === 'daz' && await p.locator('#daz-edit').count()) { await p.click('#daz-edit'); await p.waitForTimeout(100); }
      if (mode === 'baigta') { // atstatome būseną kitiems puslapiams
        await p.evaluate(s => localStorage.setItem('pg2', s), JSON.stringify(state));
      }
    }
    await ctx.close();
  }
  return bedos;
}

module.exports = {patikrinti, PLOCIAI};

if (require.main === module) {
  const {chromium} = require('playwright');
  (async () => {
    const base = process.argv[2] || 'http://127.0.0.1:8765';
    const sar = await (await fetch(base + '/duomenys/sarasai.json')).json();
    const files = (sar.sarasai || sar).map(x => x.failas || x);
    const slug = String(files[0]).replace(/\.json$/, '').replace(/^.*\//, '');
    const browser = await chromium.launch();
    const day = process.argv[3] || new Date().toISOString().slice(0, 10);
    const bedos = await patikrinti(browser, base, new Date(day + 'T08:00:00Z'), slug);
    console.log(bedos.join('\n') || 'Bėdų nerasta');
    await browser.close();
  })();
}
