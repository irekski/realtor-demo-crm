/* Larchmere Realty demo: shared behaviour. Plain JS, no dependencies. */
(function () {
  'use strict';
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var RD = (window.RD = {});
  var esc = (RD.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); });
  var nf = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });
  RD.money = function (n) { return nf.format(n || 0); };
  RD.num = function (n) { return new Intl.NumberFormat('en-CA').format(n || 0); };
  RD.statusLabel = { active: 'For sale', conditional: 'Conditional', sold: 'Sold', draft: 'Draft' };

  /* ---- listings fetch (cached per page) ---- */
  var cache;
  RD.listings = function () {
    if (!cache) cache = fetch('/api/listings', { headers: { Accept: 'application/json' } }).then(function (r) { if (!r.ok) throw new Error('bad'); return r.json(); }).then(function (d) { return d.listings; });
    return cache;
  };
  RD.img = function (p, sizes, eager, extra) {
    var u = p.url, ss = '';
    if (/-1600\.webp$/.test(u)) ss = ' srcset="' + u.replace('-1600.', '-800.') + ' 800w, ' + u + ' 1600w" sizes="' + (sizes || '100vw') + '"';
    return '<img src="' + esc(u.replace('-1600.', '-800.')) + '"' + ss + ' alt="' + esc(p.alt || '') + '" width="1600" height="1067" ' + (eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"') + (extra || '') + '>';
  };
  RD.card = function (l, opts) {
    opts = opts || {};
    var cover = l.photos[0] || { url: '/img/craftsman-1600.webp', alt: '' };
    var tags = '';
    if (l.status !== 'active') tags += '<span class="tag ' + l.status + '">' + RD.statusLabel[l.status] + '</span>';
    if (l.featured && l.status === 'active') tags += '<span class="tag feat">Featured</span>';
    return '<a class="card' + (l.status === 'sold' ? ' is-sold' : '') + '" href="/listing/' + esc(l.id) + '/" data-reveal data-d="' + (opts.d || 0) + '">' +
      '<div class="ph" data-reveal="mask">' + RD.img(cover, opts.sizes || '(min-width:68rem) 30vw, (min-width:40rem) 45vw, 100vw') + tags + '</div>' +
      '<div class="meta"><span class="where">' + esc(l.neighbourhood) + ' · ' + esc(l.city) + '</span><h3>' + esc(l.title) + '</h3><span class="price">' + RD.money(l.price) + '</span>' +
      '<ul class="facts"><li><b>' + l.beds + '</b> bd</li><li><b>' + l.baths + '</b> ba</li>' + (l.sqft ? '<li><b>' + RD.num(l.sqft) + '</b> sq ft</li>' : '') + '<li>' + esc(l.type) + '</li></ul></div></a>';
  };

  /* ---- header ---- */
  var hdr = document.querySelector('.hdr'), burger = document.querySelector('.burger'), nav = document.querySelector('.nav');
  if (burger && nav) {
    burger.addEventListener('click', function () { var o = nav.classList.toggle('open'); burger.setAttribute('aria-expanded', o); burger.textContent = o ? 'Close' : 'Menu'; });
    nav.addEventListener('click', function (e) { if (e.target.tagName === 'A') { nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); burger.textContent = 'Menu'; } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { burger.click(); burger.focus(); } });
  }
  var bar = document.querySelector('.progress i'), ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.scrollY, max = document.documentElement.scrollHeight - innerHeight;
    if (hdr) hdr.classList.toggle('stuck', y > 8);
    if (bar && !RM) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(y / max, 1) : 0) + ')';
    if (!RM) for (var i = 0; i < par.length; i++) { var r = par[i].parentNode.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) par[i].style.transform = 'translate3d(0,' + (r.top * -0.07).toFixed(1) + 'px,0) scale(1.1)'; }
  }
  var par = [].slice.call(document.querySelectorAll('[data-parallax]'));
  addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* ---- hero word split ---- */
  [].forEach.call(document.querySelectorAll('[data-split]'), function (el) {
    var i = 0;
    (function walk(node) {
      [].slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var frag = document.createDocumentFragment();
          c.nodeValue.split(/(\s+)/).forEach(function (t) {
            if (!t) return;
            if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(' ')); return; }
            var w = document.createElement('span'), s = document.createElement('span'); w.className = 'w'; s.textContent = t; s.style.setProperty('--i', i++); w.appendChild(s); frag.appendChild(w);
          });
          node.replaceChild(frag, c);
        } else if (c.nodeType === 1) walk(c);
      });
    })(el);
  });
  requestAnimationFrame(function () { requestAnimationFrame(function () { document.documentElement.classList.add('ready'); }); });

  /* ---- reveal on scroll ---- */
  var io = 'IntersectionObserver' in window && !RM ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }) : null;
  RD.observe = function (root) {
    [].forEach.call((root || document).querySelectorAll('[data-reveal]:not(.in)'), function (el) {
      if (el.dataset.d) el.style.setProperty('--d', el.dataset.d);
      if (io) io.observe(el); else el.classList.add('in');
    });
    [].forEach.call((root || document).querySelectorAll('[data-count]:not(.counted)'), count);
  };
  var cio = 'IntersectionObserver' in window && !RM ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return; cio.unobserve(e.target);
      var el = e.target, to = +el.dataset.count, t0 = performance.now(), suf = el.dataset.suffix || '';
      (function step(t) { var p = Math.min((t - t0) / 1400, 1), v = Math.round(to * (1 - Math.pow(1 - p, 3))); el.textContent = v + suf; if (p < 1) requestAnimationFrame(step); })(t0);
    });
  }, { threshold: 0.6 }) : null;
  function count(el) { el.classList.add('counted'); el.textContent = el.dataset.count + (el.dataset.suffix || ''); if (cio) { el.textContent = '0' + (el.dataset.suffix || ''); cio.observe(el); } }
  RD.observe();

  /* ---- lead forms (demo: stored in the demo inbox, never emailed) ---- */
  [].forEach.call(document.querySelectorAll('form[data-lead]'), function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = form.querySelector('button[type=submit]'), msg = form.querySelector('.form-msg'), data = {};
      new FormData(form).forEach(function (v, k) { data[k] = v; });
      data.type = form.dataset.lead;
      msg.innerHTML = ''; btn.disabled = true; var label = btn.textContent; btn.textContent = 'Sending…';
      fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (r) {
          if (!r.ok) throw new Error(r.j.error || 'Something went wrong.');
          var first = esc(String(data.name || '').split(' ')[0] || 'there');
          var wrap = document.createElement('div'); wrap.className = 'form-ok'; wrap.setAttribute('tabindex', '-1');
          wrap.innerHTML = '<b>Thank you, ' + first + '.</b>' + (form.dataset.ok || 'Your note is in.') + ' <br><span class="demo-note">This is a demo site: nothing was emailed. Your message went to the demo inbox in the agent\'s admin area.</span>';
          form.replaceWith(wrap); wrap.focus();
        })
        .catch(function (err) { msg.innerHTML = '<div class="form-err" role="alert">' + esc(err.message) + '</div>'; btn.disabled = false; btn.textContent = label; });
    });
  });

  /* ---- hero/search selects fill from live listings ---- */
  RD.fillNeighbourhoods = function (sel, selected) {
    return RD.listings().then(function (ls) {
      var names = {}; ls.forEach(function (l) { names[l.neighbourhood] = 1; });
      Object.keys(names).sort().forEach(function (n) { var o = document.createElement('option'); o.value = n; o.textContent = n; if (n === selected) o.selected = true; sel.appendChild(o); });
    }).catch(function () {});
  };
  RD.ok = true; window.RD_OK = true;
})();
