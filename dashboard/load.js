/* Everything that takes long to load, without holding up the page: whose turn it is, unpacking large files, and thumbnails with where they are kept.
   It knows no kinds of file. media.js says how a kind is drawn. */
glop.extend((add, glop) => {
'use strict';
/* All limits on what is kept. `browser` is for the thumbnails of every project together, since pages opened from disk share one store, and `days` is how long one stays there unused. `page` is for unpacked files while this page is open, and `shown` for pictures you have seen on it, so they are back at once. */
const LIMITS = { browser: 200 << 20, days: 30, page: 96 << 20, shown: 64 << 20 };
const DRAWN = 1;  // Raise this when thumbnails are drawn differently, so those kept from before are made again.

/* ---------- whose turn it is ---------- */

/* Large things load one at a time: the file you opened first, then what is on screen, then what is nearest to it. `far` says how far away it is, and `signal` takes it out of the line when you leave before its turn. One that can't say how far fails at its own turn, which is then next, so it never holds up the others. */
const line = []; let busy = 0, opening = 0;
const idle = () => new Promise(done => window.requestIdleCallback ? requestIdleCallback(done, { timeout: 500 }) : setTimeout(done, 30));
const away = job => { try { return job.far(); } catch (e) { job.work = () => { throw e; }; return -1; } };
const next = async () => {
  const first = line.filter(j => j.first), all = first.length ? first : line;
  if (!all.length || (first.length ? opening : busy)) return;
  const job = all.map(j => [away(j), j]).reduce((a, b) => b[0] < a[0] ? b : a)[1];
  line.splice(line.indexOf(job), 1); busy++; opening += job.first;
  try { if (!job.first) await idle(); job.signal?.throwIfAborted(); job.done(await job.work()); } catch (e) { job.fail(e); }
  busy--; opening -= job.first; next();
};
glop.queue = ({ far, first = false, signal }, work) => new Promise((done, fail) => {
  signal?.throwIfAborted();
  const job = { far, first, signal, work, done, fail }; line.push(job); queueMicrotask(next);
  signal?.addEventListener('abort', () => { const at = line.indexOf(job); if (at >= 0) { line.splice(at, 1); fail(signal.reason); } }, { once: true });
});
/* How many pixels something is from what is on screen. */
glop.far = node => { const r = node.getBoundingClientRect(); return Math.max(0, -r.bottom, r.top - innerHeight, -r.right, r.left - innerWidth); };
/* Tells `run` whether something is on screen or near it, now and at every change. The returned function stops that. */
const watching = new WeakMap(), eye = new IntersectionObserver(rows => { for (const r of rows) watching.get(r.target)?.(r.isIntersecting); }, { scrollMargin: '200px' });
glop.near = (node, run) => { watching.set(node, run); eye.observe(node); return () => { eye.unobserve(node); watching.delete(node); }; };

/* ---------- off the page's own thread ---------- */

/* Runs whole functions, by their name, in a thread of their own, and `run` hears what is sent there. None of them can use anything from here. An app that shows this page in a preview can refuse that, and then there is null. A thread first says that it has started. Its script's address is given back then, and nobody else hears of it. */
const start = (parts, run) => {
  const url = URL.createObjectURL(new Blob([...Object.entries(parts).map(([name, f]) => `const ${name} = ${f};\n`), `onmessage = ${run}; postMessage(null);`], { type: 'text/javascript' })), thread = new Worker(url);
  thread.addEventListener('message', e => { e.stopImmediatePropagation(); URL.revokeObjectURL(url); }, { once: true });
  return thread;
};
let possible;
glop.aside = async (parts, run) => {
  possible ??= new Promise(done => { try { const w = start({}, () => { postMessage(1); }), end = ok => { w.terminate(); done(ok); }; w.onmessage = () => end(true); w.onerror = () => end(false); w.postMessage(0); } catch { done(false); } });
  return await possible ? start(parts, run) : null;
};

/* ---------- files that are packed as text in scripts ---------- */

/* Takes the text piece by piece and unpacks it. `told` hears how much of it is done, from 0 to 1. */
function unpacker(total, told) {
  const out = new Uint8Array(total), pipe = new DecompressionStream('gzip'), into = pipe.writable.getWriter(), from = pipe.readable.getReader();
  const all = (async () => { for (let at = 0; ;) { const { done, value } = await from.read(); if (done) return out.buffer; out.set(value, at); at += value.length; told?.(at / total); } })();
  all.catch(() => {});
  const add = text => { into.write(Uint8Array.fromBase64 ? Uint8Array.fromBase64(text) : Uint8Array.from(atob(text), c => c.charCodeAt(0))).catch(() => {}); };
  return { add, end() { into.close().catch(() => {}); return all; } };
}
glop.unpacker = unpacker;
const asked = new Map();
glop.bytes = (name, text) => asked.get(name)?.resolve(text);
const part = (m, n) => {
  const more = n ? '-' + n : '', name = m.sha256.slice(0, 24) + more;
  if (!asked.has(name)) {
    const job = Promise.withResolvers(); asked.set(name, job); job.promise.catch(() => {}).then(() => asked.delete(name));
    glop.script(m.src.replace('dashboard/', '').replace(/\.\w+$/, more + '.js')).then(() => job.reject(Error(`Nothing in ${name}`)), job.reject);
  }
  return asked.get(name).promise;
};
/* Hands over a packed file, one script after another. */
glop.parts = async (m, take, signal) => { for (let n = 0; n < (m.parts || 1); n++) { take(await part(m, n)); signal?.throwIfAborted(); } };

/* What was used last stays, as long as all of it together is no larger than the limit. `drop` is told what goes. */
const keeper = (limit, drop) => {
  const all = new Map(); let sum = 0;
  const forget = k => { const old = all.get(k); if (!old) return; all.delete(k); sum -= old.size; drop?.(old.value); };
  return {
    get(k) { const own = all.get(k); if (own) { all.delete(k); all.set(k, own); } return own?.value; },
    set(k, value, size) { forget(k); if (size > limit) return; all.set(k, { value, size }); sum += size; while (sum > limit) forget(all.keys().next().value); },
  };
};
const unpacked = keeper(LIMITS.page);
glop.shown = keeper(LIMITS.shown);
/* The contents of a packed file. With `once` they are not kept, for what is given away to someone else. */
glop.unpack = async (m, signal, told, once) => {
  const had = unpacked.get(m.sha256); if (had) return had;
  const own = await glop.aside({ unpacker }, ({ data }) => {
    if (data.total) self.job = unpacker(data.total, share => postMessage({ share }));
    else if (data.text) self.job.add(data.text); else self.job.end().then(raw => postMessage({ raw }, [raw]), e => postMessage({ bad: String(e) }));
  });
  let raw;
  if (!own) { const job = unpacker(m.bytes, told); await glop.parts(m, job.add, signal); raw = await job.end(); }
  else try {
    const { promise, resolve, reject } = Promise.withResolvers(); promise.catch(() => {});
    own.onmessage = ({ data }) => { if (data.raw) resolve(data.raw); else if (data.bad) reject(Error(data.bad)); else told?.(data.share); }; own.onerror = e => reject(Error(e.message));
    signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
    own.postMessage({ total: m.bytes }); await glop.parts(m, text => own.postMessage({ text }), signal); own.postMessage({});
    raw = await promise;
  } finally { own.terminate(); }
  if (!once) unpacked.set(m.sha256, raw, raw.byteLength);
  return raw;
};

/* ---------- thumbnails ---------- */

/* Where the browser keeps those that were made here. It can refuse, or have no room left. Then nothing is kept, and each is made again when it is needed. */
let base, sum = null;
const open = () => base ??= new Promise((done, fail) => {
  const q = indexedDB.open('glop:thumbnails', DRAWN);
  q.onupgradeneeded = () => { for (const name of [...q.result.objectStoreNames]) q.result.deleteObjectStore(name); q.result.createObjectStore('pictures'); q.result.createObjectStore('uses'); };
  q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); done(q.result); }; q.onerror = () => fail(q.error); q.onblocked = () => fail(Error('Another page holds the thumbnails'));
});
const within = async (mode, run) => {
  const t = (await open()).transaction(['pictures', 'uses'], mode), got = run(t.objectStore('pictures'), t.objectStore('uses'));
  await new Promise((done, fail) => { t.oncomplete = done; t.onabort = t.onerror = () => fail(t.error); });
  return got?.map(q => q.result);
};
const DAY = 864e5, unless = run => run.catch(() => null);
/* Those not used for the longest go once there are too many, down to a little less than the limit, so that this is rare. */
const clean = async () => {
  const [ids, uses] = await within('readonly', (_, uses) => [uses.getAllKeys(), uses.getAll()]), rows = uses.map((u, i) => ({ id: ids[i], ...u })).sort((a, b) => b.at - a.at), full = rows.reduce((n, r) => n + r.size, 0) > LIMITS.browser;
  const old = Date.now() - LIMITS.days * DAY, gone = []; sum = 0;
  for (const r of rows) if (r.at < old || full && sum + r.size > LIMITS.browser * .9) gone.push(r.id); else sum += r.size;
  if (gone.length) await within('readwrite', (pictures, uses) => { for (const id of gone) { pictures.delete(id); uses.delete(id); } });
};
const restore = async id => {
  const [picture, use] = await within('readonly', (pictures, uses) => [pictures.get(id), uses.get(id)]);
  if (picture && Date.now() - use.at > DAY) unless(within('readwrite', (_, uses) => { uses.put({ ...use, at: Date.now() }, id); }));
  if (sum == null) { sum = 0; idle().then(() => unless(clean())); }
  return picture;
};
const store = async (id, picture) => {
  const { size } = picture.blob; await within('readwrite', (pictures, uses) => { pictures.put(picture, id); uses.put({ at: Date.now(), size }, id); });
  sum += size; if (sum > LIMITS.browser) await clean();
};

