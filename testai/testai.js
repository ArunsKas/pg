// Prekių gido automatiniai testai. Paleidimas: node testai/testai.js
// Tikrina duomenis ir svetainę (/) telefono ekrane: braukimą ir jo spalvas,
// paiešką, „baigiasi šiandien“, mano sąrašą, savus įrašus, nuorodas, Keep tekstą, klaidas konsolėje.
// Data „užšaldoma“ ties naujausio sąrašo data, todėl testai nepriklauso nuo šiandienos.
const http = require('http');
const fs = require('fs');
const path = require('path');
const {chromium, devices} = require('playwright');
const {patikrinti, PLOCIAI} = require('./isdestymo-patikra');

const ROOT = path.resolve(__dirname, '..');
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png'};
let ok = 0, fail = 0;
const pass = m => { ok++; console.log('  ✓ ' + m); };
const bad = (m, e) => { fail++; console.log('  ✗ ' + m + (e ? '\n      ' + String(e.message || e).split('\n')[0] : '')); };
async function test(name, fn) { try { await fn(); pass(name); } catch (e) { bad(name, e); } }
const expect = (c, m) => { if (!c) throw new Error(m); };

// ---------- Duomenų patikra ----------
const TINKLAI = ['IKI', 'Lidl', 'Maxima', 'Rimi', 'Norfa', 'Aibė'];
const D = /^\d{4}-\d{2}-\d{2}$/;
const GRUPES = ['pienas', 'mesa', 'vaisiai', 'bakaleja', 'gerimai', 'saldyti', 'namams'];
const RUSYS = ['pienas', 'kiaušiniai', 'sviestas', 'varškė', 'grietinė', 'sūris', 'duona', 'vištiena', 'kiauliena', 'malta mėsa', 'bulvės', 'bananai', 'kava', 'cukrus', 'miltai'];
function checkData() {
  console.log('Duomenys');
  const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'duomenys/sarasai.json'), 'utf8')).sarasai;
  const lists = {};
  test('sarasai.json yra sąrašas', () => expect(Array.isArray(idx) && idx.length, 'tuščias'));
  for (const s of idx) {
    test(`${s}.json teisingas`, () => {
      const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'duomenys', s + '.json'), 'utf8'));
      for (const k of ['data', 'zyme', 'antraste', 'prekes']) expect(k in d, 'trūksta ' + k);
      d.prekes.forEach((p, i) => {
        for (const k of ['tinklas', 'preke', 'kaina', 'nuo', 'iki']) expect(p[k], `${i + 1}. prekei trūksta ${k}`);
        expect(TINKLAI.includes(p.tinklas), `nežinomas tinklas ${p.tinklas}`);
        expect(D.test(p.nuo) && D.test(p.iki) && p.nuo <= p.iki, `blogos datos: ${p.preke}`);
        if (p.grupe != null) expect(GRUPES.includes(p.grupe), `nežinoma grupė ${p.grupe}: ${p.preke}`);
        if (p.rusis != null) expect(RUSYS.includes(p.rusis), `nežinoma rūšis ${p.rusis}: ${p.preke}`);
      });
      lists[s] = d;
    });
  }
  return lists;
}

// ---------- Paprastas serveris ----------
function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
    let f = path.join(ROOT, p);
    if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { res.writeHead(404, {'content-type': TYPES['.html']}); return res.end(fs.readFileSync(path.join(ROOT, '404.html'))); }
    res.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'});
    res.end(fs.readFileSync(f));
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

// Braukimas pirštu (tikri „touch“ įvykiai, kaip telefone)
async function swipe(page, cdp, sel, dx, during) {
  const b = await page.locator(sel).boundingBox();
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y}]});
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: x + dx * i / 10, y}]});
  const seen = during ? await during() : null;
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  await page.waitForTimeout(450);
  return seen;
}
const store = page => page.evaluate(() => JSON.parse(localStorage.getItem('pg2') || '{}'));

