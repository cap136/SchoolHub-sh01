/* =====================================================================
   SchoolHub core: the rules for who can see and do what.
   The same file runs in two places:
   - on the site, for sample mode (no Google Sheet connected yet)
   - in Apps Script, pasted in as Core.gs next to Code.gs
   so the sample site and the real school behave the same way.
   ===================================================================== */

var SH_VERSION = '1.5';

/* Sheet tabs and their columns. Columns in SH_JSON hold lists or settings as text. */
var SH_COLS = {
  users:    ['id', 'name', 'email', 'role', 'rooms', 'status', 'pin', 'salt', 'token', 'tokenTs', 'mustChange', 'fails', 'lockUntil', 'joined', 'last', 'child', 'note', 'page', 'prefs'],
  rooms:    ['id', 'name', 'grade', 'color', 'ord'],
  posts:    ['id', 'uid', 'aud', 'room', 'grp', 'title', 'text', 'photo', 'ts', 'status', 'pinned'],
  comments: ['id', 'pid', 'uid', 'text', 'ts'],
  reacts:   ['id', 'pid', 'uid', 'r'],
  letters:  ['id', 'from', 'to', 'text', 'ts', 'shout'],
  msgs:     ['id', 'from', 'to', 'text', 'ts', 'read'],
  events:   ['id', 'title', 'date', 'time', 'end', 'where', 'aud', 'room', 'uid'],
  news:     ['id', 'title', 'text', 'aud', 'ts', 'until', 'uid'],
  tools:    ['id', 'name', 'url', 'cat', 'desc', 'roles', 'ord', 'hidden', 'signin'],
  groups:   ['id', 'name', 'desc', 'members', 'owner', 'ts'],
  spaces:   ['id', 'name', 'color', 'ord', 'notes'],
  bookings: ['id', 'sid', 'title', 'grp', 'uid', 'date', 'endDate', 'time', 'endTime', 'freq', 'until', 'desc', 'spots', 'status', 'ts', 'note'],
  pageedits: ['id', 'data', 'ts', 'uid'],
  pagepics: ['id', 'url', 'ts']
};
/* Columns kept as plain text in the sheet so Google Sheets does not turn them into dates. */
var SH_TEXT = { events: ['date', 'time', 'end'], news: ['until'], bookings: ['date', 'endDate', 'time', 'endTime', 'until'] };
var SH_JSON = { users: ['rooms', 'page', 'prefs'], tools: ['roles'], groups: ['members'] };
var SH_TABLES = Object.keys(SH_COLS);

var SH_ROLES = ['admin', 'lead', 'teacher', 'staff', 'family'];
var SH_STAFF = ['admin', 'lead', 'teacher', 'staff'];

/* Features a school can turn on or off (Admin, Features). */
var SH_FEATURES = [
  ['start', 'Start here page', 'A welcome page for new staff and families: first steps, where everything is, key links, who to ask and an FAQ. New people land here first.'],
  ['publicSite', 'Public school page', 'The page anyone sees before signing in: about, announcements, calendar, contact.'],
  ['staffFeed', 'Staff feed', 'Posts, photos and replies only staff can see.'],
  ['familyFeed', 'Family feed', 'School and classroom posts that signed-in families can read, react to and reply to.'],
  ['letters', 'Staff letters and shout-outs', 'Notes from one staff member to another. Shout-outs also show on the staff feed.'],
  ['pages', 'Staff pages', 'Each staff member decorates their own page: colour, banner, about me, favourites.'],
  ['groups', 'Collab groups', 'Small spaces for a team, grade level or committee to share plans and posts.'],
  ['messages', 'Family messages', 'Families send a message to the staff in their child\'s classroom.'],
  ['tools', 'Tool network', 'The school\'s list of tools and sites, shown to the roles you pick.'],
  ['calendar', 'Calendar', 'Events for the public, staff, families or one classroom.'],
  ['news', 'Announcements', 'Short notices at the top of dashes and the public page.'],
  ['directory', 'Staff directory', 'Staff and families can see who works in each classroom.'],
  ['spaces', 'Spaces (room booking)', 'Staff see every shared space for the week, book activities and request a space. Approvers say yes or no.']
];

/* What each role can do (Admin, Roles). */
var SH_PERMS = [
  ['postStaff', 'Post on the staff feed'],
  ['postFamily', 'Post to families'],
  ['approve', 'Approve posts and join requests'],
  ['people', 'Add people and give PINs'],
  ['rooms', 'Set up classrooms'],
  ['events', 'Add calendar events'],
  ['news', 'Post announcements'],
  ['toolsEdit', 'Edit the tool network'],
  ['spaces', 'Approve space requests and set up spaces'],
  ['pages', 'Edit how pages look (Edit page)'],
  ['settings', 'Change school settings and features']
];

