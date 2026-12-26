'use strict';
const $ = id => document.getElementById(id);
const all = s => [...document.querySelectorAll(s)];
const TEAM_COLORS = ['#4fa3ff', '#ff6b4a'], MAX_PLAYERS = 6, COUNT = 4;

/* ---------- الإعدادات المحفوظة ---------- */
const DEFAULTS = { name: '', volume: 70, music: true, sfx: true, quality: 'mid', facing: 'environment', lang: 'ar', orient: 'auto', uiSize: 100, showDevice: true, char: 0, gun: 0, color: 0, skin: 'matte' };
const cfg = { ...DEFAULTS };
try { Object.assign(cfg, JSON.parse(localStorage.getItem('frontline') || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem('frontline', JSON.stringify(cfg)); } catch (e) {} };

const t = k => (TEXT[k] ? TEXT[k][cfg.lang] : k);
const label = o => o[cfg.lang];
const device = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Huawei|HarmonyOS|HMSCore|HUAWEI/i.test(u) ? 'Huawei' : /Android/.test(u) ? 'Android' : 'PC'; };
const myName = () => cfg.name.trim() || 'Player';

/* ---------- حالة الغرفة ---------- */
const S = {
  role: 'none', me: 'host', code: '', pass: '', players: [], teams: null, dur: 60, rounds: 1,
  playing: false, round: 0, roundScores: null, paused: false, readyMe: false, camAsked: false, stream: null,
  screen: 'home', stack: [], tick: null, nextId: 1, lastShot: 0, results: null, wake: null, hello: null
};
const defaultTeams = () => cfg.lang === 'ar' ? ['فريق النسر', 'فريق الذئب'] : ['Eagle team', 'Wolf team'];
const me = () => S.players.find(p => p.id === S.me);
const profile = () => ({ name: myName(), char: cfg.char, device: cfg.showDevice ? device() : '' });
const newPlayer = (id, p, team) => ({ id, name: String(p.name || 'Player').slice(0, 14), char: Math.max(0, Math.min(3, p.char | 0)), device: String(p.device || '').slice(0, 10), team, ready: false, score: 0, hits: 0, total: 0, totalHits: 0 });

/* ---------- التنقل ---------- */
function show(name) {
  S.screen = name;
  all('.screen').forEach(s => s.classList.toggle('on', s.id === 's-' + name));
  Preview.mount(name);
}
function go(name) {
  Sound.play('menu');
  if (name !== 'home') S.stack.push(S.screen); else S.stack = [];
  if (name === 'chars' || name === 'gear') renderPickers();
  show(name);
}
function back() {
  let prev = S.stack.pop() || 'home';
  if (prev === 'game' && !S.playing) prev = S.results ? 'results' : 'lobby';
  show(prev);
  if (S.role !== 'none') pushProfile();
  if (prev === 'lobby') lobby();
}

/* ---------- معاينة المجسمات ---------- */
const Preview = (() => {
  const canvas = document.createElement('canvas'), r = Renderer(canvas);
  let stage = null, yaw = 0, anim = 'idle', since = 0, flash = 0, drag = null, lastDrag = 0;
  canvas.addEventListener('pointerdown', e => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (drag === null) return; yaw += (e.clientX - drag) * .012; drag = e.clientX; lastDrag = performance.now(); });
  ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, () => drag = null));
  function draw(ms) {
    requestAnimationFrame(draw);
    if (!stage || !r) return;
    const time = ms / 1000 - since, gunMode = stage.id === 'stage-gear';
    r.resize(Math.min(devicePixelRatio || 1, cfg.quality === 'low' ? 1 : 2));
    const asp = canvas.width / canvas.height;
    r.begin(M.persp(gunMode ? .7 : .72, asp), M.id());
    if (gunMode) {
      if (!drag && performance.now() - lastDrag > 4000) yaw += .008;
      flash = Math.max(0, flash - .05);
      const base = M.chain(M.move(0, .02, -1.55 + flash * .08), M.rx(.2 + flash * .25), M.ry(yaw + 1.2), M.scale(1, 1, 1), M.move(0, 0, .12));
      Models.drawGun(r, cfg.gun, cfg.color, cfg.skin, base);
      if (flash > .3) r.draw(Preview.orb, M.chain(base, M.move(0, .05, -.75), M.scale(.09 * flash)), { glow: 1, alpha: .85 });
    } else {
      const base = M.chain(M.move(0, -.95, -3.2), M.ry(stage.id === 'stage-home' ? Math.sin(ms / 2200) * .6 : yaw));
      r.draw(Models.disc, M.chain(M.move(0, -.96, -3.2), M.scale(.62, 1, .62)), { shadow: true, alpha: .45 });
      Models.drawSoldier(r, cfg.char, base, anim === 'enter' && time > 3.5 ? (since = ms / 1000, 0) : time, anim);
    }
  }
  requestAnimationFrame(draw);
  return {
    orb: Models.make(o => Geo.ball(o, 0, 0, 0, 1, [1, .8, .3], 1, 0, 6)),
    mount(screen) { const el = $('stage-' + screen); stage = el; if (el) el.appendChild(canvas); if (screen !== 'chars') anim = 'idle'; },
    view(deg) { yaw = deg * Math.PI / 180; },
    anim(a) { anim = a; since = performance.now() / 1000; },
    fire() { flash = 1; }
  };
})();

