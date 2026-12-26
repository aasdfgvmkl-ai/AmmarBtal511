'use strict';
/* مشهد الواقع المعزز: الساحة، الأهداف، الإطلاق، والتفاف الكاميرا */
const Game = (() => {
  const canvas = document.getElementById('gl'), over = document.getElementById('over'), ctx = over.getContext('2d');
  const R3 = Renderer(canvas);
  const FLOOR = -1.5;
  const targets = new Map();
  let shots = [], bits = [], texts = [], mates = [];
  let visible = false, active = false, camOn = false, quality = 'mid', loadout = { gun: 0, color: 0, skin: 'matte' };
  let clock = 0, paused = false, recoil = 0, last = 0, wall = 0;
  let sensor = null, yawZero = null, dragYaw = 0, dragPitch = 0, onHit = () => {}, W = 1, H = 1, fov = 1;
  let R = M.id();

  const grid = Models.make(o => { const c = Models.rgb('#b9a66a'); for (let i = -10; i <= 10; i += 2) { Geo.box(o,i,0,0,.025,.01,20,c); Geo.box(o,0,0,i,20,.01,.025,c); } });
  const bit = Models.make(o => Geo.box(o,0,0,0,1,1,1,[1,.75,.25]));
  const orb = Models.make(o => Geo.ball(o,0,0,0,1,[1,.85,.4],1,0,6));
  const PROPS = [['crate',-.55,5.5],['barrel',.6,6],['bags',0,7],['radar',1.5,6.5],['crate',2.6,5],['bags',-1.7,5.5],['barrel',-2.6,6],['crate',3.14,6.5]];

  const dir = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const sub = (a, b) => a.map((x, i) => x - b[i]);
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const toWorld = v => [R[0]*v[0]+R[4]*v[1]+R[8]*v[2], R[1]*v[0]+R[5]*v[1]+R[9]*v[2], R[2]*v[0]+R[6]*v[1]+R[10]*v[2]];
  const toCam = v => [R[0]*v[0]+R[1]*v[1]+R[2]*v[2], R[4]*v[0]+R[5]*v[1]+R[6]*v[2], R[8]*v[0]+R[9]*v[1]+R[10]*v[2]];
  const viewMatrix = () => [R[0],R[4],R[8],0, R[1],R[5],R[9],0, R[2],R[6],R[10],0, 0,0,0,1];

  addEventListener('deviceorientation', e => { if (e.alpha !== null && e.beta !== null) sensor = { a: e.alpha, b: e.beta, g: e.gamma || 0 }; });
  function updateCamera() {
    if (!sensor) { R = M.chain(M.ry(dragYaw), M.rx(dragPitch)); return; }
    const d = Math.PI / 180;
    const so = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    const m = M.chain(M.ry(sensor.a * d), M.rx(sensor.b * d), M.rz(-sensor.g * d), M.rx(-Math.PI / 2), M.rz(-so * d));
    if (yawZero === null) yawZero = Math.atan2(m[8], m[10]);
    R = M.mul(M.ry(dragYaw - yawZero), m);
  }
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    dragYaw += (e.clientX - drag[0]) * fov / H;
    if (!sensor) dragPitch = Math.max(-1.1, Math.min(1.1, dragPitch + (e.clientY - drag[1]) * fov / H));
    drag = [e.clientX, e.clientY];
  });
  ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, () => drag = null));

  function resize() {
    W = innerWidth; H = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, { low: 1, mid: 1.5, high: 2 }[quality]);
    over.width = W * dpr; over.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (R3) R3.resize(dpr);
    fov = 2 * Math.atan(Math.tan(32 * Math.PI / 180) * Math.min(1, H / Math.max(W, H)));
  }
  addEventListener('resize', resize);

  function project(p) {
    const c = toCam(p);
    if (c[2] > -.2) return null;
    const f = H / 2 / Math.tan(fov / 2);
    return { x: W / 2 + f * c[0] / -c[2], y: H / 2 - f * c[1] / -c[2] };
  }
  function targetPos(t) {
    const age = clock - t.born, d = dir(t.yaw + t.w * age, t.pitch + .07 * Math.sin(age * 1.7 + t.ph));
    return d.map(x => x * t.dist);
  }

  function fire() {
    if (!active || paused) return null;
    updateCamera();
    const fwd = toWorld([0, 0, -1]);
    let aim = fwd.map(x => x * 8), best = Math.cos(7 * Math.PI / 180);
    for (const t of targets.values()) { const p = targetPos(t), c = dot(norm(p), fwd); if (c > best) { best = c; aim = p; } }
    const p = toWorld([.16, -.2, -.8]), v = norm(sub(aim, p)).map(x => x * 16);
    shots.push({ p: p.slice(), v, life: 1.2, mine: true });
    recoil = 1; Sound.play('shot');
    return { p, v };
  }
  function burst(p) {
    const n = { low: 8, mid: 20, high: 40 }[quality];
    for (let i = 0; i < n; i++) bits.push({ p: p.slice(), v: norm([Math.random()-.5, Math.random()-.5, Math.random()-.5]).map(x => x * (1 + Math.random() * 3)), life: .8, a: Math.random() * 6 });
  }
  function popTarget(id, pts, color) {
    const t = targets.get(id);
    if (!t) return;
    const p = targetPos(t);
    targets.delete(id); burst(p);
    texts.push({ p, text: '+' + pts, color, life: 1.1 });
    Sound.play('score');
  }

  function scene(dt) {
    const view = viewMatrix();
    R3.begin(M.persp(fov, W / H), view);
    if (!camOn) R3.draw(grid, M.move(0, FLOOR - .02, 0), { glow: .5, alpha: .5 });
    const shadows = quality !== 'low';
    PROPS.forEach(([name, yaw, dist]) => {
      const d = dir(yaw, 0), base = M.chain(M.move(d[0] * dist, FLOOR, d[2] * dist), M.ry(yaw));
      if (shadows) R3.draw(Models.disc, M.chain(M.move(d[0] * dist, FLOOR + .005, d[2] * dist), M.scale(.55, 1, .55)), { shadow: true, alpha: .35 });
      R3.draw(Models[name], base, { camo: name !== 'radar', shine: name === 'barrel' ? .5 : .08 });
    });
    mates.forEach((m, i) => {                       // بقية اللاعبين: شخصياتهم تدخل الساحة
      const yaw = [.42, -.42, 1.05, -1.05, 2.2][i % 5], d = dir(yaw, 0);
      const base = M.chain(M.move(d[0] * 4.6, FLOOR, d[2] * 4.6), M.ry(yaw));
      if (quality === 'high') Models.drawSoldier(R3, m.char, M.chain(M.move(0, FLOOR + .012, 0), M.scale(1, .001, 1), M.move(0, -FLOOR, 0), base), wall, 'enter', true);
      else if (shadows) R3.draw(Models.disc, M.chain(M.move(d[0] * 4.6, FLOOR + .006, d[2] * 4.6), M.scale(.4, 1, .4)), { shadow: true, alpha: .35 });
      Models.drawSoldier(R3, m.char, base, wall, 'enter');
      m.screen = project([d[0] * 4.6, FLOOR + 2.1, d[2] * 4.6]);
    });
    for (const t of targets.values()) {
      const k = Models.TARGETS[t.kind], p = targetPos(t), grow = Math.min(1, (clock - t.born) * 3 + .05);
      const yaw = Math.atan2(-p[0], -p[2]);
      R3.draw(k.mesh, M.chain(M.move(...p), M.ry(t.kind === 2 ? wall * 2 : yaw), M.rx(t.kind === 2 ? .5 : 0), M.scale(grow)), { shine: .4, glow: t.kind === 2 ? .45 : .1 });
      if (clock - t.born < .5) R3.draw(orb, M.chain(M.move(...p), M.scale(k.r * (1 + (clock - t.born) * 2))), { glow: 1, alpha: .5 - (clock - t.born) });
    }
    for (const s of shots) R3.draw(orb, M.chain(M.move(...s.p), M.scale(.055)), { glow: 1 });
    for (const b of bits) R3.draw(bit, M.chain(M.move(...b.p), M.ry(b.a + wall * 8), M.rx(b.a), M.scale(.045 * Math.min(1, b.life * 2))), { glow: .8 });
    R3.clearDepth();                                // المعدة في اليد
    R3.view(M.id());
    const narrow = Math.min(1, W / H / .75);
    const base = M.chain(M.move(.26 * (.55 + .45 * narrow), -.3, -.85 + recoil * .07), M.ry(.12), M.rx(recoil * .22), M.scale(.66));
    Models.drawGun(R3, loadout.gun, loadout.color, loadout.skin, base);
    if (recoil > .35) R3.draw(orb, M.chain(M.move(.19 * (.55 + .45 * narrow), -.24, -1.4), M.scale(.07 * recoil)), { glow: 1, alpha: .85 });
  }

  function overlay() {
    ctx.clearRect(0, 0, W, H);
    ctx.textAlign = 'center';
    mates.forEach(m => { if (!m.screen) return; ctx.font = 'bold 15px sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = '#000a'; ctx.fillStyle = m.color;
      ctx.strokeText(m.name, m.screen.x, m.screen.y); ctx.fillText(m.name, m.screen.x, m.screen.y); });
    for (const t of targets.values()) {
      const k = Models.TARGETS[t.kind], p = targetPos(t), q = project(p);
      if (q && q.x > 0 && q.x < W && q.y > 0 && q.y < H) {
        ctx.font = 'bold 14px sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.fillStyle = k.color;
        const up = H / 2 / Math.tan(fov / 2) * k.r / t.dist;
        ctx.strokeText(k.pts, q.x, q.y - up - 6); ctx.fillText(k.pts, q.x, q.y - up - 6);
      } else {
        const c = toCam(p), a = Math.atan2(-c[1], c[0]);
        ctx.save(); ctx.translate(W / 2 + Math.cos(a) * W * .42, H / 2 + Math.sin(a) * H * .28); ctx.rotate(a);
        ctx.fillStyle = k.color; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -10); ctx.lineTo(-8, 10); ctx.fill(); ctx.restore();
      }
    }
    for (const x of texts) {
      const q = project(x.p);
      if (!q) continue;
      ctx.globalAlpha = Math.min(1, x.life); ctx.font = '900 34px sans-serif'; ctx.lineWidth = 5; ctx.strokeStyle = '#000b'; ctx.fillStyle = x.color;
      const y = q.y - (1.1 - x.life) * 70; ctx.strokeText(x.text, q.x, y); ctx.fillText(x.text, q.x, y);
    }
    ctx.globalAlpha = 1;
  }

  function frame(ms) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms;
    if (!visible || !R3) return;
    const step = paused ? 0 : dt;
    wall += step; clock += step;
    updateCamera();
    for (const s of shots) {
      const a = s.p.slice();
      s.p = s.p.map((x, i) => x + s.v[i] * step); s.life -= step;
      if (!s.mine || !active) continue;
      const seg = sub(s.p, a), len = dot(seg, seg) || 1;
      for (const t of targets.values()) {
        const c = targetPos(t), u = Math.max(0, Math.min(1, dot(sub(c, a), seg) / len));
        if (!t.claimed && Math.hypot(...sub(c, a.map((x, i) => x + seg[i] * u))) < Models.TARGETS[t.kind].r + .12) { t.claimed = true; s.life = 0; onHit(t.id); break; }
      }
    }
    shots = shots.filter(s => s.life > 0);
    bits = bits.filter(b => (b.life -= step) > 0);
    bits.forEach(b => { b.v[1] -= 3 * step; b.p = b.p.map((x, i) => x + b.v[i] * step); });
    texts = texts.filter(x => (x.life -= step) > 0);
    scene(dt); overlay();
    recoil = Math.max(0, recoil - dt * 6);
  }
  requestAnimationFrame(frame);

  return {
    ok: !!R3, targets, fire, popTarget,
    set onHit(f) { onHit = f; },
    set camera(v) { camOn = v; },
    set quality(v) { quality = v; resize(); },
    set loadout(v) { loadout = v; },
    set paused(v) { paused = v; },
    set active(v) { active = v; },
    get active() { return active; },
    get clock() { return clock; },
    sync(t) { if (Math.abs(t - clock) > .4) clock = t; },
    remoteShot(s) { shots.push({ p: s.p.slice(), v: s.v.slice(), life: 1.2, mine: false }); },
    start(countdown, others) {
      targets.clear(); shots = []; bits = []; texts = []; mates = others.map(m => ({ ...m }));
      clock = -countdown; wall = 0; paused = false; active = false; visible = true;
      document.body.classList.add('playing'); resize(); this.center();
    },
    stop() { visible = false; active = false; targets.clear(); mates = []; document.body.classList.remove('playing'); ctx.clearRect(0, 0, W, H); },
    add(t) { targets.set(t.id, { ...t }); },
    unclaim(id) { const t = targets.get(id); if (t) t.claimed = false; },
    center() { yawZero = null; dragYaw = 0; dragPitch = 0; },
    aimAt(id) { const t = targets.get(id); if (!t) return; const p = norm(targetPos(t)); dragYaw = Math.atan2(-p[0], -p[2]); dragPitch = Math.asin(p[1]); }
  };
})();
