/* Sample school, used only when config.js has no api link.
   It lives in this browser (localStorage), so trying things here changes nothing real. */
window.SH_DEMO = (function () {
  const KEY = ((typeof location !== 'undefined' && location.pathname.split('/')[1]) || 'site').toLowerCase() + ':sh_demo_db_v2';
  const H = {
    now: () => Date.now(),
    uuid: () => (crypto.randomUUID ? crypto.randomUUID() : 'id' + Math.random().toString(36).slice(2) + Date.now().toString(36)),
    rand: () => Math.random(),
    hash: s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return 'demo' + (h >>> 0).toString(16); },
    savePhoto: d => d, readPhoto: d => d
  };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  const ago = h => Date.now() - h * 36e5;
  const g = 'https://cap136.github.io/';
  const T = (name, url, cat, desc, roles) => ({ name, url, cat, desc, roles });

  function fresh() {
    const db = { settings: shDefaults(), _dirty: {} };
    db.settings.name = 'Maple Grove Academy';
    db.settings.tagline = 'A small private school where every learner belongs';
    db.settings.about = 'Maple Grove is a small K–8 private school with classrooms of 10 or fewer. Every student has a plan built around how they learn best, with teachers, therapists and families working as one team.';
    db.settings.contact = { address: '400 Maple Grove Road', phone: '(555) 555-0142', email: 'office@maplegrove.example', hours: 'Mon–Fri 7:30–3:30' };
    db.settings.joinCode = '';
    db.rooms = [
      { id: 'r1', name: 'Willow Room', grade: 'K–2', color: '#2f7d5b', ord: 0 },
      { id: 'r2', name: 'Oak Room', grade: '3–5', color: '#8a4fbf', ord: 1 },
      { id: 'r3', name: 'Cedar Room', grade: '6–8', color: '#c0561f', ord: 2 }
    ];
    const U = (id, name, email, role, rooms, extra) => Object.assign({ id, name, email, role, rooms, status: 'active', pin: '', salt: 's', token: '', tokenTs: 0, mustChange: false, fails: 0, lockUntil: 0, joined: ago(900), last: ago(2), child: '', note: '', page: {}, prefs: {} }, extra || {});
    db.users = [
      U('u1', 'Dana Rivera', 'admin@maplegrove.example', 'admin', [], { page: { color: '#1f4e79', title: 'Head of School', bio: 'Ask me about anything. My door is open before 8.', faves: 'Coffee: oat latte\nBook: The Explosive Child' } }),
      U('u2', 'Marcus Okafor', 'lead@maplegrove.example', 'lead', ['r1'], { page: { color: '#2f7d5b', title: 'Willow Room Lead · BCBA', bio: 'Data nerd and board game fan.' } }),
      U('u3', 'Lily Chen', 'teacher@maplegrove.example', 'teacher', ['r2'], { page: { color: '#8a4fbf', title: 'Oak Room Teacher', bio: 'Science Fridays are my favourite.' } }),
      U('u4', 'Jordan Lee', 'staff@maplegrove.example', 'staff', ['r1', 'r2'], { page: { color: '#c0561f', title: 'Paraprofessional · RBT' } }),
      U('u5', 'Amanda Price', 'family@maplegrove.example', 'family', ['r1'], { child: 'Eli (Willow Room)' }),
      U('u6', 'Sam Patel', 'sam@example.com', 'family', ['r2'], { status: 'pending', child: 'Maya', note: 'Maya starts in the Oak Room in January.' })
    ];
    db.users.forEach(u => { if (u.status === 'active') u.pin = H.hash(u.salt + ':1234'); });
    db.posts = [
      { id: 'p1', uid: 'u1', aud: 'staff', room: '', grp: '', title: 'Welcome back, team', text: 'Thank you for a smooth first week. PD Friday starts at 1:00 in the library. Snacks are on me.', photo: '', ts: ago(30), status: 'ok', pinned: true },
      { id: 'p2', uid: 'u4', aud: 'staff', room: '', grp: '', title: '', text: 'The Willow Room calm corner is finished. Come see it at lunch.', photo: '', ts: ago(5), status: 'ok', pinned: false },
      { id: 'p3', uid: 'u2', aud: 'family', room: 'r1', grp: '', title: 'Pumpkin science', text: 'Willow Room measured, weighed and floated pumpkins today. Ask your child which one sank first.', photo: '', ts: ago(20), status: 'ok', pinned: false },
      { id: 'p4', uid: 'u1', aud: 'family', room: 'all', grp: '', title: 'Picture day is next week', text: 'Forms went home in folders. Retakes are the following Monday.', photo: '', ts: ago(48), status: 'ok', pinned: true },
      { id: 'p5', uid: 'u3', aud: 'family', room: 'r2', grp: '', title: 'Oak Room reading goals', text: 'Every student set a reading goal this week. Ask about their book.', photo: '', ts: ago(1), status: 'pending', pinned: false },
      { id: 'p6', uid: 'u2', aud: 'group', room: '', grp: 'g1', title: 'Token boards', text: 'Sharing the new token board set for the K–2 rooms. Feedback welcome before Thursday.', photo: '', ts: ago(10), status: 'ok', pinned: false }
    ];
    db.comments = [
      { id: 'c1', pid: 'p3', uid: 'u5', text: 'Eli would not stop talking about this at dinner!', ts: ago(18) },
      { id: 'c2', pid: 'p1', uid: 'u3', text: 'Thank you Dana!', ts: ago(28) }
    ];
    db.reacts = [{ id: 'x1', pid: 'p3', uid: 'u5', r: 'Love it' }, { id: 'x2', pid: 'p1', uid: 'u2', r: 'Thank you' }, { id: 'x3', pid: 'p1', uid: 'u4', r: 'Thank you' }];
    db.letters = [
      { id: 'l1', from: 'u2', to: 'u4', text: 'Jordan, the way you handled the fire drill with Eli was textbook. He stayed calm the whole time because of you.', ts: ago(26), shout: true },
      { id: 'l2', from: 'u1', to: 'u3', text: 'Your science night plan is wonderful. Let me know what supplies you need.', ts: ago(50), shout: false }
    ];
    db.msgs = [
      { id: 'm1', from: 'u5', to: 'room:r1', text: 'Hi! Eli has a dentist appointment Thursday at 1:30, so I will pick him up at 1:00.', ts: ago(3), read: false },
      { id: 'm2', from: 'u2', to: 'u5', text: 'Thanks for letting us know. We will have him ready at the front office.', ts: ago(2), read: true }
    ];
    db.events = [
      { id: 'e1', title: 'Picture day', date: day(6), time: '08:30', end: '', where: 'Gym', aud: 'public', room: '', uid: 'u1' },
      { id: 'e2', title: 'Staff PD: data that drives decisions', date: day(2), time: '13:00', end: '15:15', where: 'Library', aud: 'staff', room: '', uid: 'u1' },
      { id: 'e3', title: 'Willow Room family breakfast', date: day(9), time: '08:00', end: '', where: 'Willow Room', aud: 'family', room: 'r1', uid: 'u2' },
      { id: 'e4', title: 'Open house for new families', date: day(15), time: '18:00', end: '19:30', where: 'Main hall', aud: 'public', room: '', uid: 'u1' }
    ];
    db.news = [
      { id: 'n1', title: 'Enrollment is open for next year', text: 'Tours run every Tuesday morning. Call the office to book one.', aud: 'public', ts: ago(70), until: '', uid: 'u1' },
      { id: 'n2', title: 'New sign-in for staff', text: 'Everyone now signs in with their school email and PIN. Ask Dana if you need a new PIN.', aud: 'staff', ts: ago(40), until: '', uid: 'u1' },
      { id: 'n3', title: 'Early dismissal Friday', text: 'School ends at 12:30 this Friday for staff training.', aud: 'family', ts: ago(6), until: '', uid: 'u1' }
    ];
    db.tools = [
      T('Teacher Dash', g + 'teacher_dash/', 'Classroom', 'Classroom control panel', ['admin', 'lead', 'teacher']),
      T('Visuals Studio', g + 'VisualsStudio/', 'Classroom', 'Visual timers, routines and choice boards', ['admin', 'lead', 'teacher', 'staff']),
      T('Lesson Planner', g + 'LessonPlanner/', 'Classroom', 'Lesson plan library and planner', ['admin', 'lead', 'teacher']),
      T('made4u', g + 'made4u/', 'Classroom', 'Adapted worksheets by skill level', ['admin', 'lead', 'teacher']),
      T('Social Story Builder', g + 'SocialStoryBuilder/', 'Classroom', 'Build social stories with visuals', ['admin', 'lead', 'teacher', 'staff']),
      T('aac4me', g + 'aac4me/', 'Classroom', 'AAC talk boards', ['admin', 'lead', 'teacher', 'staff', 'family']),
      T('Behavior Hub', '', 'Behavior & Data', 'Behavior plans and data (connect your copy)', ['admin', 'lead']),
      T('MSWOR Preference Assessment', '', 'Behavior & Data', 'Preference assessment app (connect your copy)', ['admin', 'lead']),
      T('RBT Supervision Tracker', '', 'Behavior & Data', 'Supervision logging (connect your copy)', ['admin', 'lead']),
      T('IEP Caseload Tracker', '', 'Behavior & Data', 'Provider caseloads (connect your copy)', ['admin', 'lead']),
      T('PATHS Extended', g + 'paths-extended/', 'SEL & Training', 'PATHS games and activities', ['admin', 'lead', 'teacher', 'staff']),
      T('Behavior Lessons', g + 'behavior-lessons/', 'SEL & Training', 'Behavior lessons', ['admin', 'lead', 'teacher', 'staff']),
      T('Staff Training', g + 'staff-training/', 'SEL & Training', 'Staff training lessons', ['admin', 'lead', 'teacher', 'staff']),
      T('Brain Games', g + 'brain-games/', 'SEL & Training', 'Regulated brain games', ['admin', 'lead', 'teacher', 'staff', 'family']),
      T('Behavior Sim', g + 'behavior-sim/', 'SEL & Training', 'Practice behavior scenarios', ['admin', 'lead', 'teacher', 'staff']),
      T('Site Scheduling', '', 'Operations', 'Staff schedules (connect your copy)', ['admin', 'lead']),
      T('Break Spaces', '', 'Operations', 'Break room check-in (connect your copy)', ['admin', 'lead', 'teacher', 'staff']),
      T('Timeline Builder', g + 'TimelineBuilder/', 'Operations', 'School year timeline', ['admin', 'lead', 'teacher']),
      T('Activity Recipes', g + 'ActivityRecipes/', 'Families', 'Visual recipes for crafts and activities', ['admin', 'lead', 'teacher', 'staff', 'family', 'public'])
    ].map((t, i) => Object.assign({ id: 't' + i, ord: i, hidden: false, signin: !t.url }, t));
    const mon = (() => { const d = new Date(); const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k + (d.getDay() === 0 || d.getDay() === 6 ? 7 : 0)); return iso(d); })();
    const wd = n => { const d = new Date(mon + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
    db.spaces = [['Gym', '#1f4e79'], ['Tolley Town', '#2f7d5b'], ['Gross Motor', '#c0561f'], ['Leisure Lounge', '#8a4fbf'], ['Kitchen', '#b3392f'], ['Art Room', '#0f7c8c']].map(([name, color], i) => ({ id: 's' + i, name, color, ord: i, notes: '' }));
    const B = (id, sid, title, grp, uid, date, time, endTime, freq, extra) => Object.assign({ id, sid, title, grp, uid, date, endDate: '', time, endTime, freq, until: '', desc: '', spots: '', status: 'ok', ts: ago(50), note: '' }, extra || {});
    db.bookings = [
      B('b1', 's0', 'Scooter Game', 'Axolotls', 'u2', wd(-28), '11:30', '12:15', 'weekly', { desc: 'Scooters', spots: '4' }),
      B('b2', 's2', 'Obstacle course', 'Willow Room', 'u2', wd(-14), '09:30', '10:15', 'daily'),
      B('b3', 's4', 'Cooking group: snack prep', 'Oak Room', 'u3', wd(-21), '13:00', '14:00', 'weekly', { desc: 'Life skills: following a visual recipe', spots: '2' }),
      B('b4', 's5', 'Clay and painting', 'Cedar Room', 'u1', wd(2), '10:00', '11:30', 'once'),
      B('b5', 's1', 'Community helpers pretend play', 'Willow Room', 'u4', wd(-7), '14:00', '14:45', 'biweekly'),
      B('b6', 's3', 'Movie and calm-down time', 'Oak Room', 'u3', wd(4), '13:30', '14:30', 'once', { status: 'pending', ts: ago(3), desc: 'Reward for meeting the class goal' }),
      B('b7', 's0', 'Field day practice', 'All grades', 'u4', wd(8), '09:00', '11:00', 'once', { endDate: wd(9), status: 'pending', ts: ago(1) })
    ];
    db.settings.specialDays = [{ date: wd(4), note: 'Early dismissal 12:30' }];
    db.groups = [{ id: 'g1', name: 'K–2 Team', desc: 'Planning for the Willow Room and K–2 supports', members: ['u1', 'u2', 'u4'], owner: 'u2', ts: ago(100) }];
    return db;
  }

  let db;
  function get() { if (db) return db; try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { db = null; } if (!db || !db.users) db = fresh(); db._dirty = {}; return db; }
  function save() { try { const c = Object.assign({}, db); delete c._dirty; delete c._pinFor; localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { } }
  return {
    H,
    call(body) { const d = get(); const r = shHandle(d, JSON.parse(JSON.stringify(body)), H); save(); return JSON.parse(JSON.stringify(r)); },
    as(role) { const d = get(); const u = d.users.find(x => x.role === role && x.status === 'active'); if (!u) return ''; u.token = H.uuid(); u.tokenTs = Date.now(); save(); return u.token; },
    reset() { db = fresh(); save(); }
  };
})();