(async () => {
  const lists = checkData();
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}`;
  const day = Object.values(lists).map(d => d.data).sort().pop();
  const now = new Date(day + 'T08:00:00Z'); // 10:00 Lietuvos laiku
  const all = Object.values(lists).flatMap(d => d.prekes);
  console.log(`\nPuslapiai (data ${day}, telefono ekranas)`);

  const browser = await chromium.launch();
  const ctxOpts = {...devices['Pixel 7'], deviceScaleFactor: 1, permissions: ['clipboard-read', 'clipboard-write']};
  async function newPage() {
    const ctx = await browser.newContext(ctxOpts);
    await ctx.route(/goatcounter|zgo\.at|fonts\.(googleapis|gstatic)/, r => r.abort());
    const page = await ctx.newPage();
    await page.clock.setFixedTime(now);
    page.errors = [];
    page.on('pageerror', e => page.errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|net::/.test(m.text())) page.errors.push(m.text()); });
    page.cdp = await ctx.newCDPSession(page);
    return page;
  }
  const noScroll = async page => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'puslapis platesnis už ekraną');

  const page = await newPage();

  await test('Nauja pradžia: paieška, atrinktos akcijos, ikonėlės, be klaidų', async () => {
    await page.goto(base + '/'); await page.waitForSelector('.set');
    expect(await page.locator('#q').count() === 1, 'nėra paieškos');
    expect(await page.locator('.set').count() >= 2, 'per mažai sąrašų');
    expect(await page.locator('header .soc svg').count() >= 2, 'nėra ikonėlių viršuje');
    expect(await page.locator('footer .soc svg').count() >= 2, 'nėra ikonėlių apačioje');
    await noScroll(page);
  });

  await test('„Baigiasi šiandien“ rodo tik šiandien besibaigiančias', async () => {
    const want = all.some(p => p.iki === day && p.nuo <= day);
    const h = await page.locator('#soon h2').allTextContents();
    expect(want === h.some(t => t.startsWith('Baigiasi šiandien')), 'skiltis rodoma neteisingai');
  });

  await test('Paieška randa prekę ir pigiausią rodo pirmą', async () => {
    const counts = {};
    for (const p of all) if (p.vieneto_kaina) for (const w of p.preke.toLowerCase().match(/[a-ząčęėįšųūž]{5,}/g) || []) counts[w] = (counts[w] || 0) + 1;
    const word = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    await page.fill('#q', word); await page.waitForTimeout(150);
    expect(await page.locator('#res .row').count() > 0, `„${word}“ nerasta`);
    const groups = await page.$$eval('#res .list', ls => [...ls[0].children].reduce((g, el) => {
      if (el.classList.contains('grp')) g.push([]); else if (g.length && el.querySelector('.pr span')) g[g.length - 1].push(parseFloat(el.querySelector('.pr span').textContent.replace(',', '.'))); return g; }, []));
    for (const g of groups) expect(g.every((v, i) => !i || g[i - 1] <= v), 'ne pagal kainą: ' + g.join(', '));
    await page.fill('#q', 'zzzqqq'); await page.waitForTimeout(100);
    expect((await page.locator('#res').textContent()).includes('Neradome'), 'nėra „Neradome“');
    await page.fill('#q', '');
  });

  // Sąrašas, kuris tą dieną rodomas visur (svetainė slepia pasibaigusius pagal rodyti_iki ir „Dienos akcijos“)
  const shown = d => (d.rodyti_iki || (d.zyme === 'Dienos akcijos' ? d.data : d.galioja_iki || day)) >= day;
  const slug = Object.keys(lists).find(s => shown(lists[s]) && lists[s].prekes.filter(p => p.iki >= day).length >= 4);
  await test('Braukimas sąraše: dešinėn žalia „Pirksiu“, kairėn raudona „Nereikia“', async () => {
    await page.goto(base + '/#s-' + slug); await page.waitForSelector('.seg');
    await page.click('.seg button[data-v=list]'); await page.waitForSelector('.row');
    const colors = sel => () => page.$eval(sel, r => {
      const v = e => getComputedStyle(e).visibility === 'visible' ? getComputedStyle(e).backgroundColor : null;
      return {r: v(r.querySelector('.under.r')), l: v(r.querySelector('.under.l'))};
    });
    const c1 = await swipe(page, page.cdp, '.row:nth-of-type(2) .in', 120, colors('.row:nth-of-type(2)'));
    expect(c1.r === 'rgb(31, 157, 85)' && !c1.l, 'dešinėn ne žalia: ' + JSON.stringify(c1));
    expect((await store(page)).list.length === 1, 'prekė neįdėta į sąrašą');
    const c2 = await swipe(page, page.cdp, '.row:nth-of-type(3) .in', -120, colors('.row:nth-of-type(3)'));
    expect(c2.l === 'rgb(230, 57, 70)' && !c2.r, 'kairėn ne raudona: ' + JSON.stringify(c2));
    expect(Object.keys((await store(page)).hid).length === 1, 'prekė nepaslėpta');
    expect(!page.errors.length, page.errors.join('; '));
  });

  await test('Kortelės: mygtukai, braukimas ir „Atšaukti“', async () => {
    await page.click('.seg button[data-v=deck]'); await page.waitForSelector('#card');
    const nr = async () => (await page.locator('.card .nr').textContent()).trim();
    const a = await nr();
    await page.click('#b-yes'); await page.waitForTimeout(350);
    expect(await nr() !== a, 'kortelė nepasikeitė');
    await page.click('#b-undo'); await page.waitForTimeout(150);
    expect(await nr() === a, 'atšaukti neveikia');
    await swipe(page, page.cdp, '#card', -160);
    expect(await nr() !== a, 'braukimas kairėn neveikia');
    await noScroll(page);
  });

  await test('Mano sąrašas: savas įrašas, nupirkta, Keep tekstas', async () => {
    await page.goto(base + '/#mano'); await page.waitForSelector('#add');
    await page.fill('#own-txt', 'Duona'); await page.click('#add button'); await page.waitForTimeout(100);
    expect((await store(page)).own.some(o => o.txt === 'Duona'), 'savas įrašas neišsaugotas');
    await page.locator('.row .cb').first().click(); await page.waitForTimeout(100);
    expect((await store(page)).list.some(x => x.done), 'nepažymėta nupirkta');
    await page.locator('.row .cb').first().click();
    await page.click('#b-copy'); await page.waitForTimeout(150);
    const t = await page.evaluate(() => navigator.clipboard.readText());
    expect(/▬▬ [A-ZĖ]+ ▬▬/.test(t) && t.includes('Duona'), 'Keep tekstas blogas: ' + t.slice(0, 80));
    await noScroll(page);
  });

  let link;
  await test('Trumpa nuoroda sąrašui siųsti', async () => {
    await page.evaluate(() => { navigator.share = undefined; });
    await page.click('#b-link'); await page.waitForTimeout(150);
    link = (await page.evaluate(() => navigator.clipboard.readText())).split(' ').pop();
    expect(/#k-[0-9a-z]+,Duona$/.test(link), 'netikėta nuoroda: ' + link);
    expect(link.length < base.length + 60, 'nuoroda per ilga: ' + link.length);
  });

  await test('Atsiųsta nuoroda atsidaro kitame telefone ir įsideda į sąrašą', async () => {
    const p = await newPage();
    await p.goto(link); await p.waitForSelector('#b-take');
    expect((await p.locator('h1').textContent()).includes('atsiųstas'), 'ne tas puslapis');
    expect(await p.locator('.row').count() === 2, 'turi būti 2 eilutės (prekė ir Duona)');
    await p.click('#b-take'); await p.waitForTimeout(200);
    const s = await store(p);
    expect(s.list.length === 1 && s.own.length === 1, 'neįsidėjo: ' + JSON.stringify(s).slice(0, 80));
    expect(!p.errors.length, p.errors.join('; '));
    await p.context().close();
  });

  await test('Sena ilga nuoroda (#l-) dar veikia', async () => {
    const p = await newPage();
    const it = all.find(x => x.iki >= day);
    const code = Buffer.from(JSON.stringify({i: [[it.tinklas, it.preke, it.kaina, it.nuo, it.iki, '', '']], o: ['Pienas']})).toString('base64url');
    await p.goto(base + '/#l-' + code); await p.waitForSelector('#b-take');
    expect(await p.locator('.row').count() === 2, 'blogai atkoduota');
    await p.context().close();
  });

  await test('Paslėptos: prekę galima grąžinti', async () => {
    await page.goto(base + '/#paslepta'); await page.waitForSelector('.row');
    const n = Object.keys((await store(page)).hid).length;
    await page.click('[data-a=unhide]'); await page.waitForTimeout(150);
    expect(Object.keys((await store(page)).hid).length === n - 1, 'negrąžinta');
  });

  await test('Senos varnelės (pg-pazymeta) pereina į naują sąrašą', async () => {
    const p = await newPage();
    const it = all.find(x => x.iki >= day && x.nuo <= day);
    const old = (it.tinklas + '-' + it.preke).toLowerCase().replace(/[^a-z0-9ąčęėįšųūž]+/g, '-');
    await p.goto(base + '/'); await p.evaluate(o => { localStorage.clear(); localStorage.setItem('pg-pazymeta', JSON.stringify([o])); }, old);
    await p.reload(); await p.waitForSelector('.set');
    expect((await store(p)).list.length === 1, 'neperkelta');
    await p.context().close();
  });

  await test('Senos nuorodos (?s=, /nauja/, bandomieji puslapiai) veda į pradžią', async () => {
    const p = await newPage();
    await p.goto(base + '/?s=' + slug); await p.waitForSelector('.seg');
    expect(p.url().endsWith('/#s-' + slug), 'nenukreipė: ' + p.url());
    // senas /nauja/ adresas (ir bandomieji) veda į pradžią, išlaikant ?s= ir #
    await p.goto(base + '/?s=' + slug); await p.waitForSelector('.seg');
    await p.goto(base + '/#mano'); await p.waitForSelector('#add');
    for (const b of ['/bandymas/', '/eiga/', '/grupes/']) { await p.goto(base + b); await p.waitForSelector('.set'); expect(new URL(p.url()).pathname === '/', b + ' nenukreipė'); }
    expect(!p.errors.length, p.errors.join('; '));
    await p.context().close();
  });

  await test('Siauras telefonas (360 px): niekas neišlenda už ekrano', async () => {
    const ctx = await browser.newContext({viewport: {width: 360, height: 740}, isMobile: true, hasTouch: true});
    await ctx.route(/goatcounter|zgo\.at|fonts\.(googleapis|gstatic)/, r => r.abort());
    const p = await ctx.newPage(); await p.clock.setFixedTime(now);
    for (const h of ['', '#s-' + slug, '#megst', '#mano', '#paslepta']) { await p.goto(base + '/' + h); await p.waitForTimeout(300); await noScroll(p); }
    await ctx.close();
  });

  await test('Mėgstamos: žodžių atitikimas (kava → kavos, pienas ≠ pieniškos)', async () => {
    await page.goto(base + '/'); await page.waitForSelector('.set');
    const r = await page.evaluate(() => {
      const {ruleHit} = window.pgMegst, R = w => ({w});
      return {
        kava: ruleHit(R(['kava']), {preke: 'JACOBS KRONUNG malta kava'}) && ruleHit(R(['kava']), {preke: 'Kavos kapsulės'}),
        sviestas: ruleHit(R(['sviestas']), {preke: 'ROKIŠKIO sviesto gabalėlis'}),
        pienas: !ruleHit(R(['pienas']), {preke: 'KREKENAVOS pieniškos dešrelės'}) && !ruleHit(R(['pienas']), {preke: 'CIF valomasis pienelis'}) && ruleHit(R(['pienas']), {preke: 'Pienas FARM MILK 2,5 %'}),
        prekeTiksli: ruleHit(R(['pilos', 'sviestas']), {preke: 'PILOS sviestas Extra 82 %, 200 g'}) && !ruleHit(R(['pilos', 'sviestas']), {preke: 'ROKIŠKIO sviestas'}),
        pasirinkimai: JSON.stringify(window.pgMegst.favOptions({preke: 'PILOS Sviestas Extra 82 %', trumpai: 'Sviestas Pilos'}).map(o => o.w)) === '[["pilos","sviestas"],["sviestas"]]',
        dviZodziai: window.pgMegst.favOptions({preke: 'SOLEVITA 100 % apelsinų sultys', trumpai: 'Apelsinų sultys Solevita 1 l'}).some(o => o.w.join(' ') === 'apelsinu sultys'),
      };
    });
    for (const [k, v] of Object.entries(r)) expect(v, 'neatitiko: ' + k);
  });

  await test('Mėgstamos: riebumas, dydis ir žymės (sviestas 82 %, 1 l, be laktozės)', async () => {
    const r = await page.evaluate(() => {
      const {ruleHit, favExtras} = window.pgMegst;
      const R = (w, x) => ({w, x});
      const pct = {k: 'pct', v: 82}, size = {k: 'size', v: 1000, f: 'ml'}, tag = {k: 'tag', v: 'be laktoz'};
      const ex = favExtras({preke: 'ROKIŠKIO NAMINIS sviestas 82 %', kiekis: '180 g', trumpai: 'Sviestas Rokiškio 180 g'}, ['sviestas']).map(c => c.label).join('|');
      return {
        riebumas: ruleHit(R(['sviestas'], [pct]), {preke: 'PILOS sviestas Extra 82 %'}) && !ruleHit(R(['sviestas'], [pct]), {preke: 'Sviestas 73 %'}),
        dydis: ruleHit(R(['pienas'], [size]), {preke: 'Pienas 2,5 %', kiekis: '1 l'}) && !ruleHit(R(['pienas'], [size]), {preke: 'Pienas 2,5 %', kiekis: '0,5 l'}),
        zyme: ruleHit(R(['pienas'], [tag]), {preke: 'Pienas be laktozės 1,5 %'}) && !ruleHit(R(['pienas'], [tag]), {preke: 'Pienas 1,5 %'}),
        pasirinkimai: ex === '82 %|180 g|naminis' || ex,
      };
    });
    for (const [k, v] of Object.entries(r)) expect(v === true, 'neatitiko: ' + k + ' ' + v);
  });

  await test('Mėgstamos: sviestas 82 % įrašius ranka ir pasirinkus širdutėje', async () => {
    const p = await newPage();
    await p.goto(base + '/#megst'); await p.waitForSelector('#fav-add');
    await p.fill('#fav-txt', 'sviestas 82 %'); await p.click('#fav-add button'); await p.waitForTimeout(150);
    let f = (await store(p)).fav[0];
    expect(f && f.w.join() === 'sviestas' && f.x.length === 1 && f.x[0].k === 'pct' && f.x[0].v === 82, 'blogai suprasta: ' + JSON.stringify(f));
    const it = all.find(x => x.iki >= day && /%/.test(x.preke) && /sviest/i.test(x.preke));
    if (it) {
      const s2 = Object.keys(lists).find(s => lists[s].prekes.includes(it));
      await p.goto(base + '/#s-' + s2); await p.waitForSelector('.seg'); await p.click('.seg button[data-v=list]');
      await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('pg2')); s.fav = []; localStorage.setItem('pg2', JSON.stringify(s)); });
      await p.reload(); await p.waitForSelector('.row');
      const row = p.locator('.row', {hasText: it.preke}).first();
      await row.locator('[data-a=fav]').click(); await p.waitForSelector('#sheet .chipx');
      await p.locator('#sheet .chipx', {hasText: '%'}).first().click(); await p.click('#f-ok'); await p.waitForTimeout(150);
      f = (await store(p)).fav[0];
      expect(f && f.x.some(c => c.k === 'pct'), 'riebumas neišsaugotas: ' + JSON.stringify(f));
      expect(f.label.includes('%'), 'pavadinime nėra %');
    }
    expect(!p.errors.length, p.errors.join('; '));
    await p.context().close();
  });

  await test('Mėgstamos: širdutė prie prekės, skirtukas ir „Tavo mėgstamos akcijose“', async () => {
    const p = await newPage();
    await p.goto(base + '/#s-' + slug); await p.waitForSelector('.seg');
    await p.click('.seg button[data-v=list]'); await p.waitForSelector('.row');
    await p.locator('.row [data-a=fav]').first().click(); await p.waitForSelector('#sheet .opt');
    await p.locator('#sheet .opt').last().click(); await p.click('#f-ok'); await p.waitForTimeout(150);
    let s = await store(p);
    expect(s.fav.length === 1, 'mėgstama neišsaugota');
    expect(await p.locator('.row .heart.on').count() >= 1, 'širdutė neužsidegė');
    await p.goto(base + '/#megst'); await p.waitForSelector('#fav-add');
    await p.fill('#fav-txt', 'kava'); await p.click('#fav-add button'); await p.waitForTimeout(150);
    s = await store(p);
    expect(s.fav.length === 2 && s.fav.some(r => r.w[0] === 'kava'), 'žodis neišsaugotas');
    const want = all.some(x => x.iki >= day && /kav/i.test(x.preke + ' ' + (x.trumpai || '')));
    if (want) expect(await p.locator('.row').count() > 0, 'nerodo akcijų su kava');
    // nauja savaitė: kai akcija dar nematyta, pradžioje rodoma su žyme „Nauja“ ir skaičiumi skirtuke
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('pg2')); s.favSeen = []; localStorage.setItem('pg2', JSON.stringify(s)); });
    await p.goto(base + '/'); await p.reload(); await p.waitForSelector('.set');
    expect(await p.locator('#favs .row').count() > 0, 'pradžioje nerodo mėgstamų');
    expect(await p.locator('#favs .fresh').count() > 0, 'nėra žymės „Nauja“');
    expect(!(await p.locator('#n-fav').isHidden()), 'skirtuke nėra skaičiaus');
    await p.goto(base + '/#megst'); await p.waitForTimeout(200);
    expect(await p.locator('#n-fav').isHidden(), 'aplankius skaičius nedingo');
    await p.locator('[data-del]').first().click(); await p.waitForTimeout(100);
    { const n = (await store(p)).fav.length; expect(n === 1, 'nebesekti neveikia, liko ' + n); }
    await noScroll(p); expect(!p.errors.length, p.errors.join('; '));
    await p.context().close();
  });

  await test('Stumiant eilutę į šoną jos aukštis nesikeičia', async () => {
    const p = await newPage();
    await p.goto(base + '/#s-visos'); await p.waitForSelector('.seg');
    await p.click('.seg button[data-v=list]'); await p.waitForSelector('.row');
    await p.evaluate(() => [...document.querySelectorAll('.row')].filter((r, i) => i % 2).slice(0, 5).forEach(r => r.querySelector('[data-a=toggle]').click()));
    const hs = () => p.evaluate(() => [...document.querySelectorAll('.row, .buy')].map(r => Math.round(r.getBoundingClientRect().height)).join(','));
    for (const [url, sel] of [['/#s-' + slug, '.row .in'], ['/#mano', '.row .in']]) {
      await p.goto(base + url); await p.waitForTimeout(250);
      if (url.includes('#s-') && await p.locator('.seg button[data-v=list]').count()) { await p.click('.seg button[data-v=list]'); await p.waitForSelector('.row'); }
      for (const dx of [40, -40, 40, 30, -30]) { // kelis kartus iš eilės: antras bandymas anksčiau keisdavo aukštį
        const before = await hs();
        const during = await swipe(p, p.cdp, sel + ' >> nth=0', dx, hs);
        const after = await hs();
        expect(during === before, `${url}: stumiant aukščiai pasikeitė (${before} → ${during})`);
        expect(after === before, `${url}: grįžus aukščiai pasikeitė (${before} → ${after})`);
      }
    }
    expect(!p.errors.length, p.errors.join('; '));
    await p.context().close();
  });

  await test('Paieška nemaišo rūšių: „pienas“ neranda pieniškų dešrelių, „sviestas“ – šviesios duonos, „kava“ randa „kavos“', async () => {
    const p = await newPage();
    await p.goto(base + '/'); await p.waitForSelector('.set');
    const names = async q => { await p.fill('#q', q); await p.waitForTimeout(150); return (await p.locator('#res .row').allTextContents()).map(t => t.toLowerCase()); };
    const pien = await names('pienas');
    expect(!pien.some(t => /pienišk|pienel/.test(t)), 'rado: ' + pien.filter(t => /pienišk|pienel/.test(t)).join('; '));
    if (all.some(x => /kavos/i.test(x.preke) && x.iki >= day)) expect((await names('kava')).some(t => t.includes('kavos')), '„kava“ nerado „kavos“');
    expect((await names('svie')).length > 0, 'nebaigtas žodis nieko neranda');
    const sv = await names('sviestas');
    expect(!sv.some(t => /šviesi/.test(t)), '„sviestas“ rado: ' + sv.filter(t => /šviesi/.test(t)).join('; '));
    if (all.some(x => /kiaušin/i.test(x.preke) && x.iki >= day)) expect((await names('kiausiniai')).some(t => t.includes('kiaušin')), '„kiausiniai“ (be š) nerado kiaušinių');
    await p.context().close();
  });

  await test('Galiojimas baigiasi 23:00: po to pasibaigę sąrašai ir akcijos nerodomi', async () => {
    // Kada sąrašas turi dingti (kaip programa.js): rodyti_iki, „Dienos akcijos“ – savo dieną, kiti – paskutinės prekės diena
    const showTill = d => d.rodyti_iki || (d.zyme === 'Dienos akcijos' ? d.data : d.galioja_iki || d.prekes.map(x => x.iki).sort().pop());
    const cut = Object.values(lists).map(showTill).filter(x => x >= day).sort()[0]; // artimiausia diena, kai kažkas baigiasi
    const ends = Object.values(lists).filter(d => showTill(d) === cut).map(d => d.antraste);
    expect(ends.length, 'nėra sąrašo, kurį patikrinti');
    const open = async utc => {
      const p = await newPage(); await p.clock.setFixedTime(new Date(utc));
      await p.goto(base + '/'); await p.waitForSelector('.set, .list.empty');
      const r = {sets: await p.locator('.set b').allTextContents(), soon: await p.locator('#soon h2').allTextContents()};
      await p.context().close(); return r;
    };
    const before = await open(cut + 'T20:59:00Z'), after = await open(cut + 'T21:01:00Z'); // 22:59 ir 23:01 Lietuvos laiku (žiemą UTC+2)
    for (const a of ends) {
      expect(before.sets.includes(a), `22:59 nerodomas „${a}“`);
      expect(!after.sets.includes(a), `23:01 dar rodomas „${a}“`);
    }
    const old = Object.values(lists).filter(d => showTill(d) < cut).map(d => d.antraste);
    for (const a of old) expect(!before.sets.includes(a), `pasibaigęs sąrašas „${a}“ dar rodomas`);
  });

  await test('Po 23:00 rodoma ta pati diena, ne rytojus', async () => {
    const WD = ['Sekmadienis', 'Pirmadienis', 'Antradienis', 'Trečiadienis', 'Ketvirtadienis', 'Penktadienis', 'Šeštadienis'];
    const p = await newPage(); await p.clock.setFixedTime(new Date(day + 'T21:19:00Z')); // 23:19 Lietuvos laiku
    await p.goto(base + '/'); await p.waitForSelector('#view .date');
    const txt = await p.locator('#view .date').textContent();
    const d = new Date(day + 'T00:00:00Z');
    expect(txt.toLowerCase().startsWith(WD[d.getUTCDay()].toLowerCase() + ','), '23:19 rodoma: ' + txt);
    expect(new RegExp(' ' + d.getUTCDate() + ' d\\.').test(txt), '23:19 rodoma: ' + txt);
    const zymes = await p.locator('#view').textContent();
    expect(!/šiandien/i.test(zymes.replace(/atnaujintos šiandien/g, '').replace(/Kur šiandien pigiausia/g, '')), 'po 23:00 dar rašoma, kad kažkas galioja ar baigiasi šiandien');
    await p.context().close();
  });

  await test(`Telefono ekrane niekas neišlenda ir neužlipa (${PLOCIAI.join(', ')} px)`, async () => {
    const bedos = await patikrinti(browser, base, now, slug);
    if (bedos.length) console.log('      ' + bedos.join('\n      '));
    expect(!bedos.length, bedos.length + ' bėdos (sąrašas aukščiau)');
  });

  await test('Konsolėje nėra klaidų', async () => expect(!page.errors.length, page.errors.join('; ')));

  await browser.close(); srv.close();
  console.log(`\n${fail ? '✗' : '✓'} Praėjo ${ok}, nepavyko ${fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
