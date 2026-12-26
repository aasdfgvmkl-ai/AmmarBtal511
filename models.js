'use strict';
/* المجسمات ثلاثية الأبعاد (مولّدة بالكود) */
const Models = (() => {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const make = fn => { const o = []; fn(o); return o; };
  const SKIN = rgb('#c99a74'), DARK = rgb('#1c1d1b');

  const CHARS = [
    { ar: 'صقر', en: 'Falcon', suit: '#66713f', vest: '#3d4427', helmet: '#525c33', accent: '#d9a441' },
    { ar: 'رمال', en: 'Dune', suit: '#b59a6a', vest: '#77623f', helmet: '#a48a5b', accent: '#c4502d' },
    { ar: 'ليل', en: 'Night', suit: '#2f3742', vest: '#161b22', helmet: '#232a34', accent: '#3ec7e0' },
    { ar: 'ثلج', en: 'Frost', suit: '#c9d1d4', vest: '#6e7b82', helmet: '#e2e8ea', accent: '#3b6fd4' }
  ];
  const soldierCache = [];
  function soldier(i) {
    if (soldierCache[i]) return soldierCache[i];
    const c = CHARS[i], suit = rgb(c.suit), vest = rgb(c.vest), helm = rgb(c.helmet), acc = rgb(c.accent);
    const leg = make(o => { Geo.cyl(o,0,-.22,0,.085,.1,.44,suit); Geo.cyl(o,0,-.62,0,.07,.085,.4,suit);
      Geo.box(o,0,-.44,.08,.13,.11,.06,vest); Geo.box(o,0,-.86,.04,.17,.13,.29,DARK); });
    const arm = make(o => { Geo.ball(o,0,0,0,.1,suit); Geo.cyl(o,0,-.17,0,.06,.075,.32,suit); Geo.cyl(o,0,-.45,0,.052,.062,.27,suit);
      Geo.ball(o,0,-.63,0,.065,DARK); Geo.box(o,0,-.12,0,.16,.07,.16,acc); });
    const torso = make(o => {
      Geo.box(o,0,.28,0,.44,.56,.24,suit); Geo.box(o,0,.33,0,.48,.4,.31,vest);
      [-.15,0,.15].forEach(x => Geo.box(o,x,.19,.18,.12,.15,.07,helm));
      Geo.box(o,.12,.45,.165,.1,.06,.02,acc);
      Geo.box(o,0,.31,-.23,.34,.38,.16,helm); Geo.cyl(o,.13,.55,-.25,.012,.012,.28,DARK);
      Geo.box(o,0,.0,0,.46,.09,.28,DARK); Geo.box(o,0,-.07,0,.4,.12,.23,suit);
    });
    const head = make(o => {
      Geo.cyl(o,0,.02,0,.065,.065,.1,SKIN); Geo.ball(o,0,.17,0,.14,SKIN,1.1);
      Geo.ball(o,0,.23,-.01,.175,helm,.9); Geo.cyl(o,0,.215,-.01,.185,.185,.04,helm);
      Geo.box(o,0,.175,.135,.22,.065,.05,DARK); Geo.box(o,0,.175,.165,.18,.035,.01,acc);
      Geo.box(o,.165,.15,0,.05,.11,.08,DARK); Geo.box(o,-.165,.15,0,.05,.11,.08,DARK);
    });
    return (soldierCache[i] = { leg, arm, torso, head });
  }
  /* anim: idle | walk | enter ؛ القدمان على y=0 */
  function drawSoldier(r, i, base, time, anim, shadow) {
    const s = soldier(i);
    let t = time, walk = anim === 'walk', off = 0;
    if (anim === 'enter') { const k = Math.min(1, t / 2); off = -3 * (1 - k); walk = k < 1; }
    const sw = walk ? Math.sin(t * 7) * .6 : 0, breathe = Math.sin(t * 2) * .008;
    const root = M.chain(base, M.move(0, .92 + (walk ? Math.abs(Math.cos(t * 7)) * .035 : breathe), off));
    const parts = [
      [s.leg, M.chain(root, M.move(.12, -.02, 0), M.rx(sw))], [s.leg, M.chain(root, M.move(-.12, -.02, 0), M.rx(-sw))],
      [s.torso, root],
      [s.arm, M.chain(root, M.move(.31, .48, 0), M.rz(.07), M.rx(-sw * .8))], [s.arm, M.chain(root, M.move(-.31, .48, 0), M.rz(-.07), M.rx(sw * .8))],
      [s.head, M.chain(root, M.move(0, .57, 0), M.ry(walk ? 0 : Math.sin(t * .6) * .35))]
    ];
    parts.forEach(([mesh, m]) => r.draw(mesh, m, shadow ? { shadow: true, alpha: .32 } : { camo: mesh !== s.head, shine: .08 }));
  }

  const GUNS = [
    { ar: 'شهاب', en: 'Comet', len: .5, h: .12, barrel: 'slim' },
    { ar: 'رعد', en: 'Thunder', len: .62, h: .15, barrel: 'heavy' },
    { ar: 'نبض', en: 'Pulse', len: .52, h: .13, barrel: 'coil' },
    { ar: 'سهم', en: 'Arrow', len: .72, h: .1, barrel: 'twin' }
  ];
  const COLORS = ['#4a4f54', '#5d6b39', '#b08d57', '#8a2f2f', '#2d5a8a'];
  const SKINS = [{ k: 'matte', ar: 'مطفي', en: 'Matte' }, { k: 'metal', ar: 'معدني', en: 'Metal' }, { k: 'camo', ar: 'مموّه', en: 'Camo' }];
  const gunCache = {};
  function gun(i, col) {
    const key = i + '-' + col;
    if (gunCache[key]) return gunCache[key];
    const g = GUNS[i], c = rgb(COLORS[col]), L = g.len, h = g.h, glow = rgb('#ffb13d');
    const body = make(o => {                       // الفوهة نحو -z
      Geo.box(o,0,.04,-L/2+.18,.11,h,L,c); Geo.box(o,0,-.05,.05,.1,.07,.34,DARK);
      for (let k = 0; k < 4; k++) Geo.box(o,0,.04,.19 - k*.035,.118,h*.8,.012,DARK);
      Geo.box(o,0,.04+h/2+.02,.2,.035,.04,.04,DARK); Geo.box(o,0,.04+h/2+.02,-L+.24,.025,.05,.03,DARK);
      for (let k = 0; k < 5; k++) Geo.box(o,0,-.11-k*.055,.13+k*.022,.095,.062,.13,k % 2 ? DARK : c);
      Geo.box(o,0,-.125,-.02,.03,.015,.13,DARK); Geo.box(o,0,-.1,-.085,.03,.06,.015,DARK); Geo.box(o,0,-.095,.02,.02,.06,.02,c);
      const z = -L+.18;
      if (g.barrel === 'slim') Geo.cyl(o,0,.05,z-.04,.032,.032,.12,DARK,2);
      if (g.barrel === 'heavy') { Geo.cyl(o,0,.04,z-.07,.062,.062,.18,DARK,2); Geo.box(o,0,-.06,z+.14,.08,.07,.2,c); }
      if (g.barrel === 'coil') for (let k = 0; k < 4; k++) Geo.cyl(o,0,.05,z-.03-k*.045,.055,.055,.022,k % 2 ? DARK : c,2);
      if (g.barrel === 'twin') { Geo.cyl(o,0,.07,z-.08,.022,.022,.2,DARK,2); Geo.cyl(o,0,.015,z-.08,.022,.022,.2,DARK,2); }
    });
    const light = make(o => { Geo.box(o,.058,.04,-.05,.004,.022,L*.45,glow); Geo.box(o,-.058,.04,-.05,.004,.022,L*.45,glow); });
    return (gunCache[key] = { body, light });
  }
  function drawGun(r, i, col, skin, base) {
    const g = gun(i, col);
    r.draw(g.body, base, { shine: skin === 'metal' ? .9 : .12, camo: skin === 'camo' });
    r.draw(g.light, base, { glow: 1 });
  }

  /* أهداف رقمية */
  const WHITE = rgb('#f4f1e6'), RED = rgb('#d6382c'), CYAN = rgb('#36e2ff'), GOLD = rgb('#ffc52e');
  const board = make(o => { [[.45,WHITE],[.34,RED],[.23,WHITE],[.12,RED]].forEach(([r,c],k) => Geo.cyl(o,0,0,k*.012,r,r,.05,c,2,22));
    Geo.cyl(o,0,0,-.04,.49,.49,.04,DARK,2,22); });
  const drone = make(o => { Geo.ball(o,0,0,0,.2,rgb('#4b545c'),.6); Geo.ball(o,0,0,.17,.075,CYAN);
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([x,z]) => { Geo.box(o,x*.17,0,z*.17,.24,.03,.05,DARK); Geo.cyl(o,x*.3,.05,z*.3,.14,.14,.012,CYAN,1,16); }); });
  const core = make(o => { Geo.ball(o,0,0,0,.2,GOLD,1,0,6); Geo.cyl(o,0,0,0,.34,.34,.025,GOLD,1,24); Geo.cyl(o,0,0,0,.3,.3,.04,DARK,1,24); });
  const TARGETS = [ { pts: 10, r: .5, mesh: board, color: '#ff6a52' }, { pts: 25, r: .42, mesh: drone, color: '#36e2ff' }, { pts: 50, r: .34, mesh: core, color: '#ffc52e' } ];

  /* معدات الساحة */
  const crate = make(o => { const a = rgb('#7b6a3e'), b = rgb('#4f4327'); Geo.box(o,0,.35,0,.7,.7,.7,a);
    for (const y of [.03,.67]) Geo.box(o,0,y,0,.74,.08,.74,b); for (const x of [-.34,.34]) for (const z of [-.34,.34]) Geo.box(o,x,.35,z,.08,.7,.08,b); });
  const barrel = make(o => { Geo.cyl(o,0,.45,0,.3,.3,.9,rgb('#3f5a45')); for (const y of [.15,.45,.75]) Geo.cyl(o,0,y,0,.32,.32,.05,DARK); });
  const bags = make(o => { const c = rgb('#9c8a5f'); [[-.5,.12],[0,.12],[.5,.12],[-.25,.34],[.25,.34],[0,.56]].forEach(([x,y]) => Geo.ball(o,x,y,0,.27,c,.45)); });
  const radar = make(o => { const g = rgb('#59635a'); Geo.cyl(o,0,.5,0,.06,.1,1,g); Geo.box(o,0,.05,0,.6,.1,.6,DARK);
    Geo.cyl(o,0,1.15,0,.45,.12,.16,g,2,18); Geo.ball(o,0,1.15,.18,.05,RED); });
  const disc = make(o => Geo.cyl(o,0,0,0,1,1,.002,DARK,1,20));

  return { CHARS, GUNS, COLORS, SKINS, TARGETS, drawSoldier, drawGun, crate, barrel, bags, radar, disc, make, rgb };
})();
