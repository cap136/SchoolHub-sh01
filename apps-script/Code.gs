/**
 * SchoolHub — Apps Script backend (v1.5, 2026-12-12)
 * v1.5: Instruction banner at the top of every tab (row 1); column titles move to row 2. The code finds the title row itself.
 * v1.4.2: Start Here laid out visually: colour-coded tab map, how-tabs-connect picture, link buttons; tabs and header rows coloured to match.
 * v1.4.1: Start Here explains every tab and column; notes on every header cell (hover a column title).
 * v1.4: Start Here tab in the sheet (what each tab is, what is safe to change, links, common fixes).
 *       SchoolHub menu → Refresh Start Here. setup() makes it too. Put the site link in SITE_URL.
 * v1.3: Edit page (page editor): Page Edits and Page Pictures tabs.
 * v1.2: Spaces (room booking, from Spacebook): Spaces and Bookings tabs. Dates and times are kept as plain text.
 *
 * The GitHub site talks to this through the web app link. All the rules for who can see
 * and do what live in Core.gs (the same file as core.js on the site).
 *
 * SETUP (one time per school)
 * 1. Make a new Google Sheet named "SchoolHub – <school name>". Extensions → Apps Script.
 * 2. Paste this file as Code.gs. Add a second script file named Core (＋ → Script) and paste core.js into it.
 * 3. Run setup() once and approve the permissions. It makes every tab, the default settings,
 *    a private "SchoolHub Photos" Drive folder, and the first admin account.
 *    The admin's email and one-time PIN show in View → Logs (Execution log). Change ADMIN_EMAIL first.
 * 4. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone. Copy the link.
 * 5. Put the link in config.js on GitHub (api: '...'). Sign in with the admin email and one-time PIN.
 *
 * UPDATING: paste the new Code.gs and Core.gs, then Deploy → Manage deployments → edit (pencil)
 * → Version: New version → Deploy. The link stays the same. New columns are added by themselves.
 *
 * PRIVACY: PINs are stored scrambled (salted SHA-256), never as the PIN itself.
 * Photos stay private in Drive and are only sent to signed-in people allowed to see the post.
 */

const SHEET_ID = '';           // leave blank when the script is made from the sheet
const ADMIN_EMAIL = 'you@yourschool.org';
const ADMIN_NAME = 'School Admin';
const SITE_URL = 'https://cap136.github.io/SchoolHub-sh01/';           // this school's site, for example https://cap136.github.io/SchoolHub-sh01/

function book_() { return SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActive(); }
const TAB_NAMES = { users: 'People', rooms: 'Classrooms', posts: 'Posts', comments: 'Replies', reacts: 'Reactions', letters: 'Letters', msgs: 'Messages', events: 'Calendar', news: 'Announcements', tools: 'Tools', groups: 'Groups', spaces: 'Spaces', bookings: 'Bookings', pageedits: 'Page Edits', pagepics: 'Page Pictures' };

function H_() {
  return {
    now: function () { return Date.now(); },
    uuid: function () { return Utilities.getUuid(); },
    rand: function () { return Math.random(); },
    hash: function (s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); },
    savePhoto: savePhoto_, readPhoto: readPhoto_, dropPhoto: dropPhoto_, savePagePic: savePagePic_
  };
}

function doGet() { return json_({ ok: true, msg: 'SchoolHub API is running.', version: SH_VERSION }); }

function doPost(e) {
  let body = {};
  try { body = JSON.parse(e.postData.contents || '{}'); } catch (err) { return json_({ ok: false, error: 'Bad request' }); }
  const readOnly = body.action === 'public' || body.action === 'photo';
  const lock = LockService.getScriptLock();
  if (!readOnly) lock.waitLock(20000);
  try {
    const db = load_();
    const out = shHandle(db, body, H_());
    if (!readOnly) save_(db);
    return json_(out);
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  } finally { if (!readOnly) lock.releaseLock(); }
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- reading and writing the sheet ---------- */
/* Each tab can have an instruction banner in row 1 with the column titles under it.
   headRow_ finds the title row (the row whose first cell is 'id', or 'key' on Settings), so old tabs
   without a banner keep working too. */
function headRow_(sh, first) {
  const last = sh.getLastRow(); if (!last) return 0;
  const v = sh.getRange(1, 1, Math.min(3, last), 1).getValues();
  for (let i = 0; i < v.length; i++) if (String(v[i][0]).trim() === first) return i + 1;
  return 0;
}

function sheet_(t) {
  const ss = book_(), name = TAB_NAMES[t];
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); }
  const cols = SH_COLS[t];
  let hr = headRow_(sh, 'id');
  if (!hr) hr = sh.getLastRow() ? 1 : 2;   // a brand new tab leaves row 1 for its banner
  const lcNow = sh.getLastColumn();
  const head = hr <= sh.getLastRow() && lcNow ? sh.getRange(hr, 1, 1, lcNow).getValues()[0].filter((h, i, a) => h !== '' || a.slice(i).some(x => x !== '')) : [];
  const missing = cols.filter(c => head.indexOf(c) < 0);
  if (missing.length) { sh.getRange(hr, head.length + 1, 1, missing.length).setValues([missing]); sh.setFrozenRows(hr); sh.getRange(hr, 1, 1, head.length + missing.length).setFontWeight('bold'); }
  sh._hr = hr;
  return sh;
}
function hrOf_(sh) { return sh._hr || headRow_(sh, 'id') || 1; }

function settingsSheet_() {
  const ss = book_(); let st = ss.getSheetByName('Settings');
  if (!st) { st = ss.insertSheet('Settings'); st.getRange(2, 1, 1, 2).setValues([['key', 'value']]).setFontWeight('bold'); st.setFrozenRows(2); }
  st._hr = headRow_(st, 'key') || 1;
  return st;
}