function chips(id, items, current, pick) {
  $(id).replaceChildren(...items.map((it, i) => {
    const b = document.createElement('button');
    b.textContent = it.text; if (it.bg) { b.style.background = it.bg; b.style.width = '2.4rem'; b.style.height = '2.4rem'; }
    b.classList.toggle('on', i === current);
    b.onclick = () => { pick(i); save(); Sound.play('select'); renderPickers(); };
    return b;
  }));
}
function renderPickers() {
  chips('char-list', Models.CHARS.map(c => ({ text: label(c) })), cfg.char, i => cfg.char = i);
  chips('gun-list', Models.GUNS.map(g => ({ text: label(g) })), cfg.gun, i => cfg.gun = i);
  chips('color-list', Models.COLORS.map(c => ({ text: '', bg: c })), cfg.color, i => cfg.color = i);
  chips('skin-list', Models.SKINS.map(label).map(text => ({ text })), Models.SKINS.findIndex(s => s.k === cfg.skin), i => cfg.skin = Models.SKINS[i].k);
}

/* ---------- اللغة والإعدادات ---------- */
function applySettings() {
  document.documentElement.lang = cfg.lang;
  document.documentElement.dir = cfg.lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.style.setProperty('--ui', cfg.uiSize / 100);
  all('[data-t]').forEach(e => e.textContent = t(e.dataset.t));
  all('[data-set]').forEach(e => { if (e.type === 'checkbox') e.checked = !!cfg[e.dataset.set]; else e.value = cfg[e.dataset.set]; });
  all('input.name').forEach(e => e.value = cfg.name);
  Sound.set({ volume: +cfg.volume, music: cfg.music, sfx: cfg.sfx });
  Game.quality = cfg.quality;
  Game.loadout = { gun: cfg.gun, color: cfg.color, skin: cfg.skin };
  renderPickers();
}
async function lockOrientation() {
  const o = screen.orientation;
  try {
    if (cfg.orient === 'auto') { if (o && o.unlock) o.unlock(); return; }
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    await o.lock(cfg.orient);
  } catch (e) { $('settings-msg').textContent = t('noLock'); }
}
all('[data-set]').forEach(e => e.addEventListener('input', () => {
  const k = e.dataset.set;
  cfg[k] = e.type === 'checkbox' ? e.checked : e.type === 'range' ? +e.value : e.value;
  save(); applySettings();
  if (k === 'orient') lockOrientation();
  if (k === 'facing' && S.stream) openCamera().catch(() => {});
}));
all('input.name').forEach(e => e.addEventListener('input', () => { cfg.name = e.value; save(); }));

