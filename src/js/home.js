(function () {
  var host = document.getElementById('featured');
  RD.fillNeighbourhoods(document.getElementById('s-n'));
  if (!host) return;
  RD.listings().then(function (ls) {
    var f = ls.filter(function (l) { return l.featured && l.status !== 'sold'; });
    if (f.length < 3) f = f.concat(ls.filter(function (l) { return !l.featured && l.status === 'active'; })).slice(0, 5);
    f.sort(function (a, b) { return b.price - a.price; });
    f = f.slice(0, 3);
    host.innerHTML = f.map(function (l, i) { return RD.card(l, { d: i, sizes: i ? '(min-width:56rem) 38vw, 100vw' : '(min-width:56rem) 55vw, 100vw' }); }).join('');
    host.removeAttribute('aria-busy'); RD.observe(host);
    var n = document.getElementById('n-active'); if (n) n.textContent = ls.filter(function (l) { return l.status === 'active'; }).length;
  }).catch(function () { host.innerHTML = '<p class="empty">Listings could not load just now. <a href="/listings/">Try the full list</a>.</p>'; });
})();