function load_() {
  const db = { _dirty: {} };
  SH_TABLES.forEach(t => {
    const sh = sheet_(t), hr = hrOf_(sh), last = sh.getLastRow(), lc = sh.getLastColumn();
    const head = sh.getRange(hr, 1, 1, lc).getValues()[0];
    const rows = last > hr ? sh.getRange(hr + 1, 1, last - hr, lc).getValues() : [];
    const js = SH_JSON[t] || [];
    db[t] = rows.filter(r => r[head.indexOf('id')] !== '').map(r => {
      const o = {};
      head.forEach((h, i) => { if (h === '') return; let v = r[i]; if (v instanceof Date) v = dateText_(v, h); if (js.indexOf(h) > -1) { try { v = v ? JSON.parse(v) : (h === 'rooms' || h === 'roles' || h === 'members' ? [] : {}); } catch (e) { v = {}; } } o[h] = v; });
      return o;
    });
  });
  const st = settingsSheet_(), shr = st._hr;
  const def = shDefaults();
  const vals = st.getLastRow() > shr ? st.getRange(shr + 1, 1, st.getLastRow() - shr, 2).getValues() : [];
  const s = def;
  vals.forEach(r => { if (!r[0]) return; let v = r[1]; try { v = JSON.parse(v); } catch (e) { } s[r[0]] = (typeof def[r[0]] === 'object' && !Array.isArray(def[r[0]]) && v && typeof v === 'object') ? Object.assign({}, def[r[0]], v) : v; });
  db.settings = s;
  return db;
}

function save_(db) {
  Object.keys(db._dirty || {}).forEach(t => {
    if (t === 'settings') {
      const st = settingsSheet_(), shr = st._hr;
      const rows = Object.keys(db.settings).map(k => [k, JSON.stringify(db.settings[k])]);
      if (st.getLastRow() > shr) st.getRange(shr + 1, 1, st.getLastRow() - shr, 2).clearContent();
      if (rows.length) st.getRange(shr + 1, 1, rows.length, 2).setValues(rows);
      return;
    }
    const sh = sheet_(t), hr = hrOf_(sh), lc = sh.getLastColumn(), head = sh.getRange(hr, 1, 1, lc).getValues()[0], js = SH_JSON[t] || [];
    const rows = db[t].map(o => head.map(h => { if (h === '') return ''; const v = o[h]; if (js.indexOf(h) > -1) return JSON.stringify(v == null ? '' : v); return v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : v); }));
    if (sh.getLastRow() > hr) sh.getRange(hr + 1, 1, sh.getLastRow() - hr, lc).clearContent();
    (SH_TEXT[t] || []).forEach(h => { const c = head.indexOf(h); if (c > -1) sh.getRange(hr + 1, c + 1, Math.max(rows.length, 1) + 50, 1).setNumberFormat('@'); });
    if (rows.length) sh.getRange(hr + 1, 1, rows.length, lc).setValues(rows);
  });
}

/* A cell Google Sheets turned into a date or time: give back the text the site expects. */
function dateText_(v, h) {
  const tz = book_().getSpreadsheetTimeZone();
  if (v.getFullYear() < 1901 || /time|^end$/i.test(h)) return Utilities.formatDate(v, tz, 'HH:mm');
  return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
}

/* ---------- private photos ---------- */
function folder_() {
  const p = PropertiesService.getScriptProperties();
  let id = p.getProperty('PHOTO_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { } }
  const f = DriveApp.createFolder('SchoolHub Photos'); p.setProperty('PHOTO_FOLDER', f.getId()); return f;
}
function savePhoto_(dataUrl) {
  const m = String(dataUrl).match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
  if (!m) return '';
  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], 'photo-' + Date.now());
  return folder_().createFile(blob).getId();
}
function readPhoto_(id) {
  if (String(id).indexOf('data:') === 0) return id;
  const b = DriveApp.getFileById(id).getBlob();
  return 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes());
}
function dropPhoto_(id) { try { if (String(id).indexOf('data:') !== 0) DriveApp.getFileById(id).setTrashed(true); } catch (e) { } }

/* Pictures added with Edit page decorate pages, including the public school page, so anyone with
   the link can see them (like the Staff Training site). Student photos belong in posts, which stay private. */
function savePagePic_(id, dataUrl) {
  const m = String(dataUrl).match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
  if (!m) return '';
  const p = PropertiesService.getScriptProperties();
  let f = null; const fid = p.getProperty('PAGE_PIC_FOLDER');
  if (fid) { try { f = DriveApp.getFolderById(fid); } catch (e) { } }
  if (!f) { f = DriveApp.createFolder('SchoolHub Page Pictures'); p.setProperty('PAGE_PIC_FOLDER', f.getId()); }
  const file = f.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], id));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return 'https://lh3.googleusercontent.com/d/' + file.getId();
}

/* ---------- one-time setup ---------- */
function setup() {
  const db = load_();
  SH_TABLES.forEach(t => sheet_(t));
  db._dirty.settings = 1;
  folder_();
  if (!db.users.some(u => u.role === 'admin')) {
    const H = H_(), pin = String(100000 + Math.floor(Math.random() * 900000));
    const u = { id: H.uuid(), name: ADMIN_NAME, email: ADMIN_EMAIL.toLowerCase(), role: 'admin', rooms: [], status: 'active', mustChange: true, fails: 0, lockUntil: 0, joined: Date.now(), last: 0, page: {}, prefs: {}, token: '', tokenTs: 0, child: '', note: 'Made by setup()' };
    shSetPin_(u, pin, H); db.users.push(u); db._dirty.users = 1;
    Logger.log('First admin: ' + u.email + '  One-time PIN: ' + pin + '  (you pick your own PIN when you sign in)');
  } else Logger.log('An admin already exists. Nothing changed there.');
  if (!db.tools.length) { db.tools = starterTools_(); db._dirty.tools = 1; }
  if (!db.spaces.length) { db.spaces = ['Gym', 'Library', 'Art Room', 'Sensory Room'].map((n, i) => ({ id: Utilities.getUuid(), name: n, color: ['#1f4e79', '#2f7d5b', '#c0561f', '#8a4fbf'][i], ord: i, notes: '' })); db._dirty.spaces = 1; }
  save_(db);
  const del = book_().getSheetByName('Sheet1'); if (del && del.getLastRow() === 0 && book_().getSheets().length > 1) book_().deleteSheet(del);
  startHere();
}

