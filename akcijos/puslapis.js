/* Prekių puslapiai: nuo 00:00 parodo tą dieną prasidėjusias akcijas, po vidurnakčio paslepia pasibaigusias ir valdo mygtuką „Į sąrašą“.
   Sąrašas tas pats kaip pagrindiniame puslapyje (localStorage 'pg2', laukas own). */
(function () {
  function dabarLT() {
    var o = {};
    new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Vilnius', year: 'numeric', month: '2-digit', day: '2-digit'})
      .formatToParts(new Date()).forEach(function (x) { o[x.type] = x.value; });
    return o.year + '-' + o.month + '-' + o.day;
  }
  var siandien = dabarLT(); // akcija galioja visą paskutinę dieną, iki 00:00 Lietuvos laiku
  function baigesi(iki) { return !!iki && iki < siandien; }
  function prasidejo(nuo) { return !nuo || nuo <= siandien; } // akcija prasideda savo dieną nuo 00:00
  function galioja(x) { return prasidejo(x[0]) && !baigesi(x[1]); }
  function akciju(n) { return n + (n % 10 === 1 && n % 100 !== 11 ? ' akcija' : n % 10 === 0 || (n % 100 > 10 && n % 100 < 20) ? ' akcijų' : ' akcijos'); }
  var roots = [].slice.call(document.querySelectorAll('section[data-p]'));
  if (!roots.length) roots = [document];
  roots.forEach(function (R) {
    // visų prekių sąrašas: prie prekės rodoma pigiausia šiuo metu galiojanti akcija (data-ak surikiuota nuo pigiausios)
    [].slice.call(R.querySelectorAll('a.lnk[data-ak]')).forEach(function (a) {
      var visos = JSON.parse(a.dataset.ak).filter(galioja), g = visos[0];
      var k = a.querySelector('.kiek'), n = visos.filter(function (x) { return x[4]; }).length; // be „įprasta kaina“
      if (k) { k.textContent = akciju(n); k.hidden = !n; }
      var pr = a.querySelector('.pr'), s = document.createElement('small');
      pr.textContent = '';
      if (g) { var b = document.createElement('b'); b.textContent = g[2]; pr.appendChild(b); }
      s.textContent = g ? g[3] : 'šiandien akcijos nėra';
      pr.appendChild(s);
    });
    // tinklų puslapiai: kiek akcijų galioja šiandien
    [].slice.call(R.querySelectorAll('[data-kiek]')).forEach(function (e) {
      e.textContent = akciju(JSON.parse(e.dataset.kiek).filter(galioja).reduce(function (s, x) { return s + x[2]; }, 0));
    });
    // „Čia pigiausia“: rodoma, tik jei šiandien šio tinklo kaina mažiausia ir yra su kuo lyginti
    [].slice.call(R.querySelectorAll('.blk-pig')).forEach(function (blk) {
      var yra = false;
      [].slice.call(blk.querySelectorAll('a.pig')).forEach(function (a) {
        var v = JSON.parse(a.dataset.pig).filter(galioja), p = v.filter(function (y) { return y[4]; }), tk = a.dataset.tk;
        var m = Math.min.apply(null, p.map(function (y) { return y[3]; }));
        var x = p.filter(function (y) { return y[2] === tk && y[3] === m; })[0];
        if (!p.some(function (y) { return y[2] !== p[0][2]; }) || v.some(function (y) { return y[3] < m && y[2] !== tk; })) x = null;
        a.hidden = !x; if (!x) return;
        yra = true;
        a.querySelector('.pr b').textContent = 'nuo ' + x[3].toFixed(2).replace('.', ',') + ' ' + a.dataset.vnt;
        a.querySelector('.pr small').textContent = 'iki ' + x[1].slice(5).replace('-', '.');
      });
      blk.hidden = !yra;
    });
    // prekių grupės tinklo puslapyje: pasibaigusios išimamos, prasidėjusios pakyla prie galiojančių, „Rodyti dar“ perskaičiuojama
    var viso = 0, katN = R.querySelector('.kat-nera');
    [].slice.call(R.querySelectorAll('.kat')).forEach(function (kat) {
      var card = kat.querySelector('.card'), det = kat.querySelector('details'), matoma = card.querySelectorAll(':scope > .row').length;
      var dab = [], bus = [], keista = false;
      [].slice.call(kat.querySelectorAll('.row')).forEach(function (r) {
        if (baigesi(r.dataset.iki)) { r.remove(); keista = true; return; }
        if (!prasidejo(r.dataset.nuo)) { bus.push(r); return; }
        var sp = r.querySelector('span[data-be]');
        if (sp) { sp.textContent = sp.dataset.be; sp.removeAttribute('data-be'); r.querySelector('.add').hidden = false; keista = true; }
        dab.push(r);
      });
      viso += dab.length;
      kat.querySelector('h2 small').textContent = akciju(dab.length);
      kat.hidden = !(dab.length + bus.length);
      if (!keista) return;
      dab.concat(bus).forEach(function (r, i) { if (i < matoma || !det) card.insertBefore(r, det); else det.appendChild(r); });
      if (det) { var dar = dab.length + bus.length - matoma; det.hidden = dar <= 0; det.querySelector('summary').textContent = 'Rodyti dar ' + dar; }
    });
    if (katN) katN.hidden = viso > 0;
    var sar = R.querySelector('.dabar'), keista = false;
    // prasidėjusios akcijos iš „Prasidės netrukus“ keliauja į „Dabar akcijoje“
    [].slice.call(R.querySelectorAll('.bus .row')).forEach(function (r) {
      if (baigesi(r.dataset.iki)) { r.remove(); return; }
      if (!prasidejo(r.dataset.nuo) || !sar) return;
      var sp = r.querySelector('span[data-be]'); if (sp) sp.textContent = sp.dataset.be;
      var b = r.querySelector('.add'); if (b) b.hidden = false;
      sar.appendChild(r); keista = true;
    });
    var bb = R.querySelector('.blk-bus'); if (bb && !bb.querySelector('.row')) bb.hidden = true;
    var left = [];
    if (sar) [].slice.call(sar.querySelectorAll('.row')).forEach(function (r) { if (baigesi(r.dataset.iki)) { r.remove(); keista = true; } else left.push(r); });
    if (keista) {
      left.sort(function (a, b) { var d = (+a.dataset.vk) - (+b.dataset.vk); if (d) return d; var ta = a.dataset.n.split(':')[0], tb = b.dataset.n.split(':')[0]; return ta < tb ? -1 : ta > tb ? 1 : 0; }); // lygios kainos – pagal tinklą, kaip generatoriuje
      left.forEach(function (r) { sar.appendChild(r); });
    }
    var best = R.querySelector('.best-now'), nera = R.querySelector('.best-nera');
    if (best && (keista || baigesi(best.dataset.iki))) {
      if (left.length) {
        var f = left[0];
        if (best.hidden || best.querySelector('b').textContent !== f.dataset.n || best.querySelector('strong').textContent !== f.dataset.p) {
          best.querySelector('b').textContent = f.dataset.n;
          best.querySelector('strong').textContent = f.dataset.p;
          best.querySelector('.big span').textContent = f.dataset.v;
          best.querySelector('p').textContent = f.dataset.g;
          best.dataset.iki = f.dataset.iki;
          var v = best.querySelector('.verd'); if (v) v.remove();
        }
        best.hidden = false; if (nera) nera.hidden = true;
      } else {
        best.hidden = true; if (nera) nera.hidden = false;
      }
    }
    var blk = R.querySelector('.blk-dabar'); if (blk) blk.hidden = !left.length;
    [].slice.call(R.querySelectorAll('tr[data-iki]')).forEach(function (tr) {
      var l;
      if (baigesi(tr.dataset.iki)) { tr.classList.remove('now'); l = tr.querySelector('.lbl, .neprasid'); if (l) l.remove(); }
      else if (prasidejo(tr.dataset.nuo) && (l = tr.querySelector('.neprasid'))) { tr.classList.add('now'); l.className = 'lbl'; l.textContent = 'dabar'; }
    });
    [].slice.call(R.querySelectorAll('.say[data-iki]')).forEach(function (p) { if (baigesi(p.dataset.iki)) p.remove(); });
  });

  var KEY = 'pg2';
  function skaityk() { try { var s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (!s || typeof s !== 'object') s = {}; if (!Array.isArray(s.own)) s.own = []; return s; } catch (e) { return {own: []}; } }
  function rasyk(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function zymek(b, on) { b.classList.toggle('on', on); b.textContent = on ? '✓ Sąraše' : '+ Į sąrašą'; }
  var S = skaityk();
  [].slice.call(document.querySelectorAll('.add')).forEach(function (b) {
    zymek(b, S.own.some(function (x) { return x.id === 'own-' + b.dataset.id; }));
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.add'); if (!b) return;
    var S = skaityk(), id = 'own-' + b.dataset.id;
    var yra = S.own.some(function (x) { return x.id === id; });
    if (yra) S.own = S.own.filter(function (x) { return x.id !== id; });
    else S.own.push({id: id, txt: b.dataset.txt, done: false});
    rasyk(S); zymek(b, !yra);
    if (!yra && window.goatcounter && goatcounter.count) goatcounter.count({path: 'i-sarasa-is-prekes-puslapio', event: true});
  });
})();
