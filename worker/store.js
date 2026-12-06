import { DurableObject } from 'cloudflare:workers';
import { SEED } from './seed.js';

const LEAD_CAP = 300;
const j = (v) => JSON.stringify(v);

// One Durable Object with SQLite holds everything for the demo: listings, uploaded photos, leads.
// (For a production client the same three tables map directly onto D1 + R2.)
export class Store extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    ctx.blockConcurrencyWhile(async () => {
      this.sql.exec(`CREATE TABLE IF NOT EXISTS listings(id TEXT PRIMARY KEY, data TEXT NOT NULL, status TEXT, featured INTEGER, price INTEGER, created TEXT, updated TEXT);
        CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL, created TEXT);
        CREATE TABLE IF NOT EXISTS leads(id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, name TEXT, email TEXT, phone TEXT, message TEXT, data TEXT, created TEXT, handled INTEGER DEFAULT 0);
        CREATE TABLE IF NOT EXISTS hits(k TEXT, t INTEGER);
        CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);`);
      if (!this.sql.exec(`SELECT 1 FROM meta WHERE k='seeded'`).toArray().length) this._seed();
    });
  }
  _seed() {
    this.sql.exec('DELETE FROM listings');
    const now = new Date().toISOString();
    for (const l of SEED) {
      const row = { ...l, updatedAt: now };
      this.sql.exec('INSERT INTO listings VALUES(?,?,?,?,?,?,?)', l.id, j(row), l.status, l.featured ? 1 : 0, l.price, l.listedAt, now);
    }
    this.sql.exec(`INSERT OR REPLACE INTO meta VALUES('seeded',?)`, now);
  }
  listListings(publicOnly) {
    const rows = this.sql.exec(`SELECT data FROM listings ${publicOnly ? "WHERE status != 'draft'" : ''} ORDER BY created DESC`).toArray();
    return rows.map((r) => JSON.parse(r.data));
  }
  getListing(id, publicOnly) {
    const r = this.sql.exec('SELECT data FROM listings WHERE id=?', id).toArray()[0];
    if (!r) return null;
    const l = JSON.parse(r.data);
    return publicOnly && l.status === 'draft' ? null : l;
  }
  _mediaIds(l) { return (l?.photos || []).map((p) => /^\/media\/([a-f0-9]{16,})$/.exec(p.url)?.[1]).filter(Boolean); }
  saveListing(l, isNew) {
    const old = this.getListing(l.id);
    if (isNew && old) return { error: 'A listing with that address-slug already exists.' };
    if (!isNew && !old) return { error: 'Not found' };
    const now = new Date().toISOString();
    const row = { ...l, updatedAt: now };
    if (row.status === 'sold' && !row.soldAt) row.soldAt = now;
    if (row.status !== 'sold') delete row.soldAt;
    this.sql.exec('INSERT OR REPLACE INTO listings VALUES(?,?,?,?,?,?,?)', row.id, j(row), row.status, row.featured ? 1 : 0, row.price, old ? old.listedAt : row.listedAt || now, now);
    const keep = new Set(this._mediaIds(row));
    for (const id of this._mediaIds(old)) if (!keep.has(id)) this.sql.exec('DELETE FROM media WHERE id=?', id);
    return { listing: row };
  }
  patchListing(id, patch) {
    const l = this.getListing(id);
    if (!l) return { error: 'Not found' };
    return this.saveListing({ ...l, ...patch, id }, false);
  }
  deleteListing(id) {
    const old = this.getListing(id);
    if (!old) return false;
    this.sql.exec('DELETE FROM listings WHERE id=?', id);
    for (const m of this._mediaIds(old)) this.sql.exec('DELETE FROM media WHERE id=?', m);
    return true;
  }
  saveMedia(id, mime, bytes) {
    this.sql.exec('INSERT INTO media VALUES(?,?,?,?)', id, mime, bytes, new Date().toISOString());
    return id;
  }
  getMedia(id) {
    const r = this.sql.exec('SELECT mime, data FROM media WHERE id=?', id).toArray()[0];
    return r ? { mime: r.mime, data: r.data } : null;
  }
  addLead(type, f) {
    const { name = '', email = '', phone = '', message = '', ...rest } = f;
    this.sql.exec('INSERT INTO leads(type,name,email,phone,message,data,created) VALUES(?,?,?,?,?,?,?)', type, name, email, phone, message, j(rest), new Date().toISOString());
    this.sql.exec(`DELETE FROM leads WHERE id NOT IN (SELECT id FROM leads ORDER BY id DESC LIMIT ${LEAD_CAP})`);
    return true;
  }
  listLeads() {
    return this.sql.exec('SELECT * FROM leads ORDER BY id DESC').toArray().map((r) => ({ ...r, data: JSON.parse(r.data || '{}'), handled: !!r.handled }));
  }
  setLeadHandled(id, v) { this.sql.exec('UPDATE leads SET handled=? WHERE id=?', v ? 1 : 0, id); return true; }
  deleteLead(id) { this.sql.exec('DELETE FROM leads WHERE id=?', id); return true; }
  // Fixed-window limiter by key: returns true if allowed.
  hit(key, limit, windowSec) {
    const now = Math.floor(Date.now() / 1000);
    this.sql.exec('DELETE FROM hits WHERE t < ?', now - 3600);
    const n = this.sql.exec('SELECT COUNT(*) c FROM hits WHERE k=? AND t>=?', key, now - windowSec).toArray()[0].c;
    if (n >= limit) return false;
    this.sql.exec('INSERT INTO hits VALUES(?,?)', key, now);
    return true;
  }
  stats() {
    const c = (q) => this.sql.exec(q).toArray()[0].c;
    return { listings: c('SELECT COUNT(*) c FROM listings'), leads: c('SELECT COUNT(*) c FROM leads'), newLeads: c('SELECT COUNT(*) c FROM leads WHERE handled=0'), photos: c('SELECT COUNT(*) c FROM media') };
  }
  reset() {
    this.sql.exec('DELETE FROM media; DELETE FROM leads; DELETE FROM hits;');
    this._seed();
    return true;
  }
}