/* ---------- الكاميرا ---------- */
async function openCamera() {
  stopCamera();
  const size = { low: [640, 480], mid: [960, 540], high: [1280, 720] }[cfg.quality];
  S.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: cfg.facing }, width: { ideal: size[0] }, height: { ideal: size[1] } } });
  $('cam').srcObject = S.stream;
  await $('cam').play().catch(() => {});
  Game.camera = true;
  if (S.playing) $('cam').style.display = 'block';
}
function stopCamera() {
  if (S.stream) S.stream.getTracks().forEach(x => x.stop());
  S.stream = null; $('cam').srcObject = null; $('cam').style.display = 'none'; Game.camera = false;
}
async function prepare(useCamera) {
  const D = window.DeviceOrientationEvent;            // آيفون: يجب طلبه من ضغطة زر مباشرة
  const motion = D && D.requestPermission ? D.requestPermission().catch(() => 'denied') : null;
  $('perm-msg').textContent = '';
  if (useCamera) { try { await openCamera(); } catch (e) { $('perm-msg').textContent = t('errCam'); return; } }
  else stopCamera();
  await motion;
  S.camAsked = true;
  if (S.role === 'solo') return S.playing ? show('game') : startSolo();
  setReady();
  show('lobby'); lobby();
}
function setReady() {
  S.readyMe = true;
  if (S.role === 'host') { me().ready = true; sync(); }
  else Net.send({ type: 'set', ready: true });
}

/* ---------- الغرف ---------- */
function newCode() {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), b => A[b % A.length]).join('');
}
const linkRoom = () => ((location.hash.match(/room=([A-Z0-9]{8})/i) || [])[1] || '').toUpperCase();
const roomLink = () => location.origin + location.pathname + '#room=' + S.code;
function reset() {
  Net.close(); stopRound(); Game.stop(); stopCamera();
  Object.assign(S, { role: 'none', me: 'host', players: [], stack: [], readyMe: false, camAsked: false, results: null });
  history.replaceState(null, '', location.pathname + location.search);
}
function leave(msgKey) {
  reset();
  show(msgKey ? 'rooms' : 'home');
  $('rooms-msg').textContent = msgKey ? t(msgKey) : '';
}
async function createRoom() {
  reset();
  Object.assign(S, { role: 'host', me: 'host', code: newCode(), pass: $('pw-new').value, teams: defaultTeams(), dur: 60, rounds: 1 });
  S.players = [newPlayer('host', profile(), 0)];
  show('lobby'); lobby('creating');
  try { await Net.host(S.code, hostNet); if (S.role === 'host') { Sound.play('join'); lobby('sendInvite'); } }
  catch (e) { leave(e.key || 'errNet'); }
}
async function joinRoom() {
  const code = $('code').value.trim().toUpperCase();
  if (code.length !== 8) { $('rooms-msg').textContent = t('badCode'); return; }
  const pass = $('pw-join').value;
  reset();
  Object.assign(S, { role: 'guest', me: null, code, pass, teams: defaultTeams() });
  show('lobby'); lobby('connecting');
  try {
    await Net.join(code, guestNet);
    if (S.role === 'guest') Net.send({ type: 'hello', pass, ...profile() });
  } catch (e) { if (S.role === 'guest') leave(e.key || 'errNet'); }
}
const roomState = () => ({ type: 'state', players: S.players, teams: S.teams, dur: S.dur, rounds: S.rounds });
function sync() { Net.send(roomState()); lobby(); }
function pushProfile() {
  Game.loadout = { gun: cfg.gun, color: cfg.color, skin: cfg.skin };
  if (S.role === 'host') { Object.assign(me(), profile()); sync(); }
  else if (S.role === 'guest') Net.send({ type: 'set', ...profile() });
}
function lobby(msg) {
  if (S.role === 'none' || S.role === 'solo') return;
  const host = S.role === 'host';
  $('room-code').textContent = S.code;
  $('invite').hidden = !host; $('host-opts').hidden = !host;
  $('dur').value = S.dur; $('rounds').value = S.rounds;
  if (!(document.activeElement && document.activeElement.closest('#teams'))) $('teams').replaceChildren(...[0, 1].map(i => {
    const box = document.createElement('div'); box.className = 'team'; box.style.setProperty('--c', TEAM_COLORS[i]);
    const name = document.createElement('input'); name.value = S.teams[i]; name.maxLength = 16; name.readOnly = !host;
    name.onchange = () => { S.teams[i] = name.value || defaultTeams()[i]; name.blur(); sync(); };
    const list = S.players.filter(p => p.team === i);
    const count = document.createElement('small'); count.textContent = list.length + ' · ' + list.reduce((a, p) => a + p.total, 0) + ' ' + t('points');
    box.append(name, count, ...list.map(p => {
      const d = document.createElement('div'); d.className = 'member';
      const n = document.createElement('b'); n.textContent = p.name + (p.id === S.me ? ` (${t('you')})` : '');
      const s = document.createElement('small');
      s.textContent = [label(Models.CHARS[p.char]), p.device, t('online'), t(p.ready ? 'isReady' : 'notReady'), p.total + ' ' + t('points')].filter(Boolean).join(' · ');
      d.append(n, s); return d;
    }));
    const my = me();
    if (my && my.team !== i) {
      const b = document.createElement('button'); b.className = 'btn'; b.textContent = '＋';
      b.onclick = () => { Sound.play('select'); if (host) { my.team = i; sync(); } else Net.send({ type: 'set', team: i }); };
      box.append(b);
    }
    return box;
  }));
  if (msg !== undefined) $('lobby-msg').textContent = t(msg);
  const connected = !!me();
  $('b-ready').hidden = S.readyMe; $('b-ready').disabled = !connected;
  $('b-start').hidden = !host; $('b-start').disabled = !canStart();
}
const canStart = () => S.players.length >= 2 && S.players.every(p => p.ready) && !S.playing;