function shDefaults() {
  return {
    name: 'Your School',
    tagline: 'A small private school where every learner belongs',
    logo: '',
    accent: '#1f4e79',
    accent2: '#e9a23b',
    font: 'classic',
    about: 'Tell families about your school here. Admins can tap this text to change it.',
    contact: { address: '123 School Street', phone: '(555) 555-0100', email: 'office@yourschool.org', hours: 'Mon–Fri 7:30–3:30' },
    roleNames: { admin: 'Admin', lead: 'Classroom Lead', teacher: 'Teacher', staff: 'Support Staff', family: 'Family' },
    features: { start: true, publicSite: true, staffFeed: true, familyFeed: true, letters: true, pages: true, groups: true, messages: true, tools: true, calendar: true, news: true, directory: true, spaces: true },
    perms: {
      admin:   { postStaff: true, postFamily: true, approve: true, people: true, rooms: true, events: true, news: true, toolsEdit: true, spaces: true, pages: true, settings: true },
      lead:    { postStaff: true, postFamily: true, approve: true, people: true, rooms: false, events: true, news: true, toolsEdit: false, spaces: true, settings: false },
      teacher: { postStaff: true, postFamily: true, approve: false, people: false, rooms: false, events: true, news: false, toolsEdit: false, settings: false },
      staff:   { postStaff: true, postFamily: false, approve: false, people: false, rooms: false, events: false, news: false, toolsEdit: false, settings: false },
      family:  { postStaff: false, postFamily: false, approve: false, people: false, rooms: false, events: false, news: false, toolsEdit: false, settings: false }
    },
    spaceRules: { ahead: 30, days: 3, start: '07:30', end: '15:30' },
    specialDays: [],
    approveFamilyPosts: true,
    approveStaffPosts: false,
    familyReplies: true,
    reactions: ['Like', 'Thank you', 'Celebrate', 'Love it'],
    emojiTabs: false,
    joinCode: '',
    toolCats: ['Classroom', 'Behavior & Data', 'SEL & Training', 'Operations', 'Families'],
    dash: {
      staff: ['today', 'news', 'approvals', 'inbox', 'tools', 'calendar', 'feed', 'letters', 'note'],
      family: ['today', 'news', 'feed', 'calendar', 'inbox', 'tools']
    },
    start: {
      staffWelcome: 'Welcome to the team! Everything you need for school lives here: your dash, the staff feed, messages with families, the calendar and our tools. Work through the first steps below, then use this page any time you need a link or an answer.',
      familyWelcome: 'Welcome! This is where you will find news from school and your child\'s classroom, message your child\'s team and see what is coming up. Start with the first steps below. You can come back to this page any time.',
      steps: [],
      links: [],
      faq: [
        { id: 'f1', aud: 'all', q: 'I forgot my PIN. What do I do?', a: 'Ask the office or an admin for a new one-time PIN. Sign in with your email and that PIN, then pick a new PIN. After five wrong tries your account locks for 15 minutes, so wait and try again.' },
        { id: 'f2', aud: 'all', q: 'How do I put this site on my phone\'s home screen?', a: 'iPhone: open the site in Safari, tap the Share button, then Add to Home Screen. Android: open it in Chrome, tap the three dots, then Add to Home screen. It then opens like an app.' },
        { id: 'f3', aud: 'all', q: 'How long do I stay signed in?', a: '30 days on each phone or computer. On a shared computer, tap Sign out at the top when you are done.' },
        { id: 'f4', aud: 'staff', q: 'Who can see what I post?', a: 'Staff Feed posts are only for staff. Family Feed posts go to the families in the classroom you pick, or every family if you pick Whole school. Group posts are only for that group.' },
        { id: 'f5', aud: 'staff', q: 'Why does my post say it is waiting?', a: 'Your school asks an approver to check some posts first. Everyone sees it as soon as it is approved.' },
        { id: 'f6', aud: 'staff', q: 'How do I change what is on my dash?', a: 'Drag the dots on a card to move it. Tap the small x to hide it. Hidden cards wait at the bottom of the dash so you can add them back. It saves for your phone and computer.' },
        { id: 'f7', aud: 'staff', q: 'How do I book a room or shared space?', a: 'Open Spaces, tap an empty time and fill in the request. An approver says yes or no, and you will see it on the grid.' },
        { id: 'f8', aud: 'staff', q: 'Some tools say they use their own sign-in. Why?', a: 'Tools that hold student data live in the school\'s own Google account and ask you to sign in there. Ask an admin if you need access to one.' },
        { id: 'f9', aud: 'staff', q: 'Who do I ask for help?', a: 'Start with your classroom lead. For accounts, PINs, classrooms and school settings, ask an admin.' },
        { id: 'f10', aud: 'family', q: 'Who can see my child\'s information?', a: 'Only the staff who work with your child and the school\'s admins. Other families never see your details or your messages.' },
        { id: 'f11', aud: 'family', q: 'How do I reach my child\'s teacher?', a: 'Open Messages and write to your child\'s classroom. Every staff member on that classroom team can read it and answer.' },
        { id: 'f12', aud: 'family', q: 'What will I see in Class News?', a: 'Posts for the whole school and for your child\'s classroom. You can react and reply to them.' },
        { id: 'f13', aud: 'family', q: 'Can another family member get an account?', a: 'Yes. They tap \'New here? Ask for an account\' on the school page, or ask the office to add them.' }
      ]
    }
  };
}

/* The Start here page: welcome text, extra first steps, key links and FAQ. Each item is for 'all', 'staff' or 'family'. */
function shCleanStart_(s) {
  var d = shDefaults().start; s = s && typeof s === 'object' ? s : {};
  var aud = function (a) { return ['all', 'staff', 'family'].indexOf(a) > -1 ? a : 'all'; };
  var url = function (u) { u = shStr_(u, 500).trim(); return /^https?:\/\//i.test(u) ? u : ''; };
  var list = function (a, f) { return Array.isArray(a) ? a.slice(0, 100).map(function (x, i) { x = x && typeof x === 'object' ? x : {}; var o = f(x); o.id = shStr_(x.id, 60) || ('i' + i); o.aud = aud(x.aud); return o; }) : []; };
  return {
    staffWelcome: shStr_(s.staffWelcome != null ? s.staffWelcome : d.staffWelcome, 2000),
    familyWelcome: shStr_(s.familyWelcome != null ? s.familyWelcome : d.familyWelcome, 2000),
    steps: list(s.steps != null ? s.steps : d.steps, function (x) { return { text: shStr_(x.text, 200), url: url(x.url) }; }),
    links: list(s.links != null ? s.links : d.links, function (x) { return { name: shStr_(x.name, 100), url: url(x.url), note: shStr_(x.note, 200) }; }),
    faq: list(s.faq != null ? s.faq : d.faq, function (x) { return { q: shStr_(x.q, 300), a: shStr_(x.a, 3000) }; })
  };
}
function shStartFor(start, who) {
  var st = shCleanStart_(start), f = function (x) { return x.aud === 'all' || x.aud === who; };
  return { staffWelcome: who === 'staff' ? st.staffWelcome : '', familyWelcome: who === 'family' ? st.familyWelcome : '', steps: st.steps.filter(f), links: st.links.filter(f), faq: st.faq.filter(f) };
}

/* ---------------- small helpers ---------------- */
function shNow_(H) { return H.now(); }
function shStr_(v, n) { v = v == null ? '' : String(v); return n ? v.slice(0, n) : v; }
function shTrue_(v) { return v === true || v === 'TRUE' || v === 'true' || v === 1; }
function shFind_(list, id) { for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(id)) return list[i]; return null; }
function shRemove_(db, t, test) { var before = db[t].length; db[t] = db[t].filter(function (r) { return !test(r); }); if (db[t].length !== before) db._dirty[t] = 1; }
function shTouch_(db, t) { db._dirty[t] = 1; }
function shIsStaff(u) { return !!u && SH_STAFF.indexOf(u.role) > -1; }
function shCan(db, u, perm) { if (!u) return false; var p = (db.settings.perms || {})[u.role] || {}; return u.role === 'admin' || shTrue_(p[perm]); }
function shOn(db, f) { return !!(db.settings.features || {})[f]; }
function shRooms_(u) { return Array.isArray(u && u.rooms) ? u.rooms.map(String) : []; }
function shShares_(a, b) { var B = shRooms_(b); return shRooms_(a).some(function (r) { return B.indexOf(r) > -1; }); }
function shPin_(H) { return String(100000 + Math.floor(H.rand() * 900000)); }
function shErr_(msg, extra) { var o = { ok: false, error: msg }; if (extra) for (var k in extra) o[k] = extra[k]; return o; }

