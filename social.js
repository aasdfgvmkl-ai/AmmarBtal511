'use strict';
/* الطبقة الاجتماعية: لا تعدّل data.js ولا app.js، بل تراقب إنجاز التمارين وتشاركه. */
(() => {
const B = window.Backend, E = s => esc(s == null ? '' : s), Q = s => document.querySelector(s);
const MIN = window.MIN_SESSION_MINUTES ?? 10;
let user = null, profile = null, rooms = [], rid = null, room = null, members = [], messages = [], events = [], unsubs = [], tab = 'home', lastShared = null, hidden = new Set(), toastTimer, pendingJoin = null, seenEvents = null, seenMsgs = null;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
/* بيانات اليوم بتوقيت السعودية */
const dayKey = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(d);
const hourSA = () => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', hourCycle: 'h23' }).format(new Date());
const num = k => Date.parse(k + 'T00:00Z') / 864e5;
const key = n => new Date(n * 864e5).toISOString().slice(0, 10);
const clock = t => t ? new Intl.DateTimeFormat('ar-SA-u-nu-latn', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Riyadh' }).format(t) : '';

/* بيانات النشاط الشخصي: days[date] = {rest, done, pct, ex, first, last} */
let act = store.get('wt-act') || { days: {}, badges: {} };
const planIdx = k => (((num(k) - (state.start ?? num(k))) % 10) + 10) % 10;
const isRest = (days, k) => days[k] && days[k].rest !== undefined ? days[k].rest : !!PLAN[planIdx(k)].rest;

/* ---------- الستريك ---------- */
function streakOf(days, today, rest, from) {
  let cur = 0, best = 0, run = 0;
  const first = Math.min(from ?? num(today), ...Object.keys(days).map(num));
  for (let n = first; n <= num(today); n++) {
    const k = key(n);
    if (days[k] && days[k].done) { run++; best = Math.max(best, run); }
    else if (!rest(k) && k !== today) run = 0;
  }
  cur = run;
  return { cur, best };
}
function myStreak() { const t = dayKey(); return streakOf(act.days, t, k => isRest(act.days, k)); }
/* الغرفة: يُحسب اليوم إذا أكمل كل من عليه تمرين، ولا يقطعه يوم راحة الجميع */
function roomStreak() {
  if (members.length < 2) return { cur: 0, best: 0, shared: 0 };
  const t = num(dayKey()), from = Math.max(...members.map(m => num(m.joined)));
  let run = 0, best = 0, shared = 0;
  for (let n = from; n <= t; n++) {
    const k = key(n), ds = members.map(m => (m.days || {})[k] || {});
    const done = ds.filter(d => d.done).length;
    const missing = ds.filter(d => !d.done && !d.rest).length;
    // يوم لم يفتح فيه العضو الموقع: نحسب راحته من جدوله
    const realMissing = members.filter((m, i) => !ds[i].done && !(ds[i].rest ?? !!PLAN[((((n - m.start) % 10) + 10) % 10)].rest)).length;
    if (done && !realMissing) { run++; best = Math.max(best, run); }
    else if (realMissing && n !== t) run = 0;
    if (done === members.length) shared++;
  }
  return { cur: run, best, shared };
}

const streakFor = m => streakOf(m.days || {}, dayKey(), k => m.days?.[k]?.rest ?? !!PLAN[(((num(k) - m.start) % 10) + 10) % 10].rest, num(m.joined)).cur;

/* ---------- تقدم اليوم (من بيانات الموقع الأصلي) ---------- */
function todayInfo() {
  const [c, d] = todayPos(), plan = PLAN[d], logs = state.logs['c' + c + 'd' + (d + 1)] || {};
  if (plan.rest) return { rest: true, title: 'يوم راحة', pct: 0, done: [], left: [], logs };
  let tot = 0, dn = 0; const done = [], left = [];
  for (const [s, i] of items(plan)) {
    const n = need(i), v = Math.min(logs[s + '-' + i] || 0, n);
    tot += n; dn += v; (v >= n ? done : left).push(EX[i].ar);
  }
  return { rest: false, title: plan.t, pct: Math.round(dn / tot * 100), done, left, logs };
}
function record() {
  const k = dayKey(), now = Date.now(), t = todayInfo(), d = act.days[k] || (act.days[k] = {});
  // نثبّت أيام الراحة الماضية حتى لا تتغير بتغيير الجدول
  const known = Object.keys(act.days).map(num);
  for (let n = Math.min(...known); n < num(k); n++) { const x = act.days[key(n)] || (act.days[key(n)] = {}); if (x.rest === undefined) x.rest = !!PLAN[planIdx(key(n))].rest; }
  if (d.rest === undefined || !d.pct) d.rest = t.rest;
  if (!t.rest && !d.rest) {
    d.pct = t.pct; d.ex = t.done;
    if (t.pct > 0) { d.first = d.first || now; d.last = now; }
    const complete = t.pct === 100 && now - d.first >= MIN * 60000;
    if (complete && !d.done) { d.done = true; finished(); }
    else if (t.pct < 100) d.done = false;
    else if (!d.done) toast(`أكملت التمارين، لكن الستريك يُحتسب بعد ${MIN} دقائق على الأقل من أول مجموعة. اضغط «تحقق» لاحقًا.`);
  }
  store.set('wt-act', act);
  awards();
}
function finished() {
  session.status = 'done'; store.set('wt-session', session);
  const s = myStreak().cur;
  toast(`🔥 أحسنت! ستريكك الآن ${s}`);
  event('done', `أنهى تمرين اليوم ✅ 🔥 ${s}`);
  const el = Q('.streak'); if (el) el.classList.add('up');
}
const BADGES = [
  ['shared1', '🤝', 'أول تمرين مشترك', () => roomStreak().shared >= 1],
  ['s3', '🔥', 'أول 3 أيام متتالية', s => s >= 3], ['s7', '⚡', 'ستريك 7 أيام', s => s >= 7],
  ['s14', '🌟', 'ستريك 14 يومًا', s => s >= 14], ['s30', '👑', 'ستريك 30 يومًا', s => s >= 30],
  ['week', '📅', 'كل تمارين الأسبوع', () => { const t = num(dayKey()); const w = Array.from({ length: 7 }, (_, i) => key(t - i)); return w.every(k => act.days[k] && (act.days[k].done || act.days[k].rest)) && w.filter(k => act.days[k].done).length >= 3; }],
  ['shared10', '🏅', '10 حصص مشتركة', () => roomStreak().shared >= 10]
];
function awards() {
  const s = myStreak().best;
  for (const [id, icon, name, test] of BADGES) if (!act.badges[id] && test(s)) { act.badges[id] = dayKey(); store.set('wt-act', act); toast(`${icon} إنجاز جديد: ${name}`); event('badge', `حصل على إنجاز: ${icon} ${name}`); }
}

/* ---------- حالة التمرين المباشرة ---------- */
let session = store.get('wt-session') || {};
if (session.day !== dayKey()) session = { day: dayKey(), status: 'idle' };
function setSession(o) { Object.assign(session, o); store.set('wt-session', session); publish(); draw(); }
function startSession() { if (session.status !== 'active') { const resume = session.status === 'paused'; setSession({ status: 'active', started: resume ? session.started : Date.now() }); if (!resume) event('start', 'بدأ التمرين الآن'); } }
function current(sec, id) {
  if (!id || !EX[id]) return;
  const x = EX[id], k = sec + '-' + id;
  const changed = session.ex !== x.ar;
  startSession();
  setSession({ ex: x.ar, sets: (todayInfo().logs[k] || 0), need: need(id), reps: x.reps.replace(/^2 (جولتان )?× /, '') });
  if (changed) event('ex', `بدأ ${x.ar} الآن`);
}

/* ---------- ربط الموقع الأصلي ---------- */
const originalSave = save;
save = id => { originalSave(id); pushFit(); };
const originalSetSets = setSets;
setSets = (k, v) => {
  originalSetSets(k, v);
  const [t, d] = todayPos();
  if (cyc === t && day === d) {                 // فقط حصة اليوم المجدولة تُحسب
    const [sec, ...rest] = k.split('-'); current(sec, rest.join('-')); record(); publish(); draw();
  } else toast('هذا ليس يوم اليوم في جدولك، لذلك لا يُحتسب في الستريك.');
};
document.addEventListener('click', e => {
  const b = e.target.closest('#main [data-a=open]');
  if (b) { const el = b.closest('.ex'), [sec, ...r] = el.dataset.k.split('-'); if (el.querySelector('.det')) current(sec, r.join('-')); }
});

/* ---------- المزامنة ---------- */
let fitTimer;
function pushFit() { if (!user) return; clearTimeout(fitTimer); fitTimer = setTimeout(() => B.set('users/' + user.uid, { fit: { start: state.start, logs: state.logs }, act }).catch(() => {}), 500); }
function publish() {
  pushFit();
  if (!user || !rid) return;
  const t = todayInfo(), s = myStreak(), share = profile.share !== false, k = dayKey();
  const days = {};
  Object.keys(act.days).sort().slice(-400).forEach((d, i, a) => { const x = act.days[d], detail = share && i >= a.length - 60; days[d] = { rest: !!x.rest, done: !!x.done, pct: detail ? x.pct || 0 : 0, ex: detail ? x.ex || [] : [] }; });
  const training = session.day === k;
  B.set(`rooms/${rid}/members/${user.uid}`, {
    name: profile.name, photo: profile.photo || '', share, start: state.start, seen: Date.now(),
    status: training ? session.status : 'idle', ex: share && training ? session.ex || '' : '', sets: session.sets || 0, need: session.need || 0, reps: session.reps || '', started: training ? session.started || 0 : 0,
    day: k, pct: t.pct, title: t.title, left: share ? t.left : [], days, streak: s.cur, best: s.best, lastDone: Object.keys(act.days).filter(d => act.days[d].done).sort().pop() || '', badges: act.badges
  }).catch(() => {});
}
function event(type, text) { if (user && rid) B.add(`rooms/${rid}/events`, { uid: user.uid, name: profile.name, type, text, t: Date.now() }).catch(() => {}); }

/* ---------- الغرف ---------- */
const code = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const inviteLink = () => location.origin + location.pathname + '#join=' + room.invite;
const newMember = () => ({ name: profile.name, photo: profile.photo || '', joined: dayKey(), start: state.start, seen: Date.now() });
async function createRoom(name, photo) {
  const id = code(20), invite = code(24);
  await B.set('rooms/' + id, { name, photo, owner: user.uid, invite, created: Date.now() });
  await B.set(`rooms/${id}/members/${user.uid}`, newMember());
  await B.set('invites/' + invite, { rid: id, name, by: profile.name });
  await remember(id); openRoom(id); event('join', 'أنشأ الغرفة');
}
async function acceptInvite() {
  const inv = pendingJoin;
  const had = await B.get(`rooms/${inv.rid}/members/${user.uid}`).catch(() => null);
  if (!had) await B.set(`rooms/${inv.rid}/members/${user.uid}`, { ...newMember(), code: inv.code });
  pendingJoin = null; history.replaceState(null, '', location.pathname);
  await remember(inv.rid); openRoom(inv.rid); if (!had) event('join', 'انضم إلى الغرفة 🎉');
}
async function remember(id) { profile.rooms = [...new Set([...(profile.rooms || []), id])]; await B.set('users/' + user.uid, { rooms: profile.rooms }); await loadRooms(); }
async function loadRooms() {
  rooms = [];
  for (const id of profile.rooms || []) { const r = await B.get('rooms/' + id).catch(() => null); if (r) rooms.push({ id, ...r }); }
}
function closeRoom() { Call.leave(); unsubs.forEach(u => u()); unsubs = []; rid = room = null; members = []; messages = []; events = []; seenEvents = seenMsgs = null; Q('#p-room').innerHTML = ''; }
function openRoom(id) {
  if (rid === id) return draw();
  closeRoom(); rid = id; store.set('wt-room', id);
  const gone = () => { toast('لم تعد عضوًا في هذه الغرفة.'); forget(id); };
  unsubs.push(B.watch('rooms/' + id, r => { if (!r) return; room = r; draw(); }, gone));
  unsubs.push(B.watchCol(`rooms/${id}/members`, {}, list => {
    if (!list.some(m => m.id === user.uid)) return gone();
    members = list.sort((a, b) => (a.id === user.uid ? -1 : b.id === user.uid ? 1 : a.joined.localeCompare(b.joined)));
    members.forEach(m => m.online = Date.now() - (m.seen || 0) < 90000);
    Call.sync(members); awards();
    const r = roomStreak().cur, was = store.get('wt-rs-' + id) || 0;
    if (r !== was) { store.set('wt-rs-' + id, r); if (r > was) notify(`🔥 زاد الستريك المشترك: ${r}`); }
    draw();
  }, gone));
  unsubs.push(B.watchCol(`rooms/${id}/messages`, { order: 't', last: 60 }, list => {
    const fresh = seenMsgs && list.filter(m => !seenMsgs.has(m.id) && m.uid !== user.uid);
    messages = list; seenMsgs = new Set(list.map(m => m.id));
    if (fresh && fresh.length) notify(`💬 ${fresh.at(-1).name}: ${fresh.at(-1).text}`);
    drawChat(); drawBadge();
  }));
  unsubs.push(B.watchCol(`rooms/${id}/events`, { order: 't', last: 40 }, list => {
    const fresh = seenEvents && list.filter(m => !seenEvents.has(m.id) && m.uid !== user.uid);
    events = list; seenEvents = new Set(list.map(m => m.id));
    if (fresh && fresh.length) notify(`${fresh.at(-1).name} ${fresh.at(-1).text}`);
    draw();
  }));
  publish(); event('enter', 'دخل الغرفة'); draw();
}
async function forget(id) {
  if (rid === id) closeRoom();
  profile.rooms = (profile.rooms || []).filter(x => x !== id);
  await B.set('users/' + user.uid, { rooms: profile.rooms }); await loadRooms();
  if (rooms[0]) openRoom(rooms[0].id); else draw();
}
async function leaveRoom() {
  if (!confirm('مغادرة الغرفة؟ لن تعود إلا بدعوة جديدة.')) return;
  const id = rid; event('leave', 'غادر الغرفة'); const path = `rooms/${id}/members/${user.uid}`;
  await Call.leave(); closeRoom(); await B.del(path); await forget(id);
}

/* ---------- الإشعارات ---------- */
function toast(text) { const el = Q('#toast'); el.textContent = text; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 3500); }
function notify(text) { toast(text); if (document.hidden && window.Notification && Notification.permission === 'granted') try { new Notification('Workout Together', { body: text }); } catch (e) {} }
const notes = () => [...events.filter(e => e.uid !== user?.uid), ...messages.filter(m => m.uid !== user?.uid).map(m => ({ ...m, text: 'أرسل: ' + m.text }))].sort((a, b) => b.t - a.t).slice(0, 40);
function drawBadge() { const n = notes().filter(x => x.t > (store.get('wt-read') || 0)).length; Q('#badge').hidden = !n; Q('#badge').textContent = n > 9 ? '9+' : n; }

/* ---------- العرض ---------- */
const av = m => `<span class="av">${m.photo && /^data:image\//.test(m.photo) ? `<img src="${E(m.photo)}" alt="">` : E((m.name || '?')[0])}</span>`;
const STATUS = { active: 'يتمرن الآن', paused: 'متوقف مؤقتًا', done: 'انتهى من التمرين', idle: 'لم يبدأ' };
const status = m => m.day === dayKey() ? m.status || 'idle' : 'idle';
const others = () => members.filter(m => m.id !== user?.uid);
function memberRow(m, extra = '') {
  const st = status(m), today = m.day === dayKey();
  return `<div class="mem">${av(m)}<div><b>${E(m.name)}</b> ${m.online ? '🟢' : '⚪'} <span class="st ${st}">${STATUS[st]}</span>
  ${st !== 'idle' && m.ex ? `<div>${E(m.ex)} · المجموعات ${m.sets}/${m.need} · ${E(m.reps)}</div>` : ''}
  <div class="mut">${today ? m.pct : 0}% من جدول اليوم${m.started && today ? ' · بدأ ' + clock(m.started) : ''} · 🔥 ${streakFor(m)}</div>
  <div class="meter"><span style="width:${today ? m.pct : 0}%"></span></div></div>${extra}</div>`;
}
function setup() {
  return `<div class="warn wide"><b>الميزات الاجتماعية تحتاج إعدادًا مرة واحدة.</b><br>أنشئ مشروع Firebase مجانيًا والصق إعداداته في ملف config.js (الخطوات في README). جدول تمارينك يعمل الآن كالمعتاد.</div>`;
}
function authForm() {
  return `<div class="box wide"><h3>${pendingJoin ? 'سجّل الدخول لقبول الدعوة' : 'حسابك'}</h3><form id="auth"><input type="text" id="au-name" placeholder="اسمك (للحساب الجديد)" maxlength="20" autocomplete="nickname"><input type="email" id="au-email" placeholder="البريد الإلكتروني" required autocomplete="email"><input type="password" id="au-pass" placeholder="كلمة المرور (6 أحرف على الأقل)" minlength="6" required autocomplete="current-password">
  <button class="go" value="in">تسجيل الدخول</button><button class="alt" value="up">إنشاء حساب جديد</button></form><button class="mut" data-do="reset">نسيت كلمة المرور؟</button></div>`;
}
const gate = () => !B ? setup() : !user ? authForm() : '';
function streakCard() {
  const s = myStreak(), r = roomStreak(), f = others()[0];
  return `<div class="streak wide"><span class="fire">🔥</span> <b>${s.cur}</b><div>${s.cur ? 'يوم التزام متتالٍ' : 'ابدأ سلسلتك اليوم'}</div>
  <div class="trio"><div>أفضل رقم<strong>${s.best}</strong></div><div>${f ? E(f.name) : 'صديقك'}<strong>${f ? '🔥 ' + streakFor(f) : '—'}</strong></div><div>الغرفة<strong>${members.length > 1 ? '🔥 ' + r.cur : '—'}</strong></div></div></div>`;
}
function home() {
  const t = todayInfo(), f = others()[0], late = !t.rest && !act.days[dayKey()]?.done && hourSA() >= 20;
  const mine = Object.entries(act.badges).sort((a, b) => b[1].localeCompare(a[1])).slice(0, 3).map(([id]) => BADGES.find(b => b[0] === id)).filter(Boolean);
  Q('#p-home').innerHTML = `<div class="wide"><h1>${profile ? 'مرحبًا بعودتك، ' + E(profile.name) + '!' : 'مرحبًا!'}</h1><p class="mut">${f && roomStreak().cur > 0 ? `أنت و${E(f.name)} محافظان على ستريك ${roomStreak().cur} يوم 🔥` : ''}</p></div>
  ${late ? `<div class="warn wide">⏰ اليوم أوشك ينتهي (بتوقيت السعودية) وتمرينك لم يكتمل.</div>` : ''}${gate()}${streakCard()}
  <div class="box"><h3>تمرين اليوم: ${E(t.title)}</h3>${t.rest ? '<p class="mut">راحة مجدولة، لا تقطع الستريك.</p>' : `<p>${t.pct}% · متبقي ${t.left.length} تمرينًا</p><div class="meter"><span style="width:${t.pct}%"></span></div>`}<button class="go" data-do="train">${t.rest ? 'استطالة خفيفة' : 'ابدأ التمرين'}</button></div>
  ${user ? `<div class="box"><h3>صديقك</h3>${f ? memberRow(f) + (status(f) === 'active' ? `<p><b>${E(f.name)} يتمرن حاليًا${f.ex ? ': ' + E(f.ex) : ''}</b></p>` : '') : '<p class="mut">لم ينضم أحد بعد.</p>'}<button class="alt" data-tab="room">ادخل الغرفة</button></div>
  <div class="box"><h3>آخر الإنجازات</h3>${mine.map(b => `<p>${b[1]} ${b[2]}</p>`).join('') || '<p class="mut">لا إنجازات بعد.</p>'}</div>
  <div class="box"><h3>إشعارات الغرفة</h3>${notes().slice(0, 4).map(n => `<p><b>${E(n.name)}</b> ${E(n.text)} <span class="mut">${clock(n.t)}</span></p>`).join('') || '<p class="mut">لا شيء جديد.</p>'}</div>` : ''}`;
}
function sessionBar() {
  const t = todayInfo(), st = session.status, d = act.days[dayKey()];
  Q('#sessionbar').innerHTML = t.rest ? '' : `<div class="box"><span class="st ${st}">${STATUS[st]}</span> ${session.ex && st !== 'idle' ? E(session.ex) : ''}
  <div class="inline">${st === 'active' ? '<button class="alt" data-do="pause">إيقاف مؤقت</button><button class="alt" data-do="end">إنهاء الجلسة</button>' : `<button class="go" data-do="start">${st === 'paused' ? 'استئناف' : 'ابدأ التمرين'}</button>`}
  ${t.pct === 100 && !d?.done ? '<button class="go" data-do="verify">تحقق واحتسب اليوم</button>' : ''}</div></div>`;
}
const QUICK = ['يلا باقي لك مجموعة واحدة! 💪', 'كفو عليك 🔥', 'أنهيت تمريني اليوم ✅', 'مبروك الستريك 🎉', 'أنا بانتظارك في الغرفة ⏳', '👏', '😂', '❤️'];
function roomPage() {
  const el = Q('#p-room');
  if (gate()) { el.innerHTML = '<h1>الغرف الرياضية</h1>' + gate(); return; }
  if (!el.querySelector('#rm-head')) el.innerHTML = `<h1>الغرف الرياضية <span class="mut">Workout Rooms</span></h1><div id="rm-invite"></div><div class="quick" id="rm-list"></div><div id="rm-head"></div>
  <div id="rm-live" class="box" hidden><h3>الكاميرا والصوت</h3><div class="videos" id="videos"></div><div class="ctl" id="ctl"></div><p class="mut">لا تعمل الكاميرا أو المايك إلا بضغطك، ولا يُسجَّل شيء.</p></div>
  <div id="rm-chat" class="box" hidden><h3>الدردشة</h3><div class="chat" id="chat"></div><div class="quick">${QUICK.map(q => `<button data-say="${E(q)}">${E(q)}</button>`).join('')}</div><form class="inline" id="send"><input type="text" id="text" maxlength="300" placeholder="اكتب رسالة" autocomplete="off"><button class="go" style="flex:0 0 80px">إرسال</button></form></div>
  <div id="rm-new" class="box"><h3>غرفة جديدة</h3><input type="text" id="rm-name" maxlength="30" placeholder="اسم الغرفة"><label class="mut">صورة الغرفة (اختياري) <input type="file" accept="image/*" id="rm-photo"></label><button class="go" data-do="create">إنشاء غرفة</button>
  <input type="text" id="rm-link" placeholder="الصق رابط الدعوة" dir="ltr"><button class="alt" data-do="joinlink">الانضمام إلى غرفة</button></div>
  <div class="box"><h3>ملفي</h3><input type="text" id="my-name" maxlength="20" value="${E(profile.name)}"><label class="mut">صورتي <input type="file" accept="image/*" id="my-photo"></label><label class="mut" style="display:block"><input type="checkbox" id="my-share" ${profile.share !== false ? 'checked' : ''}> أشارك أعضاء الغرفة أسماء تماريني وسجلي (الستريك ونسبة اليوم تظهر دائمًا)</label><button class="alt" data-do="notif">تفعيل تنبيهات المتصفح</button><button class="alt" data-do="logout">تسجيل الخروج (تبقى عضوًا)</button></div>`;
  Q('#rm-invite').innerHTML = pendingJoin ? `<div class="box"><h3>دعوة من ${E(pendingJoin.by)}</h3><p>للانضمام إلى «${E(pendingJoin.name)}»</p><div class="inline"><button class="go" data-do="accept">قبول</button><button class="alt" data-do="decline">رفض</button></div></div>` : '';
  Q('#rm-list').innerHTML = rooms.length > 1 ? rooms.map(r => `<button data-room="${r.id}">${r.id === rid ? '✓ ' : ''}${E(r.name)}</button>`).join('') : '';
  const has = !!(rid && room);
  Q('#rm-live').hidden = Q('#rm-chat').hidden = !has;
  const owner = has && room.owner === user.uid;
  Q('#rm-head').innerHTML = !has ? '<p class="mut">لا توجد غرفة بعد. أنشئ واحدة أو افتح رابط دعوة.</p>' : `<div class="box"><div class="mem">${/^data:image\//.test(room.photo || '') ? `<img class="roomimg" src="${E(room.photo)}" alt="">` : '<span class="av">🏋️</span>'}<div><b>${E(room.name)}</b><div class="mut">${members.length} أعضاء · ${members.filter(m => status(m) === 'active').length} يتمرنون · ${members.filter(m => status(m) === 'done').length} أنهوا · 🔥 ${roomStreak().cur}</div></div></div>
  ${members.map(m => memberRow(m, (m.id === room.owner ? '<span title="صاحب الغرفة">👑</span>' : '') + (owner && m.id !== user.uid ? `<button data-kick="${m.id}" title="إزالة">✕</button>` : ''))).join('')}
  <div class="inline"><button class="go" data-do="wa">دعوة بواتساب</button><button class="alt" data-do="copy">نسخ الرابط</button></div><button class="alt" data-do="leave">مغادرة الغرفة</button>
  <h3 style="margin-top:12px">نشاط الأعضاء</h3>${[...events].reverse().slice(0, 6).map(e => `<div class="mut"><b>${E(e.name)}</b> ${E(e.text)} · ${clock(e.t)}</div>`).join('')}</div>`;
  drawCall(); drawChat();
}
function drawChat() {
  const c = Q('#chat'); if (!c) return;
  c.innerHTML = messages.map(m => `<div class="msg ${m.uid === user.uid ? 'me' : ''}"><small>${E(m.name)} · ${clock(m.t)}</small>${E(m.text)}</div>`).join('');
  c.scrollTop = c.scrollHeight;
}
/* مربعات الفيديو تُحدَّث في مكانها حتى لا يتقطع البث */
function drawCall() {
  const v = Q('#videos'); if (!v) return;
  for (const t of [...v.children]) if (!members.some(m => m.id === t.dataset.u)) t.remove();
  for (const m of members) {
    let tile = v.querySelector(`[data-u="${m.id}"]`);
    if (!tile) { tile = document.createElement('div'); tile.className = 'tile'; tile.dataset.u = m.id; tile.innerHTML = '<span></span><video playsinline autoplay muted></video><audio autoplay></audio><small></small>'; v.appendChild(tile); }
    const self = m.id === user.uid, peer = Call.peers.get(m.id), vid = tile.querySelector('video'), au = tile.querySelector('audio');
    const track = self ? Call.local.video : peer && m.call?.cam && peer.stream.getVideoTracks()[0];
    const show = track && !hidden.has(m.id);
    tile.firstChild.innerHTML = show ? '' : av(m);
    vid.hidden = !show; vid.classList.toggle('mirror', self && Call.facing === 'user');
    if (show && vid.srcObject?.getVideoTracks()[0] !== track) { vid.srcObject = new MediaStream([track]); vid.play().catch(() => {}); }
    if (!show) vid.srcObject = null;
    const sound = !self && peer && peer.stream.getAudioTracks()[0];
    if (sound && au.srcObject?.getAudioTracks()[0] !== sound) { au.srcObject = new MediaStream([sound]); au.play().catch(() => {}); }
    if (!sound) au.srcObject = null;
    const inCall = m.online && m.call;
    tile.querySelector('small').textContent = `${m.name} ${inCall ? (m.call.mic ? '🎙️' : '🔇') : '· خارج المكالمة'}${!self && peer && peer.state && peer.state !== 'connected' ? (peer.state === 'failed' ? ' · تعذر الاتصال' : ' · يتصل…') : ''}`;
  }
  const on = Call.active, mic = Call.local.audio?.enabled, cam = !!Call.local.video;
  Q('#ctl').innerHTML = !on ? '<button class="on" data-call="join">انضم للمكالمة</button>' :
    `<button class="${mic ? 'on' : ''}" data-call="mic">${mic ? '🎙️ كتم الصوت' : '🔇 شغّل المايك'}</button><button class="${cam ? 'on' : ''}" data-call="cam">${cam ? '📹 إيقاف الكاميرا' : '📷 تشغيل الكاميرا'}</button>
    <button data-call="flip">🔄 أمامية/خلفية</button><button data-call="hide">${hidden.size ? '👁 إظهار الفيديو' : '🙈 إخفاء العرض'}</button><button data-call="restart">🔁 إعادة تشغيل الصوت</button><button class="off" data-call="leave">مغادرة المكالمة</button>`;
}
function friendPage() {
  const el = Q('#p-friend');
  if (gate()) { el.innerHTML = '<h1>متابعة الصديق</h1>' + gate(); return; }
  if (!others().length) { el.innerHTML = '<h1>متابعة الصديق</h1><p class="mut">ادعُ صديقك إلى الغرفة ليظهر هنا.</p>'; return; }
  const today = num(dayKey());
  el.innerHTML = '<h1>متابعة الصديق</h1>' + others().map(f => {
    const days = f.days || {}, fresh = f.day === dayKey(), done = fresh ? (days[f.day]?.ex || []) : [];
    const cal = Array.from({ length: 28 }, (_, i) => today - 27 + i).map(n => { const d = days[key(n)], before = n < num(f.joined) && !d; return `<span class="${d?.done ? 'd' : d?.rest ? 'r' : !before && n < today ? 'x' : ''}">${+key(n).slice(8)}</span>`; }).join('');
    const hist = Object.keys(days).sort().reverse().filter(k => days[k].done || days[k].pct).slice(0, 14);
    return `<div class="box">${memberRow(f)}<p class="mut">آخر يوم أكمل فيه: ${f.lastDone || '—'} · الستريك 🔥 ${streakFor(f)} · الأفضل ${f.best || 0}</p></div>
    ${f.share === false ? '<div class="box mut">اختار عدم مشاركة تفاصيل التمارين.</div>' : `<div class="box"><h3>أكمل اليوم (${done.length})</h3><p>${done.map(E).join(' · ') || '—'}</p><h3>المتبقي (${fresh ? (f.left || []).length : '—'})</h3><p>${fresh ? (f.left || []).map(E).join(' · ') || '—' : 'لم يفتح الموقع اليوم'}</p></div>`}
    <div class="box"><h3>آخر 28 يومًا</h3><div class="cal">${cal}</div><p class="mut">أخضر: أكمل · أزرق: راحة · أحمر: فاته</p></div>
    ${f.share === false ? '' : `<div class="box"><h3>سجل التمارين</h3>${hist.map(k => `<p><b>${k}</b> · ${days[k].pct}% <span class="mut">${(days[k].ex || []).map(E).join('، ')}</span></p>`).join('') || '<p class="mut">لا سجل بعد.</p>'}</div>`}`;
  }).join('');
}
function badgesPage() {
  Q('#p-badges').innerHTML = `<h1>الإنجازات والتحديات 🏆</h1>${streakCard()}<div class="cards">${BADGES.map(([id, i, n]) => `<div class="medal ${act.badges[id] ? 'got' : 'locked'}"><i>${i}</i><b>${n}</b><div class="mut">${act.badges[id] || 'لم يتحقق بعد'}</div></div>`).join('')}</div>
  ${members.length > 1 ? `<h2>أعضاء الغرفة</h2>${members.map(m => `<div class="box"><div class="mem">${av(m)}<div><b>${E(m.name)}</b><div>${BADGES.filter(b => (m.badges || {})[b[0]]).map(b => b[1]).join(' ') || '—'}</div><div class="mut">🔥 ${streakFor(m)} · أفضل ${m.best || 0}</div></div></div></div>`).join('')}<p class="mut">كل واحد ينافس رقمه السابق. شجّعوا بعض 💚</p>` : ''}`;
}
function notesPage() {
  Q('#p-notes').innerHTML = `<h1>الإشعارات 🔔</h1>${notes().map(n => `<div class="box"><b>${E(n.name)}</b> ${E(n.text)}<div class="mut">${clock(n.t)}</div></div>`).join('') || '<p class="mut">لا إشعارات بعد.</p>'}`;
}
const PAGES = { home, room: roomPage, friend: friendPage, badges: badgesPage, notes: notesPage, workout: sessionBar };
function draw() {
  // لا نعيد رسم الصفحة أثناء الكتابة فيها
  const a = document.activeElement;
  if (!(a && a.matches('#auth input')) && !(B && !user && Q(`#p-${tab} #auth`))) PAGES[tab]();
  if (tab !== 'workout') sessionBar();
  drawBadge();
}
function go(t) {
  tab = t; document.querySelectorAll('.page').forEach(p => p.classList.toggle('on', p.id === 'p-' + t));
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('#auth').forEach(f => { if (f.closest('.page').id !== 'p-' + t) f.closest('.box').remove(); });
  if (t === 'notes') store.set('wt-read', Date.now());
  draw(); window.scrollTo(0, 0);
  if (t === 'workout') render();
}

/* ---------- الأحداث ---------- */
const shrink = (file, size) => new Promise((res, rej) => {
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => { const c = document.createElement('canvas'), m = Math.min(img.width, img.height); c.width = c.height = size; c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, size, size); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', .7)); };
  img.onerror = () => rej(new Error('تعذر قراءة الصورة')); img.src = url;
});
const say = text => text.trim() && rid && B.add(`rooms/${rid}/messages`, { uid: user.uid, name: profile.name, text: text.trim().slice(0, 300), t: Date.now() }).catch(fail);
const ERR = { 'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة.', 'auth/email-already-in-use': 'البريد مسجل مسبقًا، استخدم تسجيل الدخول.', 'auth/weak-password': 'كلمة المرور قصيرة.', 'auth/invalid-email': 'البريد غير صحيح.', 'permission-denied': 'لا تملك صلاحية لهذا.' };
const fail = e => toast(ERR[e.code] || (e.name === 'NotAllowedError' ? 'لم تسمح بالإذن. فعّله من إعدادات المتصفح.' : e.message));
async function invite(codeText) {
  const inv = await B.get('invites/' + codeText);
  if (!inv) return toast('رابط الدعوة غير صالح.');
  pendingJoin = { ...inv, code: codeText }; Q('#p-room').innerHTML = ''; go('room');
}
const DO = {
  train() { const [c, d] = todayPos(); cyc = c; day = d; go('workout'); if (!todayInfo().rest) startSession(); },
  start: startSession, pause() { setSession({ status: 'paused' }); event('pause', 'أوقف التمرين مؤقتًا'); },
  end() { const done = act.days[dayKey()]?.done; setSession({ status: done ? 'done' : 'idle' }); if (!done) toast('انتهت الجلسة دون إكمال كل التمارين، لم يُحتسب اليوم.'); },
  verify() { record(); publish(); draw(); },
  async create() { const name = Q('#rm-name').value.trim(); if (!name) return toast('اكتب اسم الغرفة.'); const f = Q('#rm-photo').files[0]; await createRoom(name, f ? await shrink(f, 200) : ''); Q('#rm-name').value = ''; },
  async joinlink() { const m = Q('#rm-link').value.match(/join=([a-z0-9]+)/i); if (!m) return toast('الرابط غير صحيح.'); await invite(m[1]); },
  accept: acceptInvite, decline() { pendingJoin = null; history.replaceState(null, '', location.pathname); draw(); },
  wa() { window.open('https://wa.me/?text=' + encodeURIComponent(`تعال تمرن معي في «${room.name}» 💪 ${inviteLink()}`), '_blank'); },
  async copy() { try { await navigator.clipboard.writeText(inviteLink()); toast('انتسخ الرابط ✓'); } catch (e) { prompt('انسخ الرابط', inviteLink()); } },
  leave: leaveRoom,
  async notif() { if (!window.Notification) return toast('المتصفح لا يدعم التنبيهات. في آيفون أضف الموقع للشاشة الرئيسية أولًا.'); toast(await Notification.requestPermission() === 'granted' ? 'تم. تعمل ما دام الموقع مفتوحًا.' : 'لم يتم السماح.'); },
  async logout() { await Call.leave(); await B.signOut(); },
  async reset() { const e = Q('#au-email').value; if (!e) return toast('اكتب بريدك أولًا.'); await B.reset(e); toast('أرسلنا رابط إعادة التعيين إلى بريدك.'); }
};
const CALL = {
  join: async () => { await Call.join(B, rid, user.uid); await Call.sync(members); await Call.mic(true); },
  mic: () => Call.mic(!Call.local.audio?.enabled), cam: () => Call.camera(!Call.local.video), flip: () => Call.flip(),
  hide() { hidden = hidden.size ? new Set() : new Set(members.map(m => m.id)); drawCall(); },
  restart: () => Call.restart(members), leave: () => Call.leave()
};
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  try {
    if (d.tab) go(d.tab);
    else if (d.do) await DO[d.do]();
    else if (d.call) await CALL[d.call]();
    else if (d.say) await say(d.say);
    else if (d.room) openRoom(d.room);
    else if (d.kick && confirm('إزالة العضو من الغرفة؟')) {
      // رابط جديد حتى لا يعود بالقديم
      const fresh = code(24);
      await B.del(`rooms/${rid}/members/${d.kick}`); await B.del('invites/' + room.invite);
      await B.set('invites/' + fresh, { rid, name: room.name, by: profile.name }); await B.set('rooms/' + rid, { invite: fresh });
    }
  } catch (err) { fail(err); }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  try {
    if (e.target.id === 'send') { const i = Q('#text'), v = i.value; i.value = ''; await say(v); }
    if (e.target.id === 'auth') {
      const email = Q('#au-email').value, pass = Q('#au-pass').value;
      document.activeElement.blur();
      if (e.submitter.value === 'up') { const n = Q('#au-name').value.trim(); if (!n) return toast('اكتب اسمك.'); store.set('wt-name', n); await B.signUp(email, pass); }
      else await B.signIn(email, pass);
    }
  } catch (err) { fail(err); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  try {
    if (t.id === 'my-name' && t.value.trim()) profile.name = t.value.trim();
    else if (t.id === 'my-photo' && t.files[0]) profile.photo = await shrink(t.files[0], 96);
    else if (t.id === 'my-share') profile.share = t.checked;
    else return;
    await B.set('users/' + user.uid, { name: profile.name, photo: profile.photo || '', share: profile.share !== false });
    publish(); toast('تم الحفظ ✓');
  } catch (err) { fail(err); }
});
Call.onchange = drawCall;
Call.ontalk = (id, on) => { const t = Q(`.tile[data-u="${id}"]`); if (t) t.classList.toggle('talk', on); };
Q('#bell').dataset.tab = 'notes';
Q('#theme').onclick = () => { const r = document.documentElement, dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; r.dataset.theme = dark ? 'light' : 'dark'; store.set('wt-theme', r.dataset.theme); };
// الموقع الأصلي لا يعرف وضعًا فاتحًا صريحًا؛ نضيفه
document.head.insertAdjacentHTML('beforeend', '<style>:root[data-theme=light]{--bg:#f2f4f8;--card:#fff;--ink:#10131a;--mut:#667085;--line:#e4e7ee;--acc:#e8462a;--ok:#12996a;--soft:#eef0f5}</style>');
if (store.get('wt-theme')) document.documentElement.dataset.theme = store.get('wt-theme');

/* ---------- الدخول ---------- */
async function signedIn(u) {
  user = u;
  if (!u) { closeRoom(); profile = null; rooms = []; draw(); return; }
  const saved = await B.get('users/' + u.uid) || {};
  // جهاز استخدمه حساب آخر: لا نخلط تقدم الحسابين
  if (store.get('wt-owner') && store.get('wt-owner') !== u.uid) { state.start = null; state.logs = {}; act = { days: {}, badges: {} }; session = { day: dayKey(), status: 'idle' }; }
  store.set('wt-owner', u.uid);
  if (saved.fit) {
    state.start = saved.fit.start ?? state.start;
    for (const [k, v] of Object.entries(saved.fit.logs || {})) { const l = state.logs[k] || (state.logs[k] = {}); for (const [x, n] of Object.entries(v)) l[x] = Math.max(l[x] || 0, n); }
  }
  if (saved.act) act = { days: { ...act.days, ...saved.act.days }, badges: { ...act.badges, ...saved.act.badges } };
  if (state.start == null) state.start = today();
  persist(); [cyc, day] = todayPos(); render();
  profile = { name: saved.name || store.get('wt-name') || u.email.split('@')[0], photo: saved.photo || '', share: saved.share !== false, rooms: saved.rooms || [] };
  await B.set('users/' + u.uid, { name: profile.name, photo: profile.photo, share: profile.share });
  record(); pushFit(); await loadRooms();
  const want = store.get('wt-room'), pick = rooms.find(r => r.id === want) || rooms[0];
  if (pick) openRoom(pick.id);
  const m = location.hash.match(/join=([a-z0-9]+)/i);
  if (m) await invite(m[1]); else draw();
}
if (!act.days[dayKey()]) record();
go(location.hash.includes('join=') ? 'room' : 'home');
if (B) B.ready.then(() => B.onAuth(u => signedIn(u).catch(fail))).catch(fail);
addEventListener('hashchange', () => { const m = location.hash.match(/join=([a-z0-9]+)/i); if (m && user) invite(m[1]).catch(fail); });
/* نبض الحضور وتحديث اليوم */
setInterval(() => {
  if (session.day !== dayKey()) { session = { day: dayKey(), status: 'idle' }; record(); [cyc, day] = todayPos(); render(); }
  members.forEach(m => m.online = Date.now() - (m.seen || 0) < 90000);
  if (user && rid) B.set(`rooms/${rid}/members/${user.uid}`, { seen: Date.now() }).catch(() => {});
  if (tab !== 'room' || !document.activeElement?.matches('input')) draw();
}, 30000);
window.WT = { streakOf, get members() { return members; }, get act() { return act; } };
})();