/* ---------- استقبال المضيف ---------- */
const hostNet = {
  data(d, id) {
    const p = S.players.find(x => x.id === id);
    if (d.type === 'hello' && !p) {
      const no = S.pass && d.pass !== S.pass ? 'errPass' : S.players.length >= MAX_PLAYERS ? 'errFull' : null;
      if (no) { Net.to(id, { type: 'reject', key: no }); Net.kick(id); return; }
      const count = i => S.players.filter(x => x.team === i).length;
      S.players.push(newPlayer(id, d, count(1) < count(0) ? 1 : 0));
      Net.to(id, { type: 'welcome', id }); sync(); Sound.play('join');
      return;
    }
    if (!p) return;
    if (d.type === 'set') {
      if (d.name !== undefined) Object.assign(p, (({ name, char, device }) => ({ name, char, device }))(newPlayer(id, d, p.team)));
      if (d.team === 0 || d.team === 1) p.team = d.team;
      if (d.ready) p.ready = true;
      sync();
    } else if (d.type === 'hit' && p.active) award(d.id, p);
    else if (d.type === 'shot' && S.playing) { Game.remoteShot(d); Net.send({ type: 'shot', p: d.p, v: d.v }, id); }
    else if (d.type === 'pause') togglePause();
    else if (d.type === 'inactive') p.active = false;
    else if (d.type === 'again' && !S.playing) $('res-msg').textContent = p.name + ' ' + t('wantAgain');
  },
  lost(id) { S.players = S.players.filter(p => p.id !== id); if (S.role === 'host') sync(); }
};
/* ---------- استقبال الضيف ---------- */
const guestNet = {
  data(d) {
    if (d.type === 'welcome') { S.me = d.id; Sound.play('join'); lobby('connected'); }
    else if (d.type === 'reject') leave(d.key);
    else if (d.type === 'state') { Object.assign(S, { players: d.players, teams: d.teams, dur: d.dur, rounds: d.rounds }); lobby(); }
    else if (d.type === 'start') { Object.assign(S, { players: d.players, teams: d.teams, dur: d.dur, rounds: d.rounds }); beginRound(d.round); }
    else if (!S.playing) return;
    else if (d.type === 'target') Game.add(d.t);
    else if (d.type === 'pop') { S.players = d.players; Game.popTarget(d.id, d.pts, TEAM_COLORS[d.team]); hud(); }
    else if (d.type === 'shot') Game.remoteShot(d);
    else if (d.type === 'clock') { Game.sync(d.t); setPaused(d.paused); }
    else if (d.type === 'end') showResults(d.results);
    else if (d.type === 'abort') { stopRound(); Game.stop(); $('cam').style.display = 'none'; show('lobby'); lobby('waitHost'); }
  },
  lost() { if (S.role === 'guest') leave('errLost'); }
};