/* `make(m)` returns { blob, moves } for a kind that has no picture of its own. */
const makers = new Map(), ready = keeper(LIMITS.page, t => URL.revokeObjectURL(t.src)), making = new Map();
glop.thumbnails = (kind, make) => { makers.set(kind, make); };
const usable = (id, picture) => { const t = { src: URL.createObjectURL(picture.blob), moves: picture.moves }; ready.set(id, t, picture.blob.size); return t; };
/* The thumbnail of a file, as { src, moves } or a promise of that. This is the one place to ask for one, and nobody has to know where it comes from: it lies beside the file, it was kept, or it is made now.
   `node` is what needs it, so the nearest comes first, and `signal` says that it no longer does. With `had` there is only one this page has used already, or null. A drawing that has begun is finished even when nobody waits for it any more, so whoever comes back joins it. */
glop.thumbnail = (m, { node, signal, had: only } = {}) => {
  if (!makers.has(m.kind)) return { src: m.thumbnail || m.src };
  const id = m.sha256, had = ready.get(id); if (had || only) return had || null;
  let job = making.get(id);
  if (!job) {
    const stop = new AbortController(), nodes = new Set(), end = () => { if (making.get(id) === job) making.delete(id); }; let begun = false;
    making.set(id, job = { nodes, drop() { if (!begun) { end(); stop.abort(); } } });
    job.all = (async () => usable(id, await unless(restore(id)) || await glop.queue({ far: () => Math.min(...[...nodes].map(glop.far)), signal: stop.signal }, async () => { begun = true; const picture = await makers.get(m.kind)(m); unless(store(id, picture)); return picture; })))();
    job.all.catch(() => {}).then(end);
  }
  job.nodes.add(node);
  signal?.addEventListener('abort', () => { job.nodes.delete(node); if (!job.nodes.size) job.drop(); }, { once: true });
  return job.all;
};
});