/* ---------------- spaces (room booking) ---------------- */
function shUTC_(d) { return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)); }
function shDays_(a, b) { return Math.round((shUTC_(b) - shUTC_(a)) / 864e5); }
function shAddDays_(d, n) { return new Date(shUTC_(d) + n * 864e5).toISOString().slice(0, 10); }
function shDow_(d) { return new Date(shUTC_(d)).getUTCDay(); }
function shMin_(t) { var m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; }
function shIsDate_(d) { return /^\d{4}-\d{2}-\d{2}$/.test(d || ''); }
/* Does a booking happen on this day? Repeats skip Saturdays and Sundays. */
function shOccurs(b, d) {
  if (!shIsDate_(b.date) || d < b.date) return false;
  var f = b.freq || 'once';
  if (f === 'once') return d <= (b.endDate || b.date);
  if (b.until && d > b.until) return false;
  var dow = shDow_(d); if (dow === 0 || dow === 6) return false;
  if (f === 'daily') return true;
  var n = shDays_(b.date, d);
  if (f === 'weekly') return n % 7 === 0;
  if (f === 'biweekly') return n % 14 === 0;
  return false;
}
/* Other bookings in the same space at overlapping times (looks up to a year ahead). */
function shClashes(db, nb, skipId) {
  var out = [], start = nb.date; if (!shIsDate_(start)) return out;
  var last = (nb.freq || 'once') === 'once' ? (nb.endDate || start) : (nb.until || shAddDays_(start, 180));
  if (shDays_(start, last) > 370) last = shAddDays_(start, 370);
  var s1 = shMin_(nb.time), e1 = shMin_(nb.endTime); if (s1 == null) return out; if (e1 == null || e1 <= s1) e1 = s1 + 60;
  for (var d = start; d <= last && out.length < 6; d = shAddDays_(d, 1)) {
    if (!shOccurs(nb, d)) continue;
    db.bookings.forEach(function (b) {
      if (String(b.id) === String(skipId) || b.status === 'denied' || String(b.sid) !== String(nb.sid) || !shOccurs(b, d)) return;
      var s2 = shMin_(b.time), e2 = shMin_(b.endTime); if (s2 == null) return; if (e2 == null || e2 <= s2) e2 = s2 + 60;
      if (s1 < e2 && s2 < e1 && out.length < 6) out.push({ date: d, id: b.id, title: b.title, status: b.status, time: b.time });
    });
  }
  return out;
}
/* Booking rules from Admin, Spaces: how far ahead, and how many days in a row. */
function shRuleNotes(db, nb, today) {
  var r = db.settings.spaceRules || {}, out = [];
  if (shIsDate_(nb.date) && r.ahead && shDays_(today, nb.date) > +r.ahead) out.push('More than ' + r.ahead + ' days ahead.');
  if ((nb.freq || 'once') === 'once' && nb.endDate && r.days && shDays_(nb.date, nb.endDate) + 1 > +r.days) out.push('Longer than ' + r.days + ' days in a row.');
  if (shIsDate_(nb.date) && shDays_(today, nb.date) < 0) out.push('That date has already passed.');
  return out;
}

/* What a person (or the public) is allowed to see of a post. */
function shSeesPost(db, u, p) {
  if (!u) return false;
  if (p.status === 'pending') return String(p.uid) === String(u.id) || shCan(db, u, 'approve');
  if (p.aud === 'staff') return shIsStaff(u) && shOn(db, 'staffFeed');
  if (p.aud === 'group') { var g = shFind_(db.groups, p.grp); return !!g && shIsStaff(u) && (u.role === 'admin' || (g.members || []).map(String).indexOf(String(u.id)) > -1); }
  if (p.aud === 'family') {
    if (!shOn(db, 'familyFeed')) return false;
    if (shIsStaff(u)) return true;
    return !p.room || p.room === 'all' || shRooms_(u).indexOf(String(p.room)) > -1;
  }
  return false;
}
function shSeesAud_(db, u, aud, room) {
  if (aud === 'public') return true;
  if (!u) return false;
  if (shIsStaff(u)) return true;
  if (aud === 'staff') return false;
  return !room || room === 'all' || shRooms_(u).indexOf(String(room)) > -1;
}

function shPublicUser_(db, u, viewer) {
  var o = { id: u.id, name: u.name, role: u.role, rooms: shRooms_(u), page: u.page || {}, status: u.status };
  if (viewer && (String(viewer.id) === String(u.id) || shCan(db, viewer, 'people'))) {
    o.email = u.email; o.child = u.child; o.note = u.note; o.joined = u.joined; o.last = u.last; o.mustChange = shTrue_(u.mustChange);
  } else if (viewer && shIsStaff(viewer) && shIsStaff(u)) { o.email = u.email; }
  if (viewer && String(viewer.id) === String(u.id)) o.prefs = u.prefs || {};
  return o;
}

function shPublicSettings_(db) {
  var s = db.settings, o = {};
  ['name', 'tagline', 'logo', 'accent', 'accent2', 'font', 'about', 'contact', 'roleNames', 'features', 'emojiTabs', 'toolCats', 'reactions', 'approveFamilyPosts', 'approveStaffPosts', 'familyReplies', 'dash', 'spaceRules', 'specialDays'].forEach(function (k) { o[k] = s[k]; });
  o.needsCode = !!s.joinCode;
  return o;
}

/* Page edits made with Edit page: one row per page (the part of the address after #). */
function shPageEdits_(db, only) {
  var o = {};
  (db.pageedits || []).forEach(function (r) { if (only && only.indexOf(String(r.id)) < 0) return; try { o[r.id] = JSON.parse(r.data); } catch (e) { } });
  return o;
}
function shPagePics_(db) { var o = {}; (db.pagepics || []).forEach(function (r) { if (r.url) o[r.id] = r.url; }); return o; }

/* Everything the public page needs: no sign-in. */
function shPublic(db) {
  var today = new Date().toISOString().slice(0, 10);
  return {
    ok: true,
    settings: shPublicSettings_(db),
    news: shOn(db, 'news') ? db.news.filter(function (n) { return n.aud === 'public' && (!n.until || n.until >= today); }) : [],
    events: shOn(db, 'calendar') ? db.events.filter(function (e) { return e.aud === 'public' && e.date >= today; }) : [],
    tools: shOn(db, 'tools') ? db.tools.filter(function (t) { return !shTrue_(t.hidden) && (t.roles || []).indexOf('public') > -1; }) : [],
    rooms: db.rooms.map(function (r) { return { id: r.id, name: r.name, grade: r.grade, color: r.color, ord: r.ord }; }),
    pageEdits: shPageEdits_(db, ['home', '_site']),
    pagePics: shPagePics_(db)
  };
}

