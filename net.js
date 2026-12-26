'use strict';
/* شبكة على شكل نجمة: صاحب الغرفة هو الخادم والحَكَم، والبقية يتصلون به (WebRTC عبر PeerJS). */
const Net = (() => {
  const PREFIX = 'frontline7-';
  const URLS = ['https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js'];
  let peer = null, session = 0, timer = null, cb = {}, nextId = 1;
  const links = new Map();                       // id -> {c, seen}

  const err = key => Object.assign(new Error(key), { key });
  function load(i = 0) {
    if (window.Peer) return Promise.resolve();
    return new Promise((res, rej) => {
      if (i >= URLS.length) return rej(err('errLib'));
      const s = document.createElement('script');
      s.src = URLS[i]; s.onload = res; s.onerror = () => { s.remove(); load(i + 1).then(res, rej); };
      document.head.appendChild(s);
    });
  }
  const options = () => window.ICE_SERVERS ? { config: { iceServers: window.ICE_SERVERS } } : {};

  function add(c, id) {
    links.set(id, { c, seen: Date.now() });
    c.on('data', d => { const l = links.get(id); if (!l || l.c !== c) return; l.seen = Date.now(); if (d && d.type !== 'ping') cb.data(d, id); });
    c.on('close', () => drop(id, c));
  }
  function drop(id, c) {
    const l = links.get(id);
    if (!l || (c && l.c !== c)) return;
    links.delete(id);
    try { l.c.close(); } catch (e) {}
    cb.lost && cb.lost(id);
  }
  function beat() {
    clearInterval(timer);
    timer = setInterval(() => links.forEach((l, id) => {
      if (l.c.open) l.c.send({ type: 'ping' });
      if (Date.now() - l.seen > 20000) drop(id);
    }), 2000);
  }

  async function host(code, handlers) {
    close(); cb = handlers;
    const my = session;
    await load();
    if (my !== session) return;
    await new Promise((resolve, reject) => {
      peer = new Peer(PREFIX + code, options());
      peer.on('open', () => { beat(); resolve(); });
      peer.on('connection', c => add(c, 'p' + nextId++));
      peer.on('disconnected', () => setTimeout(revive, 1000));
      peer.on('error', () => reject(err('errNet')));
    });
  }
  async function join(code, handlers) {
    close(); cb = handlers;
    const my = session;
    await load();
    for (let attempt = 0; my === session; attempt++) {
      try { await tryJoin(code, my); return; }
      catch (e) {
        if (attempt === 6 || my !== session) throw e;
        await new Promise(r => setTimeout(r, 2000));
      }
    }
  }
  function tryJoin(code, my) {
    if (peer) peer.destroy();
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(err('errTime')), 12000);
      peer = new Peer(options());
      peer.on('open', () => {
        if (my !== session) return;
        const c = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
        c.on('open', () => { clearTimeout(t); add(c, 'host'); beat(); resolve(); });
      });
      peer.on('error', e => { clearTimeout(t); reject(err(e.type === 'peer-unavailable' ? 'errNoRoom' : 'errNet')); });
    });
  }
  function revive() { if (peer && !peer.destroyed && peer.disconnected) peer.reconnect(); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) revive(); });

  function send(msg, except) { links.forEach((l, id) => { if (id !== except && l.c.open) l.c.send(msg); }); }
  function to(id, msg) { const l = links.get(id); if (l && l.c.open) l.c.send(msg); }
  function kick(id) { const l = links.get(id); links.delete(id); if (l) setTimeout(() => l.c.close(), 600); }
  function close() {
    session++; clearInterval(timer);
    const old = [...links.values()]; links.clear();
    old.forEach(l => { try { l.c.close(); } catch (e) {} });
    if (peer) peer.destroy();
    peer = null;
  }
  return { host, join, send, to, kick, close };
})();