/* ---------- Tab guide: used for the Start Here page and the notes on every header cell ---------- */
const TIME_NOTE = 'A long number like 1765569600000 is a date and time saved as milliseconds. To read it, type =EPOCHTODATE(cell/1000) in an empty cell to the far right.';
const TAB_GUIDE_ = {
  users: { row: 'one person with an account, or someone who asked for one', cols: {
    id: ['The code the site uses for this person. Posts, messages and bookings point to it.', 'never change'],
    name: ['Their name as it shows on the site.', 'Caitlin Phillips'],
    email: ['The email they sign in with.', 'name@school.org'],
    role: ['admin, lead, teacher, staff or family. The names people see can be changed in Admin → Roles.', 'teacher'],
    rooms: ['The classrooms they belong to, as a list of Classrooms ids.', '["3f2a…"]'],
    status: ['active = has an account. pending = asked to join and is waiting for approval.', 'active'],
    pin: ['Their PIN, scrambled. It cannot be read or typed here. Use New PIN on the site.', 'never change'],
    salt: ['The key used to scramble the PIN.', 'never change'],
    token: ['Their current sign-in code. Blank = signed out.', 'never change'],
    tokenTs: ['When they last signed in. ' + TIME_NOTE, '1765569600000'],
    mustChange: ['TRUE = they still need to pick their own PIN the next time they sign in.', 'FALSE'],
    fails: ['Wrong PIN tries in a row. Five locks the account for 15 minutes.', '0'],
    lockUntil: ['Locked until this time (0 = not locked). ' + TIME_NOTE, '0'],
    joined: ['When the account was made. ' + TIME_NOTE, '1765569600000'],
    last: ['When they were last active on the site. ' + TIME_NOTE, '1765569600000'],
    child: ['Families: their child\'s name, as they typed it when they asked to join.', 'Eli (Willow Room)'],
    note: ['The note they wrote when they asked to join.', 'I am Eli\'s grandma'],
    page: ['Their My Page (job title, about me, favourites, colour), saved as text.', '{"title":"RBT",…}'],
    prefs: ['Their own dash layout, sticky note, starred tools and Start here progress, saved as text.', '{"dash":[…]}']
  } },
  rooms: { row: 'one classroom', cols: {
    id: ['The code the site uses for this classroom. People, posts and events point to it.', 'never change'],
    name: ['The classroom name.', 'Willow Room'],
    grade: ['Grades or ages in the room.', 'K–2'],
    color: ['The classroom colour, as a colour code.', '#2f7d5b'],
    ord: ['The order classrooms show in (0 is first).', '0']
  } },
  posts: { row: 'one post on the staff feed, the family feed or a group', cols: {
    id: ['The code for this post. Replies and reactions point to it.', 'never change'],
    uid: ['Who posted it (a People id).', ''],
    aud: ['Where it shows: staff = staff feed, family = family feed, group = a collab group.', 'family'],
    room: ['Family posts: which classroom\'s families see it (a Classrooms id), or all for the whole school.', 'all'],
    grp: ['Group posts: which group (a Groups id).', ''],
    title: ['The post title (can be blank).', 'Field day photos'],
    text: ['What the post says.', ''],
    photo: ['The private photo, as a file code in the SchoolHub Photos folder.', ''],
    ts: ['When it was posted. ' + TIME_NOTE, ''],
    status: ['ok = showing. pending = waiting for approval.', 'ok'],
    pinned: ['TRUE = pinned to the top of the feed.', 'FALSE']
  } },
  comments: { row: 'one reply under a post', cols: {
    id: ['The code for this reply.', 'never change'], pid: ['The post it replies to (a Posts id).', ''], uid: ['Who wrote it (a People id).', ''], text: ['The reply.', ''], ts: ['When. ' + TIME_NOTE, '']
  } },
  reacts: { row: 'one reaction someone gave a post', cols: {
    id: ['The code for this reaction.', 'never change'], pid: ['The post (a Posts id).', ''], uid: ['Who reacted (a People id).', ''], r: ['The reaction word. The list is set in Admin → Features.', 'Thank you']
  } },
  letters: { row: 'one letter or shout-out from one staff member to another', cols: {
    id: ['The code for this letter.', 'never change'], from: ['Who wrote it (a People id).', ''], to: ['Who it is for (a People id).', ''], text: ['The letter.', ''], ts: ['When. ' + TIME_NOTE, ''], shout: ['TRUE = a shout-out, which also shows on the staff feed.', 'FALSE']
  } },
  msgs: { row: 'one message between a family and staff', cols: {
    id: ['The code for this message.', 'never change'], from: ['Who sent it (a People id).', ''], to: ['Who it is for: a People id, or room: and a Classrooms id when a family writes to the whole classroom team.', 'room:3f2a…'], text: ['The message.', ''], ts: ['When. ' + TIME_NOTE, ''], read: ['TRUE once it has been read.', 'TRUE']
  } },
  events: { row: 'one calendar event', cols: {
    id: ['The code for this event.', 'never change'], title: ['The event name.', 'Field day'], date: ['The day, written year-month-day.', '2026-05-22'], time: ['Start time, 24-hour.', '13:30'], end: ['End time, 24-hour (can be blank).', '15:00'], where: ['Where it is.', 'Gym'],
    aud: ['Who sees it: public = everyone, staff = staff only, all = staff and families, family = families (of one classroom if room is set).', 'all'], room: ['Family events for one classroom: a Classrooms id.', ''], uid: ['Who added it (a People id).', '']
  } },
  news: { row: 'one announcement', cols: {
    id: ['The code for this announcement.', 'never change'], title: ['The heading.', 'Snow day'], text: ['What it says.', ''], aud: ['Who sees it: public, staff, all (staff and families) or family.', 'all'], ts: ['When it was posted. ' + TIME_NOTE, ''], until: ['It stops showing after this day (blank = keeps showing).', '2026-01-16'], uid: ['Who posted it (a People id).', '']
  } },
  tools: { row: 'one tool or site in the tool network', cols: {
    id: ['The code for this tool. Starred tools point to it.', 'never change'], name: ['The tool name.', 'Visuals Studio'], url: ['The link it opens. Blank = not connected yet.', 'https://…'], cat: ['Its group on the Tools page.', 'Classroom'], desc: ['The short description.', ''],
    roles: ['Who sees it, as a list: admin, lead, teacher, staff, family, public (anyone).', '["admin","lead"]'], ord: ['The order it shows in (0 is first).', '0'], hidden: ['TRUE = hidden from everyone.', 'FALSE'], signin: ['TRUE = it has its own sign-in (usually a tool that holds student data).', 'FALSE']
  } },
  groups: { row: 'one collab group', cols: {
    id: ['The code for this group. Group posts point to it.', 'never change'], name: ['The group name.', 'K–2 Team'], desc: ['What the group is for.', ''], members: ['Who is in it, as a list of People ids.', '["…","…"]'], owner: ['Who made it (a People id).', ''], ts: ['When it was made. ' + TIME_NOTE, '']
  } },
  spaces: { row: 'one room or space people can book', cols: {
    id: ['The code for this space. Bookings point to it.', 'never change'], name: ['The space name.', 'Sensory Room'], color: ['Its colour on the grid.', '#8a4fbf'], ord: ['The order it shows in (0 is first).', '0'], notes: ['Notes shown with the space.', 'Seats 6']
  } },
  bookings: { row: 'one booking or request for a space', cols: {
    id: ['The code for this booking.', 'never change'], sid: ['Which space (a Spaces id).', ''], title: ['What the space is for.', 'Social skills group'], grp: ['Who it is for.', 'Willow Room'], uid: ['Who booked it (a People id).', ''],
    date: ['The first day, year-month-day.', '2026-01-12'], endDate: ['One-time bookings over several days: the last day.', '2026-01-14'], time: ['Start time, 24-hour.', '09:00'], endTime: ['End time, 24-hour.', '09:45'],
    freq: ['once, daily (every school day), weekly or biweekly (every other week).', 'weekly'], until: ['Repeating bookings: the last day it repeats.', '2026-06-05'], desc: ['More about it.', ''], spots: ['Spots open for others to join.', '2'],
    status: ['ok = approved. pending = waiting for an approver. denied = said no.', 'pending'], ts: ['When it was asked for. ' + TIME_NOTE, ''], note: ['The approver\'s note.', '']
  } },
  pageedits: { row: 'one part of a page changed with Edit page', cols: {
    id: ['Which page or part was changed.', 'never change'], data: ['The changes (text, boxes, colours), saved as text.', '{…}'], ts: ['When. ' + TIME_NOTE, ''], uid: ['Who changed it (a People id).', '']
  } },
  pagepics: { row: 'one picture added with Edit page', cols: {
    id: ['The code for this picture.', 'never change'], url: ['The picture link. These pictures decorate pages, so anyone with the link can see them.', 'https://lh3…'], ts: ['When it was added. ' + TIME_NOTE, '']
  } }
};
const SETTINGS_GUIDE_ = [
  ['name, tagline, logo', 'The school name, the line under it, and the logo (letters or a picture link).'],
  ['accent, accent2, font', 'The main colour, the highlight colour, and the font style.'],
  ['about, contact', 'The About text and the address, phone, email and hours on the public page.'],
  ['roleNames, perms', 'What each role is called, and what each role is allowed to do (Admin → Roles).'],
  ['features', 'Which parts of the site are turned on (Admin → Features).'],
  ['approveFamilyPosts, approveStaffPosts, familyReplies, reactions', 'Posting rules and the reaction words.'],
  ['spaceRules, specialDays', 'Booking rules (how far ahead, most days in a row, school day hours) and days off or early dismissals.'],
  ['joinCode', 'The school code people need to ask for an account (blank = none).'],
  ['toolCats, emojiTabs', 'The tool groups, and whether the tabs show emoji.'],
  ['dash', 'Which cards new staff and families start with on their dash.'],
  ['start', 'The site\'s Start here page: welcome messages, first steps, important links and FAQ.']
];

