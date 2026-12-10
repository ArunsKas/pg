/* Prekių puslapiai: paslepia po 23:00 pasibaigusias akcijas ir valdo mygtuką „Į sąrašą“.
   Sąrašas tas pats kaip pagrindiniame puslapyje (localStorage 'pg2', laukas own). */
(function () {
  function dabarLT() {
    var o = {};
    new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Vilnius', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false})
      .formatToParts(new Date()).forEach(function (x) { o[x.type] = x.value; });
    return {d: o.year + '-' + o.month + '-' + o.day, h: (+o.hour) % 24};
  }
  var n = dabarLT();
  function baigesi(iki) { return !!iki && (iki < n.d || (iki === n.d && n.h >= 23)); }
  var roots = [].slice.call(document.querySelectorAll('section[data-p]'));
  if (!roots.length) roots = [document];
  roots.forEach(function (R) {
    var left = [];
    [].slice.call(R.querySelectorAll('.dabar .row')).forEach(function (r) { if (baigesi(r.dataset.iki)) r.remove(); else left.push(r); });
    var best = R.querySelector('.best-now');
    if (best && baigesi(best.dataset.iki)) {
      if (left.length) {
        var f = left[0];
        best.querySelector('b').textContent = f.dataset.n;
        best.querySelector('strong').textContent = f.dataset.p;
        best.querySelector('.big span').textContent = f.dataset.v;
        best.querySelector('p').textContent = f.dataset.g;
        var v = best.querySelector('.verd'); if (v) v.remove();
      } else {
        best.hidden = true;
        var nera = R.querySelector('.best-nera'); if (nera) nera.hidden = false;
      }
    }
    var blk = R.querySelector('.blk-dabar'); if (blk && !left.length) blk.hidden = true;
    [].slice.call(R.querySelectorAll('tr.now')).forEach(function (tr) {
      if (baigesi(tr.dataset.iki)) { tr.classList.remove('now'); var l = tr.querySelector('.lbl'); if (l) l.remove(); }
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
