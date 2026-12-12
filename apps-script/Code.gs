/**
 * SchoolHub — Apps Script backend (v1.4, 2026-12-12)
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
  startHere();
}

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

function startHere() {
  const ss = book_(), NAME = 'Start Here';
  let sh = ss.getSheetByName(NAME);
  if (!sh) sh = ss.insertSheet(NAME, 0); else { sh.clear(); sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart(); }
  ss.setActiveSheet(sh); ss.moveActiveSheet(1);

  let set = {}; try { set = load_().settings || {}; } catch (e) { set = shDefaults(); }
  const school = set.name || 'Your School', acc = /^#[0-9a-f]{6}$/i.test(set.accent || '') ? set.accent : '#1f4e79';
  const soft = '#f6f4ef', line = '#e2ddd2', ok = '#e7f4ee', no = '#fbe9e7', mid = '#fff3e0';
  let webApp = ''; try { webApp = ScriptApp.getService().getUrl() || ''; } catch (e) { }
  let photos = ''; try { photos = folder_().getUrl(); } catch (e) { }
  const site = SITE_URL || '';
  const link = (url, text) => url ? '=HYPERLINK("' + url.replace(/"/g, '') + '","' + String(text).replace(/"/g, "'") + '")' : 'Not set yet';

  const rows = [], fmt = [];   // fmt: [row, kind]
  const add = (cells, kind) => { while (cells.length < 3) cells.push(''); rows.push(cells); if (kind) fmt.push([rows.length, kind]); };

  add([school + ' – SchoolHub sheet'], 'title');
  add(['This sheet is where the school\'s SchoolHub site keeps everything: people, classrooms, posts, messages, the calendar and settings. Most of the time you never need to open it. Do your work on the site, and use this page when you need a link, want to check something, or something goes wrong.'], 'lead');
  add([''], 'gap');

  add(['Links'], 'h');
  add(['The school site', link(site, site || 'site'), 'Where staff and families sign in. Admins change almost everything from Admin on the site.']);
  add(['Step-by-step setup (with pictures)', link(site ? site + 'setup.html' : '', 'setup guide'), 'Making the site, connecting this sheet, and copying SchoolHub for another school.']);
  add(['This sheet\'s web app link', link(webApp, webApp ? 'web app link' : ''), 'The link that goes in config.js on GitHub (api: \'...\'). It stays the same when you deploy a new version.']);
  add(['Private photos folder', link(photos, 'SchoolHub Photos'), 'Photos from posts. Keep this folder private. The site only shows them to people allowed to see the post.']);
  add(['Apps Script (the code)', 'Extensions → Apps Script', 'Code.gs and Core.gs live there. Only change them when you are updating SchoolHub.']);
  add([''], 'gap');

  add(['Do these on the site, not in this sheet'], 'h');
  add(['To do this…', 'Go here on the site', 'Why'], 'th');
  [['Add, remove or change a person', 'Admin → People', 'The site makes their one-time PIN and keeps their classrooms right.'],
   ['Someone forgot their PIN or is locked out', 'Admin → People → New PIN', 'PINs are scrambled in this sheet, so they cannot be read or typed here.'],
   ['Approve join requests and posts', 'Admin → Approvals (or the dash)', ''],
   ['Add or rename classrooms', 'Admin → Classrooms', ''],
   ['School name, colours, logo, contact', 'Admin → Look and contact (or tap the text)', ''],
   ['Turn features on or off', 'Admin → Features', ''],
   ['Rename roles, change what each role can do', 'Admin → Roles', ''],
   ['Announcements and calendar events', 'Admin → Announcements, and Calendar', ''],
   ['Tools and their links', 'Tools → Edit tools', ''],
   ['Rooms people can book', 'Admin → Spaces', ''],
   ['Welcome, first steps, links and FAQ for new people', 'Start here (tap any text)', ''],
   ['Change how a page looks', 'Edit page (top of the site)', '']
  ].forEach(r => add(r, 'tr'));
  add([''], 'gap');

  add(['What each tab holds'], 'h');
  add(['Tab', 'What is in it', 'Change it by hand?'], 'th');
  const T = [
    ['Start Here', 'This page. SchoolHub → Refresh Start Here page rebuilds it with the newest links.', 'Yes. It is only a guide.', 'ok'],
    ['Settings', 'School name, colours, features, roles, the dash layout and the Start here page, saved as code-like text.', 'No. Use Admin on the site. One missing bracket can stop the site loading.', 'no'],
    ['People', 'Every staff and family account, their role, classrooms and child. PINs are scrambled.', 'Only to fix a typo in a name or email. Never change id, pin, salt or token.', 'mid'],
    ['Classrooms', 'Classroom names, grades and colours.', 'Names and grades are fine. Do not change id.', 'mid'],
    ['Posts, Replies, Reactions', 'The staff feed, family feed and group posts, with replies and reactions.', 'No. Remove or edit posts on the site.', 'no'],
    ['Letters, Messages', 'Staff letters and shout-outs, and family messages.', 'No. These are private conversations; read only.', 'no'],
    ['Calendar, Announcements', 'Events and announcements and who sees them.', 'Better on the site. If you must: dates as 2026-01-15, times as 13:30.', 'mid'],
    ['Tools', 'The tool network: names, links, groups and which roles see each.', 'Better on the site (Tools → Edit tools).', 'mid'],
    ['Groups', 'Collab groups and their members.', 'No. Use Groups on the site.', 'no'],
    ['Spaces, Bookings', 'Rooms people can book, and the bookings and requests.', 'No. Use Spaces on the site.', 'no'],
    ['Page Edits, Page Pictures', 'Changes made with Edit page.', 'No. Use Edit page on the site.', 'no']
  ];
  T.forEach(r => add(r.slice(0, 3), 'tab-' + r[3]));
  add([''], 'gap');

  add(['Good to know'], 'h');
  [['Do not rename, reorder or delete the tabs or the top row of any tab.', 'The site finds everything by those names. You can add your own columns at the far right; the site leaves them alone.'],
   ['Do not share this sheet with staff or families.', 'Anyone with this sheet can see every email, message and post. People use the site, which only shows them what they are allowed to see.'],
   ['Undo a mistake', 'File → Version history → See version history. Pick a time before the mistake and Restore this version.'],
   ['Make a backup', 'File → Make a copy. Keep it in the school\'s own Google account; it holds private information.'],
   ['Copy SchoolHub for another school', 'Start a brand new sheet for that school (see the setup guide). Never reuse this one: every school keeps its own people and posts.']
  ].forEach(r => add([r[0], r[1]], 'note'));
  add([''], 'gap');

  add(['If something goes wrong'], 'h');
  add(['What you see', 'What to do', ''], 'th');
  [['The site says "The school sheet is not answering."', 'In Apps Script: Deploy → Manage deployments. Check it is a Web app, Execute as Me, Who has access Anyone. Check the link in config.js matches the web app link above.'],
   ['I pasted new code but the site did not change.', 'Deploy → Manage deployments → pencil → Version: New version → Deploy. Saving the code alone does not update the site.'],
   ['Google asks for permission again.', 'Normal after new code. Run any function once (for example startHere), tap Review permissions, pick the school account and Allow.'],
   ['Someone sees "Too many tries."', 'Five wrong PINs locks the account for 15 minutes. Wait, or give them a New PIN from Admin → People.'],
   ['A post or person disappeared.', 'Removing a person on the site also removes what they posted. Use File → Version history to look back if it was a mistake.'],
   ['A date shows the wrong day or as a number.', 'Change it on the site. If typed here, use 2026-01-15 for dates and 13:30 for times.']
  ].forEach(r => add([r[0], r[1]], 'note'));
  add([''], 'gap');
  add(['SchoolHub ' + (typeof SH_VERSION !== 'undefined' ? 'v' + SH_VERSION : '') + ' · Start Here refreshed ' + Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'MMM d, yyyy h:mm a')], 'foot');

  if (sh.getMaxRows() < rows.length + 2) sh.insertRowsAfter(sh.getMaxRows(), rows.length + 2 - sh.getMaxRows());
  if (sh.getMaxColumns() < 3) sh.insertColumnsAfter(sh.getMaxColumns(), 3 - sh.getMaxColumns());
  sh.getRange(1, 1, rows.length, 3).setValues(rows);
  sh.setColumnWidth(1, 300); sh.setColumnWidth(2, 360); sh.setColumnWidth(3, 460);
  const extraC = sh.getMaxColumns() - 3; if (extraC > 0) sh.deleteColumns(4, extraC);
  const extraR = sh.getMaxRows() - rows.length - 2; if (extraR > 0) sh.deleteRows(rows.length + 3, extraR);
  sh.setHiddenGridlines(true);
  const all = sh.getRange(1, 1, rows.length, 3);
  all.setFontFamily('Arial').setFontSize(11).setVerticalAlignment('top').setWrap(true).setFontColor('#1d2433');
  fmt.forEach(([r, k]) => {
    const row = sh.getRange(r, 1, 1, 3);
    if (k === 'title') { row.merge().setFontSize(22).setFontWeight('bold').setBackground(acc).setFontColor('#ffffff'); sh.setRowHeight(r, 52); row.setVerticalAlignment('middle'); }
    else if (k === 'lead') { row.merge().setFontSize(12).setBackground(soft); sh.setRowHeight(r, 54); }
    else if (k === 'gap') { sh.setRowHeight(r, 12); }
    else if (k === 'h') { row.merge().setFontSize(15).setFontWeight('bold').setFontColor(acc); sh.setRowHeight(r, 34); row.setVerticalAlignment('bottom').setBorder(null, null, true, null, null, null, acc, SpreadsheetApp.BorderStyle.SOLID_MEDIUM); }
    else if (k === 'th') { row.setFontWeight('bold').setBackground(soft); }
    else if (k === 'foot') { row.merge().setFontSize(9).setFontColor('#5d6678'); }
    else if (k === 'note') { sh.getRange(r, 1).setFontWeight('bold'); sh.getRange(r, 2, 1, 2).merge(); row.setBorder(null, null, true, null, null, null, line, SpreadsheetApp.BorderStyle.SOLID); }
    else if (k === 'tr') { sh.getRange(r, 2).setFontWeight('bold'); row.setBorder(null, null, true, null, null, null, line, SpreadsheetApp.BorderStyle.SOLID); }
    else if (k.indexOf('tab-') === 0) { sh.getRange(r, 1).setFontWeight('bold'); sh.getRange(r, 3).setBackground({ ok: ok, no: no, mid: mid }[k.slice(4)]); row.setBorder(null, null, true, null, null, null, line, SpreadsheetApp.BorderStyle.SOLID); }
  });
  // link rows: bold name, coloured link
  rows.forEach((r, i) => { if (String(r[1]).indexOf('=HYPERLINK') === 0) { sh.getRange(i + 1, 1).setFontWeight('bold'); sh.getRange(i + 1, 2).setFontColor(acc).setFontWeight('bold'); } });
  sh.setTabColor(acc);
  sh.setFrozenRows(0);
  try { sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(p => p.remove()); sh.protect().setWarningOnly(true).setDescription('Start Here is a guide. Refresh it from the SchoolHub menu.'); } catch (e) { }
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