/* ---------- الجولة ---------- */
function startSolo() {
  S.players = [newPlayer('host', profile(), 0)];
  Object.assign(S, { me: 'host', teams: defaultTeams(), dur: 60, rounds: 1 });
  beginRound(1);
}
function hostStart(round) {
  if (S.role !== 'host' || S.players.length < 2 || S.playing) return;
  S.players.forEach(p => { p.score = 0; p.hits = 0; p.active = true; if (round === 1) { p.total = 0; p.totalHits = 0; } });
  Net.send({ type: 'start', round, players: S.players, teams: S.teams, dur: S.dur, rounds: S.rounds });
  beginRound(round);
}
function beginRound(round) {
  stopRound();
  Game.loadout = { gun: cfg.gun, color: cfg.color, skin: cfg.skin };
  Object.assign(S, { playing: true, round, nextId: 1, results: null, stack: [] });
  show('game'); $('s-game').classList.remove('bare');
  if (S.stream) $('cam').style.display = 'block';
  Game.start(COUNT, S.players.filter(p => p.id !== S.me).map(p => ({ char: p.char, name: p.name, color: TEAM_COLORS[p.team] })));
  setPaused(false); hud(); Sound.play('start');
  if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => S.wake = l).catch(() => {});
  let lastCount = 0, lastSync = 0;
  S.tick = setInterval(() => {
    const c = Game.clock, left = Math.ceil(S.dur - c);
    if (c < 0) {
      const n = Math.ceil(-c);
      $('count').textContent = n > 3 ? t('getReady') : n;
      if (n !== lastCount) { lastCount = n; if (n <= 3) Sound.play('count'); }
    } else {
      if (!Game.active && left > 0) { Game.active = true; Sound.play('start'); }
      $('count').textContent = S.paused ? t('paused') : c < .8 ? t('go') : '';
    }
    $('h-clock').textContent = Math.max(0, Math.min(S.dur, left));
    $('toast').textContent = c < 8 ? t('moveHint') : '';
    if (S.role !== 'guest') {
      if (performance.now() - lastSync > 1000) { lastSync = performance.now(); Net.send({ type: 'clock', t: c, paused: S.paused }); }
      if (c >= 0 && !S.paused) {
        for (const [id, g] of Game.targets) if (c - g.born > g.life) Game.targets.delete(id);
        while (Game.targets.size < 6 && left > 0) spawn(c);
      }
      if (c >= S.dur) finish();
    } else if (left <= 0) Game.active = false;
  }, 100);
}
function spawn(c) {
  const x = Math.random(), kind = x < .6 ? 0 : x < .88 ? 1 : 2;
  const g = { id: S.nextId++, kind, born: c, yaw: (Math.random() - .5) * (S.nextId <= 4 ? .8 : 3.4), pitch: -.08 + Math.random() * .42,
    dist: 4 + Math.random() * 2.5, w: (Math.random() < .5 ? -1 : 1) * (kind ? .1 + Math.random() * .12 : .03), ph: Math.random() * 6,
    life: kind === 2 ? 7 : 11 + Math.random() * 5 };
  Game.add(g); Net.send({ type: 'target', t: g });
}
function award(id, p) {
  const g = Game.targets.get(id);
  if (!S.playing || S.paused || !g) return;
  const pts = Models.TARGETS[g.kind].pts;
  p.score += pts; p.total += pts; p.hits++; p.totalHits++;
  Game.popTarget(id, pts, TEAM_COLORS[p.team]);
  Net.send({ type: 'pop', id, pts, team: p.team, players: S.players });
  hud();
}
Game.onHit = id => {
  if (navigator.vibrate) navigator.vibrate(30);
  if (S.role === 'guest') { Net.send({ type: 'hit', id }); setTimeout(() => Game.unclaim(id), 1500); }
  else award(id, me());
};
function hud() {
  const p = me(); if (!p) return;
  $('h-name').textContent = p.name;
  $('h-room').textContent = S.role === 'solo' ? t('training') : t('room') + ' ' + S.code;
  $('h-team').textContent = S.teams[p.team]; $('h-team').style.color = TEAM_COLORS[p.team];
  $('h-score').textContent = p.score;
  $('h-round').textContent = t('round') + ' ' + S.round + '/' + S.rounds;
  $('h-board').hidden = S.players.length < 2;
  $('h-board').replaceChildren(...[0, 1].map(i => {
    const d = document.createElement('div'); d.style.color = TEAM_COLORS[i];
    d.textContent = S.teams[i] + ': ' + S.players.filter(x => x.team === i).reduce((a, x) => a + x.score, 0);
    return d;
  }));
}
function setPaused(v) {
  S.paused = v; Game.paused = v;
  $('b-pause').textContent = t(v ? 'resume' : 'pause');
}
function togglePause() {
  if (!S.playing) return;
  if (S.role === 'guest') return Net.send({ type: 'pause' });
  setPaused(!S.paused); Net.send({ type: 'clock', t: Game.clock, paused: S.paused });
}
function stopRound() {
  clearInterval(S.tick); S.tick = null; S.playing = false; Game.active = false; stopFire();
  if (S.wake) { S.wake.release().catch(() => {}); S.wake = null; }
  $('count').textContent = '';
}
function finish() {
  const results = { players: S.players.map(p => ({ ...p })), teams: S.teams, dur: S.dur, round: S.round, rounds: S.rounds };
  Net.send({ type: 'end', results });
  showResults(results);
}
function showResults(r) {
  stopRound(); Game.stop(); $('cam').style.display = 'none';
  S.results = r; S.players = r.players;
  const final = r.round >= r.rounds, key = r.rounds > 1 ? 'total' : 'score', hitKey = r.rounds > 1 ? 'totalHits' : 'hits';
  const team = [0, 1].map(i => r.players.filter(p => p.team === i).reduce((a, p) => a + p[key], 0));
  const win = team[0] === team[1] ? -1 : team[0] > team[1] ? 0 : 1;
  const mine = me() ? me().team : 0, solo = S.role === 'solo';
  const ranked = [...r.players].sort((a, b) => b[key] - a[key]);
  $('res-icon').textContent = solo ? '🎯' : win < 0 ? '🤝' : win === mine ? '🏆' : '🎖️';
  $('res-title').textContent = solo ? t('training') + ': ' + ranked[0][key] : win < 0 ? t('draw') : t('winner') + ': ' + r.teams[win];
  $('res-sub').textContent = [solo || win < 0 ? '' : t(win === mine ? 'youWon' : 'youLost'), `${t('round')} ${r.round}/${r.rounds}`, `${r.dur}s`].filter(Boolean).join(' · ');
  const line = (name, value, color) => { const d = document.createElement('div'); d.className = 'line'; d.style.setProperty('--c', color);
    const a = document.createElement('span'); a.textContent = name; const b = document.createElement('b'); b.textContent = value; d.append(a, b); return d; };
  $('res-teams').replaceChildren(...[0, 1].map(i => line(r.teams[i], team[i], TEAM_COLORS[i])));
  $('res-players').replaceChildren(...ranked.map((p, i) => line((i + 1) + '. ' + p.name, `${p[key]} ${t('points')} · ${p[hitKey]} ${t('hits')}`, TEAM_COLORS[p.team])));
  $('res-msg').textContent = S.role === 'guest' && !final ? t('waitHost') : '';
  $('b-back').hidden = solo;
  $('b-again').textContent = S.role === 'guest' ? t('askAgain') : t(final ? 'again' : 'nextRound');
  Sound.play('end'); setTimeout(() => Sound.play(solo || win === mine || win < 0 ? 'win' : 'lose'), 600);
  show('results');
}