/* Everything one signed-in person is allowed to see. */
function shView(db, me) {
  var staff = shIsStaff(me), today = new Date().toISOString().slice(0, 10);
  var posts = db.posts.filter(function (p) { return shSeesPost(db, me, p); });
  var pids = {}; posts.forEach(function (p) { pids[p.id] = 1; });
  /* Families see the staff in their classrooms in full, and just the name and role of anyone
     who wrote a post, reply or message they can see. They never see other families' details. */
  var seen = {};
  if (!staff) {
    posts.forEach(function (p) { seen[p.uid] = 1; });
    db.comments.forEach(function (c) { if (pids[c.pid]) seen[c.uid] = 1; });
    db.msgs.forEach(function (m) { if (String(m.to) === String(me.id) || String(m.from) === String(me.id)) { seen[m.from] = 1; seen[m.to] = 1; } });
  }
  var users = [];
  db.users.forEach(function (u) {
    if (String(u.id) === String(me.id)) users.push(shPublicUser_(db, u, me));
    else if (u.status === 'pending') { if (shCan(db, me, 'approve') || shCan(db, me, 'people')) users.push(shPublicUser_(db, u, me)); }
    else if (staff || (shIsStaff(u) && shShares_(me, u))) users.push(shPublicUser_(db, u, me));
    else if (seen[u.id]) users.push({ id: u.id, name: u.name, role: u.role, rooms: [], page: shIsStaff(u) ? { color: (u.page || {}).color, title: (u.page || {}).title } : {}, status: u.status, lite: true });
  });
  var out = {
    ok: true, version: SH_VERSION,
    me: shPublicUser_(db, me, me),
    settings: shPublicSettings_(db),
    users: users,
    rooms: db.rooms,
    posts: posts.map(function (p) { var c = {}; for (var k in p) c[k] = p[k]; c.hasPhoto = !!p.photo; if (c.photo && String(c.photo).indexOf('data:') !== 0) c.photo = ''; return c; }),
    comments: db.comments.filter(function (c) { return pids[c.pid]; }),
    reacts: db.reacts.filter(function (r) { return pids[r.pid]; }),
    letters: staff && shOn(db, 'letters') ? db.letters.filter(function (l) { return shTrue_(l.shout) || String(l.to) === String(me.id) || String(l.from) === String(me.id); }) : [],
    msgs: shOn(db, 'messages') ? db.msgs.filter(function (m) {
      if (String(m.from) === String(me.id) || String(m.to) === String(me.id)) return true;
      if (!staff) return false;
      if (me.role === 'admin') return true;
      var fam = shFind_(db.users, m.from); if (!fam || fam.role !== 'family') fam = shFind_(db.users, m.to);
      if (fam && fam.role === 'family' && shShares_(me, fam)) return true;
      return String(m.to).indexOf('room:') === 0 && shRooms_(me).indexOf(String(m.to).slice(5)) > -1;
    }) : [],
    events: shOn(db, 'calendar') ? db.events.filter(function (e) { return e.date >= today && shSeesAud_(db, me, e.aud, e.room); }) : [],
    news: shOn(db, 'news') ? db.news.filter(function (n) { return (!n.until || n.until >= today) && (n.aud === 'all' || shSeesAud_(db, me, n.aud, '')); }) : [],
    tools: shOn(db, 'tools') ? db.tools.filter(function (t) { return shCan(db, me, 'toolsEdit') || (!shTrue_(t.hidden) && ((t.roles || []).indexOf(me.role) > -1 || (t.roles || []).indexOf('public') > -1)); }) : [],
    groups: staff && shOn(db, 'groups') ? db.groups.filter(function (g) { return me.role === 'admin' || (g.members || []).map(String).indexOf(String(me.id)) > -1; }) : [],
    pageEdits: shPageEdits_(db, null),
    pagePics: shPagePics_(db),
    spaces: staff && shOn(db, 'spaces') ? db.spaces : [],
    bookings: staff && shOn(db, 'spaces') ? db.bookings.filter(function (b) { return b.status !== 'denied' || String(b.uid) === String(me.id); }) : [],
    perms: {}
  };
  out.settings.start = shStartFor(db.settings.start, staff ? 'staff' : 'family');
  SH_PERMS.forEach(function (p) { out.perms[p[0]] = shCan(db, me, p[0]); });
  if (shCan(db, me, 'settings')) out.adminSettings = db.settings;
  if (db._pinFor) { out.pinFor = db._pinFor; }
  return out;
}

function shMe_(db, token, H) {
  if (!token) return null;
  for (var i = 0; i < db.users.length; i++) {
    var u = db.users[i];
    if (u.token && u.token === token && u.status === 'active') {
      if (H.now() - Number(u.tokenTs || 0) > 30 * 864e5) return null;
      return u;
    }
  }
  return null;
}

function shSetPin_(u, pin, H) { u.salt = H.uuid(); u.pin = H.hash(u.salt + ':' + pin); }

