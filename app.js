/* =====================================================================
   SchoolHub site. One page: public school page, sign-in, role dashes,
   staff and family feeds, letters, groups, messages, calendar, tool network,
   people, staff pages and the admin console.
   The rules for who sees what live in core.js (also the Apps Script's Core.gs).
   ===================================================================== */
const CFG = window.SH_CONFIG || {};
const DEMO = !CFG.api;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* Each copy (SchoolHub, SchoolHub-sh01, ...) keeps its own browser storage, even though they share cap136.github.io. */
const SITE = (location.pathname.split('/')[1] || 'site').toLowerCase();
const store = { get(k) { try { return localStorage.getItem(SITE + ':' + k) || ''; } catch (e) { return ''; } }, set(k, v) { try { v ? localStorage.setItem(SITE + ':' + k, v) : localStorage.removeItem(SITE + ':' + k); } catch (e) { } } };
const clone = o => JSON.parse(JSON.stringify(o));

let TOKEN = DEMO ? '' : store.get('sh_token');
let DEMO_ROLE = store.get('sh_demo_role') || 'admin';
const S = { pub: null, d: null, tab: 'home', at: 'overview', thread: '', group: '', page: '', room: 'all', photos: {}, newThread: false };

/* ---------- icons (plain line icons; emoji only if a school turns them on) ---------- */
const IC = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  dash: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  feed: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h10M7 17h6"/>',
  family: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20a5.5 5.5 0 0 1 11 0M13 20a4 4 0 0 1 8.5 0"/>',
  letter: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  group: '<circle cx="12" cy="8" r="3"/><circle cx="5" cy="10" r="2"/><circle cx="19" cy="10" r="2"/><path d="M6.5 20a5.5 5.5 0 0 1 11 0M1.5 19a3.5 3.5 0 0 1 5-3M22.5 19a3.5 3.5 0 0 0-5-3"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  tools: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><path d="M17 13v8M13 17h8"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  school: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/>',
  grip: '<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  out: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>',
  door: '<path d="M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17M3 21h18"/><circle cx="15" cy="12" r="1"/>'
};
const EMO = { home: '\u{1F3EB}', dash: '\u{1F4CB}', feed: '\u{1F4F0}', family: '\u{1F46A}', letter: '\u{1F48C}', group: '\u{1F91D}', chat: '\u{1F4AC}', cal: '\u{1F4C5}', tools: '\u{1F9F0}', door: '\u{1F6AA}', people: '\u{1F465}', user: '\u{1F464}', gear: '⚙️', school: '\u{1F3EB}', flag: '\u{1F6A9}', help: '\u{2753}' };
const ic = (k, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ''}</svg>`;
const tabIc = k => set().emojiTabs ? `<span aria-hidden="true">${EMO[k] || ''}</span>` : ic(k);

/* ---------- data helpers ---------- */
const set = () => (S.d ? S.d.settings : S.pub ? S.pub.settings : shDefaults());
const me = () => S.d && S.d.me;
const isStaff = () => !!me() && me().role !== 'family';
const on = f => !!(set().features || {})[f];
const can = p => !!(S.d && S.d.perms && S.d.perms[p]);
const user = id => (S.d && S.d.users.find(u => String(u.id) === String(id))) || { id, name: 'Former member', role: '', rooms: [], page: {} };
const room = id => ((S.d || S.pub || {}).rooms || []).find(r => String(r.id) === String(id));
const roomName = id => !id || id === 'all' ? 'Whole school' : (room(id) || {}).name || 'Classroom';
const roleName = r => (set().roleNames || {})[r] || r;
const prefs = () => (me() && me().prefs) || {};
const canAdmin = () => ['settings', 'people', 'approve', 'rooms', 'news', 'toolsEdit', 'spaces'].some(can);
function initials(n) { return String(n || '?').split(/\s+/).map(w => w[0] || '').slice(0, 2).join('').toUpperCase(); }
function av(id, sm) { const u = user(id); return `<span class="av ${sm ? 'sm' : ''}" style="--c:${esc(safeColor((u.page || {}).color || roomColor(u)))}">${esc(initials(u.name))}</span>`; }
function roomColor(u) { const r = room((u.rooms || [])[0]); return r ? r.color : ''; }
function safeColor(c) { return /^#[0-9a-f]{3,8}$/i.test(c || '') ? c : 'var(--acc)'; }
function ago(t) { const m = Math.round((Date.now() - t) / 6e4); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; const h = Math.floor(m / 60); if (h < 24) return h + ' hr ago'; const d = Math.round(h / 24); return d < 7 ? d + (d > 1 ? ' days' : ' day') + ' ago' : new Date(t).toLocaleDateString(); }
function fmtTime(t) { if (!/^\d{1,2}:\d{2}/.test(t || '')) return ''; let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; }
function lenText(a, b) { if (!a || !b) return ''; const [h1, m1] = a.split(':').map(Number), [h2, m2] = b.split(':').map(Number); const m = (h2 * 60 + m2) - (h1 * 60 + m1); if (m <= 0) return ''; return m >= 60 ? `${Math.floor(m / 60)} hr${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : m + ' min'; }
function dParts(ds) { const [y, mo, d] = ds.split('-').map(Number); const dt = new Date(y, mo - 1, d); return { dt, day: d, mon: dt.toLocaleDateString(undefined, { month: 'short' }), wk: dt.toLocaleDateString(undefined, { weekday: 'long' }) }; }
function audLabel(a, r) { return a === 'public' ? 'Everyone' : a === 'staff' ? 'Staff' : a === 'all' ? 'Staff and families' : r && r !== 'all' ? roomName(r) + ' families' : 'Families'; }

