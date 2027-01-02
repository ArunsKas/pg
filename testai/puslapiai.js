// Prekių puslapių (/akcijos/...) testai. Paleidimas: node testai/puslapiai.js
// Tikrina: visi sitemap puslapiai yra, rodyklės nuorodos veikia, telefono ekrane niekas neišlenda,
// pasibaigusios akcijos nerodomos kaip galiojančios (ir po vidurnakčio pasislepia), „Į sąrašą“ pasiekia Mano sąrašą.
const http = require('http');
const fs = require('fs');
const path = require('path');
const {chromium, devices} = require('playwright');
const isdestymas = require('./isdestymas');

const ROOT = path.resolve(__dirname, '..');
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.xml': 'text/xml'};
let ok = 0, fail = 0;
async function test(name, fn) {
  try { await fn(); ok++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + String(e.message || e).split('\n').slice(0, 12).join('\n      ')); }
}
const expect = (c, m) => { if (!c) throw new Error(m); };
function serve() {
  const srv = http.createServer((req, res) => {
    let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0].split('#')[0]));
    if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { res.writeHead(404); return res.end('nėra'); }
    res.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'});
    res.end(fs.readFileSync(f));
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

(async () => {
  console.log('Prekių puslapiai');
  const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const keliai = [...sm.matchAll(/<loc>https:\/\/prekiugidas\.lt(\/[^<]*)<\/loc>/g)].map(m => m[1]);
  const TINKLAI = ['maxima', 'lidl', 'iki', 'rimi', 'norfa', 'aibe'].map(x => `/akcijos/${x}/`);
  const visi = keliai.filter(k => /^\/akcijos\/[a-z0-9-]+\/$/.test(k));
  const psl = visi.filter(k => !TINKLAI.includes(k)), tnk = visi.filter(k => TINKLAI.includes(k)); // prekių ir tinklų puslapiai
  const sukurta = (sm.match(/<lastmod>([\d-]+)</) || [])[1];
  const failas = k => path.join(ROOT, k, 'index.html');

  await test(`sitemap.xml: ${psl.length} prekių ir ${tnk.length} tinklų puslapiai, visi failai yra`, async () => {
    expect(psl.length >= 20, 'per mažai puslapių: ' + psl.length);
    expect(tnk.length >= 1, 'nėra tinklų puslapių');
    expect(keliai.includes('/') && keliai.includes('/akcijos/'), 'trūksta pradžios arba rodyklės');
    for (const k of keliai) expect(fs.existsSync(failas(k)), 'nėra failo ' + k);
    const yra = fs.readdirSync(path.join(ROOT, 'akcijos')).filter(x => fs.statSync(path.join(ROOT, 'akcijos', x)).isDirectory());
    for (const x of yra) expect(visi.includes(`/akcijos/${x}/`), 'puslapio nėra sitemap: ' + x);
  });

  await test('Kiekvienas puslapis turi pavadinimą, aprašą ir savo nuolatinį adresą', async () => {
    const titles = new Set();
    for (const k of ['/akcijos/', ...visi]) {
      const h = fs.readFileSync(failas(k), 'utf8');
      const t = (h.match(/<title>([^<]+)</) || [])[1];
      expect(t && !titles.has(t), 'nėra arba kartojasi <title>: ' + k); titles.add(t);
      expect(/<meta name="description" content="[^"]{50,}"/.test(h), 'nėra aprašo: ' + k);
      expect(h.includes(`<link rel="canonical" href="https://prekiugidas.lt${k}">`), 'blogas canonical: ' + k);
      expect((h.match(/<h1/g) || []).length === 1, 'turi būti viena h1: ' + k);
    }
  });

  await test('Tarp galiojančių akcijų nėra pasibaigusių (pagal sukūrimo dieną)', async () => {
    expect(sukurta, 'sitemap be datos');
    for (const k of psl) {
      const h = fs.readFileSync(failas(k), 'utf8');
      const d = h.slice(h.indexOf('blk-dabar') < 0 ? h.length : h.indexOf('blk-dabar'));
      const dab = d.slice(0, d.indexOf('</section>') < 0 ? d.length : d.indexOf('</section>'));
      for (const m of h.matchAll(/class="best best-now" data-iki="([\d-]+)"/g)) expect(m[1] >= sukurta, `${k}: pigiausia akcija baigėsi ${m[1]}`);
      for (const m of dab.matchAll(/class="row[^"]*"[^>]*data-iki="([\d-]+)"/g)) expect(m[1] >= sukurta, `${k}: rodoma akcija baigėsi ${m[1]}`);
    }
  });

  const srv = await serve();
  const base = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch();
  const klaidos = [];
  const newPage = async (opt = {}) => {
    const ctx = await browser.newContext({...devices['Pixel 7'], locale: 'lt-LT', timezoneId: 'Europe/Vilnius', ...opt});
    await ctx.route(u => !u.href.startsWith(base), r => r.abort()); // be šriftų ir apskaitos iš interneto
    const p = await ctx.newPage();
    p.on('pageerror', e => klaidos.push(p.url() + ': ' + e.message));
    return p;
  };
  const laikas = sukurta + 'T10:00:00Z';

  await test('Rodyklės nuorodos atidaro prekių puslapius', async () => {
    const p = await newPage(); await p.clock.setFixedTime(new Date(laikas));
    await p.goto(base + '/akcijos/');
    const hrefs = await p.locator('a.row.lnk').evaluateAll(a => a.map(x => x.getAttribute('href')));
    expect(hrefs.length === psl.length, `rodyklėje ${hrefs.length}, sitemap ${psl.length}`);
    for (const h of hrefs) expect(psl.includes(h), 'rodyklė veda į nesamą puslapį ' + h);
    await p.locator('a.row.lnk').first().click(); await p.waitForSelector('h1');
    expect(/^\/akcijos\/[a-z0-9-]+\/$/.test(new URL(p.url()).pathname), 'neatsidarė prekės puslapis');
    await p.context().close();
  });

  await test('Visų prekių sąraše kaina visada galiojanti ir sutampa su prekės puslapiu', async () => {
    const po = (n, val) => new Date(Date.parse(sukurta + 'T00:00:00Z') + n * 864e5 + val * 3600e3).toISOString();
    const laikai = [po(0, 10), po(0, 22.02), po(4, 21.98), po(4, 22.02), po(60, 10)]; // 21:59 ir 22:01 UTC = 23:59 ir 00:01 Lietuvos laiku
    const bedos = []; let keitesi = 0, pirmas = null;
    await Promise.all(laikai.map(async (utc, i) => {
      const p = await newPage(); await p.clock.setFixedTime(new Date(utc));
      const diena = new Date(Date.parse(utc) + 2 * 3600e3).toISOString().slice(0, 10); // Lietuvos data žiemą
      await p.goto(base + '/akcijos/');
      const eil = await p.locator('a.row.lnk').evaluateAll(a => a.map(x => ({
        k: x.getAttribute('href'), kaina: (x.querySelector('.pr b') || {}).textContent || '', kur: x.querySelector('.pr small').textContent,
        ak: JSON.parse(x.dataset.ak)})));
      if (i === 0) pirmas = eil;
      for (const e of eil) {
        await p.goto(base + e.k, {waitUntil: 'domcontentloaded'});
        const b = await p.evaluate(() => { const x = document.querySelector('.best-now:not([hidden])');
          return x && {iki: x.dataset.iki, v: x.querySelector('.big span').textContent, t: x.querySelector('b').textContent.split(':')[0]}; });
        if (!b) { if (e.kaina || e.kur !== 'šiandien akcijos nėra') bedos.push(`${utc} ${e.k}: sąraše „${e.kaina} ${e.kur}“, puslapyje akcijos nėra`); continue; }
        const sk = s => (s.match(/\d+,\d+/) || [])[0];
        if (b.iki < diena) bedos.push(`${utc} ${e.k}: akcija baigėsi ${b.iki}`);
        if (sk(e.kaina) !== sk(b.v) || e.kur !== `${b.t}, iki ${b.iki.slice(5).replace('-', '.')}`) bedos.push(`${utc} ${e.k}: sąraše „${e.kaina} ${e.kur}“, puslapyje „${b.t} ${b.v} iki ${b.iki}“`);
      }
      if (i === 4) keitesi = eil.filter(e => !e.kaina).length;
      await p.context().close();
    }));
    expect(!bedos.length, bedos.length + ' bėdos:\n' + bedos.slice(0, 10).join('\n'));
    expect(pirmas.some(e => e.kaina), 'sąraše nėra nė vienos kainos');
    expect(keitesi === psl.length, 'po dviejų mėnesių dar rodomos kainos');
  });

  const po = (n, val) => new Date(Date.parse(sukurta + 'T00:00:00Z') + n * 864e5 + val * 3600e3).toISOString();
  // šiandien, 23:59 ir 00:01 Lietuvos laiku po kelių dienų, ir po dviejų mėnesių, kai viskas pasibaigę
  const LAIKAI = [po(0, 10), po(0, 22.02), po(3, 22.02), po(4, 21.98), po(4, 22.02), po(60, 10)];
  const zodis = n => n + (n % 10 === 1 && n % 100 !== 11 ? ' akcija' : n % 10 === 0 || (n % 100 > 10 && n % 100 < 20) ? ' akcijų' : ' akcijos');

  await test('Akcijų skaičius prie kiekvienos prekės sutampa su prekės puslapiu', async () => {
    const bedos = [];
    await Promise.all(LAIKAI.map(async utc => {
      const p = await newPage(); await p.clock.setFixedTime(new Date(utc));
      await p.goto(base + '/akcijos/');
      const eil = await p.locator('a.row.lnk').evaluateAll(a => a.map(x => [x.getAttribute('href'), x.querySelector('.kiek').hidden ? '' : x.querySelector('.kiek').textContent]));
      for (const [k, t] of eil) {
        await p.goto(base + k, {waitUntil: 'domcontentloaded'});
        const n = await p.evaluate(() => [...document.querySelectorAll('.blk-dabar:not([hidden]) .dabar .row')].filter(r => !/įprasta kaina/.test(r.textContent)).length);
        if (t !== (n ? zodis(n) : '')) bedos.push(`${utc} ${k}: sąraše „${t}“, puslapyje ${n}`);
      }
      await p.context().close();
    }));
    expect(!bedos.length, bedos.length + ' bėdos:\n' + bedos.slice(0, 10).join('\n'));
  });

  await test('Tinklų puslapiai: tik galiojančios akcijos, skaičiai sutampa, „pigiausia“ sutampa su prekės puslapiu', async () => {
    const bedos = [];
    await Promise.all(LAIKAI.map(async (utc, i) => {
      const p = await newPage(); await p.clock.setFixedTime(new Date(utc));
      const diena = new Date(Date.parse(utc) + 2 * 3600e3).toISOString().slice(0, 10);
      await p.goto(base + '/akcijos/');
      const ply = await p.locator('.tkl a').evaluateAll(a => a.map(x => [x.getAttribute('href'), x.querySelector('small').textContent]));
      if (ply.map(x => x[0]).sort().join() !== [...tnk].sort().join()) bedos.push('rodyklėje ne visi tinklai: ' + ply.map(x => x[0]));
      for (const [k, t] of ply) {
        await p.goto(base + k, {waitUntil: 'domcontentloaded'});
        const r = await p.evaluate(() => ({
          viso: document.querySelector('.viso b').textContent,
          nera: !document.querySelector('.kat-nera').hidden,
          eil: [...document.querySelectorAll('.kat .row')].map(r => [r.dataset.nuo, r.dataset.iki, r.querySelector('.add').hidden]),
          kat: [...document.querySelectorAll('.kat:not([hidden])')].map(e => [e.querySelector('h2 small').textContent,
            [...e.querySelectorAll('.row')].map(r => r.dataset.nuo), (e.querySelector('details:not([hidden]) summary') || {}).textContent, e.querySelectorAll('details .row').length]),
          pig: [...document.querySelectorAll('.blk-pig:not([hidden]) a.pig:not([hidden])')].map(a => [a.getAttribute('href'), a.dataset.tk, a.querySelector('b').textContent, a.querySelector('small').textContent])}));
        const v = `${utc} ${k}: `, dab = r.eil.filter(x => x[0] <= diena);
        if (r.eil.some(x => x[1] < diena)) bedos.push(v + 'rodoma pasibaigusi akcija');
        if (r.viso !== zodis(dab.length) || t !== r.viso) bedos.push(v + `rodyklėje „${t}“, viršuje „${r.viso}“, eilučių ${dab.length}`);
        if (r.nera !== !dab.length) bedos.push(v + 'blogas pranešimas, kad akcijų nėra');
        if (r.eil.some(x => x[2] !== x[0] > diena)) bedos.push(v + '„Į sąrašą“ mygtukas tik prie galiojančių');
        for (const [n, nuo, dar, det] of r.kat) {
          if (n !== zodis(nuo.filter(x => x <= diena).length)) bedos.push(v + 'blogas grupės skaičius ' + n);
          if ((dar || '') !== (det ? 'Rodyti dar ' + det : '')) bedos.push(v + `„${dar}“, o paslėpta ${det}`);
          if (nuo.some((x, j) => j && nuo[j - 1] > diena && x <= diena)) bedos.push(v + 'neprasidėjusi akcija aukščiau galiojančios');
        }
        if (!i && !dab.length) bedos.push(v + 'tuščias puslapis sukūrimo dieną');
        for (const [href, tk, kaina, iki] of r.pig) {
          await p.goto(base + href, {waitUntil: 'domcontentloaded'});
          const b = await p.evaluate(tk => { const m = Math.min(...[...document.querySelectorAll('.dabar .row')].map(r => +(+r.dataset.vk).toFixed(2)));
            return {best: document.querySelector('.best-now:not([hidden]) .big span').textContent,
              yra: [...document.querySelectorAll('.dabar .row')].some(r => r.dataset.n.startsWith(tk + ':') && +(+r.dataset.vk).toFixed(2) === m)}; }, tk);
          const sk = s => (s.match(/\d+,\d+/) || [])[0];
          if (!b.yra || sk(b.best) !== sk(kaina)) bedos.push(v + `„pigiausia“ ${href} ${kaina} ${iki}, o prekės puslapyje ${b.best}`);
        }
      }
      await p.context().close();
    }));
    expect(!bedos.length, bedos.length + ' bėdos:\n' + bedos.slice(0, 10).join('\n'));
  });

  await test('Tinklo puslapyje „Rodyti dar“ atidaro likusias akcijas, „Į sąrašą“ veikia', async () => {
    const p = await newPage(); await p.clock.setFixedTime(new Date(laikas));
    await p.goto(base + tnk[0]);
    const kat = p.locator('.kat:has(details)').first();
    const r = kat.locator('details .row').first();
    expect(!(await r.isVisible()), 'likusios akcijos turi būti suskleistos');
    await kat.locator('summary').click();
    expect(await r.isVisible(), 'paspaudus neatsidarė');
    const b = r.locator('.add'); const txt = await b.getAttribute('data-txt'); await b.click();
    await p.goto(base + '/#mano'); await p.waitForSelector('#view h1');
    expect((await p.locator('#view').textContent()).includes(txt), 'prekės nėra Mano sąraše: ' + txt);
    await p.context().close();
  });

  await test('Telefono ekrane niekas neišlenda ir neužlipa (visi puslapiai, 320 ir 412 px)', async () => {
    const bedos = [];
    for (const w of [320, 412]) {
      const p = await newPage({viewport: {width: w, height: 800}}); await p.clock.setFixedTime(new Date(laikas));
      for (const k of ['/akcijos/', ...visi]) {
        await p.goto(base + k);
        const sw = await p.evaluate(() => document.documentElement.scrollWidth);
        if (sw > w + 1) bedos.push(`${k} ${w}px: puslapis platesnis už ekraną (${sw})`);
        await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
        for (const b of await p.evaluate(isdestymas)) bedos.push(`${k} ${w}px: ${b}`);
      }
      await p.context().close();
    }
    expect(!bedos.length, bedos.length + ' bėdos:\n' + bedos.slice(0, 10).join('\n'));
  });

  await test('Akcija rodoma visą paskutinę dieną, o po vidurnakčio nebeberodoma kaip galiojanti', async () => {
    let tikrinta = 0;
    for (const k of psl) {
      const h = fs.readFileSync(failas(k), 'utf8');
      const m = h.match(/class="best best-now" data-iki="([\d-]+)"/); if (!m) continue;
      const iki = m[1];
      const atverti = async utc => {
        const p = await newPage(); await p.clock.setFixedTime(new Date(utc)); await p.goto(base + k);
        const r = await p.evaluate(() => ({
          best: (document.querySelector('.best-now:not([hidden]) b') || {}).textContent || '',
          bestIki: (document.querySelector('.best-now:not([hidden])') || {dataset: {}}).dataset.iki,
          eil: [...document.querySelectorAll('.dabar .row')].map(r => r.dataset.iki)}));
        await p.context().close(); return r;
      };
      const pries = await atverti(iki + 'T21:59:00Z'), po = await atverti(iki + 'T22:01:00Z'); // 23:59 ir 00:01 Lietuvos laiku
      expect(pries.eil.includes(iki), `${k}: 23:59 akcija jau paslėpta`);
      expect(!po.eil.some(x => x <= iki), `${k}: 00:01 dar rodoma pasibaigusi akcija`);
      expect(po.best !== pries.best || po.bestIki !== pries.bestIki || !po.best, `${k}: 00:01 viršuje dar ta pati akcija`); // ta pati prekė naujame leidinyje (kita data) – ne klaida
      if (++tikrinta >= 6) break;
    }
    expect(tikrinta >= 3, 'patikrinta per mažai puslapių');
  });

  await test('Nauja akcija atsiranda tarp galiojančių nuo 00:00 savo pirmą dieną, ne anksčiau', async () => {
    let tikrinta = 0;
    for (const k of psl) {
      const h = fs.readFileSync(failas(k), 'utf8');
      const m = h.match(/class="card bus"><div class="row" data-nuo="([\d-]+)"/); if (!m) continue;
      const nuo = m[1];
      const atverti = async utc => {
        const p = await newPage(); await p.clock.setFixedTime(new Date(utc)); await p.goto(base + k);
        const r = await p.evaluate(nuo => ({
          bus: [...document.querySelectorAll('.bus .row')].filter(r => r.offsetParent).map(r => r.dataset.nuo),
          dabar: [...document.querySelectorAll('.dabar .row')].filter(r => r.offsetParent).map(r => r.dataset.nuo),
          vk: [...document.querySelectorAll('.dabar .row')].map(r => +r.dataset.vk),
          mygt: [...document.querySelectorAll('.dabar .row')].filter(r => r.dataset.nuo === nuo).every(r => r.querySelector('.add') && !r.querySelector('.add').hidden),
          best: !!document.querySelector('.best-now:not([hidden]) b'),
          bestP: (document.querySelector('.best-now:not([hidden]) strong') || {}).textContent,
          pirmP: (document.querySelector('.dabar .row') || {dataset: {}}).dataset.p,
          tekstas: document.body.innerText,
          neprasid: [...document.querySelectorAll('.neprasid')].map(e => (e.closest('[data-nuo]') || {dataset: {}}).dataset.nuo)}), nuo);
        await p.context().close(); return r;
      };
      const d0 = new Date(nuo + 'T00:00:00Z');
      const pries = await atverti(new Date(d0 - 2.5 * 3600e3).toISOString()); // 23:30 Lietuvos laiku dieną prieš
      const po = await atverti(new Date(d0 - 2 * 3600e3 + 60e3).toISOString()); // 00:01 Lietuvos laiku
      expect(pries.bus.includes(nuo) && !pries.dabar.includes(nuo), `${k}: 23:30 dieną prieš akcija jau rodoma kaip galiojanti`);
      expect(po.dabar.includes(nuo) && !po.bus.includes(nuo), `${k}: 00:01 akcija dar nerodoma kaip galiojanti`);
      expect(po.mygt, `${k}: prasidėjusi akcija be mygtuko „Į sąrašą“`);
      expect(po.vk.every((x, i) => !i || po.vk[i - 1] <= x), `${k}: galiojančios akcijos nesurikiuotos pagal kainą`);
      expect(po.best && po.bestP === po.pirmP, `${k}: viršuje ne pigiausia galiojanti akcija`);
      // „dar neprasidėjo“ gali likti tik prie akcijų, kurios prasideda vėliau nei tikrinama diena
      expect(po.neprasid.every(x => x && x > nuo), `${k}: 00:01 dar rašoma „dar neprasidėjo“ (${po.neprasid.filter(x => !x || x <= nuo).join(', ')})`);
      if (++tikrinta >= 5) break;
    }
    if (!tikrinta) console.log('      (šiuo metu nėra puslapio su būsima akcija, nėra ką tikrinti)');
  });

  await test('„Į sąrašą“ įdeda prekę į Mano sąrašą pagrindiniame puslapyje', async () => {
    const p = await newPage(); await p.clock.setFixedTime(new Date(laikas));
    const k = psl.find(x => /class="add"/.test(fs.readFileSync(failas(x), 'utf8')));
    expect(k, 'nėra puslapio su mygtuku');
    await p.goto(base + k);
    const b = p.locator('.add').first(); const txt = await b.getAttribute('data-txt');
    await b.click();
    expect((await b.textContent()).includes('Sąraše'), 'mygtukas nepasikeitė');
    await p.goto(base + '/#mano'); await p.waitForSelector('#view h1');
    expect((await p.locator('#view').textContent()).includes(txt), 'prekės nėra Mano sąraše: ' + txt);
    await p.goto(base + k);
    expect((await p.locator('.add').first().textContent()).includes('Sąraše'), 'grįžus mygtukas neprisimena');
    await p.locator('.add').first().click();
    const own = await p.evaluate(() => JSON.parse(localStorage.getItem('pg2')).own);
    expect(!own.some(x => x.txt === txt), 'antras paspaudimas neišėmė');
    await p.context().close();
  });

  await test('Pradžios puslapyje yra nuoroda į prekių kainas', async () => {
    const p = await newPage(); await p.goto(base + '/'); await p.waitForSelector('#kainos');
    await p.locator('#kainos').click(); await p.waitForSelector('a.row.lnk');
    await p.context().close();
  });

  await test('Konsolėje nėra klaidų', async () => expect(!klaidos.length, klaidos.slice(0, 5).join('; ')));

  await browser.close(); srv.close();
  console.log(`\n${fail ? '✗' : '✓'} Praėjo ${ok}, nepavyko ${fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