/* ---------------- the actions ---------------- */
function shHandle(db, b, H) {
  db._dirty = db._dirty || {};
  var a = b.action;
  if (a === 'public') return shPublic(db);

  if (a === 'join') {
    if (db.settings.joinCode && shStr_(b.code).trim() !== String(db.settings.joinCode)) return shErr_('That school code does not match. Ask the office for the code.');
    var email = shStr_(b.email, 120).trim().toLowerCase(), name = shStr_(b.name, 60).trim();
    if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return shErr_('Add your name and an email address.');
    if (db.users.some(function (u) { return String(u.email).toLowerCase() === email; })) return shErr_('That email already has an account or a request waiting. Ask the office for a new PIN.');
    db.users.push({ id: H.uuid(), name: name, email: email, role: b.as === 'family' ? 'family' : 'staff', rooms: b.room ? [String(b.room)] : [], status: 'pending', pin: '', salt: '', token: '', tokenTs: 0, mustChange: true, fails: 0, lockUntil: 0, joined: H.now(), last: 0, child: shStr_(b.child, 80), note: shStr_(b.note, 300), page: {}, prefs: {} });
    shTouch_(db, 'users');
    return { ok: true };
  }

  if (a === 'login') {
    var em = shStr_(b.email).trim().toLowerCase();
    var u = null; db.users.forEach(function (x) { if (String(x.email).toLowerCase() === em) u = x; });
    if (!u || !u.pin) return shErr_('That email and PIN do not match.');
    if (u.status !== 'active') return shErr_('Your account is waiting for the office to approve it.');
    if (Number(u.lockUntil || 0) > H.now()) return shErr_('Too many tries. Wait 15 minutes, or ask the office for a new PIN.');
    if (H.hash(u.salt + ':' + shStr_(b.pin).trim()) !== u.pin) {
      u.fails = Number(u.fails || 0) + 1; if (u.fails >= 5) { u.lockUntil = H.now() + 15 * 6e4; u.fails = 0; }
      shTouch_(db, 'users'); return shErr_('That email and PIN do not match.');
    }
    u.fails = 0; u.lockUntil = 0; u.token = H.uuid(); u.tokenTs = H.now(); u.last = H.now(); shTouch_(db, 'users');
    return { ok: true, token: u.token, mustChange: shTrue_(u.mustChange) };
  }

  var me = shMe_(db, b.token, H);
  if (!me) return shErr_('Please sign in again.', { signin: true });
  if (H.now() - Number(me.last || 0) > 6e4) { me.last = H.now(); shTouch_(db, 'users'); }
  var staff = shIsStaff(me), now = H.now(), id = function () { return H.uuid(); };

  switch (a) {
    case 'load': break;

    case 'signout': me.token = ''; shTouch_(db, 'users'); return { ok: true };

    case 'changePin': {
      var np = shStr_(b.pin).trim();
      if (!/^\d{4,8}$/.test(np)) return shErr_('Pick a PIN that is 4 to 8 numbers.');
      shSetPin_(me, np, H); me.mustChange = false; shTouch_(db, 'users'); break;
    }

    case 'savePrefs': me.prefs = b.prefs && typeof b.prefs === 'object' ? b.prefs : {}; shTouch_(db, 'users'); break;

    /* Admin → School data: every tab as a readable list. Never sends PINs, sign-in codes,
       or what people wrote in letters and messages. */
    case 'adminData': {
      if (!shCan(db, me, 'settings')) return shErr_('Only admins can see school data.');
      var pick = function (list, keys) { return (list || []).map(function (x) { var o = {}; keys.forEach(function (k) { o[k] = x[k]; }); return o; }); };
      return { ok: true, data: {
        users: (db.users || []).map(function (u) { return { id: u.id, name: u.name, email: u.email, role: u.role, rooms: u.rooms || [], status: u.status, joined: u.joined, last: u.last, child: u.child, note: u.note, title: (u.page || {}).title || '', mustChange: shTrue_(u.mustChange), locked: Number(u.lockUntil || 0) > now }; }),
        rooms: pick(db.rooms, ['id', 'name', 'grade', 'color', 'ord']),
        posts: (db.posts || []).map(function (x) { return { id: x.id, uid: x.uid, aud: x.aud, room: x.room, grp: x.grp, title: x.title, text: shStr_(x.text, 300), photo: !!x.photo, ts: x.ts, status: x.status, pinned: shTrue_(x.pinned) }; }),
        comments: pick(db.comments, ['id', 'pid', 'uid', 'text', 'ts']),
        reacts: pick(db.reacts, ['id', 'pid', 'uid', 'r']),
        letters: pick(db.letters, ['id', 'from', 'to', 'ts', 'shout']),
        msgs: pick(db.msgs, ['id', 'from', 'to', 'ts', 'read']),
        events: pick(db.events, ['id', 'title', 'date', 'time', 'end', 'where', 'aud', 'room', 'uid']),
        news: pick(db.news, ['id', 'title', 'text', 'aud', 'ts', 'until', 'uid']),
        tools: pick(db.tools, ['id', 'name', 'url', 'cat', 'desc', 'roles', 'ord', 'hidden', 'signin']),
        groups: pick(db.groups, ['id', 'name', 'desc', 'members', 'owner', 'ts']),
        spaces: pick(db.spaces, ['id', 'name', 'color', 'ord', 'notes']),
        bookings: pick(db.bookings, ['id', 'sid', 'title', 'grp', 'uid', 'date', 'endDate', 'time', 'endTime', 'freq', 'until', 'desc', 'spots', 'status', 'ts', 'note']),
        pageedits: pick(db.pageedits, ['id', 'ts', 'uid']),
        pagepics: pick(db.pagepics, ['id', 'ts'])
      } };
    }

    case 'savePage': {
      if (!staff) return shErr_('Only staff have pages.');
      var pg = b.page || {}, keep = {};
      ['color', 'banner', 'title', 'bio', 'faves', 'pattern'].forEach(function (k) { if (pg[k] != null) keep[k] = typeof pg[k] === 'string' ? shStr_(pg[k], 1200) : pg[k]; });
      me.page = keep; if (b.name) me.name = shStr_(b.name, 60); shTouch_(db, 'users'); break;
    }

    case 'post': {
      var aud = b.aud;
      if (aud === 'staff' && !(shOn(db, 'staffFeed') && shCan(db, me, 'postStaff'))) return shErr_('You cannot post on the staff feed.');
      if (aud === 'family' && !(shOn(db, 'familyFeed') && shCan(db, me, 'postFamily'))) return shErr_('You cannot post to families.');
      if (aud === 'group') { var g = shFind_(db.groups, b.grp); if (!g || !shSeesPost(db, me, { aud: 'group', grp: b.grp })) return shErr_('You are not in that group.'); }
      if (['staff', 'family', 'group'].indexOf(aud) < 0) return shErr_('Pick who the post is for.');
      if (aud === 'family' && b.room && b.room !== 'all' && me.role !== 'admin' && shRooms_(me).indexOf(String(b.room)) < 0 && !shCan(db, me, 'approve')) return shErr_('You can only post to your own classrooms.');
      var needs = (aud === 'family' && shTrue_(db.settings.approveFamilyPosts)) || (aud === 'staff' && shTrue_(db.settings.approveStaffPosts));
      var text = shStr_(b.text, 5000).trim(), photo = b.photo ? (H.savePhoto ? H.savePhoto(b.photo) : b.photo) : '';
      if (!text && !photo) return shErr_('Write something or add a photo.');
      if (b.id) {
        var ex = shFind_(db.posts, b.id);
        if (!ex || (String(ex.uid) !== String(me.id) && !shCan(db, me, 'approve'))) return shErr_('You can only change your own posts.');
        ex.title = shStr_(b.title, 140); ex.text = text; if (photo) ex.photo = photo; if (b.dropPhoto) ex.photo = '';
      } else {
        db.posts.push({ id: id(), uid: me.id, aud: aud, room: aud === 'family' ? shStr_(b.room || 'all') : '', grp: aud === 'group' ? shStr_(b.grp) : '', title: shStr_(b.title, 140), text: text, photo: photo, ts: now, status: needs && !shCan(db, me, 'approve') ? 'pending' : 'ok', pinned: false });
      }
      shTouch_(db, 'posts'); break;
    }

    case 'removePost': {
      var p = shFind_(db.posts, b.id);
      if (!p || (String(p.uid) !== String(me.id) && !shCan(db, me, 'approve'))) return shErr_('You can only remove your own posts.');
      shRemove_(db, 'posts', function (x) { return x.id === p.id; });
      shRemove_(db, 'comments', function (x) { return x.pid === p.id; });
      shRemove_(db, 'reacts', function (x) { return x.pid === p.id; });
      if (H.dropPhoto && p.photo) H.dropPhoto(p.photo);
      break;
    }

    case 'approvePost': {
      if (!shCan(db, me, 'approve')) return shErr_('Only approvers can do that.');
      (b.ids || [b.id]).forEach(function (pid) { var p2 = shFind_(db.posts, pid); if (p2) p2.status = 'ok'; });
      shTouch_(db, 'posts'); break;
    }

    case 'pinPost': {
      if (!shCan(db, me, 'approve')) return shErr_('Only approvers can pin posts.');
      var pp = shFind_(db.posts, b.id); if (pp) { pp.pinned = !shTrue_(pp.pinned); shTouch_(db, 'posts'); } break;
    }

    case 'react': {
      var rp = shFind_(db.posts, b.id);
      if (!rp || !shSeesPost(db, me, rp)) return shErr_('That post is gone.');
      var had = db.reacts.filter(function (r) { return r.pid === rp.id && String(r.uid) === String(me.id); })[0];
      shRemove_(db, 'reacts', function (r) { return r.pid === rp.id && String(r.uid) === String(me.id); });
      if (!had || had.r !== b.r) { db.reacts.push({ id: id(), pid: rp.id, uid: me.id, r: shStr_(b.r, 30) }); shTouch_(db, 'reacts'); }
      break;
    }

    case 'comment': {
      var cp = shFind_(db.posts, b.id);
      if (!cp || !shSeesPost(db, me, cp)) return shErr_('That post is gone.');
      if (!staff && !shTrue_(db.settings.familyReplies)) return shErr_('Replies from families are turned off.');
      var ct = shStr_(b.text, 1500).trim(); if (!ct) return shErr_('Write a reply first.');
      db.comments.push({ id: id(), pid: cp.id, uid: me.id, text: ct, ts: now }); shTouch_(db, 'comments'); break;
    }

    case 'removeComment': {
      var cc = shFind_(db.comments, b.id);
      if (!cc || (String(cc.uid) !== String(me.id) && !shCan(db, me, 'approve'))) return shErr_('You can only remove your own replies.');
      shRemove_(db, 'comments', function (x) { return x.id === cc.id; }); break;
    }

    case 'letter': {
      if (!staff || !shOn(db, 'letters')) return shErr_('Letters are for staff.');
      var to = shFind_(db.users, b.to); if (!to || !shIsStaff(to)) return shErr_('Pick who the letter is for.');
      var lt = shStr_(b.text, 3000).trim(); if (!lt) return shErr_('Write your letter first.');
      db.letters.push({ id: id(), from: me.id, to: to.id, text: lt, ts: now, shout: !!b.shout }); shTouch_(db, 'letters'); break;
    }

    case 'removeLetter': {
      var ll = shFind_(db.letters, b.id);
      if (!ll || (String(ll.from) !== String(me.id) && String(ll.to) !== String(me.id) && !shCan(db, me, 'approve'))) return shErr_('You cannot remove that letter.');
      shRemove_(db, 'letters', function (x) { return x.id === ll.id; }); break;
    }

    case 'message': {
      if (!shOn(db, 'messages')) return shErr_('Messages are turned off.');
      var mt = shStr_(b.text, 3000).trim(); if (!mt) return shErr_('Write your message first.');
      var dest = shStr_(b.to);
      if (!staff) {
        if (dest.indexOf('room:') === 0) { if (shRooms_(me).indexOf(dest.slice(5)) < 0) return shErr_('Pick your child\'s classroom.'); }
        else { var su = shFind_(db.users, dest); if (!su || !shIsStaff(su) || !shShares_(me, su)) return shErr_('Pick a staff member in your child\'s classroom.'); }
      } else {
        var fu = shFind_(db.users, dest); if (!fu) return shErr_('Pick who the message is for.');
      }
      db.msgs.push({ id: id(), from: me.id, to: dest, text: mt, ts: now, read: false }); shTouch_(db, 'msgs'); break;
    }

    case 'readMsgs': {
      (b.ids || []).forEach(function (mid) { var m = shFind_(db.msgs, mid); if (m && (String(m.to) === String(me.id) || (staff && String(m.to).indexOf('room:') === 0))) m.read = true; });
      shTouch_(db, 'msgs'); break;
    }

    case 'saveEvent': {
      if (!shCan(db, me, 'events')) return shErr_('You cannot add events.');
      var ev = b.event || {}, e = ev.id ? shFind_(db.events, ev.id) : null;
      if (!e) { e = { id: id(), uid: me.id }; db.events.push(e); }
      ['title', 'date', 'time', 'end', 'where', 'aud', 'room'].forEach(function (k) { e[k] = shStr_(ev[k], 300); });
      if (!e.title || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return shErr_('Add a title and a date.');
      shTouch_(db, 'events'); break;
    }
    case 'removeEvent': if (!shCan(db, me, 'events')) return shErr_('You cannot remove events.'); shRemove_(db, 'events', function (x) { return x.id === b.id; }); break;

    case 'saveNews': {
      if (!shCan(db, me, 'news')) return shErr_('You cannot post announcements.');
      var nn = b.news || {}, n = nn.id ? shFind_(db.news, nn.id) : null;
      if (!n) { n = { id: id(), uid: me.id, ts: now }; db.news.push(n); }
      ['title', 'text', 'aud', 'until'].forEach(function (k) { n[k] = shStr_(nn[k], 2000); });
      if (!n.title) return shErr_('Give the announcement a title.');
      shTouch_(db, 'news'); break;
    }
    case 'removeNews': if (!shCan(db, me, 'news')) return shErr_('You cannot remove announcements.'); shRemove_(db, 'news', function (x) { return x.id === b.id; }); break;

    case 'saveGroup': {
      if (!staff || !shOn(db, 'groups')) return shErr_('Groups are for staff.');
      var gg = b.group || {}, gr = gg.id ? shFind_(db.groups, gg.id) : null;
      if (gr && String(gr.owner) !== String(me.id) && me.role !== 'admin') return shErr_('Only the person who made the group can change it.');
      if (!gr) { gr = { id: id(), owner: me.id, ts: now }; db.groups.push(gr); }
      gr.name = shStr_(gg.name, 80) || 'New group'; gr.desc = shStr_(gg.desc, 400);
      var mem = (gg.members || []).map(String); if (mem.indexOf(String(me.id)) < 0 && String(gr.owner) === String(me.id)) mem.push(String(me.id));
      gr.members = mem; shTouch_(db, 'groups'); break;
    }
    case 'removeGroup': {
      var rg = shFind_(db.groups, b.id);
      if (!rg || (String(rg.owner) !== String(me.id) && me.role !== 'admin')) return shErr_('Only the person who made the group can remove it.');
      shRemove_(db, 'groups', function (x) { return x.id === rg.id; });
      shRemove_(db, 'posts', function (x) { return x.aud === 'group' && x.grp === rg.id; }); break;
    }

    case 'saveTools': {
      if (!shCan(db, me, 'toolsEdit')) return shErr_('You cannot edit the tool network.');
      db.tools = (b.tools || []).map(function (t, i) { return { id: t.id || id(), name: shStr_(t.name, 80), url: shStr_(t.url, 500), cat: shStr_(t.cat, 60), desc: shStr_(t.desc, 400), roles: Array.isArray(t.roles) ? t.roles : [], ord: i, hidden: !!t.hidden, signin: !!t.signin }; });
      shTouch_(db, 'tools'); break;
    }

    case 'saveRooms': {
      if (!shCan(db, me, 'rooms')) return shErr_('You cannot set up classrooms.');
      db.rooms = (b.rooms || []).map(function (r, i) { return { id: r.id || id(), name: shStr_(r.name, 60) || 'Room', grade: shStr_(r.grade, 40), color: shStr_(r.color, 20), ord: i }; });
      shTouch_(db, 'rooms'); break;
    }

    case 'saveSettings': {
      if (!shCan(db, me, 'settings')) return shErr_('Only admins can change school settings.');
      var s = b.settings || {}, cur = db.settings;
      ['name', 'tagline', 'logo', 'accent', 'accent2', 'font', 'about', 'joinCode'].forEach(function (k) { if (s[k] != null) cur[k] = shStr_(s[k], 4000); });
      ['contact', 'roleNames', 'features', 'perms', 'dash'].forEach(function (k) { if (s[k] && typeof s[k] === 'object') cur[k] = s[k]; });
      if (s.start && typeof s.start === 'object') cur.start = shCleanStart_(s.start);
      ['reactions', 'toolCats'].forEach(function (k) { if (Array.isArray(s[k])) cur[k] = s[k].map(function (x) { return shStr_(x, 40); }).filter(String); });
      ['approveFamilyPosts', 'approveStaffPosts', 'familyReplies', 'emojiTabs'].forEach(function (k) { if (s[k] != null) cur[k] = !!s[k]; });
      cur.perms.admin = shDefaults().perms.admin;
      db._dirty.settings = 1; break;
    }

    case 'savePerson': {
      var pr = b.person || {}, tgt = pr.id ? shFind_(db.users, pr.id) : null;
      var canPeople = shCan(db, me, 'people');
      if (!canPeople && !(tgt && tgt.status === 'pending' && shCan(db, me, 'approve'))) return shErr_('You cannot change people.');
      var newRole = SH_ROLES.indexOf(pr.role) > -1 ? pr.role : (tgt ? tgt.role : 'staff');
      if (me.role !== 'admin' && (newRole === 'admin' || (tgt && tgt.role === 'admin'))) return shErr_('Only an admin can make or change an admin.');
      if (me.role !== 'admin' && newRole === 'lead' && (!tgt || tgt.role !== 'lead')) return shErr_('Only an admin can make someone a classroom lead.');
      if (!tgt) {
        var pe = shStr_(pr.email, 120).trim().toLowerCase();
        if (!pe || db.users.some(function (u) { return String(u.email).toLowerCase() === pe; })) return shErr_('Add an email that is not already used.');
        tgt = { id: id(), email: pe, status: 'active', joined: now, last: 0, page: {}, prefs: {}, fails: 0, lockUntil: 0, token: '', tokenTs: 0, note: '' };
        db.users.push(tgt); pr.newPin = true;
      }
      tgt.name = shStr_(pr.name, 60) || tgt.name || 'New person'; tgt.role = newRole;
      if (pr.email) { var ne = shStr_(pr.email, 120).trim().toLowerCase(); if (!db.users.some(function (u) { return u !== tgt && String(u.email).toLowerCase() === ne; })) tgt.email = ne; }
      if (Array.isArray(pr.rooms)) tgt.rooms = pr.rooms.map(String);
      if (pr.child != null) tgt.child = shStr_(pr.child, 80);
      if (pr.newPin || pr.approve) { var pin = shPin_(H); shSetPin_(tgt, pin, H); tgt.mustChange = true; tgt.token = ''; tgt.status = 'active'; db._pinFor = { id: tgt.id, name: tgt.name, email: tgt.email, pin: pin }; }
      shTouch_(db, 'users'); break;
    }

    case 'removePerson': {
      var rm = shFind_(db.users, b.id);
      if (!rm) break;
      if (!shCan(db, me, 'people') && !(rm.status === 'pending' && shCan(db, me, 'approve'))) return shErr_('You cannot remove people.');
      if (rm.role === 'admin' && me.role !== 'admin') return shErr_('Only an admin can remove an admin.');
      if (String(rm.id) === String(me.id)) return shErr_('You cannot remove yourself.');
      var gone = rm.id, theirPosts = db.posts.filter(function (p) { return String(p.uid) === String(gone); }).map(function (p) { return p.id; });
      if (H.dropPhoto) db.posts.forEach(function (p) { if (String(p.uid) === String(gone) && p.photo) H.dropPhoto(p.photo); });
      shRemove_(db, 'users', function (x) { return String(x.id) === String(gone); });
      shRemove_(db, 'posts', function (x) { return String(x.uid) === String(gone); });
      shRemove_(db, 'comments', function (x) { return String(x.uid) === String(gone) || theirPosts.indexOf(x.pid) > -1; });
      shRemove_(db, 'reacts', function (x) { return String(x.uid) === String(gone) || theirPosts.indexOf(x.pid) > -1; });
      shRemove_(db, 'letters', function (x) { return String(x.from) === String(gone) || String(x.to) === String(gone); });
      shRemove_(db, 'msgs', function (x) { return String(x.from) === String(gone) || String(x.to) === String(gone); });
      shRemove_(db, 'bookings', function (x) { return String(x.uid) === String(gone); });
      db.groups.forEach(function (g) { g.members = (g.members || []).filter(function (m) { return String(m) !== String(gone); }); }); shTouch_(db, 'groups');
      break;
    }

    case 'saveBooking': {
      if (!staff || !shOn(db, 'spaces')) return shErr_('Spaces are for staff.');
      var nb = b.booking || {}, isApp = shCan(db, me, 'spaces'), ex2 = nb.id ? shFind_(db.bookings, nb.id) : null;
      if (ex2 && !isApp && !(String(ex2.uid) === String(me.id) && ex2.status === 'pending')) return shErr_('You can change your own requests until they are approved.');
      if (!shFind_(db.spaces, nb.sid)) return shErr_('Pick a space.');
      var bk = { sid: String(nb.sid), title: shStr_(nb.title, 120).trim(), grp: shStr_(nb.grp, 80), date: shStr_(nb.date), endDate: shStr_(nb.endDate), time: shStr_(nb.time), endTime: shStr_(nb.endTime), freq: ['once', 'daily', 'weekly', 'biweekly'].indexOf(nb.freq) > -1 ? nb.freq : 'once', until: shStr_(nb.until), desc: shStr_(nb.desc, 1000), spots: shStr_(nb.spots, 10) };
      if (!bk.title) return shErr_('Say what the space is for.');
      if (!shIsDate_(bk.date) || shMin_(bk.time) == null) return shErr_('Pick a date and a start time.');
      if (bk.endTime && shMin_(bk.endTime) <= shMin_(bk.time)) return shErr_('The end time has to be after the start time.');
      if (bk.freq !== 'once') bk.endDate = ''; else bk.until = '';
      if (bk.endDate && bk.endDate < bk.date) return shErr_('The last day has to be on or after the first day.');
      if (bk.until && bk.until < bk.date) return shErr_('"Repeat until" has to be on or after the first day.');
      var today = b.today && shIsDate_(b.today) ? b.today : new Date(H.now()).toISOString().slice(0, 10);
      var rules = shRuleNotes(db, bk, today);
      if (rules.length && !isApp) return shErr_(rules.join(' '));
      var cl = shClashes(db, bk, ex2 ? ex2.id : '');
      if (cl.length && !(isApp && b.force)) return shErr_('That time is taken: ' + cl[0].title + ' on ' + cl[0].date + (cl[0].status === 'pending' ? ' (waiting for approval)' : '') + '.', { clash: cl });
      if (!ex2) { ex2 = { id: id(), uid: me.id, ts: now, note: '' }; db.bookings.push(ex2); }
      for (var k2 in bk) ex2[k2] = bk[k2];
      ex2.status = isApp ? 'ok' : 'pending';
      shTouch_(db, 'bookings'); break;
    }

    case 'decideBooking': {
      if (!shCan(db, me, 'spaces')) return shErr_('Only space approvers can do that.');
      var db2 = shFind_(db.bookings, b.id); if (!db2) return shErr_('That request is gone.');
      if (b.decision === 'ok') { var c2 = shClashes(db, db2, db2.id).filter(function (c) { return c.status === 'ok'; }); if (c2.length && !b.force) return shErr_('It now clashes with ' + c2[0].title + ' on ' + c2[0].date + '.', { clash: c2 }); }
      db2.status = b.decision === 'ok' ? 'ok' : 'denied'; db2.note = shStr_(b.note, 300);
      shTouch_(db, 'bookings'); break;
    }

    case 'removeBooking': {
      var rb = shFind_(db.bookings, b.id);
      if (!rb || (String(rb.uid) !== String(me.id) && !shCan(db, me, 'spaces'))) return shErr_('You can only remove your own bookings.');
      shRemove_(db, 'bookings', function (x) { return x.id === rb.id; }); break;
    }

    case 'saveSpaces': {
      if (!shCan(db, me, 'spaces')) return shErr_('You cannot set up spaces.');
      db.spaces = (b.spaces || []).map(function (r, i) { return { id: r.id || id(), name: shStr_(r.name, 60) || 'Space', color: shStr_(r.color, 20), ord: i, notes: shStr_(r.notes, 300) }; });
      var keep2 = db.spaces.map(function (x) { return String(x.id); });
      shRemove_(db, 'bookings', function (x) { return keep2.indexOf(String(x.sid)) < 0; });
      shTouch_(db, 'spaces'); break;
    }

    case 'saveSpaceSettings': {
      if (!shCan(db, me, 'spaces')) return shErr_('You cannot change space settings.');
      var rr = b.rules || {}, cr = db.settings.spaceRules || {};
      db.settings.spaceRules = { ahead: Math.max(0, Math.min(365, parseInt(rr.ahead != null ? rr.ahead : cr.ahead, 10) || 0)), days: Math.max(0, Math.min(60, parseInt(rr.days != null ? rr.days : cr.days, 10) || 0)), start: shMin_(rr.start) != null ? rr.start : cr.start, end: shMin_(rr.end) != null ? rr.end : cr.end };
      if (Array.isArray(b.specialDays)) db.settings.specialDays = b.specialDays.filter(function (x) { return x && shIsDate_(x.date); }).map(function (x) { return { date: x.date, note: shStr_(x.note, 80) }; });
      db._dirty.settings = 1; break;
    }

    case 'savePageEdit': {
      if (!shCan(db, me, 'pages')) return shErr_('Only people who can edit pages can save page edits.');
      var pgk = shStr_(b.page, 80), pdata = shStr_(b.data);
      if (!pgk) return shErr_('No page.');
      if (pdata.length > 49000) return shErr_('This page has too many edits to fit in one cell.');
      if (!db.pageedits) db.pageedits = [];
      var prow = shFind_(db.pageedits, pgk);
      if (!pdata) shRemove_(db, 'pageedits', function (x) { return String(x.id) === pgk; });
      else { if (!prow) { prow = { id: pgk }; db.pageedits.push(prow); } prow.data = pdata; prow.ts = now; prow.uid = me.id; }
      shTouch_(db, 'pageedits');
      return { ok: true };
    }

    case 'savePagePic': {
      if (!shCan(db, me, 'pages')) return shErr_('Only people who can edit pages can add pictures.');
      var pid = shStr_(b.id, 80), pd = shStr_(b.data);
      if (!pid || !/^data:image\//.test(pd)) return shErr_('Bad picture.');
      if (!db.pagepics) db.pagepics = [];
      var have = shFind_(db.pagepics, pid); if (have) return { ok: true, url: have.url };
      var url = H.savePagePic ? H.savePagePic(pid, pd) : pd;
      if (!url) return shErr_('That picture could not be saved.');
      db.pagepics.push({ id: pid, url: url, ts: now }); shTouch_(db, 'pagepics');
      return { ok: true, url: url };
    }

    case 'photo': {
      var ph = shFind_(db.posts, b.id);
      if (!ph || !shSeesPost(db, me, ph) || !ph.photo) return shErr_('No photo.');
      return { ok: true, id: ph.id, data: H.readPhoto ? H.readPhoto(ph.photo) : ph.photo };
    }

    default: return shErr_('Unknown action: ' + a);
  }
  var meNow = shFind_(db.users, me.id);
  if (!meNow) return shErr_('Please sign in again.', { signin: true });
  var v = shView(db, meNow); delete db._pinFor; return v;
}

if (typeof module !== 'undefined') module.exports = { shHandle: shHandle, shDefaults: shDefaults, SH_COLS: SH_COLS, SH_JSON: SH_JSON, SH_TABLES: SH_TABLES, shOccurs: shOccurs, shClashes: shClashes };
