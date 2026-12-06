import { Store } from './store.js';
export { Store };

const enc = new TextEncoder();
const SEC = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
};
const withSec = (res, extra = {}) => { const h = new Headers(res.headers); for (const [k, v] of Object.entries({ ...SEC, ...extra })) h.set(k, v); return new Response(res.body, { status: res.status, headers: h }); };
const json = (data, status = 200, extra = {}) => withSec(new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }), extra);
const bad = (msg, status = 400) => json({ error: msg }, status);

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function sha(s) { return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))); }
async function safeEq(a, b) { const x = await sha(a), y = await sha(b); let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0; }
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}
async function makeSession(env) { const exp = Date.now() + 12 * 3600e3; return `${exp}.${await hmac('session:' + env.ADMIN_PASSWORD, String(exp))}`; }
async function isAuthed(req, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const m = /(?:^|;\s*)rd_session=([0-9]+)\.([a-f0-9]+)/.exec(req.headers.get('Cookie') || '');
  if (!m || Number(m[1]) < Date.now()) return false;
  return safeEq(m[2], await hmac('session:' + env.ADMIN_PASSWORD, m[1]));
}
const cookie = (v, maxAge) => `rd_session=${v}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;

const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n);
const slugify = (s) => clean(s, 80).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);
const STATUS = ['active', 'conditional', 'sold', 'draft'];
const TYPES = ['House', 'Condo', 'Townhome', 'Cottage', 'Duplex', 'Land'];

function cleanListing(b, existing) {
  const num = (v, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.min(Math.max(Math.round(n), min), max) : 0; };
  const photos = (Array.isArray(b.photos) ? b.photos : []).slice(0, 24).map((p) => ({ url: clean(p?.url, 200), alt: clean(p?.alt, 160) }))
    .filter((p) => /^\/(img|media)\/[A-Za-z0-9._-]+$/.test(p.url));
  const l = {
    id: existing?.id || slugify(b.id || `${b.street || b.title}-${b.neighbourhood || ''}`),
    title: clean(b.title, 90), status: STATUS.includes(b.status) ? b.status : 'draft', featured: !!b.featured,
    price: num(b.price, 0, 99999999), type: TYPES.includes(b.type) ? b.type : 'House', beds: num(b.beds, 0, 20), baths: num(b.baths, 0, 20),
    sqft: num(b.sqft, 0, 99999), lot: clean(b.lot, 40), year: num(b.year, 0, 2100), neighbourhood: clean(b.neighbourhood, 60), city: clean(b.city, 40) || 'Wrenfield', street: clean(b.street, 90),
    tagline: clean(b.tagline, 140), description: clean(b.description, 3000),
    features: (Array.isArray(b.features) ? b.features : String(b.features || '').split('\n')).map((x) => clean(x, 80)).filter(Boolean).slice(0, 14),
    taxes: num(b.taxes, 0, 9999999), condoFee: num(b.condoFee, 0, 99999), parking: clean(b.parking, 80), heating: clean(b.heating, 80),
    listedAt: existing?.listedAt || new Date().toISOString(), photos,
  };
  if (existing?.soldAt) l.soldAt = existing.soldAt;
  return l;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname;
    const store = env.STORE.get(env.STORE.idFromName('main'));
    const ip = req.headers.get('CF-Connecting-IP') || 'x';
    try {
      // ---------- public API ----------
      if (p === '/api/listings' && req.method === 'GET') return json({ listings: await store.listListings(true) });
      let m;
      if ((m = /^\/api\/listings\/([a-z0-9-]+)$/.exec(p)) && req.method === 'GET') {
        const l = await store.getListing(m[1], true); return l ? json({ listing: l }) : bad('Not found', 404);
      }
      if (p === '/api/leads' && req.method === 'POST') return handleLead(req, store, ip);
      if ((m = /^\/media\/([a-f0-9]{16,})$/.exec(p)) && req.method === 'GET') {
        const r = await store.getMedia(m[1]);
        if (!r) return withSec(new Response('Not found', { status: 404 }));
        return withSec(new Response(r.data, { headers: { 'Content-Type': r.mime, 'Cache-Control': 'public, max-age=31536000, immutable' } }));
      }
      // ---------- admin API ----------
      if (p === '/api/admin/login' && req.method === 'POST') {
        if (!env.ADMIN_PASSWORD) return bad('Admin is not configured.', 503);
        if (!(await store.hit('login:' + ip, 8, 900))) return bad('Too many attempts. Try again in 15 minutes.', 429);
        let b; try { b = await req.json(); } catch { return bad('Bad request'); }
        if (!(await safeEq(String(b.password || ''), env.ADMIN_PASSWORD))) return bad('That password is not right.', 401);
        return json({ ok: true }, 200, { 'Set-Cookie': cookie(await makeSession(env), 43200) });
      }
      if (p.startsWith('/api/admin/')) {
        if (p === '/api/admin/logout') return json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
        if (!(await isAuthed(req, env))) return bad('Please sign in.', 401);
        if (req.method !== 'GET') {
          const o = req.headers.get('Origin'); if (o && o !== url.origin) return bad('Bad origin', 403);
          if (req.headers.get('X-Requested-With') !== 'rd') return bad('Bad request', 403);
        }
        if (p === '/api/admin/me') return json({ ok: true, stats: await store.stats() });
        if (p === '/api/admin/listings' && req.method === 'GET') return json({ listings: await store.listListings(false) });
        if (p === '/api/admin/listings' && req.method === 'POST') {
          const b = await req.json().catch(() => null); if (!b) return bad('Bad request');
          const l = cleanListing(b); if (!l.id || !l.title) return bad('A title and street or neighbourhood are needed.');
          const r = await store.saveListing(l, true); return r.error ? bad(r.error, 409) : json(r);
        }
        if ((m = /^\/api\/admin\/listings\/([a-z0-9-]+)$/.exec(p))) {
          if (req.method === 'PUT') {
            const ex = await store.getListing(m[1]); if (!ex) return bad('Not found', 404);
            const b = await req.json().catch(() => null); if (!b) return bad('Bad request');
            const l = cleanListing(b, ex); if (!l.title) return bad('A title is needed.');
            return json(await store.saveListing(l, false));
          }
          if (req.method === 'PATCH') {
            const b = await req.json().catch(() => null); if (!b) return bad('Bad request');
            const patch = {};
            if ('status' in b && STATUS.includes(b.status)) patch.status = b.status;
            if ('featured' in b) patch.featured = !!b.featured;
            const r = await store.patchListing(m[1], patch); return r.error ? bad(r.error, 404) : json(r);
          }
          if (req.method === 'DELETE') return (await store.deleteListing(m[1])) ? json({ ok: true }) : bad('Not found', 404);
        }
        if (p === '/api/admin/media' && req.method === 'POST') {
          const mime = (req.headers.get('Content-Type') || '').split(';')[0];
          if (!['image/webp', 'image/jpeg', 'image/png'].includes(mime)) return bad('Photos must be JPEG, PNG or WebP.');
          const buf = await req.arrayBuffer();
          if (buf.byteLength < 100 || buf.byteLength > 1_800_000) return bad('That photo is too large after resizing (max 1.8 MB).');
          const id = hex(crypto.getRandomValues(new Uint8Array(10)));
          await store.saveMedia(id, mime, buf);
          return json({ url: `/media/${id}` });
        }
        if (p === '/api/admin/leads' && req.method === 'GET') return json({ leads: await store.listLeads() });
        if ((m = /^\/api\/admin\/leads\/(\d+)$/.exec(p))) {
          if (req.method === 'PATCH') { const b = await req.json().catch(() => ({})); await store.setLeadHandled(Number(m[1]), !!b.handled); return json({ ok: true }); }
          if (req.method === 'DELETE') { await store.deleteLead(Number(m[1])); return json({ ok: true }); }
        }
        if (p === '/api/admin/reset' && req.method === 'POST') { await store.reset(); return json({ ok: true }); }
        return bad('Not found', 404);
      }
      if (p.startsWith('/api/')) return bad('Not found', 404);
      // ---------- listing page: same HTML, per-listing meta + JSON-LD injected ----------
      if ((m = /^\/listing\/([a-z0-9-]+)\/?$/.exec(p))) {
        const l = await store.getListing(m[1], true);
        const asset = await env.ASSETS.fetch(new Request(new URL('/listing/', url), { headers: req.headers }));
        if (!l) return withSec(new Response((await asset.text()), { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }));
        return withSec(listingHtml(asset, l, url.origin), { 'Cache-Control': 'no-store' });
      }
      return withSec(await env.ASSETS.fetch(req));
    } catch (e) {
      return bad('Something went wrong.', 500);
    }
  },
};

async function handleLead(req, store, ip) {
  if (!(await store.hit('lead:' + ip, 6, 600))) return bad('A lot of requests from this connection. Please try again in a few minutes.', 429);
  const ct = req.headers.get('Content-Type') || '';
  if (!ct.includes('application/json')) return bad('Bad request');
  const raw = await req.text(); if (raw.length > 8000) return bad('Message too long');
  let b; try { b = JSON.parse(raw); } catch { return bad('Bad request'); }
  if (b.website) return json({ ok: true }); // honeypot: pretend success
  const type = ['showing', 'contact', 'evaluation'].includes(b.type) ? b.type : 'contact';
  const name = clean(b.name, 80), email = clean(b.email, 120), phone = clean(b.phone, 40);
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return bad('Please add your name and a valid email.');
  const extra = {};
  for (const k of ['listing', 'listingTitle', 'preferredDate', 'preferredTime', 'address', 'propertyType', 'beds', 'baths', 'timeline', 'reason', 'topic']) if (b[k] != null) extra[k] = clean(b[k], 160);
  await store.addLead(type, { name, email, phone, message: clean(b.message, 2000), ...extra });
  return json({ ok: true });
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function listingHtml(asset, l, origin) {
  const price = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }).format(l.price);
  const title = `${l.title}, ${l.neighbourhood} | Larchmere Realty (demo)`;
  const desc = `${l.beds} bed, ${l.baths} bath ${l.type.toLowerCase()} in ${l.neighbourhood}, ${l.city}. ${price}. ${l.tagline || ''}`.slice(0, 200);
  const img = l.photos[0] ? origin + l.photos[0].url : '';
  const ld = {
    '@context': 'https://schema.org', '@type': 'RealEstateListing', name: l.title, description: l.description.slice(0, 500), url: `${origin}/listing/${l.id}/`,
    datePosted: l.listedAt, image: l.photos.map((p) => origin + p.url),
    offers: { '@type': 'Offer', price: l.price, priceCurrency: 'CAD', availability: l.status === 'sold' ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock' },
    about: { '@type': 'Residence', numberOfBedrooms: l.beds, numberOfBathroomsTotal: l.baths, floorSize: { '@type': 'QuantitativeValue', value: l.sqft, unitCode: 'FTK' }, address: { '@type': 'PostalAddress', addressLocality: l.neighbourhood, addressRegion: 'ZZ', addressCountry: 'CA' } },
  };
  return new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(title); } })
    .on('meta[name="description"]', { element(e) { e.setAttribute('content', desc); } })
    .on('meta[property="og:title"]', { element(e) { e.setAttribute('content', title); } })
    .on('meta[property="og:description"]', { element(e) { e.setAttribute('content', desc); } })
    .on('meta[property="og:image"]', { element(e) { if (img) e.setAttribute('content', img); } })
    .on('link[rel="canonical"]', { element(e) { e.setAttribute('href', `${origin}/listing/${l.id}/`); } })
    .on('head', { element(e) { e.append(`<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`, { html: true }); } })
    .on('body', { element(e) { e.setAttribute('data-listing', l.id); } })
    .transform(asset);
}