/* ---------- Start Here tab: a guide to this sheet for whoever opens it ---------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('SchoolHub')
    .addItem('Refresh Start Here page', 'startHere')
    .addItem('Open the school site', 'openSite_')
    .addToUi();
}
function openSite_() {
  const url = SITE_URL || '';
  const html = url ? '<p style="font:14px Arial">Opening the site… If nothing opens, <a href="' + url + '" target="_blank">tap here</a>.</p><script>window.open(' + JSON.stringify(url) + ',"_blank");google.script.host.close();</script>'
    : '<p style="font:14px Arial">Put the site link in SITE_URL at the top of Code.gs first.</p>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(320).setHeight(90), 'School site');
}

/* Colour groups: the Start Here map, the sheet's tab colours and the header rows all match. */
const TAB_GROUPS_ = [
  ['People and classrooms', '#1f5f99', '#e6eef7'],
  ['Posts and feeds', '#2f7d6d', '#e4f2ee'],
  ['Messages', '#7a4fa8', '#efe8f6'],
  ['Calendar and news', '#c0661f', '#fbeee2'],
  ['Tools and groups', '#4f7a28', '#ecf3e3'],
  ['Spaces', '#8a5a3c', '#f4ece6'],
  ['How the site looks', '#5d6678', '#eceef2']
];
/* [key, group index, status, short reason] in the order shown. status: ok = safe, mid = carefully, no = leave alone */
const TAB_INFO_ = [
  ['users', 0, 'mid', 'Only fix a typo in a name or email.'],
  ['rooms', 0, 'mid', 'Names and grades are fine. Not the id.'],
  ['posts', 1, 'no', 'Edit or remove posts on the site.'],
  ['comments', 1, 'no', 'Read only.'],
  ['reacts', 1, 'no', 'Read only.'],
  ['letters', 1, 'no', 'Private. Read only.'],
  ['msgs', 2, 'no', 'Private. Read only.'],
  ['events', 3, 'mid', 'Better on the site. Dates 2026-01-15, times 13:30.'],
  ['news', 3, 'mid', 'Better on the site.'],
  ['tools', 4, 'mid', 'Better on the site (Tools → Edit tools).'],
  ['groups', 4, 'no', 'Use Groups on the site.'],
  ['spaces', 5, 'no', 'Use Admin → Spaces.'],
  ['bookings', 5, 'no', 'Use Spaces on the site.'],
  ['settings', 6, 'no', 'Use Admin on the site. One missing bracket can stop the site.'],
  ['pageedits', 6, 'no', 'Use Edit page on the site.'],
  ['pagepics', 6, 'no', 'Use Edit page on the site.']
];
const STATUS_ = { ok: ['Safe to change', '#2e7d4f', '#e3f3ea'], mid: ['Change carefully', '#a35f00', '#fff1db'], no: ['Leave alone: use the site', '#b3392f', '#fbe4e1'] };
const tabName_ = k => k === 'settings' ? 'Settings' : TAB_NAMES[k];

