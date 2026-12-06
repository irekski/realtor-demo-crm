/* Agent admin (demo). Talks to /api/admin/*; session is an HttpOnly cookie. DOM is built with h() so entered text can never become markup. */
(function () {
  'use strict';
  var app = document.getElementById('app');
  var money = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });
  var STATUS = [['active', 'For sale'], ['conditional', 'Conditional'], ['sold', 'Sold'], ['draft', 'Draft (hidden)']];
  var TYPES = ['House', 'Condo', 'Townhome', 'Cottage', 'Duplex', 'Land'];
  var state = { view: 'listings', stats: null, leadFilter: 'all' };

  function h(tag, attrs) {
    var el = document.createElement(tag);
    for (var k in (attrs || {})) {
      var v = attrs[k]; if (v == null || v === false) continue;
      if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v; else if (k === 'checked') el.checked = !!v; else el.setAttribute(k, v === true ? '' : v);
    }
    for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c == null) continue; (function add(x) { if (x == null || x === false) return; if (Array.isArray(x)) return x.forEach(add); el.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); })(c); }
    return el;
  }
  function api(path, opts) {
    opts = opts || {}; var headers = opts.headers || {};
    if (opts.method && opts.method !== 'GET') headers['X-Requested-With'] = 'rd';
    if (opts.json) { headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(opts.json); }
    return fetch('/api/admin' + path, { method: opts.method || 'GET', headers: headers, body: opts.body, credentials: 'same-origin' }).then(function (r) {
      if (r.status === 401 && path !== '/login') { showLogin(); throw new Error('Please sign in.'); }
      return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Something went wrong.'); return j; });
    });
  }
  function toast(msg, err) { var t = h('div', { class: 'toast' + (err ? ' err' : ''), role: 'status', text: msg }); document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3200); }
  function slugify(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70); }
  function fmtDate(s) { try { return new Date(s).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return s; } }

  /* ---------- login ---------- */
  function showLogin(msg) {
    var err = h('div', { class: 'form-err', role: 'alert', hidden: true });
    var pw = h('input', { id: 'pw', type: 'password', autocomplete: 'current-password', required: true });
    var btn = h('button', { class: 'btn clay', type: 'submit', text: 'Sign in' });
    var form = h('form', { onsubmit: function (e) {
      e.preventDefault(); btn.disabled = true; err.hidden = true;
      api('/login', { method: 'POST', json: { password: pw.value } }).then(function () { start(); }).catch(function (x) { err.textContent = x.message; err.hidden = false; btn.disabled = false; pw.select(); });
    } }, err, h('div', { class: 'field' }, h('label', { for: 'pw', text: 'Password' }), pw), btn);
    app.replaceChildren(h('main', { class: 'a-login' }, h('div', { class: 'panel' },
      h('div', { class: 'eyebrow', text: 'Larchmere Realty · agent area' }), h('h1', { text: 'Sign in' }),
      h('p', { text: msg || 'Manage listings, photos and enquiries. Demo only: use the ADMIN_PASSWORD you configured.' }), form,
      h('p', { class: 'demo-note' }, h('a', { href: '/', text: '← Back to the site' })))));
    pw.focus();
  }

  /* ---------- shell ---------- */
  function shell(content) {
    var s = state.stats || {};
    function nb(id, label, pill) { return h('button', { type: 'button', 'aria-current': state.view === id || (id === 'listings' && state.view === 'edit') ? 'page' : null, onclick: function () { state.view = id; render(); } }, label, pill ? h('span', { class: 'pill', text: String(pill) }) : null); }
    app.replaceChildren(h('div', { class: 'a-shell' },
      h('aside', { class: 'a-side' },
        h('a', { class: 'brand', href: '/admin/' }, h('span', { text: 'Larchmere' }), h('small', { text: 'Agent admin · demo' })),
        h('nav', { 'aria-label': 'Admin' }, nb('listings', 'Listings', s.listings), nb('leads', 'Enquiries', s.newLeads), h('a', { href: '/', target: '_blank', rel: 'noopener', text: 'View site ↗' }),
          h('button', { type: 'button', onclick: function () { api('/logout', { method: 'POST' }).finally(showLogin); }, text: 'Sign out' })),
        h('p', { class: 'foot', text: 'Demo data. Reset any time from the Listings page.' })),
      h('main', { class: 'a-main', id: 'main' }, content)));
  }
  function render() {
    api('/me').then(function (r) { state.stats = r.stats; })
      .then(function () { return state.view === 'leads' ? viewLeads() : state.view === 'edit' ? viewEdit(state.editId) : viewListings(); })
      .catch(function (e) { if (e.message !== 'Please sign in.') toast(e.message, true); });
  }

  /* ---------- listings table ---------- */
  function viewListings() {
    return api('/listings').then(function (d) {
      var rows = d.listings.map(function (l) {
        var st = h('select', { 'aria-label': 'Status for ' + l.title, onchange: function () { api('/listings/' + l.id, { method: 'PATCH', json: { status: st.value } }).then(function () { toast('Status updated'); }).catch(function (e) { toast(e.message, true); }); } },
          STATUS.map(function (s) { return h('option', { value: s[0], selected: s[0] === l.status, text: s[1] }); }));
        var ft = h('input', { type: 'checkbox', 'aria-label': 'Featured: ' + l.title, checked: l.featured, onchange: function () { api('/listings/' + l.id, { method: 'PATCH', json: { featured: ft.checked } }).then(function () { toast(ft.checked ? 'Marked featured' : 'Removed from featured'); }).catch(function (e) { toast(e.message, true); }); } });
        return h('tr', null,
          h('td', null, l.photos[0] ? h('img', { src: l.photos[0].url.replace('-1600.', '-800.'), alt: '', width: 80, height: 54, loading: 'lazy' }) : null),
          h('td', null, h('div', { class: 't', text: l.title }), h('div', { class: 's', text: l.neighbourhood + ', ' + l.city + ' · ' + l.beds + ' bd · ' + l.baths + ' ba' })),
          h('td', { 'data-l': 'Price', text: money.format(l.price) }), h('td', { 'data-l': 'Status' }, st), h('td', { 'data-l': 'Featured' }, ft),
          h('td', null, h('div', { class: 'a-actions' },
            h('button', { class: 'btn ghost sm', type: 'button', text: 'Edit', onclick: function () { state.view = 'edit'; state.editId = l.id; render(); } }),
            l.status === 'draft' ? null : h('a', { class: 'btn ghost sm', href: '/listing/' + l.id + '/', target: '_blank', rel: 'noopener', text: 'View' }),
            h('button', { class: 'btn danger sm', type: 'button', text: 'Delete', onclick: function () { if (confirm('Delete “' + l.title + '” and its uploaded photos? This cannot be undone.')) api('/listings/' + l.id, { method: 'DELETE' }).then(function () { toast('Deleted'); render(); }).catch(function (e) { toast(e.message, true); }); } }))));
      });
      shell([
        h('div', { class: 'a-top' }, h('h1', { text: 'Listings' }), h('div', { class: 'a-actions' },
          h('button', { class: 'btn ghost sm', type: 'button', text: 'Reset demo data', onclick: function () { if (confirm('Restore the original 9 sample listings and clear uploaded photos and enquiries?')) api('/reset', { method: 'POST' }).then(function () { toast('Demo data restored'); render(); }); } }),
          h('button', { class: 'btn clay', type: 'button', text: 'Add a listing', onclick: function () { state.view = 'edit'; state.editId = null; render(); } }))),
        h('p', { class: 'a-note', text: 'Changes show on the public site straight away. “Draft” hides a listing from visitors. Featured homes appear on the home page.' }),
        h('table', { class: 'a-table' }, h('thead', null, h('tr', null, ['Photo', 'Home', 'Price', 'Status', 'Featured', ''].map(function (t) { return h('th', { scope: 'col', text: t }); }))), h('tbody', null, rows)),
      ]);
    });
  }

  /* ---------- editor ---------- */
  function resizeToBlob(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var max = 1600, s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(function (b) { if (b && b.type === 'image/webp') return resolve(b); c.toBlob(function (j) { j ? resolve(j) : reject(new Error('Could not read that image.')); }, 'image/jpeg', 0.82); }, 'image/webp', 0.8);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Could not read ' + file.name + '.')); };
      img.src = url;
    });
  }
  function viewEdit(id) {
    var load = id ? api('/listings').then(function (d) { return d.listings.filter(function (x) { return x.id === id; })[0]; }) : Promise.resolve(null);
    return load.then(function (l) {
      var isNew = !l; l = l || { status: 'draft', featured: false, type: 'House', city: 'Wrenfield', beds: 3, baths: 2, photos: [], features: [] };
      var photos = (l.photos || []).slice();
      var F = {};
      function inp(name, label, o) {
        o = o || {}; var el = o.area ? h('textarea', { id: 'f-' + name, rows: o.rows || 4, maxlength: o.max || 3000 }) : h('input', { id: 'f-' + name, type: o.type || 'text', inputmode: o.inputmode, min: o.min, step: o.step, maxlength: o.max || 120, required: o.req });
        el.value = l[name] == null ? '' : (name === 'features' ? (l.features || []).join('\n') : l[name]); F[name] = el;
        return h('div', { class: 'field' + (o.full ? ' full' : '') }, h('label', { for: 'f-' + name }, label, o.hint ? h('span', { class: 'hint', text: ' ' + o.hint }) : null), el);
      }
      function sel(name, label, opts) { var el = h('select', { id: 'f-' + name }, opts.map(function (o) { var v = [].concat(o); return h('option', { value: v[0], selected: v[0] === l[name], text: v[1] || v[0] }); })); F[name] = el; return h('div', { class: 'field' }, h('label', { for: 'f-' + name, text: label }), el); }
      var featured = h('input', { id: 'f-featured', type: 'checkbox', checked: l.featured }); F.featured = featured;
      var grid = h('div', { class: 'photos' });
      function drawPhotos() {
        grid.replaceChildren.apply(grid, photos.map(function (p, i) {
          var alt = h('input', { type: 'text', value: p.alt || '', maxlength: 160, 'aria-label': 'Describe photo ' + (i + 1), placeholder: 'Describe the photo (for screen readers)', oninput: function () { p.alt = alt.value; } });
          function mv(d) { return function () { var j = i + d; var t = photos[i]; photos[i] = photos[j]; photos[j] = t; drawPhotos(); }; }
          return h('div', { class: 'photo' }, h('img', { src: p.url.replace('-1600.', '-800.'), alt: '' }), i === 0 ? h('span', { class: 'cover', text: 'Cover photo' }) : null, alt,
            h('div', { class: 'row' }, h('button', { type: 'button', text: '← Earlier', disabled: i === 0, onclick: mv(-1) }), h('button', { type: 'button', text: 'Later →', disabled: i === photos.length - 1, onclick: mv(1) }),
              i ? h('button', { type: 'button', text: 'Make cover', onclick: function () { photos.unshift(photos.splice(i, 1)[0]); drawPhotos(); } }) : null,
              h('button', { type: 'button', text: 'Remove', onclick: function () { photos.splice(i, 1); drawPhotos(); } })));
        }));
        if (!photos.length) grid.appendChild(h('p', { class: 'hint', text: 'No photos yet. Add some below; the first is the cover.' }));
      }
      drawPhotos();
      var up = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true, id: 'f-up', onchange: function () {
        var files = [].slice.call(up.files); up.disabled = true; var msg = h('p', { class: 'hint', role: 'status', text: 'Resizing and uploading…' }); drop.appendChild(msg);
        files.reduce(function (p, f) { return p.then(function () { return resizeToBlob(f).then(function (b) { return api('/media', { method: 'POST', body: b, headers: { 'Content-Type': b.type } }); }).then(function (r) { photos.push({ url: r.url, alt: '' }); drawPhotos(); }); }); }, Promise.resolve())
          .catch(function (e) { toast(e.message, true); }).finally(function () { up.disabled = false; up.value = ''; msg.remove(); });
      } });
      var drop = h('div', { class: 'drop' }, h('label', { for: 'f-up', text: 'Add photos (JPEG, PNG or WebP). They are resized to 1600 px and converted for speed. ' }), up);
      var saveBtn = h('button', { class: 'btn clay', type: 'submit', text: isNew ? 'Create listing' : 'Save changes' });
      var form = h('form', { class: 'a-form', onsubmit: function (e) {
        e.preventDefault(); saveBtn.disabled = true;
        var body = { photos: photos, featured: featured.checked };
        Object.keys(F).forEach(function (k) { if (k !== 'featured') body[k] = F[k].value; });
        body.features = String(F.features.value).split('\n');
        if (isNew) body.id = slugify(F.slug.value || (body.street + ' ' + body.neighbourhood));
        api(isNew ? '/listings' : '/listings/' + l.id, { method: isNew ? 'POST' : 'PUT', json: body })
          .then(function () { toast('Saved'); state.view = 'listings'; render(); }).catch(function (x) { toast(x.message, true); saveBtn.disabled = false; });
      } },
        h('div', { class: 'a-card' }, h('h2', { text: 'The basics' }), h('div', { class: 'a-grid' },
          inp('title', 'Headline', { req: true, full: true, max: 90 }), inp('tagline', 'One-line summary', { full: true, max: 140 }),
          inp('street', 'Street or building', { req: true }), inp('neighbourhood', 'Neighbourhood', { req: true }),
          sel('city', 'City', ['Wrenfield', 'Other']), sel('type', 'Type', TYPES), isNew ? (F.slug = h('input', { id: 'f-slug', type: 'text', maxlength: 70, placeholder: 'auto from street + neighbourhood' }), h('div', { class: 'field full' }, h('label', { for: 'f-slug' }, 'Page address ', h('span', { class: 'hint', text: '(optional; letters, numbers and dashes)' })), F.slug)) : null)),
        h('div', { class: 'a-card' }, h('h2', { text: 'Price & status' }), h('div', { class: 'a-grid' },
          inp('price', 'Price (CAD)', { type: 'number', inputmode: 'numeric', min: 0, step: 1000, req: true }), sel('status', 'Status', STATUS),
          h('div', { class: 'field' }, h('span', { class: 'lab', text: 'Featured' }), h('div', { class: 'chk-row' }, featured, h('label', { for: 'f-featured', text: 'Show on the home page' }))))),
        h('div', { class: 'a-card' }, h('h2', { text: 'Details' }), h('div', { class: 'a-grid c3' },
          inp('beds', 'Bedrooms', { type: 'number', min: 0, inputmode: 'numeric' }), inp('baths', 'Bathrooms', { type: 'number', min: 0, inputmode: 'numeric' }), inp('sqft', 'Interior sq ft', { type: 'number', min: 0, inputmode: 'numeric' }),
          inp('year', 'Year built', { type: 'number', min: 0, inputmode: 'numeric' }), inp('lot', 'Lot size'), inp('parking', 'Parking'),
          inp('heating', 'Heating / cooling'), inp('taxes', 'Property tax / year', { type: 'number', min: 0, inputmode: 'numeric' }), inp('condoFee', 'Condo fee / month', { type: 'number', min: 0, inputmode: 'numeric' }))),
        h('div', { class: 'a-card' }, h('h2', { text: 'Description' }), h('div', { class: 'a-grid' },
          inp('description', 'About this home', { area: true, rows: 7, full: true, hint: '(blank line between paragraphs)' }), inp('features', 'What’s special', { area: true, rows: 6, full: true, hint: '(one per line)' }))),
        h('div', { class: 'a-card' }, h('h2', { text: 'Photos' }), drop, grid),
        h('div', { class: 'a-save' }, saveBtn, h('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: function () { state.view = 'listings'; render(); } })));
      shell([h('div', { class: 'a-top' }, h('h1', { text: isNew ? 'New listing' : 'Edit listing' })), form]);
    });
  }

  /* ---------- leads ---------- */
  var TYPE_LABEL = { showing: 'Showing request', contact: 'Contact', evaluation: 'Home evaluation' };
  var DK = { listingTitle: 'Home', preferredDate: 'Date', preferredTime: 'Time', address: 'Address', propertyType: 'Type', beds: 'Beds', baths: 'Baths', timeline: 'Timeline', topic: 'Topic' };
  function viewLeads() {
    return api('/leads').then(function (d) {
      var all = d.leads, shown = all.filter(function (x) { return state.leadFilter === 'all' || x.type === state.leadFilter; });
      var tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': 'Filter enquiries' }, [['all', 'All'], ['showing', 'Showings'], ['evaluation', 'Evaluations'], ['contact', 'Contact']].map(function (t) {
        return h('button', { type: 'button', 'aria-pressed': String(state.leadFilter === t[0]), text: t[1] + ' (' + all.filter(function (x) { return t[0] === 'all' || x.type === t[0]; }).length + ')', onclick: function () { state.leadFilter = t[0]; viewLeads(); } });
      }));
      var list = shown.map(function (x) {
        var rows = Object.keys(DK).filter(function (k) { return x.data[k]; }).map(function (k) { return [h('dt', { text: DK[k] }), h('dd', { text: x.data[k] })]; });
        return h('article', { class: 'lead' + (x.handled ? ' done' : '') },
          h('div', { class: 'top' }, h('h3', { text: x.name }), h('span', { class: 'type ' + x.type, text: TYPE_LABEL[x.type] || x.type })),
          h('div', { class: 'hint', text: fmtDate(x.created) }),
          h('dl', null, h('dt', { text: 'Email' }), h('dd', null, h('a', { href: 'mailto:' + x.email, text: x.email })), x.phone ? [h('dt', { text: 'Phone' }), h('dd', { text: x.phone })] : null, rows),
          x.message ? h('blockquote', { text: x.message }) : null,
          h('div', { class: 'a-actions' },
            h('button', { class: 'btn ghost sm', type: 'button', text: x.handled ? 'Mark as new' : 'Mark as handled', onclick: function () { api('/leads/' + x.id, { method: 'PATCH', json: { handled: !x.handled } }).then(function () { render(); }); } }),
            h('button', { class: 'btn danger sm', type: 'button', text: 'Delete', onclick: function () { if (confirm('Delete this enquiry?')) api('/leads/' + x.id, { method: 'DELETE' }).then(function () { render(); }); } })));
      });
      shell([h('div', { class: 'a-top' }, h('h1', { text: 'Enquiries' })),
        h('p', { class: 'a-note', text: 'Everything sent through the site’s forms lands here. In this demo nothing is emailed; a live version could also notify you by email or text.' }), tabs,
        list.length ? list : h('p', { class: 'a-note', text: 'No enquiries yet. Try the showing request on a listing page, or the evaluation form on the Selling page.' })]);
    });
  }

  function start() { api('/me').then(function (r) { state.stats = r.stats; render(); }).catch(function () { showLogin(); }); }
  start();
})();
