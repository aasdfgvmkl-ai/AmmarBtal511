'use strict';
/* مكالمة صوت وفيديو WebRTC مباشرة بين الأعضاء؛ الإشارات تمر عبر قاعدة البيانات. لا تسجيل. */
const Call = (() => {
  let B, rid, uid, sid = null, unsub = null, local = { audio: null, video: null }, facing = 'user', meters = [], ac, meterTimer;
  const peers = new Map();                  // uid -> {pc, sid, queue, stream}
  const api = { onchange: () => {}, ontalk: () => {}, peers, local };
  const rand = () => Math.random().toString(36).slice(2, 10);
  const ice = () => window.ICE_SERVERS || [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
  const me = () => `rooms/${rid}/members/${uid}`;
  const publish = () => B.set(me(), { call: sid ? { sid, cam: !!local.video, mic: !!local.audio && local.audio.enabled } : null });
  const signal = (to, toSid, kind, data) => B.add(`rooms/${rid}/signals`, { from: uid, to, sid, toSid, kind, data: JSON.stringify(data), t: Date.now() });

  async function join(backend, room, user) {
    if (sid) return;
    B = backend; rid = room; uid = user;
    const A = window.AudioContext || window.webkitAudioContext;
    ac = ac || (A && new A()); if (ac) ac.resume();
    sid = rand();
    unsub = B.watchCol(`rooms/${rid}/signals`, { where: ['to', uid] }, list => list.sort((a, b) => a.t - b.t).forEach(onSignal));
    await publish();
    meterTimer = setInterval(measure, 200);
    api.onchange();
  }
  const seen = new Set();
  async function onSignal(s) {
    if (seen.has(s.id)) return;
    seen.add(s.id);
    B.del(`rooms/${rid}/signals/${s.id}`).catch(() => {});
    if (s.toSid !== sid) return;
    let p = peers.get(s.from);
    const data = JSON.parse(s.data);
    if (s.kind === 'offer') {
      if (p) drop(s.from);
      p = make(s.from, s.sid);
      await p.pc.setRemoteDescription(data);
      for (const t of p.pc.getTransceivers()) { t.direction = 'sendrecv'; await t.sender.replaceTrack(local[t.receiver.track.kind]); }
      await p.pc.setLocalDescription(await p.pc.createAnswer());
      signal(s.from, s.sid, 'answer', p.pc.localDescription);
      flush(p);
    } else if (!p || p.sid !== s.sid) {
      if (s.kind === 'ice') (early[s.sid] = early[s.sid] || []).push(data);
    } else if (s.kind === 'answer') { await p.pc.setRemoteDescription(data); flush(p); }
    else if (s.kind === 'ice') { p.pc.remoteDescription ? p.pc.addIceCandidate(data).catch(() => {}) : p.queue.push(data); }
  }
  const early = {};
  function flush(p) { [...p.queue.splice(0), ...(early[p.sid] || [])].forEach(c => p.pc.addIceCandidate(c).catch(() => {})); delete early[p.sid]; }
  function make(other, otherSid) {
    const pc = new RTCPeerConnection({ iceServers: ice() });
    const p = { pc, sid: otherSid, queue: [], stream: new MediaStream() };
    peers.set(other, p);
    pc.onicecandidate = e => e.candidate && sid && signal(other, otherSid, 'ice', e.candidate.toJSON());
    pc.ontrack = e => { p.stream.addTrack(e.track); meter(other, p.stream, e.track); api.onchange(); };
    pc.onconnectionstatechange = () => { p.state = pc.connectionState; api.onchange(); };
    return p;
  }
  /* يُستدعى مع كل تغير في الأعضاء: صاحب المعرف الأصغر هو من يبدأ الاتصال */
  async function sync(members) {
    if (!sid) return;
    for (const m of members) {
      if (m.id === uid) continue;
      const theirs = m.online && m.call && m.call.sid;
      const p = peers.get(m.id);
      if (p && theirs !== p.sid) { drop(m.id); api.onchange(); }
      if (theirs && !peers.has(m.id) && uid < m.id) {
        const n = make(m.id, theirs);
        for (const kind of ['audio', 'video']) n.pc.addTransceiver(local[kind] || kind, { direction: 'sendrecv' });
        await n.pc.setLocalDescription(await n.pc.createOffer());
        signal(m.id, theirs, 'offer', n.pc.localDescription);
      }
    }
    for (const id of [...peers.keys()]) if (!members.some(m => m.id === id)) drop(id);
  }
  function drop(id) { const p = peers.get(id); if (p) p.pc.close(); peers.delete(id); meters = meters.filter(m => m.id !== id); }
  function replace(kind) { peers.forEach(p => p.pc.getTransceivers().forEach(t => { if (t.receiver.track.kind === kind) t.sender.replaceTrack(local[kind]).catch(() => {}); })); }

  async function mic(on) {
    if (on && !local.audio) {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      local.audio = s.getAudioTracks()[0]; meter(uid, s, local.audio); replace('audio');
    }
    if (local.audio) local.audio.enabled = on;
    publish(); api.onchange();
  }
  async function camera(on) {
    if (local.video) { local.video.stop(); local.video = null; }
    if (on) {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } } });
      local.video = s.getVideoTracks()[0];
    }
    replace('video'); publish(); api.onchange();
  }
  async function flip() { facing = facing === 'user' ? 'environment' : 'user'; if (local.video) await camera(true); }
  function meter(id, stream, track) {
    if (!ac || track.kind !== 'audio') return;
    const an = ac.createAnalyser(); an.fftSize = 256;
    ac.createMediaStreamSource(new MediaStream([track])).connect(an);
    meters = meters.filter(m => m.id !== id).concat({ id, an, track, buf: new Uint8Array(128) });
  }
  function measure() {
    meters.forEach(m => { m.an.getByteFrequencyData(m.buf); api.ontalk(m.id, m.track.enabled && m.buf.reduce((a, b) => a + b, 0) / m.buf.length > 18); });
  }
  /* إعادة تشغيل الصوت: اتصال جديد بالكامل */
  async function restart(members) { if (!sid) return; [...peers.keys()].forEach(drop); sid = rand(); if (ac) ac.resume(); await publish(); await sync(members); api.onchange(); }
  async function leave() {
    if (!sid) return;
    sid = null; clearInterval(meterTimer); if (unsub) unsub(); unsub = null;
    [...peers.keys()].forEach(drop);
    for (const k of ['audio', 'video']) { if (local[k]) local[k].stop(); local[k] = null; }
    meters = [];
    await publish().catch(() => {});
    api.onchange();
  }
  // Object.assign ينسخ قيمة الخاصية لا الدالة، لذا نعرّف الخواص المحسوبة منفصلة
  Object.defineProperties(api, { active: { get: () => !!sid }, facing: { get: () => facing } });
  return Object.assign(api, { join, leave, mic, camera, flip, sync, restart });
})();