/* An instruction banner at the top of every data tab (row 1, above the column titles). */
function bannerText_(i) {
  const st = STATUS_[i[2]], n = tabName_(i[0]);
  const rowTxt = i[0] === 'settings' ? 'one school setting (key, then value)' : TAB_GUIDE_[i[0]].row;
  return n.toUpperCase() + '   ·   One row = ' + rowTxt + '.\n' + st[0] + ': ' + i[3] +
    (i[0] === 'settings' ? '  One missing bracket or quote can stop the site loading.' : '  Red column titles must never be changed.') +
    '\nHover over any column title to see what it means.  Full guide: the Start Here tab.  Do not delete this row or the titles under it.';
}
function addBanners_() {
  const ss = book_(), lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    TAB_INFO_.forEach(i => {
      const sh = ss.getSheetByName(tabName_(i[0])); if (!sh) return;
      const key = i[0] === 'settings' ? 'key' : 'id';
      let hr = headRow_(sh, key);
      if (hr === 1) { sh.insertRowBefore(1); hr = 2; }
      if (hr !== 2) return;   // no titles found: leave the tab alone
      const g = TAB_GROUPS_[i[1]], st = STATUS_[i[2]], w = Math.max(sh.getLastColumn(), 6);
      const top = sh.getRange(1, 1, 1, sh.getMaxColumns()); top.breakApart(); top.clearContent(); top.clearFormat(); top.clearNote();
      const b = sh.getRange(1, 1, 1, w); b.merge();
      b.setValue(bannerText_(i)).setBackground(g[2]).setFontColor('#1d2433').setFontSize(10).setWrap(true).setVerticalAlignment('middle').setFontFamily('Arial')
        .setBorder(true, true, true, true, null, null, g[1], SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
      b.setRichTextValue(SpreadsheetApp.newRichTextValue().setText(bannerText_(i))
        .setTextStyle(0, bannerText_(i).indexOf('\n'), SpreadsheetApp.newTextStyle().setBold(true).setForegroundColor(g[1]).setFontSize(11).build())
        .setTextStyle(bannerText_(i).indexOf('\n') + 1, bannerText_(i).indexOf('\n') + 1 + st[0].length + 1, SpreadsheetApp.newTextStyle().setBold(true).setForegroundColor(st[1]).build())
        .build());
      sh.setRowHeight(1, 66);
      sh.setFrozenRows(2);
    });
  } finally { lock.releaseLock(); }
}

/* Colour each data tab and its header row to match its group; columns never to change get a red header. */
function styleTabs_() {
  const ss = book_();
  TAB_INFO_.forEach(i => {
    const sh = ss.getSheetByName(tabName_(i[0])); if (!sh) return;
    const g = TAB_GROUPS_[i[1]]; sh.setTabColor(g[1]);
    const lc = sh.getLastColumn(); if (!lc) return;
    const hr = headRow_(sh, i[0] === 'settings' ? 'key' : 'id') || 1;
    const head = sh.getRange(hr, 1, 1, lc).getValues()[0], cols = (TAB_GUIDE_[i[0]] || {}).cols || {};
    sh.getRange(hr, 1, 1, lc).setBackgrounds([head.map(h => cols[h] && cols[h][1] === 'never change' ? '#b3392f' : g[1])]).setFontColor('#ffffff').setFontWeight('bold');
  });
  /* Put the tabs in the same order as the map (the site finds tabs by name, so order is safe to change). */
  let pos = 2;
  TAB_INFO_.forEach(i => { const sh = ss.getSheetByName(tabName_(i[0])); if (!sh) return; ss.setActiveSheet(sh); ss.moveActiveSheet(pos++); });
  const home = ss.getSheetByName('Start Here'); if (home) { ss.setActiveSheet(home); ss.moveActiveSheet(1); }
}

/* A note on each header cell, so hovering a column title explains it. */
function noteHeaders_() {
  Object.keys(TAB_GUIDE_).forEach(t => {
    const sh = book_().getSheetByName(TAB_NAMES[t]); if (!sh || !sh.getLastColumn()) return;
    const hr = headRow_(sh, 'id') || 1;
    const head = sh.getRange(hr, 1, 1, sh.getLastColumn()).getValues()[0], g = TAB_GUIDE_[t];
    const notes = head.map(h => g.cols[h] ? g.cols[h][0] + (g.cols[h][1] === 'never change' ? '\n\nDo not change this column.' : (g.cols[h][1] ? '\n\nExample: ' + g.cols[h][1] : '')) : '');
    sh.getRange(hr, 1, 1, head.length).setNotes([notes]);
  });
  const st = book_().getSheetByName('Settings');
  if (st) st.getRange(headRow_(st, 'key') || 1, 1, 1, 2).setNotes([['Each row is one school setting. Change settings on the site (Admin), not here. See Start Here for what each one is.', 'The setting, saved as code-like text. One missing bracket or quote can stop the site loading.']]);
  styleTabs_();
}

