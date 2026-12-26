'use strict';
/* طبقة رقيقة فوق Firebase (Auth + Firestore). لا يرى بقية الكود Firebase مباشرة. */
window.Backend = (() => {
  if (!window.FIREBASE_CONFIG) return null;
  let auth, db;
  const V = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';
  const load = n => new Promise((res, rej) => { const s = document.createElement('script'); s.src = V + n + '-compat.js'; s.onload = res; s.onerror = () => rej(new Error('تعذر تحميل Firebase، تأكد من الإنترنت.')); document.head.appendChild(s); });
  const ready = (async () => {
    await load('app'); await Promise.all([load('auth'), load('firestore')]);
    firebase.initializeApp(window.FIREBASE_CONFIG);
    auth = firebase.auth(); db = firebase.firestore();
  })();
  const query = (path, o = {}) => {
    let q = db.collection(path);
    if (o.where) q = q.where(o.where[0], '==', o.where[1]);
    if (o.order) q = q.orderBy(o.order);
    if (o.last) q = q.limitToLast(o.last);
    return q;
  };
  return {
    ready,
    onAuth: cb => auth.onAuthStateChanged(u => cb(u && { uid: u.uid, email: u.email })),
    signUp: (e, p) => auth.createUserWithEmailAndPassword(e, p),
    signIn: (e, p) => auth.signInWithEmailAndPassword(e, p),
    reset: e => auth.sendPasswordResetEmail(e),
    signOut: () => auth.signOut(),
    get: async p => { const s = await db.doc(p).get(); return s.exists ? s.data() : null; },
    set: (p, data, merge = true) => db.doc(p).set(data, { merge }),
    del: p => db.doc(p).delete(),
    add: (p, data) => db.collection(p).add(data).then(r => r.id),
    watch: (p, cb, fail) => db.doc(p).onSnapshot(s => cb(s.exists ? s.data() : null), fail || (() => {})),
    watchCol: (p, o, cb, fail) => query(p, o).onSnapshot(s => (s.empty && s.metadata.fromCache) || cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), fail || (() => {}))
  };
})();
