(function () {
  var grid = document.getElementById('grid'), count = document.getElementById('count'), f = {};
  ['n', 't', 'max', 'beds', 'sort', 'sold'].forEach(function (k) { f[k] = document.getElementById('f-' + k); });
  var q = new URLSearchParams(location.search), all = [];
  document.querySelector('.filters').addEventListener('submit', function (e) { e.preventDefault(); });
  function apply() {
    var L = all.filter(function (l) {
      if (f.n.value && l.neighbourhood !== f.n.value) return false;
      if (f.t.value && l.type !== f.t.value) return false;
      if (f.max.value && l.price > +f.max.value) return false;
      if (f.beds.value && l.beds < +f.beds.value) return false;
      if (l.status === 'sold' && !f.sold.checked) return false;
      return true;
    });
    var s = f.sort.value;
    L.sort(function (a, b) { return s === 'price-asc' ? a.price - b.price : s === 'price-desc' ? b.price - a.price : s === 'beds' ? b.beds - a.beds || a.price - b.price : new Date(b.listedAt) - new Date(a.listedAt); });
    var sp = new URLSearchParams();
    if (f.n.value) sp.set('n', f.n.value); if (f.t.value) sp.set('t', f.t.value); if (f.max.value) sp.set('max', f.max.value); if (f.beds.value) sp.set('beds', f.beds.value);
    if (f.sold.checked) sp.set('sold', '1'); if (s !== 'new') sp.set('sort', s);
    history.replaceState(null, '', location.pathname + (sp.toString() ? '?' + sp : ''));
    count.innerHTML = '<span><b>' + L.length + '</b> ' + (L.length === 1 ? 'home' : 'homes') + ' to look at</span>';
    grid.removeAttribute('aria-busy');
    grid.innerHTML = L.length ? L.map(function (l, i) { return RD.card(l, { d: i % 3 }); }).join('') : '<p class="empty wide">Nothing matches those filters yet. Loosen one, or <a href="/contact/">tell Tamsin what you are after</a>: some homes are sold before they are listed.</p>';
    RD.observe(grid);
  }
  RD.listings().then(function (ls) {
    all = ls;
    return RD.fillNeighbourhoods(f.n, q.get('n'));
  }).then(function () {
    if (q.get('t')) f.t.value = q.get('t'); if (q.get('max')) f.max.value = q.get('max'); if (q.get('beds')) f.beds.value = q.get('beds');
    if (q.get('sort')) f.sort.value = q.get('sort'); f.sold.checked = q.get('sold') === '1';
    Object.keys(f).forEach(function (k) { f[k].addEventListener('change', apply); });
    document.getElementById('f-reset').addEventListener('click', function () { f.n.value = f.t.value = f.max.value = f.beds.value = ''; f.sort.value = 'new'; f.sold.checked = false; apply(); });
    apply();
  }).catch(function () { grid.innerHTML = '<p class="empty">Listings could not load just now. Please refresh.</p>'; });
})();
