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
  var roots = [].slice.call(document.querySelectorAll('section[data-p]'));
  if (!roots.length) roots = [document];
  roots.forEach(function (R) {
    // visų prekių sąrašas: prie prekės rodoma pigiausia šiuo metu galiojanti akcija (data-ak surikiuota nuo pigiausios)
    [].slice.call(R.querySelectorAll('a.lnk[data-ak]')).forEach(function (a) {
      var g = JSON.parse(a.dataset.ak).filter(function (x) { return prasidejo(x[0]) && !baigesi(x[1]); })[0];
      var pr = a.querySelector('.pr'), s = document.createElement('small');
      pr.textContent = '';
      if (g) { var b = document.createElement('b'); b.textContent = g[2]; pr.appendChild(b); }
      s.textContent = g ? g[3] : 'šiandien akcijos nėra';
      pr.appendChild(s);
    });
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
      left.sort(function (a, b) { return (+a.dataset.vk) - (+b.dataset.vk); });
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