function startHere() {
  const ss = book_(), NAME = 'Start Here';
  let sh = ss.getSheetByName(NAME);
  if (!sh) sh = ss.insertSheet(NAME, 0);
  else { sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart(); sh.clear(); sh.clearNotes(); }
  ss.setActiveSheet(sh); ss.moveActiveSheet(1);

  let set = {}; try { set = load_().settings || {}; } catch (e) { set = shDefaults(); }
  const school = set.name || 'Your School', acc = /^#[0-9a-f]{6}$/i.test(set.accent || '') ? set.accent : '#1f4e79';
  let webApp = ''; try { webApp = ScriptApp.getService().getUrl() || ''; } catch (e) { }
  let photos = ''; try { photos = folder_().getUrl(); } catch (e) { }
  const site = SITE_URL || '';
  const q = s => String(s).replace(/"/g, "'");
  const link = (url, text) => url ? '=HYPERLINK("' + url.replace(/"/g, '') + '","' + q(text) + '")' : text + ' (not set yet)';
  const gid = n => { const x = ss.getSheetByName(n); return x ? '#gid=' + x.getSheetId() : ''; };
  const tabLink = n => gid(n) ? '=HYPERLINK("' + gid(n) + '","' + q(n) + '")' : n;

  /* ---- a small canvas: 7 columns (A, C, E, G are gaps; B, D, F hold content) ---- */
  const W = 7, cells = [], merges = [], heights = {}, borders = [];
  let r = 0;
  const blank = () => ({ v: '', bg: '#ffffff', fc: '#1d2433', fw: 'normal', fs: 11, fi: 'normal', ha: 'left', va: 'top', ff: 'Arial' });
  const row = h => { r++; cells[r] = []; for (let c = 1; c <= W; c++) cells[r][c] = blank(); if (h) heights[r] = h; return r; };
  const put = (rr, c, v, st) => Object.assign(cells[rr][c], st || {}, v != null ? { v: v } : {});
  const span = (rr, c1, c2, v, st) => { for (let c = c1; c <= c2; c++) put(rr, c, c === c1 ? v : null, st); if (c2 > c1) merges.push([rr, c1, c2]); };
  const band = (rr, bg) => { for (let c = 1; c <= W; c++) cells[rr][c].bg = bg; };
  const lines = (t, px, fs) => Math.max(1, String(t).split('\n').reduce((n, p) => n + Math.ceil((p.length * (fs || 11) * 0.55) / px || 1), 0));
  const fitH = (t, px, fs, pad) => Math.round(lines(t, px, fs) * (fs || 11) * 1.45 + (pad == null ? 10 : pad));
  const gap = h => row(h || 14);
  const heading = (t, sub) => {
    gap(18); const rr = row(34); span(rr, 2, 6, t, { fs: 16, fw: 'bold', fc: acc, va: 'bottom' }); borders.push([rr, 2, 6, acc]);
    if (sub) { const s = row(); span(s, 2, 6, sub, { fc: '#5d6678', fs: 10 }); heights[s] = fitH(sub, 900, 10); }
    gap(6);
  };

  /* ---- 1. banner ---- */
  let t = row(18); band(t, acc);
  t = row(46); band(t, acc); span(t, 2, 6, school + '  ·  SchoolHub sheet', { fs: 24, fw: 'bold', fc: '#ffffff', va: 'middle' });
  t = row(); band(t, acc); const lead = 'This sheet is where the school\'s SchoolHub site keeps everything. Most days you never need to open it: do your work on the site. Use this page to find a link, understand a tab, or fix a problem.';
  span(t, 2, 6, lead, { fs: 12, fc: '#ffffff' }); heights[t] = fitH(lead, 900, 12, 16);
  t = row(14); band(t, acc);

  /* ---- 2. link buttons ---- */
  heading('Links');
  const btn = (rr, c, label, url, desc, rr2) => { put(rr, c, url ? link(url, label) : label, { bg: url ? acc : '#eceef2', fc: url ? '#ffffff' : '#5d6678', fw: 'bold', fs: 12, ha: 'center', va: 'middle' }); put(rr2, c, desc, { fc: '#5d6678', fs: 10, ha: 'center' }); };
  let b1 = row(40), d1 = row();
  btn(b1, 2, 'Open the school site', site, 'Where staff and families sign in.', d1);
  btn(b1, 4, 'Setup guide (with pictures)', site ? site + 'setup.html' : '', 'Setting up, updating, copying for a new school.', d1);
  btn(b1, 6, 'Web app link', webApp, 'Goes in config.js on GitHub. Stays the same.', d1);
  gap(8); let b2 = row(40), d2 = row();
  btn(b2, 2, 'Private photos folder', photos, 'Photos from posts. Keep it private.', d2);
  btn(b2, 4, 'Apps Script: Extensions → Apps Script', '', 'The code. Only change it to update SchoolHub.', d2);
  btn(b2, 6, 'Refresh this page: SchoolHub menu', '', 'Rebuilds this page with the newest links.', d2);

  /* ---- 3. map of the sheet ---- */
  heading('Map of this sheet', 'Every tab, grouped by colour (the tabs along the bottom use the same colours and order). Tap a tab name to open it. The coloured tag says whether you can change it by hand.');
  let lg = row(26);
  [['ok', 2], ['mid', 4], ['no', 6]].forEach(([s, c]) => put(lg, c, '●  ' + STATUS_[s][0], { bg: STATUS_[s][2], fc: STATUS_[s][1], fw: 'bold', ha: 'center', va: 'middle' }));
  TAB_GROUPS_.forEach((g, gi) => {
    const items = TAB_INFO_.filter(i => i[1] === gi);
    gap(10); const gr = row(24); span(gr, 2, 6, g[0].toUpperCase(), { fc: g[1], fw: 'bold', fs: 10, va: 'bottom' }); borders.push([gr, 2, 6, g[1]]);
    for (let k = 0; k < items.length; k += 3) {
      const h1 = row(30), h2 = row(), h3 = row(24); let tall = 30;
      items.slice(k, k + 3).forEach((i, j) => {
        const c = 2 + j * 2, st = STATUS_[i[2]], n = tabName_(i[0]);
        const rowText = i[0] === 'settings' ? 'One row = one school setting.' : 'One row = ' + TAB_GUIDE_[i[0]].row + '.';
        put(h1, c, tabLink(n), { bg: g[1], fc: '#ffffff', fw: 'bold', fs: 13, va: 'middle' });
        put(h2, c, rowText, { bg: g[2], fs: 10 });
        put(h3, c, '●  ' + st[0] + '. ' + i[3], { bg: st[2], fc: st[1], fs: 9, fw: 'bold', va: 'middle' });
        tall = Math.max(tall, fitH(rowText, 260, 10, 12));
      });
      heights[h2] = tall; heights[h3] = Math.max(24, ...items.slice(k, k + 3).map(i => fitH('●  ' + STATUS_[i[2]][0] + '. ' + i[3], 260, 9, 8)));
      gap(8);
    }
  });

  /* ---- 4. how the tabs connect ---- */
  heading('How the tabs connect', 'Tabs point to each other with ids (codes). Follow the arrow: a reply\'s pid is the id of a post, and the post\'s uid is the id of the person who wrote it. To find a row, copy the code and use Edit → Find in the tab it points to.');
  const gOf = k => TAB_GROUPS_[(TAB_INFO_.find(i => i[0] === k) || [0, 6])[1]];
  [['comments', 'pid', 'posts'], ['reacts', 'pid', 'posts'], ['posts', 'uid', 'users'], ['posts', 'room', 'rooms'], ['posts', 'grp', 'groups'], ['users', 'rooms', 'rooms'], ['msgs', 'from / to', 'users'], ['letters', 'from / to', 'users'], ['events', 'room', 'rooms'], ['groups', 'members', 'users'], ['bookings', 'sid', 'spaces'], ['bookings', 'uid', 'users']].forEach(([a, col, z]) => {
    const rr = row(28), ga = gOf(a), gz = gOf(z);
    put(rr, 2, tabLink(tabName_(a)), { bg: ga[1], fc: '#ffffff', fw: 'bold', ha: 'center', va: 'middle' });
    put(rr, 4, '———  ' + col + '  ———▶', { fc: '#5d6678', ha: 'center', va: 'middle', ff: 'Roboto Mono', fs: 10 });
    put(rr, 6, tabLink(tabName_(z)), { bg: gz[1], fc: '#ffffff', fw: 'bold', ha: 'center', va: 'middle' });
    gap(4);
  });
  const tn = row(); span(tn, 2, 6, 'Lists, like a person\'s classrooms, are saved as text in square brackets: ["id1","id2"].   A long number like 1765569600000 is a date and time. To read it, type =EPOCHTODATE(cell/1000) in an empty cell to the far right.', { fc: '#5d6678', fs: 10, bg: '#f6f4ef' }); heights[tn] = 40;

  /* ---- 5. do it on the site ---- */
  heading('Do these on the site, not in this sheet');
  [['Add, remove or change a person', 'Admin → People'], ['Someone forgot their PIN or is locked out', 'Admin → People → New PIN'], ['Approve join requests and posts', 'Admin → Approvals'], ['Add or rename classrooms', 'Admin → Classrooms'], ['School name, colours, logo, contact', 'Admin → Look and contact'], ['Turn features on or off', 'Admin → Features'], ['Rename roles or change what they can do', 'Admin → Roles'], ['Announcements and calendar events', 'Admin → Announcements, and Calendar'], ['Tools and their links', 'Tools → Edit tools'], ['Rooms people can book', 'Admin → Spaces'], ['Welcome, first steps, links and FAQ', 'Start here (tap any text)'], ['Change how a page looks', 'Edit page (top of the site)']
  ].forEach(([a, z]) => { const rr = row(26); put(rr, 2, a, { va: 'middle' }); put(rr, 4, '▶', { fc: acc, ha: 'center', va: 'middle', fw: 'bold' }); put(rr, 6, z, { bg: '#eef3f8', fc: acc, fw: 'bold', va: 'middle' }); merges.push([rr, 4, 4]); gap(3); });

  /* ---- 6. tab by tab ---- */
  heading('Tab by tab: what every column means', 'Hover over any column title in a tab to see the same explanation. Red rows (and red column titles in the tabs) must never be changed.');
  TAB_INFO_.filter(i => TAB_GUIDE_[i[0]]).forEach(i => {
    const gd = TAB_GUIDE_[i[0]], g = TAB_GROUPS_[i[1]], st = STATUS_[i[2]];
    gap(12);
    const hr = row(32); put(hr, 2, tabLink(tabName_(i[0])), { bg: g[1], fc: '#ffffff', fw: 'bold', fs: 14, va: 'middle' });
    span(hr, 4, 6, 'One row = ' + gd.row + '.', { bg: g[1], fc: '#ffffff', fi: 'italic', va: 'middle' }); for (let c = 3; c <= 3; c++) cells[hr][c].bg = g[1];
    const sr = row(22); span(sr, 2, 6, '●  ' + st[0] + '. ' + i[3], { bg: st[2], fc: st[1], fw: 'bold', fs: 10, va: 'middle' });
    const th = row(22); [[2, 'Column'], [4, 'What it means'], [6, 'Example']].forEach(([c, v]) => put(th, c, v, { bg: g[2], fw: 'bold', fs: 10, va: 'middle' })); cells[th][3].bg = cells[th][5].bg = g[2];
    Object.keys(gd.cols).forEach((c, n) => {
      const v = gd.cols[c], never = v[1] === 'never change', zebra = n % 2 ? '#f7f8fa' : '#ffffff';
      const text = v[0].replace(' ' + TIME_NOTE, ' (a time number: see How the tabs connect).');
      const rr = row(); for (let k = 2; k <= 6; k++) cells[rr][k].bg = never ? '#fdf1ef' : zebra;
      put(rr, 2, c, { ff: 'Roboto Mono', fs: 10, fw: 'bold', fc: never ? '#b3392f' : g[1] });
      put(rr, 4, text, { fs: 10 });
      put(rr, 6, never ? 'Do not change' : v[1], { fs: 10, fc: never ? '#b3392f' : '#5d6678', fw: never ? 'bold' : 'normal' });
      heights[rr] = Math.max(22, fitH(text, 300, 10, 8), fitH(v[1] || '', 300, 10, 8));
    });
  });
  gap(12);
  const shr = row(32); put(shr, 2, tabLink('Settings'), { bg: TAB_GROUPS_[6][1], fc: '#ffffff', fw: 'bold', fs: 14, va: 'middle' }); span(shr, 4, 6, 'One row = one school setting (key, then value).', { bg: TAB_GROUPS_[6][1], fc: '#ffffff', fi: 'italic', va: 'middle' }); cells[shr][3].bg = TAB_GROUPS_[6][1];
  const ssr = row(22); span(ssr, 2, 6, '●  ' + STATUS_.no[0] + '. Change these in Admin on the site.', { bg: STATUS_.no[2], fc: STATUS_.no[1], fw: 'bold', fs: 10, va: 'middle' });
  SETTINGS_GUIDE_.forEach((s, n) => { const rr = row(); for (let k = 2; k <= 6; k++) cells[rr][k].bg = n % 2 ? '#f7f8fa' : '#ffffff'; put(rr, 2, s[0], { ff: 'Roboto Mono', fs: 10, fw: 'bold', fc: TAB_GROUPS_[6][1] }); span(rr, 4, 6, s[1], { fs: 10 }); heights[rr] = Math.max(22, fitH(s[0], 260, 10, 8), fitH(s[1], 620, 10, 8)); });

  /* ---- 7. good to know + fixes ---- */
  const cardList = (title, list, tint, fc) => {
    heading(title);
    list.forEach(([a, z]) => { const rr = row(); put(rr, 2, a, { bg: tint, fc: fc, fw: 'bold', va: 'middle' }); span(rr, 4, 6, z, { bg: '#fafafa', va: 'middle' }); cells[rr][3].bg = tint; heights[rr] = Math.max(34, fitH(a, 250, 11, 12), fitH(z, 620, 11, 12)); gap(4); });
  };
  cardList('Good to know', [
    ['Do not rename or delete tabs, or change the column titles (row 2).', 'The site finds everything by those names. Row 1 of each tab is its instruction banner. Moving tabs around is fine, and so is adding your own columns at the far right; the site leaves them alone.'],
    ['Do not share this sheet with staff or families.', 'Anyone with the sheet can see every email, message and post. People use the site, which only shows what they are allowed to see.'],
    ['Undo a mistake', 'File → Version history → See version history. Pick a time before the mistake, then Restore this version.'],
    ['Make a backup', 'File → Make a copy. Keep it in the school\'s own Google account: it holds private information.'],
    ['Copy SchoolHub for another school', 'Start a brand new sheet (see the setup guide). Never reuse this one: every school keeps its own people and posts.']
  ], '#fff1db', '#7a4700');
  cardList('If something goes wrong', [
    ['The site says "The school sheet is not answering."', 'Apps Script → Deploy → Manage deployments. Check: Web app, Execute as Me, Who has access Anyone. Check the link in config.js matches the Web app link button above.'],
    ['I pasted new code but the site did not change.', 'Deploy → Manage deployments → pencil → Version: New version → Deploy. Saving the code alone does not update the site.'],
    ['Google asks for permission again.', 'Normal after new code. Run any function once (for example startHere), tap Review permissions, pick the school account and Allow.'],
    ['Someone sees "Too many tries."', 'Five wrong PINs locks the account for 15 minutes. Wait, or give a New PIN from Admin → People.'],
    ['A post or person disappeared.', 'Removing a person on the site also removes what they posted. File → Version history lets you look back.'],
    ['A date shows the wrong day or as a number.', 'Change it on the site. If typed here: 2026-01-15 for dates, 13:30 for times.']
  ], '#fbe4e1', '#8f2a22');
  gap(16); const ft = row(20); span(ft, 2, 6, 'SchoolHub ' + (typeof SH_VERSION !== 'undefined' ? 'v' + SH_VERSION : '') + '  ·  Start Here refreshed ' + Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'MMM d, yyyy h:mm a'), { fs: 9, fc: '#5d6678' });
  gap(20);

  /* ---- write it all at once ---- */
  const N = r;
  if (sh.getMaxRows() < N) sh.insertRowsAfter(sh.getMaxRows(), N - sh.getMaxRows());
  if (sh.getMaxColumns() < W) sh.insertColumnsAfter(sh.getMaxColumns(), W - sh.getMaxColumns());
  if (sh.getMaxRows() > N) sh.deleteRows(N + 1, sh.getMaxRows() - N);
  if (sh.getMaxColumns() > W) sh.deleteColumns(W + 1, sh.getMaxColumns() - W);
  const grid = k => { const out = []; for (let i = 1; i <= N; i++) { const a = []; for (let c = 1; c <= W; c++) a.push(cells[i][c][k]); out.push(a); } return out; };
  const all = sh.getRange(1, 1, N, W);
  all.setValues(grid('v')).setBackgrounds(grid('bg')).setFontColors(grid('fc')).setFontWeights(grid('fw')).setFontSizes(grid('fs'))
    .setFontStyles(grid('fi')).setHorizontalAlignments(grid('ha')).setVerticalAlignments(grid('va')).setFontFamilies(grid('ff')).setWrap(true);
  merges.forEach(m => { if (m[2] > m[1]) sh.getRange(m[0], m[1], 1, m[2] - m[1] + 1).merge(); });
  borders.forEach(b => sh.getRange(b[0], b[1], 1, b[2] - b[1] + 1).setBorder(null, null, true, null, null, null, b[3], SpreadsheetApp.BorderStyle.SOLID_MEDIUM));
  [18, 260, 18, 300, 18, 300, 18].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  for (let i = 1; i <= N; i++) sh.setRowHeight(i, heights[i] || 24);
  sh.setHiddenGridlines(true);
  sh.setTabColor(acc);
  try { sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(p => p.remove()); sh.protect().setWarningOnly(true).setDescription('Start Here is a guide. Refresh it from the SchoolHub menu.'); } catch (e) { }
  addBanners_();
  noteHeaders_();
  SpreadsheetApp.flush();
  return 'Start Here is ready.';
}

