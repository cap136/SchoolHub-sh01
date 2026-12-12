/**
 * SchoolHub — Apps Script backend (v1.3, 2026-12-12)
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
function sheet_(t) {
  const ss = book_(), name = TAB_NAMES[t];
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); }
  const cols = SH_COLS[t];
  const head = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0] : [];
  const missing = cols.filter(c => head.indexOf(c) < 0);
  if (missing.length) { sh.getRange(1, head.length + 1, 1, missing.length).setValues([missing]); sh.setFrozenRows(1); sh.getRange(1, 1, 1, head.length + missing.length).setFontWeight('bold'); }
  return sh;
}

function load_() {
  const db = { _dirty: {} };
  SH_TABLES.forEach(t => {
    const sh = sheet_(t), last = sh.getLastRow(), lc = sh.getLastColumn();
    const head = sh.getRange(1, 1, 1, lc).getValues()[0];
    const rows = last > 1 ? sh.getRange(2, 1, last - 1, lc).getValues() : [];
    const js = SH_JSON[t] || [];
    db[t] = rows.filter(r => r[head.indexOf('id')] !== '').map(r => {
      const o = {};
      head.forEach((h, i) => { let v = r[i]; if (v instanceof Date) v = dateText_(v, h); if (js.indexOf(h) > -1) { try { v = v ? JSON.parse(v) : (h === 'rooms' || h === 'roles' || h === 'members' ? [] : {}); } catch (e) { v = {}; } } o[h] = v; });
      return o;
    });
  });
  const ss = book_(); let st = ss.getSheetByName('Settings');
  const def = shDefaults();
  if (!st) { st = ss.insertSheet('Settings'); st.getRange(1, 1, 1, 2).setValues([['key', 'value']]).setFontWeight('bold'); }
  const vals = st.getLastRow() > 1 ? st.getRange(2, 1, st.getLastRow() - 1, 2).getValues() : [];
  const s = def;
  vals.forEach(r => { if (!r[0]) return; let v = r[1]; try { v = JSON.parse(v); } catch (e) { } s[r[0]] = (typeof def[r[0]] === 'object' && !Array.isArray(def[r[0]]) && v && typeof v === 'object') ? Object.assign({}, def[r[0]], v) : v; });
  db.settings = s;
  return db;
}

function save_(db) {
  Object.keys(db._dirty || {}).forEach(t => {
    if (t === 'settings') {
      const st = book_().getSheetByName('Settings');
      const rows = Object.keys(db.settings).map(k => [k, JSON.stringify(db.settings[k])]);
      st.getRange(2, 1, Math.max(st.getLastRow() - 1, 1), 2).clearContent();
      if (rows.length) st.getRange(2, 1, rows.length, 2).setValues(rows);
      return;
    }
    const sh = sheet_(t), lc = sh.getLastColumn(), head = sh.getRange(1, 1, 1, lc).getValues()[0], js = SH_JSON[t] || [];
    const rows = db[t].map(o => head.map(h => { const v = o[h]; if (js.indexOf(h) > -1) return JSON.stringify(v == null ? '' : v); return v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : v); }));
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, lc).clearContent();
    (SH_TEXT[t] || []).forEach(h => { const c = head.indexOf(h); if (c > -1) sh.getRange(2, c + 1, Math.max(rows.length, 1) + 50, 1).setNumberFormat('@'); });
    if (rows.length) sh.getRange(2, 1, rows.length, lc).setValues(rows);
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
