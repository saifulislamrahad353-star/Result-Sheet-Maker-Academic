import { ADMIN_EMAIL, firebaseConfig } from './config.js';
const root = document.documentElement;
const gate = document.createElement('div');
gate.id = 'gate';
gate.innerHTML = '<h2>🔒 অনুমোদিত ব্যবহারকারী</h2><p id="msg">অপেক্ষা করুন…</p><button id="login" hidden>Google দিয়ে লগইন</button>';

if (!firebaseConfig.apiKey) {
  root.classList.remove('locked');
  document.body.insertAdjacentHTML('afterbegin', '<p style="margin:0;padding:8px;background:#fee2e2;text-align:center">⚠️ লগইন এখনো চালু হয়নি। config.js পূরণ করুন।</p>');
} else {
  document.body.append(gate);
  const msg = gate.querySelector('#msg'), login = gate.querySelector('#login');
  try {
    const base = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';
    const [{ initializeApp }, A, F] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(base + n + '.js')));
    const app = initializeApp(firebaseConfig), auth = A.getAuth(app), db = F.getFirestore(app);
    const admin = ADMIN_EMAIL.trim().toLowerCase();
    login.onclick = () => A.signInWithPopup(auth, new A.GoogleAuthProvider()).catch(e => msg.textContent = 'লগইন হয়নি: ' + e.code);
    A.onAuthStateChanged(auth, async user => {
      root.classList.add('locked');
      document.getElementById('userbar')?.remove();
      login.hidden = !!user;
      if (!user) { msg.textContent = 'আপনার অনুমোদিত Gmail দিয়ে লগইন করুন।'; return; }
      const email = user.email.toLowerCase();
      let ok = email === admin;
      if (!ok) try { ok = (await F.getDoc(F.doc(db, 'allowed', email))).exists(); } catch {}
      if (!ok) { msg.textContent = email + ' — এই ইমেইলের অনুমতি নেই।'; await A.signOut(auth); msg.textContent = email + ' — এই ইমেইলের অনুমতি নেই।'; return; }
      root.classList.remove('locked');
      const bar = document.createElement('div');
      bar.id = 'userbar'; bar.className = 'panel';
      const out = document.createElement('button');
      out.textContent = 'লগআউট (' + email + ')';
      out.onclick = () => A.signOut(auth).then(() => location.reload());
      bar.append(out);
      document.querySelector('main').append(bar);
      if (email === admin) adminPanel(bar, F, db);
    });
  } catch (e) {
    msg.textContent = 'লগইন সার্ভিস চালু করা যায়নি। ইন্টারনেট ও config.js দেখুন।';
  }
}

function adminPanel(bar, F, db) {
  bar.insertAdjacentHTML('afterbegin', '<h3>অ্যাডমিন: অনুমোদিত ইমেইল</h3><input id="newmail" type="email" placeholder="name@gmail.com"><button id="addmail">অ্যাক্সেস দিন</button><div id="mails"></div>');
  const list = bar.querySelector('#mails'), input = bar.querySelector('#newmail');
  const show = async () => {
    const snap = await F.getDocs(F.collection(db, 'allowed'));
    list.replaceChildren(...snap.docs.map(d => {
      const b = document.createElement('button');
      b.textContent = '❌ ' + d.id + ' — অ্যাক্সেস বাতিল';
      b.onclick = () => F.deleteDoc(d.ref).then(show);
      return b;
    }));
  };
  bar.querySelector('#addmail').onclick = async () => {
    const mail = input.value.trim().toLowerCase();
    if (!mail.includes('@') || mail.includes('/')) return alert('সঠিক ইমেইল লিখুন।');
    try { await F.setDoc(F.doc(db, 'allowed', mail), { added: Date.now() }); input.value = ''; show(); }
    catch { alert('সেভ হয়নি। Firestore Rules দেখুন।'); }
  };
  show().catch(() => list.textContent = 'তালিকা আনা যায়নি। Firestore Rules দেখুন।');
}