/* Starter tool network. Links to Caitlin's public GitHub sites; Apps Script tools start blank
   so each school connects its own copy (Admin → Tools). */
function starterTools_() {
  const g = 'https://cap136.github.io/';
  const T = [
    ['Teacher Dash', g + 'teacher_dash/', 'Classroom', 'Classroom control panel', ['admin', 'lead', 'teacher']],
    ['Visuals Studio', g + 'VisualsStudio/', 'Classroom', 'Visual timers, routines and choice boards', ['admin', 'lead', 'teacher', 'staff']],
    ['Lesson Planner', g + 'LessonPlanner/', 'Classroom', 'Lesson plan library and planner', ['admin', 'lead', 'teacher']],
    ['made4u', g + 'made4u/', 'Classroom', 'Adapted worksheets by skill level', ['admin', 'lead', 'teacher']],
    ['Social Story Builder', g + 'SocialStoryBuilder/', 'Classroom', 'Build social stories with visuals', ['admin', 'lead', 'teacher', 'staff']],
    ['aac4me', g + 'aac4me/', 'Classroom', 'AAC talk boards', ['admin', 'lead', 'teacher', 'staff', 'family']],
    ['Behavior Hub', '', 'Behavior & Data', 'Behavior plans and data (connect your copy)', ['admin', 'lead']],
    ['MSWOR Preference Assessment', '', 'Behavior & Data', 'Preference assessment app (connect your copy)', ['admin', 'lead']],
    ['RBT Supervision Tracker', '', 'Behavior & Data', 'Supervision logging (connect your copy)', ['admin', 'lead']],
    ['IEP Caseload Tracker', '', 'Behavior & Data', 'Provider caseloads (connect your copy)', ['admin', 'lead']],
    ['PATHS Extended', g + 'paths-extended/', 'SEL & Training', 'PATHS games and activities', ['admin', 'lead', 'teacher', 'staff']],
    ['Behavior Lessons', g + 'behavior-lessons/', 'SEL & Training', 'Behavior lessons', ['admin', 'lead', 'teacher', 'staff']],
    ['Staff Training', g + 'staff-training/', 'SEL & Training', 'Staff training lessons', ['admin', 'lead', 'teacher', 'staff']],
    ['Brain Games', g + 'brain-games/', 'SEL & Training', 'Regulated brain games', ['admin', 'lead', 'teacher', 'staff', 'family']],
    ['Behavior Sim', g + 'behavior-sim/', 'SEL & Training', 'Practice behavior scenarios', ['admin', 'lead', 'teacher', 'staff']],
    ['Site Scheduling', '', 'Operations', 'Staff schedules (connect your copy)', ['admin', 'lead']],
    ['Break Spaces', '', 'Operations', 'Break room check-in (connect your copy)', ['admin', 'lead', 'teacher', 'staff']],
    ['Timeline Builder', g + 'TimelineBuilder/', 'Operations', 'School year timeline', ['admin', 'lead', 'teacher']],
    ['Activity Recipes', g + 'ActivityRecipes/', 'Families', 'Visual recipes for crafts and activities', ['admin', 'lead', 'teacher', 'staff', 'family', 'public']]
  ];
  return T.map((t, i) => ({ id: Utilities.getUuid(), name: t[0], url: t[1], cat: t[2], desc: t[3], roles: t[4], ord: i, hidden: false, signin: !t[1] }));
}
