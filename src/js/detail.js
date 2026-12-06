(function () {
  var slug = document.body.dataset.listing || (location.pathname.match(/\/listing\/([a-z0-9-]+)/) || [])[1];
  var root = document.getElementById('detail');
  function put(id, html) { var e = document.getElementById(id); if (e) e.innerHTML = html; }
  if (!slug) return notFound();
  function notFound() { root.innerHTML = '<div class="wrap nf"><div><h1>Not found</h1><p>That home is no longer listed. <a href="/listings/">See current listings</a>.</p></div></div>'; }
  fetch('/api/listings/' + encodeURIComponent(slug)).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) { render(d.listing); }).catch(notFound);

  function render(l) {
    document.title = l.title + ', ' + l.neighbourhood + ' | Larchmere Realty (demo)';
    var phs = l.photos.length ? l.photos : [{ url: '/img/craftsman-1600.webp', alt: '' }];
    put('d-crumb', '<a href="/">Home</a> / <a href="/listings/">Listings</a> / ' + RD.esc(l.neighbourhood));
    put('d-title', RD.esc(l.title));
    put('d-badges', '<span class="badge ' + l.status + '">' + RD.statusLabel[l.status] + '</span><span class="where">' + RD.esc(l.street) + ' · ' + RD.esc(l.neighbourhood) + ', ' + RD.esc(l.city) + '</span>');
    put('d-price', RD.money(l.price));
    put('d-tag', RD.esc(l.tagline));
    // gallery
    var shown = phs.slice(0, 5);
    put('gallery', shown.map(function (p, i) {
      return '<button type="button" data-i="' + i + '" aria-label="Open photo ' + (i + 1) + ' of ' + phs.length + ': ' + RD.esc(p.alt) + '"' + (i ? ' data-reveal data-d="' + i + '"' : ' data-reveal="mask"') + '>' + RD.img(p, i ? '(min-width:56rem) 25vw, 50vw' : '(min-width:56rem) 60vw, 100vw', i === 0) +
        (i === shown.length - 1 && phs.length > 5 ? '<span class="more">+' + (phs.length - 5) + ' more</span>' : '') + '</button>';
    }).join(''));
    // facts
    var facts = [['Bedrooms', l.beds], ['Bathrooms', l.baths], ['Interior', l.sqft ? RD.num(l.sqft) + ' sq ft' : '—'], ['Type', l.type], ['Built', l.year || '—'], ['Lot', l.lot || '—'], ['Parking', l.parking || '—'], ['Heating / cooling', l.heating || '—'], ['Property tax', l.taxes ? RD.money(l.taxes) + '/yr' : '—']];
    if (l.condoFee) facts.splice(6, 0, ['Condo fee', RD.money(l.condoFee) + '/mo']);
    put('d-facts', facts.map(function (f) { return '<div><dt>' + f[0] + '</dt><dd>' + RD.esc(f[1]) + '</dd></div>'; }).join(''));
    put('d-desc', RD.esc(l.description).split(/\n{2,}/).map(function (p) { return '<p>' + p.replace(/\n/g, '<br>') + '</p>'; }).join(''));
    put('d-feat', (l.features || []).map(function (x) { return '<li>' + RD.esc(x) + '</li>'; }).join(''));
    if (!(l.features || []).length) { var fs = document.getElementById('feat-sec'); if (fs) fs.hidden = true; }
    // showing form
    var fm = document.getElementById('showing-form');
    fm.querySelector('[name=listing]').value = l.id; fm.querySelector('[name=listingTitle]').value = l.title;
    var d = new Date(); d.setDate(d.getDate() + 1); fm.querySelector('[name=preferredDate]').min = d.toISOString().slice(0, 10);
    if (l.status === 'sold') { put('aside-note', 'This home has sold. Want one like it? Tamsin hears about homes before they list.'); document.getElementById('aside-h').textContent = 'Find one like it'; }
    // calculator
    calc(l);
    // lightbox
    var dlg = document.getElementById('lightbox'), cur = 0, im = dlg.querySelector('img'), cap = dlg.querySelector('.cap');
    function show(i) { cur = (i + phs.length) % phs.length; im.src = phs[cur].url; im.alt = phs[cur].alt || ''; cap.textContent = (cur + 1) + ' / ' + phs.length + (phs[cur].alt ? ' — ' + phs[cur].alt : ''); }
    document.getElementById('gallery').addEventListener('click', function (e) { var b = e.target.closest('button[data-i]'); if (!b) return; show(+b.dataset.i); dlg.showModal(); });
    dlg.querySelector('.prev').addEventListener('click', function () { show(cur - 1); });
    dlg.querySelector('.next').addEventListener('click', function () { show(cur + 1); });
    dlg.querySelector('.close').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1); });
    // more homes
    RD.listings().then(function (ls) {
      var o = ls.filter(function (x) { return x.id !== l.id && x.status !== 'sold'; });
      o.sort(function (a, b) { return (b.neighbourhood === l.neighbourhood) - (a.neighbourhood === l.neighbourhood) || Math.abs(a.price - l.price) - Math.abs(b.price - l.price); });
      put('more', o.slice(0, 3).map(function (x, i) { return RD.card(x, { d: i }); }).join('')); RD.observe(document.getElementById('more'));
    });
    root.removeAttribute('aria-busy'); RD.observe(root);
  }

  function calc(l) {
    var el = function (id) { return document.getElementById(id); };
    var price = el('c-price'), down = el('c-down'), rate = el('c-rate'), am = el('c-am');
    price.value = l.price;
    function pmt() {
      var P = Math.max(+price.value || 0, 0), dp = +down.value / 100, loan = P * (1 - dp), r = (+rate.value || 0) / 100;
      var n = +am.value * 12, i = Math.pow(1 + r / 2, 1 / 6) - 1; // Canadian fixed-rate mortgages compound semi-annually
      var m = loan <= 0 ? 0 : (i === 0 ? loan / n : loan * i / (1 - Math.pow(1 + i, -n)));
      var tax = (l.taxes || 0) / 12, fee = l.condoFee || 0, total = m + tax + fee;
      el('c-down-v').textContent = Math.round(dp * 100) + '% · ' + RD.money(P * dp);
      el('c-rate-v').textContent = (+rate.value).toFixed(2) + '%';
      el('c-pay').textContent = RD.money(m);
      el('c-loan').textContent = RD.money(loan); el('c-tax').textContent = RD.money(tax); el('c-fee').textContent = RD.money(fee); el('c-total').textContent = RD.money(total);
      var tot = total || 1; el('c-b1').style.width = (m / tot * 100) + '%'; el('c-b2').style.width = ((tax + fee) / tot * 100) + '%';
      el('c-ins').hidden = dp >= 0.2;
    }
    ['input', 'change'].forEach(function (ev) { [price, down, rate, am].forEach(function (x) { x.addEventListener(ev, pmt); }); });
    pmt();
  }
})();