/* ---------- الأزرار ---------- */
let fireTimer = null;
function shoot() {
  if (performance.now() - S.lastShot < 240) return;
  const s = Game.fire();
  if (s) { S.lastShot = performance.now(); Net.send({ type: 'shot', p: s.p, v: s.v }); }
}
function stopFire() { clearInterval(fireTimer); fireTimer = null; }
$('b-fire').addEventListener('pointerdown', e => { e.preventDefault(); stopFire(); shoot(); fireTimer = setInterval(shoot, 270); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(n => $('b-fire').addEventListener(n, stopFire));
$('b-fire').addEventListener('contextmenu', e => e.preventDefault());

const ACT = {
  solo() { reset(); S.role = 'solo'; show('perm'); },
  create: createRoom, join: joinRoom,
  done: back,
  testfx() { Preview.fire(); Sound.play('shot'); },
  wa() { window.open('https://wa.me/?text=' + encodeURIComponent(t('title') + ' 🎯 ' + roomLink()), '_blank'); },
  async copy() { try { await navigator.clipboard.writeText(roomLink()); lobby('copied'); } catch (e) { prompt(t('copy'), roomLink()); } },
  share() { navigator.share ? navigator.share({ title: t('title'), url: roomLink() }).catch(() => {}) : ACT.copy(); },
  ready() { if (S.camAsked) { setReady(); lobby(); } else show('perm'); },
  start() { if (canStart()) hostStart(1); },
  allow: () => prepare(true), nocam: () => prepare(false),
  leave: () => leave(),
  permback() { if (S.role === 'solo') leave(); else show('lobby'); },
  pause: togglePause,
  toroom() {
    if (S.role === 'solo') return leave();
    if (S.role === 'host') Net.send({ type: 'abort' }); else Net.send({ type: 'inactive' });
    stopRound(); Game.stop(); $('cam').style.display = 'none'; show('lobby'); lobby();
  },
  hide() { $('s-game').classList.toggle('bare'); },
  center() { Game.center(); },
  again() {
    if (S.role === 'solo') return startSolo();
    if (S.role === 'guest') { Net.send({ type: 'again' }); $('res-msg').textContent = t('asked'); return; }
    const r = S.results;
    if (S.players.length < 2) { show('lobby'); return lobby('needReady'); }
    hostStart(r && r.round < r.rounds ? r.round + 1 : 1);
  },
  'back-room'() { show('lobby'); lobby(); },
  wipe() { try { localStorage.removeItem('frontline'); } catch (e) {} Object.assign(cfg, DEFAULTS); applySettings(); $('settings-msg').textContent = t('wiped'); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  Sound.unlock();
  if (b.dataset.go) { stopFire(); $('settings-msg').textContent = ''; go(b.dataset.go); }
  else if (b.dataset.act) ACT[b.dataset.act]();
  else if (b.dataset.view) Preview.view(+b.dataset.view);
  else if (b.dataset.anim) Preview.anim(b.dataset.anim);
});
$('dur').onchange = () => { S.dur = +$('dur').value; sync(); };
$('rounds').onchange = () => { S.rounds = +$('rounds').value; sync(); };

/* ---------- خلفية سينمائية ---------- */
(() => {
  const c = $('fx'), g = c.getContext('2d');
  const dust = Array.from({ length: 60 }, () => [Math.random(), Math.random(), .3 + Math.random()]);
  function draw(ms) {
    setTimeout(() => requestAnimationFrame(draw), cfg.quality === 'low' ? 100 : 33);
    if (document.body.classList.contains('playing')) return;
    const W = c.width = innerWidth, H = c.height = innerHeight, s = ms / 1000;
    for (const [x, sway] of [[.15, .4], [.85, -.4]]) {       // كشافات
      const a = Math.sin(s * .5 + x * 9) * .35 + sway;
      g.fillStyle = '#ffe2a012'; g.beginPath(); g.moveTo(W * x, H * .55);
      g.lineTo(W * x + Math.sin(a - .08) * H, H * .55 - Math.cos(a - .08) * H); g.lineTo(W * x + Math.sin(a + .08) * H, H * .55 - Math.cos(a + .08) * H); g.fill();
    }
    [['#2b241b', .5, .09], ['#171a10', .57, .05]].forEach(([col, y, amp], k) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, H * (y + amp * Math.sin(x * .013 + k * 2) * Math.sin(x * .031 + k)));
      g.lineTo(W, H); g.fill();
    });
    const hx = (s * 30) % (W + 200) - 100, hy = H * .2;         // مروحية
    g.fillStyle = g.strokeStyle = '#0c0f0c'; g.lineWidth = 2; g.beginPath(); g.ellipse(hx, hy, 18, 8, 0, 0, 7); g.fill(); g.fillRect(hx - 42, hy - 2, 30, 3);
    g.beginPath(); g.moveTo(hx - 30 * Math.cos(s * 30), hy - 11); g.lineTo(hx + 30 * Math.cos(s * 30), hy - 11); g.stroke();
    g.fillStyle = '#ffd58a66';
    dust.forEach(([x, y, v]) => g.fillRect(((x + s * .01 * v) % 1) * W, ((y - s * .02 * v) % 1 + 1) % 1 * H, 2 * v, 2 * v));
  }
  requestAnimationFrame(draw);
})();

/* ---------- البدء ---------- */
applySettings();
function openInvite() {
  if (!linkRoom()) return false;
  $('code').value = linkRoom(); show('rooms'); $('rooms-msg').textContent = t('invited'); return true;
}
if (!openInvite()) show('home');
if (!Game.ok) { show('rooms'); $('rooms-msg').textContent = t('noGl'); }
addEventListener('hashchange', () => { if (S.role === 'none') openInvite(); });