/* ---------- talking to the school's sheet ---------- */
async function call(action, data = {}) {
  const body = Object.assign({ action, token: TOKEN }, data);
  let j;
  if (DEMO) j = SH_DEMO.call(body);
  else {
    const r = await fetch(CFG.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    j = await r.json();
  }
  if (!j.ok) {
    if (j.signin) { TOKEN = ''; store.set('sh_token', ''); S.d = null; S.tab = 'home'; render(); }
    throw new Error(j.error || 'Something went wrong');
  }
  return j;
}
async function act(action, data, msg) {
  try { const j = await call(action, data); if (j.me) { S.d = j; applyLook(); render(); } if (msg) toast(msg); return j; }
  catch (e) { toast(e.message, true); return null; }
}
let prefT;
function savePrefs(p, quiet) { const m = me(); if (!m) return; m.prefs = Object.assign({}, m.prefs || {}, p); clearTimeout(prefT); prefT = setTimeout(async () => { try { const j = await call('savePrefs', { prefs: m.prefs }); if (!quiet) { S.d = j; render(); } } catch (e) { toast(e.message, true); } }, 500); }

/* ---------- look ---------- */
function applyLook() {
  const s = set(), r = document.documentElement.style;
  r.setProperty('--acc', safeColor(s.accent)); r.setProperty('--acc2', safeColor(s.accent2));
  document.body.className = document.body.className.replace(/\bf-\w+/g, '') + ' f-' + (s.font || 'classic');
  document.title = s.name || 'SchoolHub';
  const logo = $('#logo'); const isUrl = /^https:\/\//.test(s.logo || '');
  logo.style.backgroundImage = isUrl ? `url("${s.logo.replace(/"/g, '')}")` : '';
  logo.textContent = isUrl ? '' : (s.logo || initials(s.name));
}

/* ---------- page editor (editor.js) hooks ---------- */
window.SH_PAGES = {
  canEdit: () => can('pages'),
  page: () => (S.d ? S.tab : 'home'),
  data: () => { const src = S.d || S.pub; return src ? { ok: true, pages: src.pageEdits || {}, pics: src.pagePics || {} } : null; },
  savePage: async (page, data) => { try { const j = await call('savePageEdit', { page, data }); const src = S.d || S.pub; if (src) { src.pageEdits = src.pageEdits || {}; if (data) { try { src.pageEdits[page] = JSON.parse(data); } catch (e) { } } else delete src.pageEdits[page]; } return j; } catch (e) { return { ok: false, error: e.message }; } },
  savePic: async (id, data) => { try { const j = await call('savePagePic', { id, data }); const src = S.d || S.pub; if (src && j.url) { src.pagePics = src.pagePics || {}; src.pagePics[id] = j.url; } return j; } catch (e) { return { ok: false, error: e.message }; } },
  render: () => render()
};
let peSeen = null;
function peRefresh() { const src = S.d || S.pub; if (src === peSeen) return; peSeen = src; if (window.PageEditor) setTimeout(() => window.PageEditor.refresh(), 0); }

/* ---------- start ---------- */
async function start() {
  if (DEMO) { if (DEMO_ROLE !== 'public') TOKEN = SH_DEMO.as(DEMO_ROLE); demoBar(); }
  try { S.pub = await call('public'); } catch (e) { note('The school sheet is not answering. Check the api link in config.js.', true); }
  applyLook();
  if (TOKEN) { try { S.d = await call('load'); S.tab = landing(); applyLook(); } catch (e) { } }
  const h = location.hash.slice(1); if (h && S.d) S.tab = h;
  render();
  if (S.d && S.d.me.mustChange) gate('newpin');
  if (!DEMO) setInterval(refresh, 60000);
}
async function refresh() { if (!S.d || document.hidden || busy()) return; try { S.d = await call('load'); render(); } catch (e) { } }
function busy() { const a = document.activeElement; return $('#dlg').open || !$('#gate').classList.contains('hide') || (a && (a.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(a.tagName))); }

function demoBar() {
  const b = $('#demoBar'); b.classList.remove('hide');
  const roles = [['admin', 'Admin'], ['lead', 'Classroom Lead'], ['teacher', 'Teacher'], ['staff', 'Support Staff'], ['family', 'Family'], ['public', 'Not signed in']];
  b.innerHTML = `<div class="wrap"><b>Sample school</b><span class="muted" style="color:#c9cfdb">Not connected to a sheet. Preview as:</span>${roles.map(([k, l]) => `<button type="button" data-demo="${k}" aria-pressed="${DEMO_ROLE === k}">${l}</button>`).join('')}<span class="sp"></span><button type="button" data-demo="reset">Reset sample</button></div>`;
}

/* ---------- small UI bits ---------- */
let toastT;
function toast(t, bad) { const el = $('#toast'); el.textContent = t; el.classList.remove('hide'); el.style.background = bad ? 'var(--bad)' : ''; clearTimeout(toastT); toastT = setTimeout(() => el.classList.add('hide'), bad ? 4200 : 2200); }
function note(t, bad) { const n = $('#notice'); n.textContent = t || ''; n.classList.toggle('hide', !t); n.classList.toggle('bad', !!bad); }
const editable = () => can('settings');
function ed(key, val, tag = 'span', cls = '') { const e = editable(); return `<${tag} class="${cls}" ${e ? `data-edit="${key}" contenteditable="true" spellcheck="true"` : ''}>${esc(val)}</${tag}>`; }
function empty(t) { return `<div class="empty">${t}</div>`; }
function opt(v, l, sel) { return `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(l)}</option>`; }

/* ---------- header + tabs ---------- */
function tabsFor() {
  if (!S.d) return [['home', 'School', 'home']];
  const st = isStaff(), m = me(), t = [];
  const stFirst = on('start') && !startDoneAll();
  if (stFirst) t.push(['start', 'Start here', 'flag']);
  t.push(['dash', st ? 'Dash' : 'Home', 'dash']);
  if (st && on('staffFeed')) t.push(['staff', 'Staff Feed', 'feed']);
  if (on('familyFeed')) t.push(['family', st ? 'Family Feed' : 'Class News', 'family']);
  if (st && on('letters')) t.push(['letters', 'Letters', 'letter']);
  if (st && on('groups')) t.push(['groups', 'Groups', 'group']);
  if (on('messages')) t.push(['messages', 'Messages', 'chat']);
  if (st && on('spaces')) t.push(['spaces', 'Spaces', 'door']);
  if (on('calendar')) t.push(['calendar', 'Calendar', 'cal']);
  if (on('tools')) t.push(['tools', 'Tools', 'tools']);
  if (on('directory')) t.push(['people', st ? 'People' : 'Our Staff', 'people']);
  if (st && on('pages')) t.push(['page', 'My Page', 'user']);
  if (on('publicSite')) t.push(['home', 'School Page', 'school']);
  if (on('start') && !stFirst) t.push(['start', 'Help', 'help']);
  if (canAdmin()) t.push(['admin', 'Admin', 'gear']);
  return t;
}
function counts() {
  if (!S.d) return {};
  const m = me(), mine = (m.rooms || []).map(String);
  const unread = S.d.msgs.filter(x => !x.read && String(x.from) !== String(m.id) && (String(x.to) === String(m.id) || (isStaff() && String(x.to).startsWith('room:') && (m.role === 'admin' || mine.includes(String(x.to).slice(5)))))).length;
  const pend = S.d.posts.filter(p => p.status === 'pending').length + (can('approve') || can('people') ? S.d.users.filter(u => u.status === 'pending').length : 0);
  const sp = can('spaces') ? (S.d.bookings || []).filter(b => b.status === 'pending').length : 0;
  return { messages: unread, admin: (can('approve') ? pend : 0) + sp, spaces: sp };
}
function header() {
  const s = set();
  $('#schoolName').outerHTML = `<h1 id="schoolName" ${editable() ? 'data-edit="name" contenteditable="true"' : ''}>${esc(s.name)}</h1>`;
  $('#tagline').outerHTML = `<p id="tagline" ${editable() ? 'data-edit="tagline" contenteditable="true"' : ''}>${esc(s.tagline)}</p>`;
  const m = me();
  $('#who').innerHTML = m
    ? `<span class="muted" style="color:#ffffffcc">${esc(m.name)} · ${esc(roleName(m.role))}</span><button class="btn sm" type="button" data-act="signout">Sign out</button>`
    : `<button class="btn acc2" type="button" data-act="signin">${ic('lock')} Staff and family sign-in</button>`;
  const c = counts(), tabs = tabsFor();
  if (!tabs.some(t => t[0] === S.tab)) S.tab = tabs[0][0];
  $('#tabs').classList.toggle('hide', !S.d);
  $('#tabRow').innerHTML = tabs.map(([k, l, i]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${S.tab === k}">${tabIc(i)}${esc(l)}${c[k] ? `<span class="n">${c[k]}</span>` : ''}</button>`).join('');
  document.body.classList.toggle('can-edit', editable());
  $('#foot').innerHTML = `${esc(s.name)} · ${esc((s.contact || {}).phone || '')} · Built with SchoolHub`;
}

/* ---------- render ---------- */
function render() {
  header();
  const v = $('#view'), t = S.tab;
  const map = { start: vStart, spaces: vSpaces, home: vPublic, dash: vDash, staff: () => vFeed('staff'), family: () => vFeed('family'), letters: vLetters, groups: vGroups, messages: vMessages, calendar: vCalendar, tools: vTools, people: vPeople, page: vPage, admin: vAdmin };
  v.innerHTML = (map[t] || vPublic)();
  if (S.d && location.hash.slice(1) !== t) history.replaceState(null, '', '#' + t);
  loadPhotos(); wireSorts(); peRefresh(); stMarkSeen(t);
}

/* ---------- public school page ---------- */
function vPublic() {
  const s = set(), P = S.d ? { news: S.d.news.filter(n => n.aud === 'public'), events: S.d.events.filter(e => e.aud === 'public'), tools: S.d.tools.filter(t => (t.roles || []).includes('public') && !t.hidden) } : (S.pub || { news: [], events: [], tools: [] });
  const c = s.contact || {};
  if (!on('publicSite') && !S.d) return `<div class="card stack"><h2>${esc(s.name)}</h2><p>Staff and families, please sign in.</p><div><button class="btn pri" data-act="signin" type="button">Sign in</button></div></div>`;
  return `<div class="stack">
  <section class="hero">${ed('tagline', s.tagline, 'h2')}${ed('about', s.about, 'p')}
    <div class="row">${S.d ? '' : `<button class="btn acc2" type="button" data-act="signin">Sign in</button><button class="btn" type="button" data-act="join" style="background:transparent;color:#fff;border-color:#ffffff88">New here? Ask for an account</button>`}</div></section>
  <div class="grid2"><div class="stack">
    ${on('news') ? `<div class="card"><h2>Announcements</h2>${P.news.length ? `<ul class="list">${P.news.map(newsLi).join('')}</ul>` : empty('No announcements right now.')}</div>` : ''}
    ${on('calendar') ? `<div class="card"><h2>Coming up</h2>${eventList(P.events, 6)}</div>` : ''}
    ${P.tools.length ? `<div class="card"><h2>For families and visitors</h2><div class="toolgrid">${P.tools.map(t => toolCard(t, false)).join('')}</div></div>` : ''}
  </div><div class="stack">
    <div class="card"><h3>Visit or call</h3><div class="stack" style="gap:6px;margin-top:8px">
      <div>${ed('contact.address', c.address)}</div><div>${ed('contact.phone', c.phone)}</div><div>${ed('contact.email', c.email)}</div><div class="muted">${ed('contact.hours', c.hours)}</div></div></div>
    <div class="card"><h3>Our classrooms</h3><ul class="list" style="margin-top:8px">${((S.d || S.pub || {}).rooms || []).map(r => `<li class="li"><span class="dot" style="--c:${esc(safeColor(r.color))};margin-top:7px"></span><div><div class="t">${esc(r.name)}</div><div class="muted">${esc(r.grade || '')}</div></div></li>`).join('') || empty('Classrooms show here once they are set up.')}</ul></div>
    ${editable() ? `<p class="muted">Tap any text on this page to change it. It saves when you tap away.</p>` : ''}
  </div></div></div>`;
}
function newsLi(n) { return `<li class="li" data-pe-name="news-${n.id}"><div style="flex:1"><div class="t">${esc(n.title)}</div><div>${esc(n.text)}</div><div class="muted">${esc(audLabel(n.aud))} · ${ago(n.ts)}</div></div></li>`; }
function eventList(list, max) {
  const ev = list.slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, max || 999);
  if (!ev.length) return empty('Nothing on the calendar yet.');
  return `<ul class="list">${ev.map(e => { const d = dParts(e.date); const len = lenText(e.time, e.end); return `<li class="li" data-pe-name="ev-${e.id}"><div class="datebox"><small>${d.mon}</small><b>${d.day}</b></div><div style="flex:1"><div class="t">${esc(e.title)}</div><div class="muted">${d.wk}${e.time ? ' · ' + fmtTime(e.time) : ''}${len ? ' · ' + len : ''}${e.where ? ' · ' + esc(e.where) : ''}</div><div class="muted">${esc(audLabel(e.aud, e.room))}</div></div>${can('events') && S.tab === 'calendar' ? `<button class="btn sm ghost" type="button" data-act="editEvent" data-id="${e.id}">Edit</button>` : ''}</li>`; }).join('')}</ul>`;
}

/* ---------- Start here: the landing page for new staff and families ---------- */
const GUIDE = {
  dash: ['Your home base', 'Today at a glance, announcements, messages, what is coming up and your starred tools. Drag the dots to rearrange cards.', 'Today at a glance, news, messages and what is coming up.'],
  staff: ['Staff Feed', 'Posts, photos and shout-outs only staff can see.', ''],
  family: ['Family Feed', 'What families see: whole-school posts and posts for each classroom.', 'News and photos from school and your child\'s classroom. React and reply.'],
  letters: ['Letters', 'Write a thank-you or shout-out to someone on staff.', ''],
  groups: ['Groups', 'Small spaces for a team, grade level or committee to plan together.', ''],
  messages: ['Messages', 'Messages with the families in your classrooms.', 'Send a message to the staff in your child\'s classroom.'],
  spaces: ['Spaces', 'See shared rooms for the week and ask for a space.', ''],
  calendar: ['Calendar', 'School events, staff events and classroom events.', 'School events and your child\'s classroom events.'],
  tools: ['Tools', 'The school\'s tools and sites. Star the ones you use to keep them on your dash.', 'Sites and activities the school shares with families.'],
  people: ['People', 'Who works in each classroom. Tap someone to see their page.', 'The staff who work with your child.'],
  page: ['My Page', 'Your own page: job title, about me, favourites and a colour.', ''],
  home: ['School Page', 'The public page: about the school, contact and public events.', 'About the school, contact details and public events.'],
  admin: ['Admin', 'People, classrooms, approvals, roles, features and this page.', '']
};
const stPrefs = () => prefs().start || {};
function stAud() { return S.stAud && canEditStart() ? S.stAud : (isStaff() ? 'staff' : 'family'); }
const canEditStart = () => can('settings');
const stEditing = () => canEditStart() && !S.stPreview;
function startAll() {
  const d = shDefaults().start, a = (S.d.adminSettings && S.d.adminSettings.start) || S.d.settings.start || d;
  return { staffWelcome: a.staffWelcome != null ? a.staffWelcome : d.staffWelcome, familyWelcome: a.familyWelcome != null ? a.familyWelcome : d.familyWelcome, steps: a.steps || [], links: a.links || [], faq: a.faq || d.faq };
}
function startFor(who) { const a = startAll(), f = x => x.aud === 'all' || x.aud === who; return { welcome: who === 'staff' ? a.staffWelcome : a.familyWelcome, steps: a.steps.filter(f), links: a.links.filter(f), faq: a.faq.filter(f) }; }
const startDoneAll = () => !!stPrefs().finished;
const landing = () => on('start') && !startDoneAll() ? 'start' : 'dash';
/* First steps: some tick themselves, the rest people tick. */
function stSteps(who) {
  const d = S.d, m = me(), p = stPrefs(), seen = p.seen || {}, done = p.done || [], st = who === 'staff', real = st === isStaff();
  const out = [];
  const add = (id, label, auto, go, help) => out.push({ id, label, done: (real && auto) || done.includes(id), auto: real && auto, go, help });
  add('pin', 'Pick your own PIN', !m.mustChange, 'pin');
  if (st) {
    if (on('pages')) add('page', 'Fill in My Page so people get to know you', !!((m.page || {}).bio || (m.page || {}).title), 'page');
    if (on('directory')) add('team', 'Meet your classroom team', !!seen.people, 'people');
    if (on('tools')) add('tools', 'Star the tools you use so they stay on your dash', !!(prefs().pinned || []).length, 'tools');
    if (on('staffFeed')) add('hello', 'Say hello on the Staff Feed', d.posts.some(x => String(x.uid) === String(m.id) && x.aud === 'staff'), 'staff');
    if (on('calendar')) add('cal', 'Look at what is coming up', !!seen.calendar, 'calendar');
  } else {
    if (on('directory')) add('team', 'Meet the staff who work with your child', !!seen.people, 'people');
    if (on('familyFeed')) add('news', 'Read Class News', !!seen.family, 'family');
    if (on('messages')) add('hello', 'Send a hello to your child\'s classroom', d.msgs.some(x => String(x.from) === String(m.id)), 'messages');
    if (on('calendar')) add('cal', 'Look at what is coming up', !!seen.calendar, 'calendar');
  }
  add('phone', 'Add this site to your phone\'s home screen', false, '', 'phone');
  startFor(who).steps.forEach(s => out.push({ id: 'c:' + s.id, label: s.text, url: s.url, custom: s, done: done.includes('c:' + s.id) }));
  return out;
}
function stProgress() { const s = stSteps(isStaff() ? 'staff' : 'family'); return { n: s.filter(x => x.done).length, t: s.length, next: s.find(x => !x.done) }; }
function stEd(field, val, tag, ph) { return stEditing() ? `<${tag} data-stedit="${field}" contenteditable="true" spellcheck="true" data-hint="${esc(ph || '')}" ${!val && ph ? 'style="color:var(--mute)"' : ''}>${esc(val || ph || '')}</${tag}>` : `<${tag}>${esc(val)}</${tag}>`; }
function stAudChips(kind, x) { return stEditing() ? `<div class="chips st-aud" role="group" aria-label="Who sees this">${[['all', 'Everyone'], ['staff', 'Staff'], ['family', 'Families']].map(([a, l]) => `<button class="chip" type="button" data-act="stItemAud" data-kind="${kind}" data-id="${esc(x.id)}" data-a="${a}" aria-pressed="${x.aud === a}">${l}</button>`).join('')}</div>` : ''; }
function stHandles(kind, x) { return stEditing() ? `<button class="grip" type="button" aria-label="Drag to move">${ic('grip')}</button><button class="x" type="button" data-act="stDel" data-kind="${kind}" data-id="${esc(x.id)}" aria-label="Remove">${ic('x')}</button>` : ''; }

function vStart() {
  const m = me(), who = stAud(), st = who === 'staff', real = st === isStaff(), s = set(), c = s.contact || {}, E = stEditing();
  const data = startFor(who), steps = stSteps(who), nDone = steps.filter(x => x.done).length, pct = steps.length ? Math.round(100 * nDone / steps.length) : 100;
  const finished = startDoneAll();
  const myRooms = (m.rooms || []).map(String), rooms = S.d.rooms.filter(r => myRooms.includes(String(r.id)));
  const team = S.d.users.filter(u => u.role !== 'family' && u.status === 'active' && !u.lite && String(u.id) !== String(m.id) && (u.rooms || []).map(String).some(r => myRooms.includes(r)));
  const leaders = S.d.users.filter(u => (u.role === 'admin' || u.role === 'lead') && u.status === 'active' && !u.lite && String(u.id) !== String(m.id) && !team.includes(u));
  const tabs = tabsFor().filter(t => t[0] !== 'start' && GUIDE[t[0]] && (st ? GUIDE[t[0]][1] : GUIDE[t[0]][2]));
  const fq = (S.fq || '').toLowerCase(), faq = data.faq.filter(f => E || !fq || (f.q + ' ' + f.a).toLowerCase().includes(fq));
  const welcomeKey = st ? 'staffWelcome' : 'familyWelcome';

  const adminBar = canEditStart() ? `<div class="card st-adminbar row"><div style="flex:1;min-width:220px"><b>You can change this page.</b> <span class="muted">${E ? 'Tap any text to change it. Drag the dots to reorder. Pick who sees each item. It saves when you tap away.' : 'Preview: this is what people see.'}</span></div>
    <div class="chips" role="group" aria-label="Show the page for">${[['staff', 'Staff version'], ['family', 'Family version']].map(([a, l]) => `<button class="chip" type="button" data-act="stAud" data-a="${a}" aria-pressed="${who === a}">${l}</button>`).join('')}</div>
    <button class="btn sm ${E ? '' : 'pri'}" type="button" data-act="stPreview">${E ? ic('eye') + ' Preview' : 'Back to editing'}</button></div>` : '';

  const stepLi = x => `<li class="st-step ${x.done ? 'done' : ''}" ${x.custom ? `data-key="${esc(x.custom.id)}"` : ''}>
    <button class="st-check" type="button" ${x.auto ? 'disabled' : `data-act="stTick" data-id="${esc(x.id)}"`} aria-pressed="${x.done}" aria-label="${x.done ? 'Done' : 'Mark done'}: ${esc(x.label)}">${x.done ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : ''}</button>
    <div style="flex:1">${x.custom && E ? `<div data-stedit="steps:${esc(x.custom.id)}:text" contenteditable="true">${esc(x.label)}</div><input type="url" class="st-url" placeholder="Optional link (https://…)" value="${esc(x.url || '')}" data-sturl="steps:${esc(x.custom.id)}" aria-label="Link for this step">${stAudChips('steps', x.custom)}` : `<div class="t">${esc(x.label)}</div>${x.auto ? '<div class="muted">This ticks itself when you do it.</div>' : ''}`}</div>
    ${x.custom && E ? stHandles('steps', x.custom) : x.go === 'pin' ? (real ? `<button class="btn sm" type="button" data-act="stPin">Change PIN</button>` : '') : x.go ? `<button class="btn sm" type="button" data-tab="${x.go}">Go</button>` : x.help ? `<button class="btn sm ghost" type="button" data-act="stHow" data-id="${x.help}">How?</button>` : x.url ? `<a class="btn sm" href="${esc(x.url)}" target="_blank" rel="noopener">Open ${ic('out')}</a>` : ''}</li>`;

  const linkCard = l => E ? `<div class="tool st-link" data-key="${esc(l.id)}"><div class="tools-bar">${stHandles('links', l)}</div>
      <span class="tn" data-stedit="links:${esc(l.id)}:name" contenteditable="true" style="padding-right:60px">${esc(l.name || 'Name this link')}</span>
      <span class="muted" data-stedit="links:${esc(l.id)}:note" contenteditable="true" data-hint="Add a short note">${esc(l.note || 'Add a short note')}</span>
      <input type="url" placeholder="Paste the link (https://…)" value="${esc(l.url)}" data-sturl="links:${esc(l.id)}" aria-label="Link">${stAudChips('links', l)}</div>`
    : `<${l.url ? 'a' : 'div'} class="tool" ${l.url ? `href="${esc(l.url)}" target="_blank" rel="noopener"` : ''}><span class="tn">${esc(l.name)}</span>${l.note ? `<span class="muted">${esc(l.note)}</span>` : ''}<span class="muted">${l.url ? ic('out') + ' Opens in a new tab' : 'Link coming soon'}</span></${l.url ? 'a' : 'div'}>`;

  const faqItem = f => E ? `<div class="st-faq edit" data-key="${esc(f.id)}"><div class="row" style="align-items:flex-start"><div style="flex:1" class="stack" ><b data-stedit="faq:${esc(f.id)}:q" contenteditable="true">${esc(f.q || 'Type the question')}</b><div data-stedit="faq:${esc(f.id)}:a" contenteditable="true" style="white-space:pre-wrap">${esc(f.a || 'Type the answer')}</div>${stAudChips('faq', f)}</div>${stHandles('faq', f)}</div></div>`
    : `<details class="st-faq" data-fid="${esc(f.id)}" ${(S.faqOpen || []).includes(f.id) || fq ? 'open' : ''}><summary>${esc(f.q)}</summary><div style="white-space:pre-wrap">${esc(f.a)}</div></details>`;

  const person = (u, msg) => `<li class="li" style="background:#fff">${av(u.id)}<div style="flex:1"><div class="t">${esc(u.name)}</div><div class="muted">${esc((u.page || {}).title || roleName(u.role))}${(u.rooms || []).length ? ' · ' + u.rooms.map(roomName).map(esc).join(', ') : ''}</div>${st && u.email ? `<div class="muted">${esc(u.email)}</div>` : ''}</div>${on('pages') && st ? `<button class="btn sm ghost" type="button" data-person="${u.id}">Page</button>` : ''}${msg ? `<button class="btn sm" type="button" data-tab="messages">Message</button>` : ''}</li>`;

  return `<div class="stack start">${adminBar}
  <section class="hero st-hero"><div class="muted st-kicker">${finished ? 'Help and links' : 'Start here'}</div>
    <h2>Welcome to ${esc(s.name)}${real ? ', ' + esc(m.name.split(' ')[0]) : ''}</h2>
    ${stEd(welcomeKey, data.welcome, 'p', 'Write a welcome message')}
    <div class="row st-me"><span class="chip">${esc(real ? roleName(m.role) : (st ? 'Staff' : roleName('family')))}</span>${real && rooms.length ? rooms.map(r => `<span class="chip"><span class="dot" style="--c:${esc(safeColor(r.color))}"></span>${esc(r.name)}</span>`).join('') : ''}${real && m.child ? `<span class="chip">${esc(m.child)}</span>` : ''}</div></section>

  <div class="grid2"><div class="stack">
    <div class="card"><div class="ch"><h3>${finished ? 'Your first steps' : 'Your first steps'}</h3><span class="muted">${nDone} of ${steps.length} done</span></div>
      <div class="st-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="First steps done"><span style="width:${pct}%"></span></div>
      <ul class="list st-steps" data-sort="ststeps">${steps.map(stepLi).join('')}</ul>
      <div class="row" style="margin-top:12px">${E ? `<button class="btn sm" type="button" data-act="stAdd" data-kind="steps">${ic('plus')} Add a step</button>` : ''}<span class="sp" style="flex:1"></span>${real ? (finished ? `<button class="btn sm ghost" type="button" data-act="stAgain">Show this page first again</button>` : `<button class="btn pri" type="button" data-act="stFinish">I'm all set, take me to my ${st ? 'dash' : 'home page'}</button>`) : ''}</div></div>

    <div class="card"><h3>Where to find things</h3><p class="muted" style="margin:0 0 10px">The tabs across the top, and what each one is for.</p>
      <div class="st-guide">${tabs.map(([k, l, i]) => `<button type="button" class="st-g" data-tab="${k}">${tabIc(i)}<span><b>${esc(l)}</b><span class="muted">${esc(st ? GUIDE[k][1] : GUIDE[k][2])}</span></span></button>`).join('')}</div></div>

    ${data.links.length || E ? `<div class="card"><div class="ch"><h3>Important links</h3>${E ? `<button class="btn sm" type="button" data-act="stAdd" data-kind="links">${ic('plus')} Add link</button>` : ''}</div>
      ${data.links.length ? `<div class="toolgrid" data-sort="stlinks">${data.links.map(linkCard).join('')}</div>` : empty('Add links like the handbook, lunch menu, school calendar, forms or a supply list.')}</div>` : ''}

    <div class="card" id="st-faq"><div class="ch"><h3>Questions people ask</h3>${E ? `<button class="btn sm" type="button" data-act="stAdd" data-kind="faq">${ic('plus')} Add question</button>` : ''}</div>
      ${E ? '' : `<input type="search" data-fq value="${esc(S.fq || '')}" placeholder="Search the questions" aria-label="Search the questions" style="margin-bottom:10px">`}
      <div class="st-faqs" data-sort="stfaq">${faq.map(faqItem).join('') || empty(fq ? 'No questions match. Try another word, or ask someone below.' : 'No questions yet.')}</div></div>
  </div>

  <div class="stack">
    ${real ? `<div class="card"><h3>${st ? 'Your classroom team' : 'Your child\'s team'}</h3>${team.length ? `<ul class="list" style="margin-top:10px">${team.map(u => person(u, !st && on('messages'))).join('')}</ul>` : empty(st ? 'You are not in a classroom yet. An admin adds you in People.' : 'Your child\'s classroom team will show here.')}</div>` : ''}
    <div class="card"><h3>Who to ask</h3><ul class="list" style="margin-top:10px">
      <li class="li" style="background:#fff"><span class="av" style="--c:var(--acc2);color:#1d1606">${ic('school')}</span><div style="flex:1"><div class="t">School office</div>${c.phone ? `<div><a href="tel:${esc(c.phone.replace(/[^0-9+]/g, ''))}">${esc(c.phone)}</a></div>` : ''}${c.email ? `<div><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></div>` : ''}${c.hours ? `<div class="muted">${esc(c.hours)}</div>` : ''}</div></li>
      ${real && st ? leaders.map(u => person(u, false)).join('') : ''}</ul>
      <p class="muted" style="margin:10px 0 0">${st ? 'Classroom questions: your classroom lead. Accounts, PINs and settings: an admin.' : 'Questions about your child: message their classroom. Accounts and PINs: the school office.'}</p></div>
    <div class="card"><h3>Your account</h3><ul class="list" style="margin-top:10px">
      <li class="li" style="background:#fff"><div style="flex:1"><div class="t">${esc(real ? m.name : 'Sample person')}</div><div class="muted">${esc(real ? (m.email || '') : '')}</div><div class="muted">Signed in on this device for 30 days.</div></div></li></ul>
      ${real ? `<div class="row" style="margin-top:10px"><button class="btn sm" type="button" data-act="stPin">Change my PIN</button>${st && on('pages') ? `<button class="btn sm ghost" type="button" data-tab="page">My Page</button>` : ''}</div>` : ''}</div>
  </div></div></div>`;
}
let stT;
function saveStart(mut) {
  const st = clone(startAll()); mut(st);
  S.d.adminSettings = Object.assign({}, S.d.adminSettings || {}, { start: st }); S.d.settings = Object.assign({}, S.d.settings, { start: st });
  render();
  clearTimeout(stT); stT = setTimeout(async () => {
    const j = await act('saveSettings', { settings: { start: st } }, 'Saved');
    if (j && j.adminSettings && !j.adminSettings.start) toast('This school\'s sheet needs the new Core.gs before Start page changes can save. See the update steps in README.', true);
  }, 400);
}
function stItem(st, path) { const [kind, id] = path.split(':'); return (st[kind] || []).find(x => String(x.id) === String(id)); }
function stMarkSeen(tab) { if (!S.d || !['people', 'calendar', 'family'].includes(tab)) return; const p = stPrefs(), seen = p.seen || {}; if (seen[tab]) return; savePrefs({ start: Object.assign({}, p, { seen: Object.assign({}, seen, { [tab]: 1 }) }) }, true); }

/* ---------- dash ---------- */
const WIDGETS = {
  today: 'Today', start: 'Getting started', news: 'Announcements', approvals: 'Waiting for approval', inbox: 'Messages', tools: 'My tools', calendar: 'Coming up', feed: 'Latest posts', letters: 'Letters to me', note: 'My sticky note', rooms: 'My classrooms'
};
function dashKeys() {
  const st = isStaff(), def = (set().dash || {})[st ? 'staff' : 'family'] || [];
  const p = prefs(), order = (p.dash && p.dash.length ? p.dash : def).filter(k => WIDGETS[k]);
  Object.keys(WIDGETS).forEach(k => { if (!order.includes(k) && def.includes(k)) order.push(k); });
  if (!order.includes('start')) order.splice(order.indexOf('today') + 1, 0, 'start');
  const ok = k => !((k === 'approvals' && !can('approve')) || (k === 'letters' && (!st || !on('letters'))) || (k === 'inbox' && !on('messages')) || (k === 'tools' && !on('tools')) || (k === 'calendar' && !on('calendar')) || (k === 'news' && !on('news')) || (k === 'note' && !st) || (k === 'start' && (!on('start') || startDoneAll())));
  const all = Object.keys(WIDGETS).filter(ok);
  return { shown: order.filter(k => ok(k) && !(p.hidden || []).includes(k)), hidden: all.filter(k => !order.includes(k) || (p.hidden || []).includes(k)) };
}
function vDash() {
  const { shown, hidden } = dashKeys();
  return `<div class="dash" data-sort="dash">${shown.map(k => `<section class="card ${k === 'today' ? 'today wide' : ''}" data-key="${k}"><div class="ch">${k === 'today' ? '' : `<h3>${esc(WIDGETS[k])}</h3>`}<span class="sp"></span><button class="grip" type="button" aria-label="Drag to move ${esc(WIDGETS[k])}">${ic('grip')}</button><button class="x" type="button" data-act="hideW" data-k="${k}" aria-label="Hide ${esc(WIDGETS[k])}">${ic('x')}</button></div>${widget(k)}</section>`).join('')}</div>
  ${hidden.length ? `<div class="hidden-cards row"><span class="muted">Hidden cards:</span>${hidden.map(k => `<button class="chip" type="button" data-act="showW" data-k="${k}">${ic('plus')} ${esc(WIDGETS[k])}</button>`).join('')}</div>` : ''}`;
}
function widget(k) {
  const d = S.d, m = me(), st = isStaff();
  if (k === 'today') {
    const h = new Date().getHours(), hi = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    const c = counts(), pend = d.posts.filter(p => p.status === 'pending').length + d.users.filter(u => u.status === 'pending').length + (can('spaces') ? (d.bookings || []).filter(b => b.status === 'pending').length : 0);
    const ev = d.events.filter(e => e.date === new Date().toISOString().slice(0, 10)).length;
    return `<div class="big">${hi}, ${esc(m.name.split(' ')[0])}</div><div class="muted">${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}${(m.rooms || []).length ? ' · ' + m.rooms.map(roomName).map(esc).join(', ') : ''}</div>
    <div class="stats">${on('messages') ? `<button class="stat" type="button" data-tab="messages"><b>${c.messages || 0}</b>new message${c.messages === 1 ? '' : 's'}</button>` : ''}${can('approve') || can('spaces') ? `<button class="stat" type="button" data-tab="admin" data-at="approvals"><b>${pend}</b>to approve</button>` : ''}${on('spaces') && st ? `<button class="stat" type="button" data-tab="spaces"><b>${spacesToday()}</b>space booking${spacesToday() === 1 ? '' : 's'} today</button>` : ''}${on('calendar') ? `<button class="stat" type="button" data-tab="calendar"><b>${ev}</b>event${ev === 1 ? '' : 's'} today</button>` : ''}${st && on('letters') ? `<button class="stat" type="button" data-tab="letters"><b>${d.letters.filter(l => String(l.to) === String(m.id)).length}</b>letters to you</button>` : ''}</div>`;
  }
  if (k === 'start') { const g = stProgress(); return `<div class="st-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(100 * g.n / (g.t || 1))}" aria-label="First steps done"><span style="width:${Math.round(100 * g.n / (g.t || 1))}%"></span></div><p style="margin:8px 0">${g.n} of ${g.t} first steps done.${g.next ? ` Next: <b>${esc(g.next.label)}</b>` : ''}</p><button class="btn sm pri" type="button" data-tab="start">Open Start here</button>`; }
  if (k === 'news') return d.news.length ? `<ul class="list">${d.news.slice().sort((a, b) => b.ts - a.ts).slice(0, 4).map(newsLi).join('')}</ul>` : empty('No announcements.');
  if (k === 'approvals') { const pp = d.posts.filter(p => p.status === 'pending'), pu = d.users.filter(u => u.status === 'pending'), pb = can('spaces') ? (d.bookings || []).filter(b => b.status === 'pending') : []; return pp.length + pu.length + pb.length ? `<ul class="list">${pu.map(u => `<li class="li"><div style="flex:1"><div class="t">${esc(u.name)}</div><div class="muted">Wants to join as ${esc(roleName(u.role))}${u.child ? ' · ' + esc(u.child) : ''}</div></div></li>`).join('')}${pb.map(b => `<li class="li" style="cursor:pointer" data-act="openBooking" data-id="${b.id}"><span class="dot" style="--c:${esc(safeColor((space(b.sid) || {}).color))};margin-top:7px"></span><div style="flex:1"><div class="t">${esc(b.title)}</div><div class="muted">${esc((space(b.sid) || {}).name || '')} · ${esc(whenText(b))} · ${esc(user(b.uid).name)}</div></div><span class="chip warn">Space request</span></li>`).join('')}${pp.map(p => `<li class="li"><div style="flex:1"><div class="t">${esc(p.title || p.text.slice(0, 60))}</div><div class="muted">${esc(user(p.uid).name)} · ${esc(audLabel(p.aud, p.room))}</div></div><button class="btn sm pri" type="button" data-act="approve" data-id="${p.id}">Approve</button></li>`).join('')}</ul><div style="margin-top:10px"><button class="btn sm" type="button" data-tab="admin" data-at="approvals">Open approvals</button></div>` : empty('All caught up.'); }
  if (k === 'inbox') { const th = threads().slice(0, 4); return th.length ? `<ul class="list">${th.map(t => `<li class="li" style="cursor:pointer" data-tab="messages" data-thread="${t.key}">${av(t.key, 1)}<div style="flex:1"><div class="t">${esc(t.title)}${t.unread ? ` <span class="chip warn">${t.unread} new</span>` : ''}</div><div class="muted">${esc(t.last.text.slice(0, 70))}</div></div></li>`).join('')}</ul>` : empty(st ? 'No messages from families.' : 'Send a message to your child\'s classroom from Messages.'); }
  if (k === 'tools') { const pin = prefs().pinned || [], ts = d.tools.filter(t => pin.includes(t.id) && !t.hidden); return ts.length ? `<div class="toolgrid">${ts.map(t => toolCard(t, false)).join('')}</div>` : empty('Tap the star on any tool in Tools to keep it here.'); }
  if (k === 'calendar') return eventList(d.events, 5);
  if (k === 'feed') { const ps = d.posts.filter(p => p.status === 'ok' && (st ? true : p.aud === 'family')).sort((a, b) => b.ts - a.ts).slice(0, 3); return ps.length ? `<ul class="list">${ps.map(p => `<li class="li" style="cursor:pointer" data-tab="${p.aud === 'group' ? 'groups' : p.aud}" ${p.aud === 'group' ? `data-group="${p.grp}"` : ''}>${av(p.uid, 1)}<div style="flex:1"><div class="t">${esc(p.title || user(p.uid).name)}</div><div class="muted">${esc(p.text.slice(0, 90))}</div><div class="muted">${p.aud === 'staff' ? 'Staff feed' : p.aud === 'group' ? 'Group' : esc(roomName(p.room))} · ${ago(p.ts)}</div></div></li>`).join('')}</ul>` : empty('No posts yet.'); }
  if (k === 'letters') { const ls = d.letters.filter(l => String(l.to) === String(m.id)).sort((a, b) => b.ts - a.ts).slice(0, 2); return ls.length ? ls.map(letterCard).join('') : empty('No letters yet.'); }
  if (k === 'note') return `<textarea class="note-area" data-note aria-label="My sticky note" placeholder="Jot anything here. It saves by itself.">${esc(prefs().note || '')}</textarea>`;
  if (k === 'rooms') { const rs = st && m.role === 'admin' ? d.rooms : d.rooms.filter(r => (m.rooms || []).map(String).includes(String(r.id))); return rs.length ? `<ul class="list">${rs.map(r => `<li class="li"><span class="dot" style="--c:${esc(safeColor(r.color))};margin-top:7px"></span><div><div class="t">${esc(r.name)} <span class="muted">${esc(r.grade || '')}</span></div><div class="muted">${d.users.filter(u => u.role !== 'family' && (u.rooms || []).map(String).includes(String(r.id))).map(u => esc(u.name)).join(', ') || 'No staff yet'}</div></div></li>`).join('')}</ul>` : empty('You are not in a classroom yet.'); }
  return '';
}

/* ---------- feeds ---------- */
function vFeed(aud, grp) {
  const d = S.d, st = isStaff(), m = me();
  let posts = d.posts.filter(p => p.aud === aud && (aud !== 'group' || p.grp === grp));
  const rooms = aud === 'family' ? (st ? d.rooms : d.rooms.filter(r => (m.rooms || []).map(String).includes(String(r.id)))) : [];
  if (aud === 'family' && S.room !== 'all') posts = posts.filter(p => p.room === S.room || p.room === 'all' || !p.room);
  posts.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.ts - a.ts);
  const canPost = aud === 'staff' ? can('postStaff') : aud === 'family' ? can('postFamily') : true;
  const title = aud === 'staff' ? 'Staff feed' : aud === 'family' ? (st ? 'Family feed' : 'Class news') : '';
  const help = aud === 'staff' ? 'Only staff can see this feed.' : aud === 'family' ? (st ? 'Families see whole-school posts and posts for their child\'s classroom.' : 'News from school and your child\'s classroom.') : '';
  return `<div class="grid2"><div class="stack">
    ${title ? `<div><h2>${title}</h2><p class="muted" style="margin:4px 0 0">${help}</p></div>` : ''}
    ${aud === 'family' && rooms.length > 1 ? `<div class="chips"><button class="chip" type="button" data-room="all" aria-pressed="${S.room === 'all'}">Everything</button>${rooms.map(r => `<button class="chip" type="button" data-room="${r.id}" aria-pressed="${S.room === r.id}"><span class="dot" style="--c:${esc(safeColor(r.color))}"></span>${esc(r.name)}</button>`).join('')}</div>` : ''}
    ${canPost ? composer(aud, grp) : ''}
    ${posts.length ? posts.map(postCard).join('') : `<div class="card">${empty('No posts yet.')}</div>`}
  </div><div class="stack">${aud === 'staff' && on('letters') ? `<div class="card"><h3>Shout-outs</h3><div class="stack" style="margin-top:8px">${d.letters.filter(l => l.shout).sort((a, b) => b.ts - a.ts).slice(0, 3).map(letterCard).join('') || empty('Send a shout-out from Letters.')}</div></div>` : ''}
    ${on('calendar') ? `<div class="card"><h3>Coming up</h3>${eventList(d.events.filter(e => aud === 'staff' ? true : e.aud !== 'staff'), 4)}</div>` : ''}</div></div>`;
}
function composer(aud, grp) {
  const m = me(), mine = (m.rooms || []).map(String);
  const rooms = aud === 'family' ? (m.role === 'admin' || can('approve') ? S.d.rooms : S.d.rooms.filter(r => mine.includes(String(r.id)))) : [];
  const wholeOk = m.role === 'admin' || can('approve');
  const willWait = (aud === 'family' && set().approveFamilyPosts && !can('approve')) || (aud === 'staff' && set().approveStaffPosts && !can('approve'));
  return `<form class="card composer" data-form="post" data-aud="${aud}" data-grp="${esc(grp || '')}">
    <input name="title" placeholder="Title (optional)" maxlength="140">
    <textarea name="text" placeholder="${aud === 'family' ? 'Share something with families' : 'Share something with the team'}" maxlength="5000"></textarea>
    <div class="row"><label class="btn sm" style="cursor:pointer">Add a photo<input type="file" name="photo" accept="image/*" hidden></label><span class="muted" data-phname></span>
      ${aud === 'family' ? `<select name="room" style="width:auto">${wholeOk ? opt('all', 'Whole school') : ''}${rooms.map(r => opt(r.id, r.name)).join('')}</select>` : ''}
      <span class="sp"></span><button class="btn pri" type="submit">Post</button></div>
    ${willWait ? `<div class="muted">An approver looks at these posts before they show.</div>` : ''}
  </form>`;
}
function postCard(p) {
  const d = S.d, m = me(), mineP = String(p.uid) === String(m.id), u = user(p.uid);
  const rs = d.reacts.filter(r => r.pid === p.id), cs = d.comments.filter(c => c.pid === p.id).sort((a, b) => a.ts - b.ts);
  const replyOk = isStaff() || set().familyReplies !== false;
  const photo = p.photo || S.photos[p.id];
  return `<article class="card post ${p.pinned ? 'pinned' : ''}" id="post-${p.id}" data-pe-name="post-${p.id}">
    <div class="head">${av(p.uid)}<div class="who-line" style="flex:1"><b>${esc(u.name)}</b><span class="muted">${esc(roleName(u.role))} · ${ago(p.ts)}${p.aud === 'family' ? ' · ' + esc(roomName(p.room)) : ''}</span></div>
      ${p.pinned ? '<span class="chip">Pinned</span>' : ''}${p.status === 'pending' ? '<span class="chip warn">Waiting for approval</span>' : ''}</div>
    ${p.title ? `<h3>${esc(p.title)}</h3>` : ''}${p.text ? `<div class="txt">${esc(p.text)}</div>` : ''}
    ${p.hasPhoto || p.photo ? (photo ? `<img class="photo" src="${esc(photo)}" alt="Photo with ${esc(p.title || 'this post')}">` : `<div class="ph-wait" data-ph="${p.id}">Loading photo…</div>`) : ''}
    <div class="row">${p.status === 'ok' ? `<div class="reacts">${(set().reactions || []).map(r => { const n = rs.filter(x => x.r === r).length, mineR = rs.some(x => x.r === r && String(x.uid) === String(m.id)); return `<button type="button" data-act="react" data-id="${p.id}" data-r="${esc(r)}" aria-pressed="${mineR}">${esc(r)}${n ? ' · ' + n : ''}</button>`; }).join('')}</div>` : ''}<span class="sp"></span>
      ${p.status === 'pending' && can('approve') ? `<button class="btn sm pri" type="button" data-act="approve" data-id="${p.id}">Approve</button>` : ''}
      ${can('approve') && p.status === 'ok' ? `<button class="btn sm ghost" type="button" data-act="pin" data-id="${p.id}">${p.pinned ? 'Unpin' : 'Pin'}</button>` : ''}
      ${mineP || can('approve') ? `<button class="btn sm ghost" type="button" data-act="editPost" data-id="${p.id}">Edit</button><button class="btn sm ghost bad" type="button" data-act="removePost" data-id="${p.id}">Remove</button>` : ''}</div>
    ${p.status === 'ok' && (cs.length || replyOk) ? `<div class="cmts">${cs.map(c => `<div class="cmt">${av(c.uid, 1)}<div class="bub"><b>${esc(user(c.uid).name)}</b> <span class="muted">${ago(c.ts)}</span><div class="txt">${esc(c.text)}</div></div>${String(c.uid) === String(m.id) || can('approve') ? `<button class="x" type="button" data-act="removeComment" data-id="${c.id}" aria-label="Remove reply">${ic('x')}</button>` : ''}</div>`).join('')}
      ${replyOk ? `<form class="reply" data-form="comment" data-id="${p.id}"><input name="text" placeholder="Write a reply" maxlength="1500" aria-label="Write a reply"><button class="btn sm" type="submit">Reply</button></form>` : ''}</div>` : ''}
  </article>`;
}
async function loadPhotos() {
  for (const el of $$('[data-ph]')) {
    const id = el.dataset.ph; if (S.photos[id] === 'loading') continue; S.photos[id] = 'loading';
    try { const j = await call('photo', { id }); S.photos[id] = j.data; const img = document.createElement('img'); img.className = 'photo'; img.src = j.data; img.alt = 'Post photo'; el.replaceWith(img); } catch (e) { el.textContent = 'Photo could not load.'; delete S.photos[id]; }
  }
}
function shrink(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader(); fr.onerror = rej;
    fr.onload = () => { const img = new Image(); img.onerror = rej; img.onload = () => { const k = Math.min(1, 1280 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', DEMO ? 0.6 : 0.82)); }; img.src = fr.result; };
    fr.readAsDataURL(file);
  });
}

/* ---------- letters ---------- */
function letterCard(l) { return `<div class="letter" data-pe-name="letter-${l.id}"><div class="to">${esc(user(l.from).name)} to ${esc(user(l.to).name)}${l.shout ? ' · Shout-out' : ''}</div><div class="txt" style="white-space:pre-wrap">${esc(l.text)}</div><div class="row" style="margin-top:6px"><span class="muted">${ago(l.ts)}</span><span class="sp"></span>${String(l.from) === String(me().id) || String(l.to) === String(me().id) || can('approve') ? `<button class="btn sm ghost bad" type="button" data-act="removeLetter" data-id="${l.id}">Remove</button>` : ''}</div></div>`; }
function vLetters() {
  const d = S.d, m = me(), staff = d.users.filter(u => u.role !== 'family' && u.status === 'active' && String(u.id) !== String(m.id));
  const to = d.letters.filter(l => String(l.to) === String(m.id)), sent = d.letters.filter(l => String(l.from) === String(m.id)), sh = d.letters.filter(l => l.shout);
  const sec = (t, l, e) => `<div class="card"><h3>${t}</h3><div class="stack" style="margin-top:10px">${l.sort((a, b) => b.ts - a.ts).map(letterCard).join('') || empty(e)}</div></div>`;
  return `<div class="grid2"><div class="stack"><div><h2>Letters</h2><p class="muted" style="margin:4px 0 0">Notes between staff. Private letters only show to the two of you. Shout-outs show to all staff.</p></div>
    ${sec('To you', to, 'No letters yet.')}${sec('Shout-outs', sh, 'No shout-outs yet.')}${sec('You sent', sent, 'You have not sent any letters.')}</div>
    <form class="card stack" data-form="letter"><h3>Write a letter</h3><label class="f">To<select name="to" required>${staff.map(u => opt(u.id, u.name)).join('')}</select></label><textarea name="text" required placeholder="Dear…" maxlength="3000"></textarea><label class="row"><input type="checkbox" name="shout"> Make it a shout-out all staff can see</label><button class="btn pri" type="submit">Send letter</button></form></div>`;
}

/* ---------- groups ---------- */
function vGroups() {
  const d = S.d, g = d.groups.find(x => x.id === S.group);
  if (g) return `<div class="stack"><div class="row"><button class="btn sm ghost" type="button" data-act="groupBack">${ic('back')} All groups</button></div>
    <div class="card"><div class="ch"><h2 style="flex:1">${esc(g.name)}</h2>${String(g.owner) === String(me().id) || me().role === 'admin' ? `<button class="btn sm" type="button" data-act="editGroup" data-id="${g.id}">Edit group</button>` : ''}</div><p style="margin:0">${esc(g.desc)}</p><div class="chips" style="margin-top:10px">${(g.members || []).map(id => `<span class="chip">${esc(user(id).name)}</span>`).join('')}</div></div>
    ${vFeed('group', g.id)}</div>`;
  return `<div class="stack"><div class="row"><div style="flex:1"><h2>Groups</h2><p class="muted" style="margin:4px 0 0">Spaces for a team, grade level or committee. Only members see the posts.</p></div><button class="btn pri" type="button" data-act="editGroup">${ic('plus')} New group</button></div>
    <div class="cols">${d.groups.map(x => `<button class="card" type="button" data-group="${x.id}" style="text-align:left;cursor:pointer"><h3>${esc(x.name)}</h3><p class="muted" style="margin:4px 0 8px">${esc(x.desc)}</p><span class="chip">${(x.members || []).length} members</span> <span class="chip">${d.posts.filter(p => p.grp === x.id).length} posts</span></button>`).join('') || `<div class="card">${empty('No groups yet. Make one for your team.')}</div>`}</div></div>`;
}

/* ---------- messages ---------- */
function threads() {
  const d = S.d, m = me(), st = isStaff(), by = {};
  if (!st) { const ms = d.msgs; return ms.length ? [{ key: 'mine', title: 'Your child\'s classroom', msgs: ms, last: ms.slice().sort((a, b) => b.ts - a.ts)[0], unread: ms.filter(x => !x.read && String(x.to) === String(m.id)).length }] : []; }
  d.msgs.forEach(x => {
    const fam = [x.from, x.to].find(id => user(id).role === 'family') || (String(x.to).startsWith('room:') ? x.from : null);
    if (!fam) return; (by[fam] = by[fam] || []).push(x);
  });
  return Object.keys(by).map(k => { const ms = by[k].sort((a, b) => a.ts - b.ts); return { key: k, title: user(k).name + (user(k).child ? ' · ' + user(k).child : ''), msgs: ms, last: ms[ms.length - 1], unread: ms.filter(x => !x.read && String(x.from) === String(k)).length }; }).sort((a, b) => b.last.ts - a.last.ts);
}
function vMessages() {
  const d = S.d, m = me(), st = isStaff(), th = threads();
  if (!st) {
    const t = th[0], mine = (m.rooms || []).map(String), staff = d.users.filter(u => u.role !== 'family' && (u.rooms || []).some(r => mine.includes(String(r))));
    setTimeout(() => markRead(t), 50);
    return `<div class="stack"><div><h2>Messages</h2><p class="muted" style="margin:4px 0 0">Send a note to your child's classroom team. For emergencies, call the office.</p></div>
      <div class="card stack"><div class="convo">${t ? t.msgs.sort((a, b) => a.ts - b.ts).map(bubble).join('') : empty('No messages yet.')}</div>
      <form class="stack" data-form="message"><div class="row"><label class="f" style="flex:1">Send to<select name="to">${mine.map(r => opt('room:' + r, roomName(r) + ' team')).join('')}${staff.map(u => opt(u.id, u.name + ' (' + roleName(u.role) + ')')).join('')}</select></label></div><textarea name="text" required placeholder="Write your message" maxlength="3000"></textarea><div><button class="btn pri" type="submit">Send</button></div></form></div></div>`;
  }
  const cur = th.find(t => t.key === S.thread) || (S.newThread ? null : th[0]);
  if (cur) setTimeout(() => markRead(cur), 50);
  const fams = d.users.filter(u => u.role === 'family' && u.status === 'active');
  return `<div class="stack"><div class="row"><div style="flex:1"><h2>Messages</h2><p class="muted" style="margin:4px 0 0">Messages with families in your classrooms.</p></div>${fams.length ? `<button class="btn" type="button" data-act="newThread">${ic('plus')} Message a family</button>` : ''}</div>
  <div class="msgs"><div class="thread-list stack" style="gap:6px">${th.map(t => `<button type="button" data-thread="${t.key}" aria-pressed="${cur && cur.key === t.key}">${av(t.key, 1)}<span style="flex:1"><b>${esc(t.title)}</b><br><span class="muted">${esc(t.last.text.slice(0, 40))}</span></span>${t.unread ? `<span class="chip warn">${t.unread}</span>` : ''}</button>`).join('') || empty('No messages yet.')}</div>
  <div class="card stack">${S.newThread && !cur ? `<form class="stack" data-form="message"><label class="f">Family<select name="to">${fams.map(u => opt(u.id, u.name + (u.child ? ' · ' + u.child : ''))).join('')}</select></label><textarea name="text" required placeholder="Write your message"></textarea><div><button class="btn pri" type="submit">Send</button></div></form>` :
    cur ? `<h3>${esc(cur.title)}</h3><div class="convo">${cur.msgs.map(bubble).join('')}</div><form class="stack" data-form="message"><input type="hidden" name="to" value="${esc(cur.key)}"><textarea name="text" required placeholder="Write a reply" maxlength="3000"></textarea><div><button class="btn pri" type="submit">Send</button></div></form>` : empty('Pick a conversation.')}</div></div></div>`;
}
function bubble(x) { const mine = String(x.from) === String(me().id); return `<div class="bubble ${mine ? 'mine' : ''}">${esc(x.text)}<small>${mine ? 'You' : esc(user(x.from).name)}${String(x.to).startsWith('room:') ? ' to ' + esc(roomName(String(x.to).slice(5))) + ' team' : ''} · ${ago(x.ts)}</small></div>`; }
function markRead(t) { if (!t) return; const ids = t.msgs.filter(x => !x.read && String(x.from) !== String(me().id)).map(x => x.id); if (ids.length) act('readMsgs', { ids }); }

/* ---------- calendar ---------- */
function vCalendar() {
  const d = S.d, ev = d.events.slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), months = {};
  ev.forEach(e => { const k = e.date.slice(0, 7); (months[k] = months[k] || []).push(e); });
  return `<div class="stack"><div class="row"><div style="flex:1"><h2>Calendar</h2><p class="muted" style="margin:4px 0 0">${isStaff() ? 'Staff see every event. Families see school events and their child\'s classroom.' : 'School events and your child\'s classroom.'}</p></div>${can('events') ? `<button class="btn pri" type="button" data-act="editEvent">${ic('plus')} Add event</button>` : ''}</div>
  ${Object.keys(months).map(k => { const [y, mo] = k.split('-').map(Number); return `<div class="card"><h3>${new Date(y, mo - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h3><div style="margin-top:10px">${eventList(months[k])}</div></div>`; }).join('') || `<div class="card">${empty('Nothing on the calendar yet.')}</div>`}</div>`;
}

/* ---------- tool network ---------- */
function toolCard(t, editMode) {
  const pin = (prefs().pinned || []).includes(t.id), url = /^https?:\/\//.test(t.url || '') ? t.url : '';
  if (editMode) return `<div class="tool ${t.hidden ? 'off' : ''}" data-key="${t.id}">
    <div class="tools-bar"><button class="grip" type="button" aria-label="Drag to move">${ic('grip')}</button><button class="x" type="button" data-act="toolHide" data-id="${t.id}" aria-label="${t.hidden ? 'Show' : 'Hide'} ${esc(t.name)}">${ic(t.hidden ? 'eye' : 'x')}</button></div>
    <span class="tn" data-tedit="${t.id}:name" contenteditable="true">${esc(t.name)}</span><span class="muted" data-tedit="${t.id}:desc" contenteditable="true">${esc(t.desc || 'Add a description')}</span>
    <input type="url" value="${esc(t.url)}" placeholder="Paste the link" data-turl="${t.id}" aria-label="Link for ${esc(t.name)}">
    <select data-tcat="${t.id}" aria-label="Group">${(set().toolCats || []).map(c => opt(c, c, t.cat)).join('')}</select>
    <div class="chips">${['public', ...SH_ROLES].map(r => `<button class="chip" type="button" data-act="toolRole" data-id="${t.id}" data-r="${r}" aria-pressed="${(t.roles || []).includes(r)}">${r === 'public' ? 'Public' : esc(roleName(r))}</button>`).join('')}</div>
    <label class="row muted"><input type="checkbox" data-tsign="${t.id}" ${t.signin ? 'checked' : ''}> Has its own sign-in</label></div>`;
  return `<${url ? 'a' : 'div'} class="tool" data-pe-name="tool-${t.id}" ${url ? `href="${esc(url)}" target="_blank" rel="noopener"` : ''}>
    ${S.d ? `<div class="tools-bar"><button class="star" type="button" data-act="pinTool" data-id="${t.id}" aria-pressed="${pin}" aria-label="${pin ? 'Remove from' : 'Add to'} my dash">${ic('star')}</button></div>` : ''}
    <span class="tn" style="padding-right:30px">${esc(t.name)}</span><span class="muted">${esc(t.desc || '')}</span>
    <span class="muted">${url ? (t.signin ? ic('lock') + ' Uses its own sign-in' : ic('out') + ' Opens in a new tab') : 'Not connected yet'}</span></${url ? 'a' : 'div'}>`;
}
let toolEdit = false;
function vTools() {
  const d = S.d, cats = set().toolCats || [], em = toolEdit && can('toolsEdit');
  const list = d.tools.slice().sort((a, b) => a.ord - b.ord).filter(t => em || !t.hidden);
  const extra = [...new Set(list.map(t => t.cat))].filter(c => !cats.includes(c));
  return `<div class="stack"><div class="row"><div style="flex:1"><h2>Tools</h2><p class="muted" style="margin:4px 0 0">${em ? 'Tap a name or description to change it. Drag the dots to reorder. Pick which roles see each tool. Changes save by themselves.' : 'The school\'s tools and sites. Tap the star to keep a tool on your dash.'}</p></div>
    ${can('toolsEdit') ? `<button class="btn ${em ? 'pri' : ''}" type="button" data-act="toolEdit">${em ? 'Done editing' : 'Edit tools'}</button>${em ? `<button class="btn" type="button" data-act="toolAdd">${ic('plus')} Add tool</button>` : ''}` : ''}</div>
    ${em ? `<div class="toolgrid" data-sort="tools">${list.map(t => toolCard(t, true)).join('')}</div>` : [...cats, ...extra].map(c => { const ts = list.filter(t => t.cat === c); return ts.length ? `<div class="card"><h3>${esc(c)}</h3><div class="toolgrid" style="margin-top:10px">${ts.map(t => toolCard(t, false)).join('')}</div></div>` : ''; }).join('') || `<div class="card">${empty('No tools yet.')}</div>`}</div>`;
}
let toolT;
function saveTools() { clearTimeout(toolT); toolT = setTimeout(() => act('saveTools', { tools: S.d.tools.slice().sort((a, b) => a.ord - b.ord) }), 400); }

/* ---------- people + pages ---------- */
function vPeople() {
  const d = S.d, staff = d.users.filter(u => u.role !== 'family' && u.status === 'active' && !u.lite);
  return `<div class="stack"><div><h2>${isStaff() ? 'People' : 'Our staff'}</h2><p class="muted" style="margin:4px 0 0">${isStaff() ? 'Who works in each classroom. Tap someone to see their page.' : 'The staff who work with your child.'}</p></div>
  ${d.rooms.map(r => { const s = staff.filter(u => (u.rooms || []).map(String).includes(String(r.id))); return isStaff() || s.length ? `<div class="card"><div class="ch"><span class="dot" style="--c:${esc(safeColor(r.color))}"></span><h3>${esc(r.name)} <span class="muted">${esc(r.grade || '')}</span></h3></div><div class="cols">${s.map(personCard).join('') || empty('No staff yet.')}</div></div>` : ''; }).join('')}
  ${isStaff() ? `<div class="card"><h3>Everyone on staff</h3><div class="cols" style="margin-top:10px">${staff.map(personCard).join('')}</div></div>` : ''}</div>`;
}
function personCard(u) { const p = u.page || {}; return `<button type="button" class="li" data-pe-name="person-${u.id}" style="text-align:left;cursor:pointer;background:#fff" data-person="${u.id}">${av(u.id)}<div style="flex:1"><div class="t">${esc(u.name)}</div><div class="muted">${esc(p.title || roleName(u.role))}</div>${u.email && isStaff() ? `<div class="muted">${esc(u.email)}</div>` : ''}</div></button>`; }
const SWATCH = ['#1f4e79', '#2f7d5b', '#8a4fbf', '#c0561f', '#b3392f', '#0f7c8c', '#6b7a1f', '#a1497a', '#3d3d3d'];
function vPage() {
  const id = S.page || me().id, u = user(id), mine = String(id) === String(me().id), p = u.page || {};
  const e = (k, v, ph, tag = 'div') => mine ? `<${tag} data-pedit="${k}" contenteditable="true" data-hint="${esc(ph)}" style="${v ? '' : 'color:var(--mute)'};white-space:pre-wrap">${esc(v || ph)}</${tag}>` : (v ? `<${tag} style="white-space:pre-wrap">${esc(v)}</${tag}>` : '');
  const shouts = (S.d.letters || []).filter(l => l.shout && String(l.to) === String(id));
  return `<div class="stack">${S.page && !mine ? `<div><button class="btn sm ghost" type="button" data-act="pageBack">${ic('back')} Back</button></div>` : ''}
  <div class="grid2"><div class="pagecard" style="--c:${esc(safeColor(p.color || roomColor(u)))}"><div class="ban"></div><div class="in">${av(id).replace('class="av', 'class="av big')}
    <h2>${esc(u.name)}</h2>${e('title', p.title, 'Add your job title', 'div')}
    <div class="chips">${(u.rooms || []).map(r => `<span class="chip"><span class="dot" style="--c:${esc(safeColor((room(r) || {}).color))}"></span>${esc(roomName(r))}</span>`).join('')}<span class="chip">${esc(roleName(u.role))}</span></div>
    <h3 style="margin-top:8px">About me</h3>${e('bio', p.bio, 'Tap here to write a little about yourself.')}
    <h3 style="margin-top:8px">Favourites</h3>${e('faves', p.faves, 'Coffee order, favourite book, what keeps you going…')}
    ${mine ? `<div><h3 style="margin:8px 0 6px">Page colour</h3><div class="swatches">${SWATCH.map(c => `<button type="button" style="--c:${c}" data-act="pageColor" data-c="${c}" aria-pressed="${p.color === c}" aria-label="Colour ${c}"></button>`).join('')}</div><p class="muted">Tap any text above to change it. It saves when you tap away.</p></div>` : ''}
  </div></div><div class="stack">${on('letters') ? `<div class="card"><h3>Shout-outs for ${esc(u.name.split(' ')[0])}</h3><div class="stack" style="margin-top:8px">${shouts.map(letterCard).join('') || empty('None yet.')}</div></div>` : ''}
  ${!mine && on('letters') && u.role !== 'family' ? `<button class="btn pri" type="button" data-act="letterTo" data-id="${id}">Write ${esc(u.name.split(' ')[0])} a letter</button>` : ''}</div></div></div>`;
}


/* ---------- spaces (room booking, from Spacebook) ---------- */
const space = id => ((S.d && S.d.spaces) || []).find(x => String(x.id) === String(id));
const isoD = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const todayISO = () => isoD(new Date());
function mondayOf(ds) { const d = new Date((ds || todayISO()) + 'T12:00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return isoD(d); }
/* The week Spaces opens on: this week, or next week on a Saturday or Sunday. */
function schoolWeek() { const g = new Date().getDay(); return g === 0 || g === 6 ? addD(mondayOf(), 7) : mondayOf(); }
function addD(ds, n) { const d = new Date(ds + 'T12:00:00'); d.setDate(d.getDate() + n); return isoD(d); }
const FREQ = { once: 'Does not repeat', daily: 'Every school day', weekly: 'Every week', biweekly: 'Every other week' };
function shortDate(ds) { return new Date(ds + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }); }
function timeRange(b) { return fmtTime(b.time) + (b.endTime ? '–' + fmtTime(b.endTime) : ''); }
function whenText(b) {
  const f = b.freq || 'once';
  if (f === 'once') return shortDate(b.date) + (b.endDate && b.endDate !== b.date ? ' to ' + shortDate(b.endDate) : '') + ', ' + timeRange(b);
  const wk = new Date(b.date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long' });
  return (f === 'daily' ? 'Every school day' : f === 'weekly' ? 'Every ' + wk : 'Every other ' + wk) + ', ' + timeRange(b) + (b.until ? ' until ' + shortDate(b.until) : '');
}
function spacesToday() { const t = todayISO(); return ((S.d && S.d.bookings) || []).filter(b => b.status === 'ok' && shOccurs(b, t)).length; }
const R = () => set().spaceRules || { ahead: 30, days: 3, start: '07:30', end: '15:30' };
const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
function vSpaces() {
  const d = S.d, rules = R(), wk = S.week || schoolWeek(), days = [0, 1, 2, 3, 4].map(n => addD(wk, n));
  const sp = d.spaces.slice().sort((a, b) => a.ord - b.ord), pick = S.space && space(S.space) ? S.space : 'all';
  const st0 = shMin_(rules.start), en0 = shMin_(rules.end);
  const s0 = Math.floor((st0 == null ? 450 : st0) / 30) * 30, e0 = Math.ceil((en0 == null ? 930 : en0) / 30) * 30, rows = Math.max(2, (e0 - s0) / 30), RH = 34;
  const special = {}; (set().specialDays || []).forEach(x => special[x.date] = x.note);
  const list = d.bookings.filter(b => b.status !== 'denied' && (pick === 'all' || String(b.sid) === String(pick)));
  const col = ds => {
    const items = list.filter(b => shOccurs(b, ds)).map(b => { const s = shMin_(b.time), e = shMin_(b.endTime); return { b, s, e: Math.max(e == null ? s + 60 : e, s + 20) }; }).sort((x, y) => x.s - y.s);
    const lanes = []; items.forEach(it => { let l = lanes.findIndex(end => end <= it.s); if (l < 0) { l = lanes.length; lanes.push(0); } lanes[l] = it.e; it.l = l; });
    const n = Math.max(1, lanes.length);
    const slots = Array.from({ length: rows }, (_, i) => { const t = hhmm(s0 + i * 30); return `<button type="button" class="slot" style="top:${i * RH}px;height:${RH}px" data-act="newBooking" data-date="${ds}" data-time="${t}" aria-label="Ask for a space ${shortDate(ds)} at ${fmtTime(t)}"></button>`; }).join('');
    return `<div class="daycol" style="height:${rows * RH}px">${slots}${items.map(it => { const s = space(it.b.sid) || {}; const top = Math.max(0, (it.s - s0) / 30 * RH), h = Math.max(24, (it.e - it.s) / 30 * RH - 3); return `<button type="button" class="bk ${it.b.status === 'pending' ? 'pend' : ''}" style="--c:${esc(safeColor(s.color))};top:${top}px;height:${h}px;left:calc(${it.l / n * 100}% + 2px);width:calc(${100 / n}% - 4px)" data-act="openBooking" data-id="${it.b.id}"><b>${esc(it.b.title)}</b><span>${esc(timeRange(it.b))}${pick === 'all' ? ' · ' + esc(s.name || '') : ''}</span>${it.b.status === 'pending' ? '<span>Waiting for approval</span>' : ''}</button>`; }).join('')}</div>`;
  };
  const mine = d.bookings.filter(b => String(b.uid) === String(me().id) && (b.status !== 'ok' || b.freq !== 'once' || (b.endDate || b.date) >= todayISO())).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const pend = d.bookings.filter(b => b.status === 'pending');
  if (!sp.length) return `<div class="card stack"><h2>Spaces</h2>${empty(can('spaces') ? 'No spaces yet. Add your shared rooms in Admin, Spaces.' : 'No spaces have been set up yet.')}${can('spaces') ? '<div><button class="btn pri" type="button" data-tab="admin" data-at="spacesetup">Set up spaces</button></div>' : ''}</div>`;
  const endFmt = days[4].slice(5, 7) !== days[0].slice(5, 7) ? { month: 'long', day: 'numeric' } : { day: 'numeric' };
  return `<div class="stack">
  <div class="row"><div style="flex:1"><h2>Spaces</h2><p class="muted" style="margin:4px 0 0">Every shared space for the week. Tap a booking to see it, or tap an empty time to ask for a space.${can('spaces') ? ' Your bookings are approved right away.' : ' Requests show as waiting until they are approved.'}</p></div>
    <button class="btn pri" type="button" data-act="newBooking">${ic('plus')} ${can('spaces') ? 'Book a space' : 'Request a space'}</button></div>
  <div class="row"><button class="btn sm" type="button" data-act="weekGo" data-n="-7" aria-label="Last week">${ic('back')}</button><button class="btn sm" type="button" data-act="weekGo" data-n="0">This week</button><button class="btn sm" type="button" data-act="weekGo" data-n="7" aria-label="Next week"><span style="display:inline-flex;transform:scaleX(-1)">${ic('back')}</span></button>
    <b>${new Date(days[0] + 'T12:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric' })} – ${new Date(days[4] + 'T12:00:00').toLocaleDateString(undefined, endFmt)}</b></div>
  <div class="chips"><button class="chip" type="button" data-spc="all" aria-pressed="${pick === 'all'}">All spaces</button>${sp.map(x => `<button class="chip" type="button" data-spc="${x.id}" aria-pressed="${String(pick) === String(x.id)}"><span class="dot" style="--c:${esc(safeColor(x.color))}"></span>${esc(x.name)}</button>`).join('')}</div>
  <div class="card week-card"><div class="week">
    <div class="tcol"><div class="dh"></div><div style="position:relative;height:${rows * RH}px">${Array.from({ length: rows }, (_, i) => { const m = s0 + i * 30; return m % 60 === 0 ? `<span style="top:${Math.max(0, i * RH - 7)}px">${fmtTime(hhmm(m))}</span>` : ''; }).join('')}</div></div>
    ${days.map(ds => { const dd = new Date(ds + 'T12:00:00'); return `<div class="dcol"><div class="dh ${ds === todayISO() ? 'today-h' : ''} ${special[ds] != null ? 'special' : ''}"><b>${dd.toLocaleDateString(undefined, { weekday: 'short' })} ${dd.getDate()}</b>${special[ds] != null ? `<small>${esc(special[ds])}</small>` : ''}</div>${col(ds)}</div>`; }).join('')}
  </div></div>
  <div class="cols">${can('spaces') ? `<div class="card"><h3>Waiting for approval</h3><div style="margin-top:10px">${spaceReqList(pend, true)}</div></div>` : ''}
  <div class="card"><h3>My requests and bookings</h3><div style="margin-top:10px">${spaceReqList(mine, false)}</div></div>
  <div class="card"><h3>Booking rules</h3><ul class="list" style="margin-top:10px"><li class="li">${+rules.ahead ? `No more than ${esc(rules.ahead)} days ahead.` : 'Book as far ahead as you like.'}</li><li class="li">${+rules.days ? `No more than ${esc(rules.days)} day${+rules.days === 1 ? '' : 's'} in a row.` : 'No limit on days in a row.'}</li><li class="li">Requests wait until an approver says yes.</li></ul></div></div></div>`;
}
function spaceReqList(list, approver) {
  if (!list.length) return empty(approver ? 'Nothing waiting.' : 'Nothing yet. Tap Request a space to ask for one.');
  return `<ul class="list">${list.map(b => { const s = space(b.sid) || {}; return `<li class="li"><span class="dot" style="--c:${esc(safeColor(s.color))};margin-top:7px"></span><div style="flex:1;cursor:pointer" data-act="openBooking" data-id="${b.id}"><div class="t">${esc(b.title)} <span class="muted">${esc(s.name || '')}</span></div><div class="muted">${esc(whenText(b))}${approver ? ' · ' + esc(user(b.uid).name) : ''}</div>${b.status === 'denied' ? `<span class="chip" style="color:var(--bad)">Not approved${b.note ? ': ' + esc(b.note) : ''}</span>` : b.status === 'pending' ? '<span class="chip warn">Waiting for approval</span>' : '<span class="chip ok">Approved</span>'}</div>${approver && b.status === 'pending' ? `<button class="btn sm pri" type="button" data-act="decide" data-d="ok" data-id="${b.id}">Approve</button><button class="btn sm" type="button" data-act="decide" data-d="denied" data-id="${b.id}">Say no</button>` : ''}</li>`; }).join('')}</ul>`;
}
function bookingDialog(id, pre) {
  const b = Object.assign({}, S.d.bookings.find(x => x.id === id) || Object.assign({ sid: S.space && S.space !== 'all' ? S.space : (S.d.spaces.slice().sort((a, c) => a.ord - c.ord)[0] || {}).id, date: todayISO(), time: '09:00', endTime: '', freq: 'once', grp: '' }, pre || {}));
  if (!b.endTime && b.time && !id) b.endTime = hhmm(shMin_(b.time) + 30);
  const sp = S.d.spaces.slice().sort((a, c) => a.ord - c.ord), app = can('spaces');
  dialog(`<h2>${id ? 'Change booking' : app ? 'Book a space' : 'Request a space'}</h2>
  <label class="f">Space<select name="sid">${sp.map(x => opt(x.id, x.name, b.sid)).join('')}</select></label>
  <label class="f">What it's for<input name="title" required maxlength="120" value="${esc(b.title || '')}" placeholder="for example Scooter game"></label>
  <label class="f">Group or class<input name="grp" maxlength="80" value="${esc(b.grp || '')}" placeholder="for example Axolotls"></label>
  <div class="row"><label class="f" style="flex:1">Day<input type="date" name="date" required value="${esc(b.date)}"></label><label class="f" style="flex:1">Starts<input type="time" name="time" required value="${esc(b.time)}"></label><label class="f" style="flex:1">Ends<input type="time" name="endTime" value="${esc(b.endTime || '')}"></label></div>
  <div class="row"><label class="f" style="flex:1">Repeats<select name="freq">${Object.keys(FREQ).map(k => opt(k, FREQ[k], b.freq)).join('')}</select></label>
    <label class="f" style="flex:1" data-show="once">Last day (if more than one day)<input type="date" name="endDate" value="${esc(b.endDate || '')}"></label>
    <label class="f" style="flex:1" data-show="repeat">Repeat until (optional)<input type="date" name="until" value="${esc(b.until || '')}"></label></div>
  <label class="f">Spots open (optional)<input name="spots" inputmode="numeric" maxlength="10" value="${esc(b.spots || '')}"></label>
  <label class="f">Description (optional)<textarea name="desc" rows="2" maxlength="1000">${esc(b.desc || '')}</textarea></label>
  <div data-check class="stack" style="gap:6px"></div>${app ? '<label class="row hide" data-force><input type="checkbox" name="force"> Book it anyway</label>' : ''}`,
    async fd => { const o = Object.fromEntries(fd); const force = !!o.force; delete o.force; return !!(await act('saveBooking', { booking: Object.assign({ id }, o), force, today: todayISO() }, app ? 'Booked' : 'Sent. It shows as waiting until it is approved.')); });
  const f = $('#dlgForm');
  const check = () => {
    const o = Object.fromEntries(new FormData(f)), out = $('[data-check]', f);
    $$('[data-show]', f).forEach(el => el.classList.toggle('hide', el.dataset.show === 'once' ? o.freq !== 'once' : o.freq === 'once'));
    if (o.freq !== 'once') o.endDate = ''; else o.until = '';
    const notes = shRuleNotes({ settings: set() }, o, todayISO()), cl = shClashes({ bookings: S.d.bookings }, o, id || '');
    if (o.endTime && o.time && shMin_(o.endTime) <= shMin_(o.time)) notes.push('The end time has to be after the start time.');
    const len = lenText(o.time, o.endTime);
    out.innerHTML = (len ? `<div class="muted">${esc(len)} · ${esc(o.freq === 'once' ? 'one time' : FREQ[o.freq].toLowerCase())}</div>` : '') + notes.map(n => `<div class="notice" style="margin:0">${esc(n)}${app ? ' You can still book it.' : ''}</div>`).join('') + cl.map(c => `<div class="notice bad" style="margin:0">Taken: ${esc(c.title)} on ${esc(shortDate(c.date))} at ${esc(fmtTime(c.time))}${c.status === 'pending' ? ' (waiting for approval)' : ''}</div>`).join('') + (!notes.length && !cl.length && o.title ? '<span class="chip ok" style="width:fit-content">This time is free</span>' : '');
    const fc = $('[data-force]', f); if (fc) fc.classList.toggle('hide', !cl.length);
  };
  f.oninput = check; f.onchange = check; check();
}
function bookingInfo(id) {
  const b = S.d.bookings.find(x => x.id === id); if (!b) return;
  const s = space(b.sid) || {}, mine = String(b.uid) === String(me().id), app = can('spaces');
  const D = $('#dlg'), f = $('#dlgForm');
  f.onsubmit = e => e.preventDefault(); f.oninput = null; f.onchange = null;
  f.innerHTML = `<div class="row"><span class="dot" style="--c:${esc(safeColor(s.color))}"></span><b>${esc(s.name || 'Space')}</b>${b.status === 'pending' ? '<span class="chip warn">Waiting for approval</span>' : b.status === 'denied' ? '<span class="chip" style="color:var(--bad)">Not approved</span>' : '<span class="chip ok">Approved</span>'}</div>
  <h2>${esc(b.title)}</h2><div>${esc(whenText(b))}${lenText(b.time, b.endTime) ? ' (' + esc(lenText(b.time, b.endTime)) + ')' : ''}</div>
  ${b.grp ? `<div><b>Group:</b> ${esc(b.grp)}</div>` : ''}<div><b>Booked by:</b> ${esc(user(b.uid).name)}</div>${b.spots ? `<div><b>Spots open:</b> ${esc(b.spots)}</div>` : ''}${b.desc ? `<div style="white-space:pre-wrap">${esc(b.desc)}</div>` : ''}${b.note ? `<div class="muted">Note: ${esc(b.note)}</div>` : ''}
  <div class="row"><span class="sp"></span>${app && b.status === 'pending' ? `<button class="btn pri" type="button" data-act="decide" data-d="ok" data-id="${b.id}">Approve</button><button class="btn" type="button" data-act="decide" data-d="denied" data-id="${b.id}">Say no</button>` : ''}
  ${app || (mine && b.status === 'pending') ? `<button class="btn" type="button" data-act="editBooking" data-id="${b.id}">Change</button>` : ''}${app || mine ? `<button class="btn ghost bad" type="button" data-act="removeBooking" data-id="${b.id}">${mine && b.status === 'pending' ? 'Cancel request' : 'Remove'}</button>` : ''}<button class="btn" type="button" data-act="dlgClose">Close</button></div>`;
  if (!D.open) D.showModal();
}
function aSpaces() {
  const d = S.d, r = R(), days = set().specialDays || [];
  return `<div class="card stack"><div class="row"><h2 style="flex:1">Spaces</h2><button class="btn pri" type="button" data-act="addSpace">${ic('plus')} Add space</button></div>
  <p class="muted" style="margin:0">The shared rooms staff can book. Tap a name to change it. Drag the dots to reorder. Removing a space also removes its bookings.</p>
  <ul class="list" data-sort="spaces">${d.spaces.slice().sort((a, b) => a.ord - b.ord).map(x => `<li class="li" data-key="${x.id}"><button class="grip" type="button" aria-label="Drag to move">${ic('grip')}</button><input type="color" value="${esc(/^#[0-9a-f]{6}$/i.test(x.color) ? x.color : '#1f4e79')}" data-scolor="${x.id}" aria-label="Colour" style="width:40px;height:34px;border:0;background:none;padding:0"><div style="flex:1"><div class="t" data-sedit="${x.id}:name" contenteditable="true">${esc(x.name)}</div><div class="muted" data-sedit="${x.id}:notes" contenteditable="true">${esc(x.notes || 'Add a note (where it is, what is in it)')}</div></div><span class="muted">${(n => n + ' booking' + (n === 1 ? '' : 's'))(d.bookings.filter(b => b.sid === x.id && b.status === 'ok').length)}</span><button class="x" type="button" data-act="removeSpace" data-id="${x.id}" aria-label="Remove ${esc(x.name)}">${ic('x')}</button></li>`).join('') || empty('No spaces yet.')}</ul></div>
  <div class="card stack"><h2>Booking rules</h2><p class="muted" style="margin:0">Staff requests that break a rule cannot be sent. Approvers can still book anything.</p><div class="cols">
    <label class="f">Furthest ahead (days, 0 for no limit)<input type="number" min="0" max="365" data-srule="ahead" value="${esc(r.ahead)}"></label>
    <label class="f">Most days in a row (0 for no limit)<input type="number" min="0" max="60" data-srule="days" value="${esc(r.days)}"></label>
    <label class="f">School day starts<input type="time" data-srule="start" value="${esc(r.start)}"></label><label class="f">School day ends<input type="time" data-srule="end" value="${esc(r.end)}"></label></div></div>
  <div class="card stack"><div class="row"><h2 style="flex:1">Special days</h2><button class="btn" type="button" data-act="addDay">${ic('plus')} Add a day</button></div><p class="muted" style="margin:0">Days off, early dismissals and events. They are highlighted at the top of that day on Spaces.</p>
  <ul class="list">${days.map((x, i) => `<li class="li"><input type="date" value="${esc(x.date)}" data-sday="${i}:date" style="width:auto"><input value="${esc(x.note)}" data-sday="${i}:note" placeholder="for example No school" style="flex:1"><button class="x" type="button" data-act="removeDay" data-i="${i}" aria-label="Remove day">${ic('x')}</button></li>`).join('') || empty('No special days yet.')}</ul></div>`;
}
let spT;
function saveSpaceSettings(patch) { const s = S.d.settings; s.spaceRules = Object.assign({}, R(), patch.rules || {}); if (patch.specialDays) s.specialDays = patch.specialDays; clearTimeout(spT); spT = setTimeout(() => act('saveSpaceSettings', { rules: s.spaceRules, specialDays: s.specialDays || [] }, 'Saved'), 400); }

/* ---------- admin ---------- */
const ATABS = [['overview', 'Overview', null], ['data', 'School data', 'settings'], ['approvals', 'Approvals', null], ['people', 'People', 'people'], ['rooms', 'Classrooms', 'rooms'], ['roles', 'Roles', 'settings'], ['features', 'Features', 'settings'], ['look', 'Look and contact', 'settings'], ['news', 'Announcements', 'news'], ['spacesetup', 'Spaces', 'spaces'], ['copy', 'Copy for another school', 'settings']];
/* ---------- Admin → School data: every tab of the sheet as a readable list ---------- */
const DGROUPS = [['People and classrooms', '#1f5f99'], ['Posts and feeds', '#2f7d6d'], ['Messages', '#7a4fa8'], ['Calendar and news', '#c0661f'], ['Tools and groups', '#4f7a28'], ['Spaces', '#8a5a3c'], ['How the site looks', '#5d6678']];
function dDate(t) { if (!t) return ''; const d = new Date(Number(t)); return isNaN(d) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) + ', ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); }
function dDay(s) { if (!s) return ''; const d = new Date(s + 'T12:00:00'); return isNaN(d) ? s : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }); }
function dTime(s) { if (!s) return ''; const [h, m] = String(s).split(':').map(Number); if (isNaN(h)) return s; return ((h % 12) || 12) + ':' + String(m || 0).padStart(2, '0') + (h < 12 ? ' am' : ' pm'); }
function dTables(D) {
  const nm = id => { const u = (D.users || []).find(x => String(x.id) === String(id)); return u ? u.name : (id ? 'Former member' : ''); };
  const rm = id => !id || id === 'all' ? 'Whole school' : ((D.rooms || []).find(x => String(x.id) === String(id)) || {}).name || 'Classroom';
  const gp = id => ((D.groups || []).find(x => String(x.id) === String(id)) || {}).name || '';
  const sp = id => ((D.spaces || []).find(x => String(x.id) === String(id)) || {}).name || '';
  const post = id => { const p = (D.posts || []).find(x => String(x.id) === String(id)); return p ? (p.title || String(p.text || '').slice(0, 60)) : 'Removed post'; };
  const where = p => p.aud === 'staff' ? 'Staff feed' : p.aud === 'group' ? 'Group: ' + gp(p.grp) : 'Family feed: ' + rm(p.room);
  const to = t => String(t || '').indexOf('room:') === 0 ? rm(String(t).slice(5)) + ' team' : nm(t);
  const count = (list, key, id) => (list || []).filter(x => String(x[key]) === String(id)).length;
  const freq = { once: 'Once', daily: 'Every school day', weekly: 'Weekly', biweekly: 'Every other week' };
  const stat = s => s === 'ok' ? 'Approved' : s === 'pending' ? 'Waiting' : s === 'denied' ? 'Said no' : s || '';
  // [key, title, group, note, columns: [label, value fn, sort fn?], where to change it]
  return [
    ['users', 'People', 0, 'Every account, and people who asked to join.', [['Name', u => u.name], ['Email', u => u.email], ['Role', u => roleName(u.role)], ['Classrooms', u => (u.rooms || []).map(rm).join(', ')], ['Status', u => u.status === 'pending' ? 'Asked to join' : u.locked ? 'Locked (too many tries)' : u.mustChange ? 'Has not picked a PIN yet' : 'Active'], ['Job or child', u => u.title || u.child || ''], ['Last active', u => u.last ? dDate(u.last) : 'Never', u => Number(u.last || 0)], ['Joined', u => dDate(u.joined), u => Number(u.joined || 0)]], 'people'],
    ['rooms', 'Classrooms', 0, 'Each classroom and who is in it.', [['Classroom', r => r.name], ['Grades', r => r.grade], ['Staff', r => (D.users || []).filter(u => u.role !== 'family' && (u.rooms || []).map(String).includes(String(r.id))).map(u => u.name).join(', ')], ['Families', r => String((D.users || []).filter(u => u.role === 'family' && (u.rooms || []).map(String).includes(String(r.id))).length), r => (D.users || []).filter(u => u.role === 'family' && (u.rooms || []).map(String).includes(String(r.id))).length]], 'rooms'],
    ['posts', 'Posts', 1, 'Staff feed, family feed and group posts.', [['Posted', p => dDate(p.ts), p => Number(p.ts || 0)], ['By', p => nm(p.uid)], ['Where', where], ['Post', p => (p.title ? p.title + ': ' : '') + String(p.text || '').slice(0, 120) + (p.photo ? ' [photo]' : '')], ['Status', p => (p.status === 'pending' ? 'Waiting for approval' : 'Showing') + (p.pinned ? ', pinned' : '')], ['Replies', p => String(count(D.comments, 'pid', p.id)), p => count(D.comments, 'pid', p.id)], ['Reactions', p => String(count(D.reacts, 'pid', p.id)), p => count(D.reacts, 'pid', p.id)]], 'tab:staff'],
    ['comments', 'Replies', 1, 'Replies under posts.', [['When', c => dDate(c.ts), c => Number(c.ts || 0)], ['By', c => nm(c.uid)], ['On post', c => post(c.pid)], ['Reply', c => c.text]], 'tab:family'],
    ['reacts', 'Reactions', 1, 'Reactions people gave posts.', [['Who', r => nm(r.uid)], ['Reaction', r => r.r], ['On post', r => post(r.pid)]], ''],
    ['letters', 'Letters', 1, 'Who wrote to whom. What they wrote stays private.', [['When', l => dDate(l.ts), l => Number(l.ts || 0)], ['From', l => nm(l.from)], ['To', l => nm(l.to)], ['Shout-out', l => l.shout === true || l.shout === 'TRUE' ? 'Yes' : 'No']], 'tab:letters'],
    ['msgs', 'Messages', 2, 'Who messaged whom. What they wrote stays private.', [['When', m => dDate(m.ts), m => Number(m.ts || 0)], ['From', m => nm(m.from)], ['To', m => to(m.to)], ['Read', m => m.read === true || m.read === 'TRUE' ? 'Yes' : 'Not yet']], 'tab:messages'],
    ['events', 'Calendar', 3, 'Calendar events.', [['Day', e => dDay(e.date), e => e.date || ''], ['Time', e => dTime(e.time) + (e.end ? ' to ' + dTime(e.end) : '')], ['Event', e => e.title], ['Where', e => e.where], ['Who sees it', e => audLabel(e.aud, e.room)], ['Added by', e => nm(e.uid)]], 'tab:calendar'],
    ['news', 'Announcements', 3, 'Announcements and how long they show.', [['Posted', n => dDate(n.ts), n => Number(n.ts || 0)], ['Title', n => n.title], ['Who sees it', n => audLabel(n.aud)], ['Shows until', n => n.until ? dDay(n.until) : 'No end date', n => n.until || '9999'], ['By', n => nm(n.uid)]], 'news'],
    ['tools', 'Tools', 4, 'The tool network.', [['Tool', t => t.name], ['Group', t => t.cat], ['Who sees it', t => t.hidden === true || t.hidden === 'TRUE' ? 'Hidden' : (t.roles || []).map(r => r === 'public' ? 'Anyone' : roleName(r)).join(', ')], ['Link', t => t.url || 'Not connected yet'], ['Own sign-in', t => t.signin === true || t.signin === 'TRUE' ? 'Yes' : 'No']], 'tab:tools'],
    ['groups', 'Groups', 4, 'Collab groups and their members.', [['Group', g => g.name], ['About', g => g.desc], ['Members', g => (g.members || []).map(nm).join(', ')], ['Made by', g => nm(g.owner)], ['Made', g => dDate(g.ts), g => Number(g.ts || 0)]], 'tab:groups'],
    ['spaces', 'Spaces', 5, 'Rooms people can book.', [['Space', s => s.name], ['Notes', s => s.notes], ['Bookings', s => String(count(D.bookings, 'sid', s.id)), s => count(D.bookings, 'sid', s.id)]], 'spacesetup'],
    ['bookings', 'Bookings', 5, 'Space bookings and requests.', [['Day', b => dDay(b.date) + (b.endDate ? ' to ' + dDay(b.endDate) : ''), b => b.date || ''], ['Time', b => dTime(b.time) + (b.endTime ? ' to ' + dTime(b.endTime) : '')], ['Space', b => sp(b.sid)], ['For', b => b.title + (b.grp ? ' (' + b.grp + ')' : '')], ['Booked by', b => nm(b.uid)], ['Repeats', b => (freq[b.freq] || 'Once') + (b.until ? ' until ' + dDay(b.until) : '')], ['Status', b => stat(b.status)]], 'tab:spaces'],
    ['pageedits', 'Page Edits', 6, 'Parts of pages changed with Edit page.', [['Part of the site', x => x.id], ['Changed', x => dDate(x.ts), x => Number(x.ts || 0)], ['By', x => nm(x.uid)]], ''],
    ['pagepics', 'Page Pictures', 6, 'Pictures added with Edit page.', [['Picture', x => x.id], ['Added', x => dDate(x.ts), x => Number(x.ts || 0)]], '']
  ];
}
async function loadAdminData() { S.adLoading = true; try { const j = await call('adminData', {}); S.ad = j.data; S.adAt = Date.now(); } catch (e) { S.adErr = e.message; } S.adLoading = false; if (S.tab === 'admin' && S.at === 'data') render(); }
function aData() {
  if (!S.ad && !S.adLoading && !S.adErr) loadAdminData();
  if (S.adErr) return `<div class="card stack"><h2>School data</h2><p>${esc(S.adErr)}</p><p class="muted">If this school's sheet has older code, paste the newest Core.gs into its Apps Script and deploy a new version.</p><div><button class="btn" type="button" data-act="adReload">Try again</button></div></div>`;
  if (!S.ad) return `<div class="card"><h2>School data</h2><p class="muted">Loading everything from the school sheet…</p></div>`;
  const T = dTables(S.ad), key = S.adT || 'users', t = T.find(x => x[0] === key) || T[0], [k, title, gi, note, cols, edit] = t;
  const g = DGROUPS[gi], rowsAll = S.ad[k] || [], q = (S.adQ || '').toLowerCase();
  let rows = rowsAll.map(r => ({ r, v: cols.map(c => String(c[1](r) == null ? '' : c[1](r))) })).filter(x => !q || x.v.join(' ').toLowerCase().includes(q));
  const sc = S.adSort && S.adSort.k === k ? S.adSort : null;
  if (sc) { const c = cols[sc.c], f = c[2] || (r => String(c[1](r) || '').toLowerCase()); rows.sort((a, b) => { const x = f(a.r), y = f(b.r); return (x > y ? 1 : x < y ? -1 : 0) * (sc.dir || 1); }); }
  const nav = DGROUPS.map((gg, i) => { const items = T.filter(x => x[2] === i); return `<div class="ad-g"><div class="ad-gl" style="color:${gg[1]}">${esc(gg[0])}</div>${items.map(x => `<button type="button" class="ad-t" data-act="adTable" data-id="${x[0]}" aria-pressed="${x[0] === k}" style="--c:${gg[1]}"><span>${esc(x[1])}</span><b>${(S.ad[x[0]] || []).length}</b></button>`).join('')}</div>`; }).join('');
  const editBtn = edit ? (edit.startsWith('tab:') ? `<button class="btn sm" type="button" data-tab="${edit.slice(4)}">Change this on the site</button>` : `<button class="btn sm" type="button" data-at="${edit}">Change this in Admin</button>`) : '';
  return `<div class="card stack ad"><div class="ch"><h2>School data</h2><span class="muted">${S.adAt ? 'Updated ' + esc(ago(S.adAt)) : ''}</span></div>
    <p class="muted" style="margin:0">Everything in the school's Google Sheet, with names instead of codes. This page only shows things; change them on the site. Letters and messages show who wrote to whom, never what they said. PINs and sign-in codes are never shown.</p>
    <div class="ad-nav">${nav}</div>
    <div class="ad-head" style="--c:${g[1]}"><div><b>${esc(title)}</b><span>${esc(note)}</span></div><span class="ad-n">${rows.length}${rows.length !== rowsAll.length ? ' of ' + rowsAll.length : ''}</span></div>
    <div class="row"><input type="search" data-adq value="${esc(S.adQ || '')}" placeholder="Search ${esc(title.toLowerCase())}" aria-label="Search ${esc(title)}" style="flex:1;min-width:200px"><button class="btn sm" type="button" data-act="adCsv">Download as a spreadsheet</button><button class="btn sm ghost" type="button" data-act="adReload">Refresh</button>${editBtn}</div>
    ${rows.length ? `<div class="ad-wrap"><table class="t ad-tbl"><thead><tr>${cols.map((c, i) => `<th><button type="button" data-act="adSort" data-id="${i}" aria-label="Sort by ${esc(c[0])}">${esc(c[0])}${sc && sc.c === i ? (sc.dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr></thead><tbody>${rows.map(x => `<tr>${x.v.map((v, i) => `<td${i === 0 ? ' class="ad-first"' : ''}>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : empty(q ? 'Nothing matches that search.' : 'Nothing here yet.')}
  </div>`;
}
function adCsv() {
  const T = dTables(S.ad), t = T.find(x => x[0] === (S.adT || 'users')) || T[0], cols = t[4];
  const cell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const lines = [cols.map(c => cell(c[0])).join(',')].concat((S.ad[t[0]] || []).map(r => cols.map(c => cell(c[1](r))).join(',')));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv' }));
  a.download = (set().name || 'School') + ' - ' + t[1] + '.csv'; document.body.appendChild(a); a.click(); a.remove();
}

function vAdmin() {
  const tabs = ATABS.filter(t => t[0] === 'approvals' ? (can('approve') || can('spaces')) : (!t[2] || can(t[2])));
  if (!tabs.some(t => t[0] === S.at)) S.at = 'overview';
  const f = { data: aData, spacesetup: aSpaces, overview: aOverview, approvals: aApprovals, people: aPeople, rooms: aRooms, roles: aRoles, features: aFeatures, look: aLook, news: aNews, copy: aCopy }[S.at];
  return `<div class="admin"><div class="side">${tabs.map(([k, l]) => `<button type="button" data-at="${k}" aria-pressed="${S.at === k}">${esc(l)}</button>`).join('')}</div><div class="stack">${pinCard()}${f()}</div></div>`;
}
function pinCard() { const p = S.d.pinFor; if (!p) return ''; const msg = pinMsg(p); return `<div class="card pincard stack"><h3>One-time PIN for ${esc(p.name)}</h3><div class="pin">${esc(p.pin)}</div><p style="margin:0">Send this to ${esc(p.email)}. They sign in with their email and this PIN, then pick their own. This PIN will not show again.</p><textarea readonly rows="3" id="pinMsg">${esc(msg)}</textarea><div class="row"><button class="btn pri" type="button" data-act="copyPin">Copy message</button><a class="btn" href="mailto:${esc(p.email)}?subject=${encodeURIComponent('Your ' + set().name + ' sign-in')}&body=${encodeURIComponent(msg)}">Open in email</a><button class="btn ghost" type="button" data-act="donePin">Done</button></div></div>`; }
function pinMsg(p) { return `Hi ${p.name}! You now have ${/^[aeiou]/i.test(set().name) ? 'an' : 'a'} ${set().name} account. Sign in at ${location.href.split('#')[0]} with your email (${p.email}) and this one-time PIN: ${p.pin}. You'll pick your own PIN after you sign in.`; }
function aOverview() {
  const d = S.d, act = d.users.filter(u => u.status === 'active'), wk = Date.now() - 7 * 864e5;
  const stat = (n, l, at) => `<button class="stat" type="button" ${at ? `data-at="${at}"` : ''}><b>${n}</b>${l}</button>`;
  const qs = [[set().name !== 'Your School', 'Put in your school\'s name', 'look'], [d.rooms.length > 0, 'Add your classrooms', 'rooms'], [act.filter(u => u.role !== 'family').length > 1, 'Add your staff', 'people'], [d.tools.some(t => t.url), 'Connect your tools', null], [act.some(u => u.role === 'family'), 'Invite your first families', 'people'], [!!(set().start && ((set().start.links || []).length || set().start.staffWelcome !== shDefaults().start.staffWelcome)), 'Set up the Start here page: welcome, important links and FAQ', 'tab:start']];
  return `<div class="card"><h2>Overview</h2><div class="stats">${stat(act.filter(u => u.role !== 'family').length, 'staff', 'people')}${stat(act.filter(u => u.role === 'family').length, 'families', 'people')}${stat(d.users.filter(u => u.status === 'pending').length + d.posts.filter(p => p.status === 'pending').length, 'waiting', 'approvals')}${stat(d.posts.filter(p => p.ts > wk).length, 'posts this week')}${stat(act.filter(u => u.last > wk).length, 'active this week')}</div></div>
  ${can('settings') ? `<div class="card"><h3>Getting started</h3><ul class="list" style="margin-top:10px">${qs.map(([done, l, at]) => `<li class="li"><span class="chip ${done ? 'ok' : ''}">${done ? 'Done' : 'To do'}</span><div style="flex:1">${esc(l)}</div>${at && at.startsWith('tab:') ? `<button class="btn sm" type="button" data-tab="${at.slice(4)}">Open</button>` : at ? `<button class="btn sm" type="button" data-at="${at}">Open</button>` : `<button class="btn sm" type="button" data-tab="tools">Open</button>`}</li>`).join('')}</ul></div>` : ''}
  <div class="card"><h3>Recent posts</h3><ul class="list" style="margin-top:10px">${d.posts.slice().sort((a, b) => b.ts - a.ts).slice(0, 6).map(p => `<li class="li">${av(p.uid, 1)}<div style="flex:1"><div class="t">${esc(p.title || p.text.slice(0, 60))}</div><div class="muted">${esc(user(p.uid).name)} · ${esc(p.aud === 'group' ? 'Group' : audLabel(p.aud, p.room))} · ${ago(p.ts)}</div></div>${p.status === 'pending' ? '<span class="chip warn">Waiting</span>' : ''}</li>`).join('') || empty('No posts yet.')}</ul></div>`;
}
function aApprovals() {
  if (!can('approve')) return `<div class="card"><h2>Space requests</h2>${spaceReqList(S.d.bookings.filter(b => b.status === 'pending'), true)}</div>`;
  const d = S.d, pu = d.users.filter(u => u.status === 'pending'), pp = d.posts.filter(p => p.status === 'pending');
  return `<div class="card"><h2>Join requests</h2>${pu.length ? `<div class="scroll"><table class="t"><thead><tr><th>Name</th><th>Email</th><th>Joining as</th><th>Classroom</th><th>Note</th><th></th></tr></thead><tbody>${pu.map(u => `<tr><td><b>${esc(u.name)}</b>${u.child ? `<br><span class="muted">${esc(u.child)}</span>` : ''}</td><td>${esc(u.email)}</td><td><select data-jrole="${u.id}">${SH_ROLES.filter(r => r !== 'admin' && (r !== 'lead' || me().role === 'admin')).map(r => opt(r, roleName(r), u.role)).join('')}</select></td><td><select data-jroom="${u.id}">${opt('', 'None')}${d.rooms.map(r => opt(r.id, r.name, (u.rooms || [])[0])).join('')}</select></td><td class="muted">${esc(u.note || '')}</td><td style="white-space:nowrap"><button class="btn sm pri" type="button" data-act="approveUser" data-id="${u.id}">Approve</button> <button class="btn sm ghost bad" type="button" data-act="removePerson" data-id="${u.id}">Decline</button></td></tr>`).join('')}</tbody></table></div>` : empty('No join requests.')}</div>
  ${can('spaces') && on('spaces') ? `<div class="card"><h2>Space requests</h2>${spaceReqList(S.d.bookings.filter(b => b.status === 'pending'), true)}</div>` : ''}
  <div class="card"><div class="ch"><h2>Posts waiting</h2>${pp.length > 1 ? `<button class="btn sm pri" type="button" data-act="approveAll">Approve all ${pp.length}</button>` : ''}</div>${pp.length ? pp.map(postCard).join('') : empty('No posts waiting.')}</div>`;
}
let pq = '';
function aPeople() {
  const d = S.d, q = pq.toLowerCase(), adminMe = me().role === 'admin';
  const rows = d.users.filter(u => u.status === 'active' && (!q || (u.name + ' ' + (u.email || '') + ' ' + roleName(u.role)).toLowerCase().includes(q))).sort((a, b) => SH_ROLES.indexOf(a.role) - SH_ROLES.indexOf(b.role) || a.name.localeCompare(b.name));
  return `<div class="card stack"><div class="row"><h2 style="flex:1">People</h2><input type="search" placeholder="Search people" value="${esc(pq)}" data-pq style="max-width:240px" aria-label="Search people"><button class="btn pri" type="button" data-act="addPerson">${ic('plus')} Add person</button></div>
  <p class="muted" style="margin:0">Change a role or classroom and it saves right away. New PIN makes a one-time PIN to send them. Removing someone also removes everything they posted.</p>
  <div class="scroll"><table class="t"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Classrooms</th><th>Last active</th><th></th></tr></thead><tbody>
  ${rows.map(u => { const lock = u.role === 'admin' && !adminMe, self = String(u.id) === String(me().id); return `<tr><td>${av(u.id, 1)} <b>${esc(u.name)}</b>${u.child ? `<br><span class="muted">${esc(u.child)}</span>` : ''}${u.mustChange ? '<br><span class="chip warn">Has not picked a PIN</span>' : ''}</td><td>${esc(u.email || '')}</td>
    <td><select data-prole="${u.id}" ${lock || self ? 'disabled' : ''} aria-label="Role for ${esc(u.name)}">${SH_ROLES.filter(r => adminMe || (r !== 'admin' && r !== 'lead') || r === u.role).map(r => opt(r, roleName(r), u.role)).join('')}</select></td>
    <td><div class="chips">${d.rooms.map(r => `<button class="chip" type="button" data-act="toggleRoom" data-id="${u.id}" data-r="${r.id}" aria-pressed="${(u.rooms || []).map(String).includes(String(r.id))}" ${lock ? 'disabled' : ''}>${esc(r.name)}</button>`).join('')}</div></td>
    <td class="muted">${u.last ? ago(u.last) : 'Never'}</td>
    <td style="white-space:nowrap">${lock ? '' : `<button class="btn sm" type="button" data-act="newPin" data-id="${u.id}">New PIN</button> ${self ? '' : `<button class="btn sm ghost bad" type="button" data-act="removePerson" data-id="${u.id}">Remove</button>`}`}</td></tr>`; }).join('')}</tbody></table></div></div>`;
}
function aRooms() {
  const d = S.d;
  return `<div class="card stack"><div class="row"><h2 style="flex:1">Classrooms</h2><button class="btn pri" type="button" data-act="addRoom">${ic('plus')} Add classroom</button></div>
  <p class="muted" style="margin:0">Tap a name or grade to change it. Drag the dots to reorder. Staff and families are added to classrooms in People.</p>
  <ul class="list" data-sort="rooms">${d.rooms.map(r => `<li class="li" data-key="${r.id}"><button class="grip" type="button" aria-label="Drag to move">${ic('grip')}</button><input type="color" value="${esc(safeColor(r.color).startsWith('#') ? r.color : '#1f4e79')}" data-rcolor="${r.id}" aria-label="Colour" style="width:40px;height:34px;border:0;background:none;padding:0"><div style="flex:1"><div class="t" data-redit="${r.id}:name" contenteditable="true">${esc(r.name)}</div><div class="muted" data-redit="${r.id}:grade" contenteditable="true">${esc(r.grade || 'Add grades')}</div></div><span class="muted">${d.users.filter(u => (u.rooms || []).map(String).includes(String(r.id))).length} people</span><button class="x" type="button" data-act="removeRoom" data-id="${r.id}" aria-label="Remove ${esc(r.name)}">${ic('x')}</button></li>`).join('')}</ul></div>`;
}
function aRoles() {
  const s = S.d.adminSettings;
  return `<div class="card stack"><h2>Roles</h2><p class="muted" style="margin:0">Tap a role's name to rename it for your school. Tick what each role can do. Admins can always do everything. Changes save right away.</p>
  <div class="scroll"><table class="t perm"><thead><tr><th></th>${SH_ROLES.map(r => `<th>${ed('roleNames.' + r, roleName(r))}</th>`).join('')}</tr></thead><tbody>
  ${SH_PERMS.map(([k, l]) => `<tr><td>${esc(l)}</td>${SH_ROLES.map(r => `<td><input type="checkbox" data-perm="${r}:${k}" ${r === 'admin' || (s.perms[r] || {})[k] ? 'checked' : ''} ${r === 'admin' ? 'disabled' : ''} aria-label="${esc(roleName(r))}: ${esc(l)}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <p class="muted" style="margin:0">Families can always read family posts for their classrooms, react, reply (if replies are on) and message their classroom team.</p></div>`;
}
function aFeatures() {
  const s = S.d.adminSettings, sw = (k, l, h, v) => `<label class="switch"><input type="checkbox" data-set="${k}" ${v ? 'checked' : ''}><span><b>${esc(l)}</b><span class="muted">${esc(h)}</span></span></label>`;
  return `<div class="card stack"><h2>Features</h2><p class="muted" style="margin:0">Turn on only what your school wants. Everything else is hidden from everyone.</p>
  <div class="cols">${SH_FEATURES.map(([k, l, h]) => sw('features.' + k, l, h, s.features[k])).join('')}</div></div>
  <div class="card stack"><h2>Posting rules</h2><div class="cols">
    ${sw('approveFamilyPosts', 'Approve family posts first', 'Posts to families wait until an approver says yes.', s.approveFamilyPosts)}
    ${sw('approveStaffPosts', 'Approve staff posts first', 'Staff feed posts wait for an approver.', s.approveStaffPosts)}
    ${sw('familyReplies', 'Families can reply', 'Families can write replies under family posts.', s.familyReplies)}
    ${sw('emojiTabs', 'Emoji on the tabs', 'Shows emoji instead of line icons on the tabs.', s.emojiTabs)}</div>
    <label class="f">Reactions people can use (separate with commas)<input data-setlist="reactions" value="${esc((s.reactions || []).join(', '))}"></label>
    <label class="f">Tool groups (separate with commas)<input data-setlist="toolCats" value="${esc((s.toolCats || []).join(', '))}"></label>
    <label class="f">School code for join requests (leave blank for none)<input data-settext="joinCode" value="${esc(s.joinCode || '')}" placeholder="for example MAPLE26"></label></div>`;
}
function aLook() {
  const s = S.d.adminSettings, c = s.contact || {};
  return `<div class="card stack"><h2>Look and contact</h2><p class="muted" style="margin:0">You can also tap the school name, tagline and contact details anywhere on the site to change them.</p>
  <div class="cols"><label class="f">School name<input data-settext="name" value="${esc(s.name)}"></label><label class="f">Tagline<input data-settext="tagline" value="${esc(s.tagline)}"></label>
  <label class="f">Logo (2–3 letters, or a picture link starting with https://)<input data-settext="logo" value="${esc(s.logo || '')}" placeholder="${esc(initials(s.name))}"></label>
  <label class="f">Font<select data-settext="font">${opt('classic', 'Classic (serif headings)', s.font)}${opt('friendly', 'Friendly (rounded)', s.font)}${opt('clean', 'Clean (simple)', s.font)}</select></label>
  <label class="f">Main colour<input type="color" data-settext="accent" value="${esc(s.accent)}" style="height:42px"></label><label class="f">Highlight colour<input type="color" data-settext="accent2" value="${esc(s.accent2)}" style="height:42px"></label></div>
  <h3>Contact</h3><div class="cols">${['address', 'phone', 'email', 'hours'].map(k => `<label class="f">${k[0].toUpperCase() + k.slice(1)}<input data-settext="contact.${k}" value="${esc(c[k] || '')}"></label>`).join('')}</div>
  <label class="f">About the school (public page)<textarea data-settext="about">${esc(s.about)}</textarea></label></div>`;
}
function aNews() {
  const d = S.d;
  return `<div class="card stack"><div class="row"><h2 style="flex:1">Announcements</h2><button class="btn pri" type="button" data-act="editNews">${ic('plus')} New announcement</button></div>
  <ul class="list">${d.news.slice().sort((a, b) => b.ts - a.ts).map(n => `<li class="li"><div style="flex:1"><div class="t">${esc(n.title)}</div><div>${esc(n.text)}</div><div class="muted">${esc(audLabel(n.aud))}${n.until ? ' · until ' + esc(n.until) : ''}</div></div><button class="btn sm" type="button" data-act="editNews" data-id="${n.id}">Edit</button><button class="btn sm ghost bad" type="button" data-act="removeNews" data-id="${n.id}">Remove</button></li>`).join('') || empty('No announcements.')}</ul></div>`;
}
function aCopy() {
  const site = location.href.split('#')[0];
  return `<div class="card stack"><h2>Copy SchoolHub for another school</h2>
  <p style="margin:0">Each school gets its own copy of the site and its own Google Sheet, so no school can ever see another school's people or posts. A new copy starts blank: the sample school only shows until a sheet is connected.</p>
  <div><a class="btn pri" href="setup.html" target="_blank" rel="noopener">Open the step-by-step setup (with pictures)</a></div>
  <ol class="steps">
    <li><b>Copy the site.</b> On GitHub, open the SchoolHub repo and choose <b>Use this template</b> (or Fork). Name it for the school. In the new repo: Settings → Pages → Deploy from branch <code>main</code>.</li>
    <li><b>Make the school's sheet.</b> The school makes a new Google Sheet in <b>their own</b> Google account, then Extensions → Apps Script.</li>
    <li><b>Paste the two script files.</b> Paste <code>apps-script/Code.gs</code> as Code.gs. Add a script file named <b>Core</b> and paste <code>core.js</code> into it. Put the school admin's email in <code>ADMIN_EMAIL</code>.</li>
    <li><b>Run setup()</b> once. It makes the tabs, the private photo folder, the starter tool list and the first admin. The admin's one-time PIN shows in the Execution log.</li>
    <li><b>Deploy</b> → New deployment → Web app. Execute as <b>Me</b>, access <b>Anyone</b>. Copy the link.</li>
    <li><b>Connect the site.</b> In the new repo, edit <code>config.js</code> and paste the link between the quotes after <code>api:</code>. Commit.</li>
    <li><b>Sign in</b> with the admin email and one-time PIN, pick a new PIN, then follow Getting started on the Overview.</li></ol>
  <p class="muted" style="margin:0">This copy: <code>${esc(site)}</code> · ${DEMO ? 'sample mode (no sheet connected)' : 'connected to a school sheet'} · SchoolHub v${esc(SH_VERSION)}</p>
  <div class="row"><button class="btn" type="button" data-act="exportSettings">Download this school's settings and tools</button></div>
  <p class="muted" style="margin:0">The download holds settings, classrooms and the tool list, with no people, posts or messages. It is handy as a record of how a school is set up.</p></div>`;
}

/* ---------- dialogs ---------- */
function dialog(html, onSubmit) {
  const d = $('#dlg'), f = $('#dlgForm');
  f.oninput = null; f.onchange = null;
  f.innerHTML = html + `<div class="row"><span class="sp"></span><button class="btn" value="cancel" type="button" data-act="dlgClose">Cancel</button><button class="btn pri" type="submit">Save</button></div>`;
  f.onsubmit = async ev => { ev.preventDefault(); const ok = await onSubmit(new FormData(f)); if (ok !== false) d.close(); };
  d.showModal(); const first = f.querySelector('input,textarea,select'); if (first) first.focus();
}
function eventDialog(id) {
  const e = S.d.events.find(x => x.id === id) || { aud: 'staff', date: new Date().toISOString().slice(0, 10) };
  dialog(`<h2>${id ? 'Edit event' : 'Add event'}</h2><label class="f">Title<input name="title" required value="${esc(e.title || '')}"></label>
  <div class="row"><label class="f" style="flex:1">Date<input type="date" name="date" required value="${esc(e.date)}"></label><label class="f" style="flex:1">Starts<input type="time" name="time" value="${esc(e.time || '')}"></label><label class="f" style="flex:1">Ends<input type="time" name="end" value="${esc(e.end || '')}"></label></div>
  <label class="f">Where<input name="where" value="${esc(e.where || '')}"></label>
  <div class="row"><label class="f" style="flex:1">Who sees it<select name="aud">${opt('public', 'Everyone (public page)', e.aud)}${opt('staff', 'Staff only', e.aud)}${opt('family', 'Families', e.aud)}</select></label><label class="f" style="flex:1">Classroom (families)<select name="room">${opt('', 'Whole school', e.room)}${S.d.rooms.map(r => opt(r.id, r.name, e.room)).join('')}</select></label></div>
  ${id ? `<button class="btn ghost bad" type="button" data-act="removeEvent" data-id="${id}">Remove this event</button>` : ''}`,
    async fd => !!(await act('saveEvent', { event: Object.assign({ id }, Object.fromEntries(fd)) }, 'Saved')));
}
function newsDialog(id) {
  const n = S.d.news.find(x => x.id === id) || { aud: 'all' };
  dialog(`<h2>${id ? 'Edit announcement' : 'New announcement'}</h2><label class="f">Title<input name="title" required value="${esc(n.title || '')}"></label><label class="f">Text<textarea name="text">${esc(n.text || '')}</textarea></label>
  <div class="row"><label class="f" style="flex:1">Who sees it<select name="aud">${opt('public', 'Everyone (public page)', n.aud)}${opt('all', 'Staff and families', n.aud)}${opt('staff', 'Staff only', n.aud)}${opt('family', 'Families only', n.aud)}</select></label><label class="f" style="flex:1">Show until (optional)<input type="date" name="until" value="${esc(n.until || '')}"></label></div>`,
    async fd => !!(await act('saveNews', { news: Object.assign({ id }, Object.fromEntries(fd)) }, 'Saved')));
}
function groupDialog(id) {
  const g = S.d.groups.find(x => x.id === id) || { members: [String(me().id)] };
  const staff = S.d.users.filter(u => u.role !== 'family' && u.status === 'active');
  dialog(`<h2>${id ? 'Edit group' : 'New group'}</h2><label class="f">Name<input name="name" required value="${esc(g.name || '')}"></label><label class="f">What it's for<input name="desc" value="${esc(g.desc || '')}"></label>
  <div class="f"><b>Members</b><div class="chips">${staff.map(u => `<label class="chip"><input type="checkbox" name="m" value="${u.id}" ${(g.members || []).map(String).includes(String(u.id)) ? 'checked' : ''}> ${esc(u.name)}</label>`).join('')}</div></div>
  ${id ? `<button class="btn ghost bad" type="button" data-act="removeGroup" data-id="${id}">Remove this group and its posts</button>` : ''}`,
    async fd => { const j = await act('saveGroup', { group: { id, name: fd.get('name'), desc: fd.get('desc'), members: fd.getAll('m') } }, 'Saved'); if (j && !id) { S.group = j.groups[j.groups.length - 1].id; render(); } return !!j; });
}
function personDialog() {
  dialog(`<h2>Add a person</h2><label class="f">Name<input name="name" required></label><label class="f">Email<input type="email" name="email" required></label>
  <label class="f">Role<select name="role">${SH_ROLES.filter(r => me().role === 'admin' || (r !== 'admin' && r !== 'lead')).map(r => opt(r, roleName(r), 'teacher')).join('')}</select></label>
  <div class="f"><b>Classrooms</b><div class="chips">${S.d.rooms.map(r => `<label class="chip"><input type="checkbox" name="rooms" value="${r.id}"> ${esc(r.name)}</label>`).join('')}</div></div>
  <label class="f">Child's name (families only)<input name="child"></label><p class="muted" style="margin:0">You'll get a one-time PIN to send them.</p>`,
    async fd => !!(await act('savePerson', { person: { name: fd.get('name'), email: fd.get('email'), role: fd.get('role'), rooms: fd.getAll('rooms'), child: fd.get('child'), newPin: true } })));
}
function postDialog(id) {
  const p = S.d.posts.find(x => x.id === id); if (!p) return;
  dialog(`<h2>Edit post</h2><label class="f">Title<input name="title" value="${esc(p.title || '')}"></label><label class="f">Text<textarea name="text" rows="6">${esc(p.text)}</textarea></label>${p.hasPhoto || p.photo ? '<label class="row"><input type="checkbox" name="drop"> Remove the photo</label>' : ''}`,
    async fd => !!(await act('post', { id, aud: p.aud, grp: p.grp, title: fd.get('title'), text: fd.get('text'), dropPhoto: !!fd.get('drop') }, 'Saved')));
}

/* ---------- sign in ---------- */
function gate(mode) {
  const g = $('#gate'), f = $('#gateForm'), s = set(), rooms = (S.pub || {}).rooms || [];
  g.classList.remove('hide');
  const close = `<button class="btn ghost" type="button" data-act="gateClose">Close</button>`;
  if (mode === 'join') f.innerHTML = `<h2>Ask for an account</h2><p class="muted" style="margin:0">The office checks every request, then sends you a one-time PIN.</p>
    <label class="f">Your name<input name="name" required autocomplete="name"></label><label class="f">Email<input type="email" name="email" required autocomplete="email"></label>
    <div class="f"><b>I am</b><div class="chips"><label class="chip"><input type="radio" name="as" value="family" checked> A family member</label><label class="chip"><input type="radio" name="as" value="staff"> On staff</label></div></div>
    <label class="f">Child's name (families)<input name="child"></label><label class="f">Classroom<select name="room">${opt('', 'Not sure')}${rooms.map(r => opt(r.id, r.name)).join('')}</select></label>
    ${s.needsCode ? `<label class="f">School code<input name="code" required></label>` : ''}<label class="f">Anything the office should know (optional)<textarea name="note" rows="2"></textarea></label>
    <div class="muted" data-gmsg></div><div class="row"><button class="btn pri" type="submit">Send request</button><button class="btn ghost" type="button" data-act="signin">I have a PIN</button><span class="sp"></span>${close}</div>`;
  else if (mode === 'sent') f.innerHTML = `<h2>Request sent</h2><p>The office will look at your request and send you a one-time PIN by email.</p><div class="row"><span class="sp"></span>${close}</div>`;
  else if (mode === 'newpin') f.innerHTML = `<h2>Pick your own PIN</h2><p class="muted" style="margin:0">4 to 8 numbers. You'll use it with your email every time you sign in.</p><label class="f">New PIN<input type="password" name="pin" inputmode="numeric" pattern="[0-9]{4,8}" required autocomplete="new-password"></label><label class="f">Type it again<input type="password" name="pin2" inputmode="numeric" required autocomplete="new-password"></label><div class="muted" data-gmsg></div><button class="btn pri" type="submit">Save my PIN</button>`;
  else f.innerHTML = `<h2>Sign in to ${esc(s.name)}</h2>${DEMO ? `<p class="notice" style="margin:0">This is the sample school. Use the bar at the top to preview each role, or sign in with any sample email (like admin@maplegrove.example) and PIN 1234.</p>` : ''}
    <label class="f">Email<input type="email" name="email" required autocomplete="username"></label><label class="f">PIN<input type="password" name="pin" inputmode="numeric" required autocomplete="current-password"></label>
    <div class="muted" data-gmsg></div><div class="row"><button class="btn pri" type="submit">Sign in</button><button class="btn ghost" type="button" data-act="join">Ask for an account</button><span class="sp"></span>${close}</div><p class="muted" style="margin:0">Forgot your PIN? Ask the office for a new one.</p>`;
  f.dataset.mode = mode || 'signin';
  setTimeout(() => { const i = f.querySelector('input:not([type=radio])'); if (i) i.focus(); }, 30);
}
async function gateSubmit(ev) {
  ev.preventDefault(); const f = ev.target, fd = Object.fromEntries(new FormData(f)), msg = $('[data-gmsg]', f), mode = f.dataset.mode;
  const say = t => { if (msg) msg.textContent = t; };
  try {
    if (mode === 'join') { say('Sending…'); await call('join', fd); gate('sent'); return; }
    if (mode === 'newpin') { if (fd.pin !== fd.pin2) return say('The two PINs are not the same.'); say('Saving…'); S.d = await call('changePin', { pin: fd.pin }); $('#gate').classList.add('hide'); render(); toast('Your PIN is saved.'); return; }
    say('Signing in…'); const j = await call('login', { email: fd.email, pin: fd.pin }); TOKEN = j.token; if (!DEMO) store.set('sh_token', TOKEN);
    S.d = await call('load'); S.tab = landing(); applyLook(); $('#gate').classList.add('hide'); render(); if (j.mustChange) gate('newpin');
  } catch (e) { say(e.message); }
}

/* ---------- drag to reorder (by the dots) ---------- */
function wireSorts() {
  $$('[data-sort]').forEach(box => {
    box.onpointerdown = ev => {
      if (document.documentElement.classList.contains('pe-on')) return;
      const g = ev.target.closest('.grip'); if (!g) return; const item = g.closest('[data-key]'); if (!item) return;
      ev.preventDefault(); item.classList.add('dragging'); let over = null;
      const move = e => { const el = document.elementFromPoint(e.clientX, e.clientY); const t = el && el.closest('[data-key]'); if (over) over.classList.remove('drop-before'); over = t && t !== item && box.contains(t) ? t : null; if (over) over.classList.add('drop-before'); };
      const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); item.classList.remove('dragging'); if (over) { over.classList.remove('drop-before'); box.insertBefore(item, over); } else { const last = box.lastElementChild; if (last !== item && over === null) { /* dropped outside: keep */ } } sorted(box.dataset.sort, $$('[data-key]', box).map(x => x.dataset.key)); };
      addEventListener('pointermove', move); addEventListener('pointerup', up);
    };
  });
}
function sorted(kind, keys) {
  if (kind === 'dash') { const { hidden } = dashKeys(); savePrefs({ dash: keys.concat(hidden.filter(k => !keys.includes(k))), hidden: [...new Set([...(prefs().hidden || []), ...hidden])] }); }
  if (kind === 'tools') { keys.forEach((k, i) => { const t = S.d.tools.find(x => x.id === k); if (t) t.ord = i; }); saveTools(); }
  if (kind === 'spaces') { const rs = keys.map(k => S.d.spaces.find(r => r.id === k)).filter(Boolean); act('saveSpaces', { spaces: rs }); }
  if (kind === 'stlinks' || kind === 'stfaq' || kind === 'ststeps') { const k = { stlinks: 'links', stfaq: 'faq', ststeps: 'steps' }[kind]; saveStart(st => { const all = st[k] || [], moved = keys.map(id => all.find(x => String(x.id) === String(id))).filter(Boolean), rest = all.filter(x => !moved.includes(x)); st[k] = moved.concat(rest); }); }
  if (kind === 'rooms') { const rs = keys.map(k => S.d.rooms.find(r => r.id === k)).filter(Boolean); act('saveRooms', { rooms: rs }); }
}

/* ---------- saving one setting ---------- */
function setPath(o, path, v) { const p = path.split('.'); let c = o; while (p.length > 1) { const k = p.shift(); c[k] = Object.assign({}, c[k] || {}); c = c[k]; } c[p[0]] = v; }
let setT;
function saveSetting(path, v) {
  const s = clone(S.d.adminSettings || set()); setPath(s, path, v);
  S.d.adminSettings = s; S.d.settings = Object.assign({}, S.d.settings, s); applyLook();
  clearTimeout(setT); setT = setTimeout(() => act('saveSettings', { settings: s }, 'Saved'), 350);
}

/* ---------- events ---------- */
document.addEventListener('click', async ev => {
  const t = ev.target.closest('[data-tab],[data-act],[data-at],[data-room],[data-spc],[data-thread],[data-group],[data-person],[data-demo]'); if (!t) return;
  if (t.dataset.demo) { const r = t.dataset.demo; if (r === 'reset') SH_DEMO.reset(); else { DEMO_ROLE = r; store.set('sh_demo_role', r); } TOKEN = DEMO_ROLE === 'public' ? '' : SH_DEMO.as(DEMO_ROLE); S.d = null; S.tab = 'home'; S.page = ''; S.group = ''; S.thread = ''; demoBar(); S.pub = await call('public'); if (TOKEN) { S.d = await call('load'); S.tab = landing(); } applyLook(); render(); scrollTo(0, 0); return; }
  if (t.closest('a[href]') && !t.dataset.act) return;
  if (t.dataset.tab && !t.dataset.act) { ev.preventDefault(); S.tab = t.dataset.tab; if (t.dataset.at) S.at = t.dataset.at; if (t.dataset.thread) S.thread = t.dataset.thread; if (t.dataset.group) S.group = t.dataset.group; if (S.tab === 'page') S.page = ''; render(); scrollTo(0, 0); return; }
  if (t.dataset.at && !t.dataset.act) { S.at = t.dataset.at; S.tab = 'admin'; render(); return; }
  if (t.dataset.room && !t.dataset.act) { S.room = t.dataset.room; render(); return; }
  if (t.dataset.spc && !t.dataset.act) { S.space = t.dataset.spc; render(); return; }
  if (t.dataset.thread && !t.dataset.act) { S.thread = t.dataset.thread; S.newThread = false; render(); return; }
  if (t.dataset.group && !t.dataset.act) { S.group = t.dataset.group; render(); scrollTo(0, 0); return; }
  if (t.dataset.person && !t.dataset.act) { S.page = t.dataset.person; S.tab = 'page'; render(); scrollTo(0, 0); return; }
  const a = t.dataset.act, id = t.dataset.id;
  if (a && /^(react|pinTool|toolRole|toolHide|star)$/.test(a)) ev.preventDefault();
  switch (a) {
    case 'signin': gate('signin'); break;
    case 'join': gate('join'); break;
    case 'gateClose': $('#gate').classList.add('hide'); break;
    case 'signout': if (!DEMO) { try { await call('signout'); } catch (e) { } store.set('sh_token', ''); } TOKEN = ''; S.d = null; S.tab = 'home'; if (DEMO) { DEMO_ROLE = 'public'; store.set('sh_demo_role', 'public'); demoBar(); } render(); break;
    case 'hideW': { const p = prefs(); const { shown } = dashKeys(); savePrefs({ hidden: [...new Set([...(p.hidden || []), t.dataset.k])], dash: p.dash && p.dash.length ? p.dash : shown }); render(); break; }
    case 'showW': { const p = prefs(), k = t.dataset.k, order = (p.dash && p.dash.length ? p.dash : dashKeys().shown).filter(x => x !== k); order.push(k); savePrefs({ hidden: (p.hidden || []).filter(x => x !== k), dash: order }); render(); break; }
    case 'stTick': { const p = stPrefs(), dn = p.done || []; savePrefs({ start: Object.assign({}, p, { done: dn.includes(id) ? dn.filter(x => x !== id) : dn.concat(id) }) }, true); render(); break; }
    case 'stFinish': savePrefs({ start: Object.assign({}, stPrefs(), { finished: true }) }, true); S.tab = 'dash'; render(); scrollTo(0, 0); toast('Start here is now under Help.'); break;
    case 'stAgain': savePrefs({ start: Object.assign({}, stPrefs(), { finished: false }) }, true); render(); toast('Start here will open first again.'); break;
    case 'stPin': gate('newpin'); break;
    case 'stHow': { const f = startFor(stAud()).faq.find(x => /home screen/i.test(x.q)); S.fq = ''; if (f) { S.faqOpen = [...new Set([...(S.faqOpen || []), f.id])]; } render(); const el = f && $(`[data-fid="${f.id}"]`); (el || $('#st-faq')).scrollIntoView({ block: 'center' }); break; }
    case 'stAud': S.stAud = t.dataset.a; render(); break;
    case 'stPreview': S.stPreview = !S.stPreview; render(); break;
    case 'stAdd': { const k = t.dataset.kind, nid = Math.random().toString(36).slice(2, 10), aud = stAud(); saveStart(st => { st[k] = st[k] || []; st[k].push(k === 'faq' ? { id: nid, aud, q: '', a: '' } : k === 'links' ? { id: nid, aud, name: '', url: '', note: '' } : { id: nid, aud, text: 'New step', url: '' }); }); setTimeout(() => { const el = $(`[data-key="${nid}"] [contenteditable]`); if (el) { el.focus(); document.getSelection().selectAllChildren(el); } }, 30); break; }
    case 'stDel': { const k = t.dataset.kind; saveStart(st => { st[k] = (st[k] || []).filter(x => String(x.id) !== String(id)); }); break; }
    case 'stItemAud': { const k = t.dataset.kind; saveStart(st => { const x = stItem(st, k + ':' + id); if (x) x.aud = t.dataset.a; }); break; }
    case 'adTable': S.adT = id; S.adQ = ''; render(); break;
    case 'adSort': { const c = +id, cur = S.adSort; S.adSort = { k: S.adT || 'users', c, dir: cur && cur.k === (S.adT || 'users') && cur.c === c ? -cur.dir : 1 }; render(); break; }
    case 'adReload': S.ad = null; S.adErr = ''; loadAdminData(); render(); break;
    case 'adCsv': adCsv(); break;
    case 'react': act('react', { id, r: t.dataset.r }); break;
    case 'approve': act('approvePost', { id }, 'Approved'); break;
    case 'approveAll': act('approvePost', { ids: S.d.posts.filter(p => p.status === 'pending').map(p => p.id) }, 'All approved'); break;
    case 'pin': act('pinPost', { id }); break;
    case 'editPost': postDialog(id); break;
    case 'removePost': if (confirmBox('Remove this post and its replies?')) act('removePost', { id }, 'Removed'); break;
    case 'removeComment': act('removeComment', { id }); break;
    case 'removeLetter': if (confirmBox('Remove this letter?')) act('removeLetter', { id }, 'Removed'); break;
    case 'letterTo': S.tab = 'letters'; render(); setTimeout(() => { const s = $('[data-form=letter] select'); if (s) { s.value = id; $('[data-form=letter] textarea').focus(); } }, 30); break;
    case 'groupBack': S.group = ''; render(); break;
    case 'editGroup': groupDialog(id); break;
    case 'removeGroup': if (confirmBox('Remove this group and all of its posts?')) { $('#dlg').close(); S.group = ''; act('removeGroup', { id }, 'Removed'); } break;
    case 'newThread': S.newThread = true; S.thread = ''; render(); break;
    case 'editEvent': eventDialog(id); break;
    case 'removeEvent': $('#dlg').close(); act('removeEvent', { id }, 'Removed'); break;
    case 'editNews': newsDialog(id); break;
    case 'removeNews': if (confirmBox('Remove this announcement?')) act('removeNews', { id }, 'Removed'); break;
    case 'pinTool': { const p = prefs().pinned || []; savePrefs({ pinned: p.includes(id) ? p.filter(x => x !== id) : [...p, id] }); render(); break; }
    case 'toolEdit': toolEdit = !toolEdit; render(); break;
    case 'toolAdd': S.d.tools.push({ id: 'new' + Date.now(), name: 'New tool', url: '', cat: (set().toolCats || ['Classroom'])[0], desc: '', roles: ['admin', 'lead', 'teacher', 'staff'], ord: S.d.tools.length, hidden: false, signin: false }); saveTools(); render(); break;
    case 'toolHide': { const x = S.d.tools.find(y => y.id === id); x.hidden = !x.hidden; saveTools(); render(); break; }
    case 'toolRole': { const x = S.d.tools.find(y => y.id === id), r = t.dataset.r; x.roles = (x.roles || []).includes(r) ? x.roles.filter(y => y !== r) : [...(x.roles || []), r]; t.setAttribute('aria-pressed', x.roles.includes(r)); saveTools(); break; }
    case 'pageBack': S.page = ''; S.tab = 'people'; render(); break;
    case 'pageColor': { const p = Object.assign({}, me().page, { color: t.dataset.c }); act('savePage', { page: p }); break; }
    case 'copyPin': try { await navigator.clipboard.writeText($('#pinMsg').value); toast('Copied'); } catch (e) { $('#pinMsg').select(); } break;
    case 'donePin': delete S.d.pinFor; render(); break;
    case 'approveUser': act('savePerson', { person: { id, role: $(`[data-jrole="${id}"]`).value, rooms: $(`[data-jroom="${id}"]`).value ? [$(`[data-jroom="${id}"]`).value] : [], approve: true } }); break;
    case 'removePerson': if (confirmBox('Remove this person? Everything they posted, replied and sent is removed too.')) act('removePerson', { id }, 'Removed'); break;
    case 'newPin': if (confirmBox('Make a new one-time PIN? Their old PIN stops working.')) act('savePerson', { person: { id, newPin: true } }); break;
    case 'toggleRoom': { const u = user(id), r = t.dataset.r, rs = (u.rooms || []).map(String); act('savePerson', { person: { id, rooms: rs.includes(r) ? rs.filter(x => x !== r) : [...rs, r] } }); break; }
    case 'addPerson': personDialog(); break;
    case 'addRoom': act('saveRooms', { rooms: [...S.d.rooms, { name: 'New classroom', grade: '', color: '#2f7d5b' }] }); break;
    case 'removeRoom': if (confirmBox('Remove this classroom? People stay, but they are no longer linked to it.')) act('saveRooms', { rooms: S.d.rooms.filter(r => r.id !== id) }); break;
    case 'exportSettings': { const blob = new Blob([JSON.stringify({ settings: S.d.adminSettings, rooms: S.d.rooms, tools: S.d.tools }, null, 2)], { type: 'application/json' }); const a2 = document.createElement('a'); a2.href = URL.createObjectURL(blob); a2.download = (set().name || 'school').replace(/[^\w -]/g, '') + ' SchoolHub settings.json'; a2.click(); break; }
    case 'dlgClose': $('#dlg').close(); break;
    case 'weekGo': S.week = +t.dataset.n === 0 ? schoolWeek() : addD(S.week || schoolWeek(), +t.dataset.n); render(); break;
    case 'newBooking': bookingDialog('', t.dataset.date ? { date: t.dataset.date, time: t.dataset.time } : null); break;
    case 'openBooking': bookingInfo(id); break;
    case 'editBooking': $('#dlg').close(); bookingDialog(id); break;
    case 'removeBooking': if (confirmBox('Remove this booking? If it repeats, every week of it is removed.')) { $('#dlg').close(); act('removeBooking', { id }, 'Removed'); } break;
    case 'decide': { let note = ''; if (t.dataset.d === 'denied') { note = window.prompt('Why not? (optional, the person sees this)'); if (note === null) break; } if ($('#dlg').open) $('#dlg').close(); await act('decideBooking', { id, decision: t.dataset.d, note }, t.dataset.d === 'ok' ? 'Approved' : 'Marked not approved'); break; }
    case 'addSpace': act('saveSpaces', { spaces: [...S.d.spaces.slice().sort((a, b) => a.ord - b.ord), { name: 'New space', color: '#2f7d5b', notes: '' }] }); break;
    case 'removeSpace': if (confirmBox('Remove this space and all of its bookings?')) act('saveSpaces', { spaces: S.d.spaces.filter(x => x.id !== id) }, 'Removed'); break;
    case 'addDay': saveSpaceSettings({ specialDays: [...(set().specialDays || []), { date: todayISO(), note: '' }] }); render(); break;
    case 'removeDay': saveSpaceSettings({ specialDays: (set().specialDays || []).filter((x, i) => i !== +t.dataset.i) }); render(); break;
  }
});
function confirmBox(t) { return window.confirm(t); }

document.addEventListener('submit', async ev => {
  const f = ev.target;
  if (f.id === 'gateForm') return gateSubmit(ev);
  const k = f.dataset.form; if (!k) return; ev.preventDefault();
  const fd = new FormData(f), btn = f.querySelector('[type=submit]'); if (btn) btn.disabled = true;
  try {
    if (k === 'post') {
      const file = fd.get('photo'); let photo = '';
      if (file && file.size) photo = await shrink(file);
      await act('post', { aud: f.dataset.aud, grp: f.dataset.grp, title: fd.get('title'), text: fd.get('text'), room: fd.get('room') || '', photo }, !can('approve') && ((f.dataset.aud === 'family' && set().approveFamilyPosts) || (f.dataset.aud === 'staff' && set().approveStaffPosts)) ? 'Posted. It shows to families once it is approved.' : 'Posted');
    }
    if (k === 'comment') await act('comment', { id: f.dataset.id, text: fd.get('text') });
    if (k === 'letter') { if (await act('letter', { to: fd.get('to'), text: fd.get('text'), shout: !!fd.get('shout') }, 'Letter sent')) f.reset(); }
    if (k === 'message') { const to = fd.get('to'); if (await act('message', { to, text: fd.get('text') }, 'Sent') && isStaff()) { S.thread = to; S.newThread = false; render(); } }
  } finally { if (btn) btn.disabled = false; }
});

document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.name === 'photo' && t.files) { const s = t.closest('form').querySelector('[data-phname]'); if (s) s.textContent = t.files[0] ? t.files[0].name : ''; }
  if (t.dataset.turl) { const x = S.d.tools.find(y => y.id === t.dataset.turl); x.url = t.value.trim(); saveTools(); }
  if (t.dataset.tcat) { const x = S.d.tools.find(y => y.id === t.dataset.tcat); x.cat = t.value; saveTools(); }
  if (t.dataset.tsign) { const x = S.d.tools.find(y => y.id === t.dataset.tsign); x.signin = t.checked; saveTools(); }
  if (t.dataset.prole) act('savePerson', { person: { id: t.dataset.prole, role: t.value } }, 'Saved');
  if (t.dataset.scolor) { const x = S.d.spaces.find(y => y.id === t.dataset.scolor); x.color = t.value; act('saveSpaces', { spaces: S.d.spaces.slice().sort((a, b) => a.ord - b.ord) }); }
  if (t.dataset.srule) saveSpaceSettings({ rules: { [t.dataset.srule]: t.dataset.srule === 'start' || t.dataset.srule === 'end' ? t.value : +t.value } });
  if (t.dataset.sday) { const [i, k] = t.dataset.sday.split(':'), list = (set().specialDays || []).map(x => Object.assign({}, x)); list[+i][k] = t.value; saveSpaceSettings({ specialDays: list }); }
  if (t.dataset.rcolor) { const r = S.d.rooms.find(x => x.id === t.dataset.rcolor); r.color = t.value; act('saveRooms', { rooms: S.d.rooms }); }
  if (t.dataset.perm) { const [r, k] = t.dataset.perm.split(':'); saveSetting('perms.' + r + '.' + k, t.checked); }
  if (t.dataset.set) saveSetting(t.dataset.set, t.checked);
  if (t.dataset.setlist) saveSetting(t.dataset.setlist, t.value.split(',').map(x => x.trim()).filter(Boolean));
  if (t.dataset.settext) saveSetting(t.dataset.settext, t.value);
  if (t.dataset.sturl) { const v = t.value.trim(); if (v && !/^https?:\/\//i.test(v)) { toast('Links need to start with https://', true); return; } saveStart(st => { const x = stItem(st, t.dataset.sturl); if (x) x.url = v; }); }
});
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.matches('[data-note]')) savePrefs({ note: t.value }, true);
  if (t.matches('[data-adq]')) { S.adQ = t.value; const pos = t.selectionStart; render(); const n = $('[data-adq]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
  if (t.matches('[data-fq]')) { S.fq = t.value; const pos = t.selectionStart; render(); const n = $('[data-fq]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
  if (t.matches('[data-pq]')) { pq = t.value; const pos = t.selectionStart; render(); const n = $('[data-pq]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
});
/* tap-away saving for text you edit in place */
document.addEventListener('focusout', ev => {
  const t = ev.target; if (!t.isContentEditable) return;
  const v = t.innerText.trim();
  if (t.dataset.edit) { const cur = t.dataset.edit.split('.').reduce((o, k) => (o || {})[k], set()); if (v && v !== cur) saveSetting(t.dataset.edit, v); }
  if (t.dataset.tedit) { const [id, k] = t.dataset.tedit.split(':'), x = S.d.tools.find(y => y.id === id); if (x && v !== x[k] && !(k === 'desc' && v === 'Add a description')) { x[k] = v; saveTools(); } }
  if (t.dataset.sedit) { const [id, k] = t.dataset.sedit.split(':'), x = S.d.spaces.find(y => y.id === id); if (x && v !== x[k] && !(k === 'notes' && v.startsWith('Add a note'))) { x[k] = v; act('saveSpaces', { spaces: S.d.spaces.slice().sort((a, b) => a.ord - b.ord) }); } }
  if (t.dataset.redit) { const [id, k] = t.dataset.redit.split(':'), r = S.d.rooms.find(y => y.id === id); if (r && v !== r[k] && !(k === 'grade' && v === 'Add grades')) { r[k] = v; act('saveRooms', { rooms: S.d.rooms }); } }
  if (t.dataset.stedit) {
    const f = t.dataset.stedit, hint = t.dataset.hint || '', ph = ['Type the question', 'Type the answer', 'Name this link', 'Add a short note', 'Write a welcome message'];
    const val = ph.includes(v) || v === hint ? '' : v;
    if (!f.includes(':')) { if (val !== (startAll()[f] || '')) saveStart(st => { st[f] = val; }); }
    else { const [k, id, key] = f.split(':'), cur = stItem(startAll(), k + ':' + id); if (cur && val !== (cur[key] || '')) saveStart(st => { const x = stItem(st, k + ':' + id); if (x) x[key] = val; }); }
  }
  if (t.dataset.pedit) { const k = t.dataset.pedit, p = Object.assign({}, me().page || {}); if (v === t.dataset.hint) return; if (v !== (p[k] || '')) { p[k] = v; act('savePage', { page: p }, 'Saved'); } }
});
document.addEventListener('focusin', ev => { const t = ev.target; if (t.dataset && t.dataset.pedit && t.innerText.trim() === t.dataset.hint) { t.textContent = ''; t.style.color = ''; } });
document.addEventListener('keydown', ev => { const t = ev.target; if (ev.key === 'Enter' && t.isContentEditable && !t.dataset.pedit && t.dataset.edit !== 'about' && !/^(faq:.*:a|staffWelcome|familyWelcome)$/.test(t.dataset.stedit || '')) { ev.preventDefault(); t.blur(); } });
document.addEventListener('toggle', ev => { const d = ev.target; if (!d.dataset || !d.dataset.fid) return; const o = new Set(S.faqOpen || []); d.open ? o.add(d.dataset.fid) : o.delete(d.dataset.fid); S.faqOpen = [...o]; }, true);
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (S.d && h && h !== S.tab) { S.tab = h; render(); } });

start();
