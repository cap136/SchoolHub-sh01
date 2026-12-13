> **This is SchoolHub copy SH01.** It started from https://github.com/cap136/SchoolHub on 2026-12-12 and is tracked in the SchoolHub Copies sheet. The site is https://cap136.github.io/SchoolHub-sh01/ . Until a school's sheet is connected (setup.html, Parts 2–3), it shows the sample school.

# SchoolHub

A copyable website for a small private school: a public school page, sign-in for every staff member and family, a dash for each person, a staff feed and a school-to-family feed (in the style of Girls Hub), staff letters and shout-outs, collab groups, family messages, a calendar, and a tool network that links the school's tools.

Each school gets its own copy of the site and its **own Google Sheet**, so schools never share people or posts.

- **Site:** `index.html` (GitHub Pages)
- **School's data:** a Google Sheet with the Apps Script in `apps-script/Code.gs` plus `core.js` pasted in as `Core.gs`
- **Sample school:** with no `api` link in `config.js`, the site shows a sample school (Maple Grove Academy). The bar at the top lets you preview it as each role. Sample data lives only in that browser.

## Files

| File | What it does |
|---|---|
| `index.html` | The page shell |
| `app.js`, `app.css` | Every screen and the styles |
| `core.js` | The rules for who can see and do what. The same file runs on the site (sample mode) and in Apps Script (as Core.gs) |
| `demo.js` | The sample school |
| `config.js` | This copy's Apps Script link |
| `apps-script/Code.gs` | The Google Sheet side: saving, private photos, `setup()` |

## Roles

Admin, Classroom Lead, Teacher, Support Staff and Family. Admins rename roles and tick what each can do in **Admin → Roles** (post to staff, post to families, approve, add people, set up classrooms, calendar, announcements, edit tools, school settings).

- Staff see the staff feed, family feed, letters, their groups, messages with families in their classrooms, and the staff tools.
- Families see whole-school posts and posts for their own child's classroom, can react and reply, message their classroom team, and see the staff who work with their child. They never see other families' details.
- Not signed in: the public page only (about, public announcements, public events, contact, public tools).

## Start here (the landing page)

New staff and families land on **Start here** after they sign in. It has:

- **A welcome** (one for staff, one for families), their role, classrooms and child.
- **Your first steps** with a progress bar. Most tick themselves (picked a PIN, filled in My Page, starred tools, said hello, met the team, looked at the calendar); the rest people tick. Admins can add the school's own steps, each with an optional link.
- **Where to find things:** every tab they have, with what it is for.
- **Important links** the school adds (handbook, lunch menu, forms, supply list).
- **Questions people ask:** a searchable FAQ that starts with answers about PINs, posting, the dash, spaces, tools and family privacy.
- **Your classroom team / your child's team**, **who to ask** (office and leaders) and **your account** (change PIN).

When someone taps **I'm all set**, they land on their dash from then on and the page moves to **Help** at the end of the tabs. The dash shows a **Getting started** card until then.

Admins edit it right on the page: tap any text, drag the dots, tap x to remove, pick Everyone / Staff / Families for each item, and switch between the **Staff version** and **Family version** or **Preview**. It saves to the Settings tab (`start`). Turn it off in Admin → Features. Each person only receives the items meant for them.

## Start Here tab in the Google Sheet

The school's sheet has its own **Start Here** tab (first tab) for anyone who opens the sheet: links to the site, the setup guide, the web app link and the private photos folder; which jobs to do on the site instead of the sheet; what every tab holds and whether it is safe to change by hand; good-to-know rules (do not rename tabs, do not share the sheet, version history, backups); and fixes for common problems.

Every data tab also has an **instruction banner in row 1** (what one row is, whether it is safe to change, where the full guide is); the column titles are in row 2. The code finds the title row by itself, so older sheets without banners keep working.

`setup()` makes it. To rebuild it with the newest links, use the **SchoolHub** menu in the sheet → **Refresh Start Here page** (or run `startHere()`). Put the school's site link in `SITE_URL` at the top of Code.gs so the links fill in.

## Spaces (room booking, from Spacebook)

The **Spaces** tab is Caitlin's Spacebook built into SchoolHub. Staff see every shared space for the week (Mon–Fri time grid, filter by space), tap a booking for details, or tap an empty time to ask for a space. Bookings can be one time, more than one day in a row, every school day, every week or every other week, with a group, description and spots open.

- The request form checks for clashes and the booking rules while it is filled in. Requests show on the grid as waiting (striped) so nobody asks for the same time.
- Approvers (Admin and Classroom Lead by default, Admin → Roles → "Approve space requests and set up spaces") approve or say no with an optional note, from Spaces, the dash or Admin → Approvals. Their own bookings are approved right away, and they can book over a clash on purpose.
- **Admin → Spaces:** add, rename, colour and reorder spaces; set the rules (furthest ahead, most days in a row, school day start and end); add special days (days off, early dismissals) that are highlighted on the grid.
- Data: the Spaces and Bookings tabs in the school's sheet. Families never see Spaces.

## Edit page (page editor)

The same page editor as the Staff Training site. People whose role can **Edit how pages look** (Admin by default; Admin → Roles) see an **Edit page** button in the header.

- Tap anything to pick it; tap again to type new words. Drag to move; drop a card on another card to swap. Corner dots resize, the handle turns it.
- Small toolbar over the picked thing; a floating edit box (drag it, shrink it) for colors, sizes and fonts.
- Add text, shapes and picture frames (slide, zoom and crop the picture inside). Undo / Redo. Tap off to save; there is no Save button.
- Each tab (Dash, Staff Feed, School Page, ...) has its own edits, and the school name bar edits show on every tab. Everyone who opens that tab sees the edits; the public school page shows School Page edits to visitors.
- Edits save to the school's sheet (Page Edits tab), so phone and computer match. Pictures added with Edit page go to a "SchoolHub Page Pictures" Drive folder that anyone with the link can open (they decorate public pages), so keep student photos in posts, which stay private.
- Posts, tools, letters, events, people and dash cards have fixed names, so an edit stays with the same thing when new posts arrive.
- In sample mode (no sheet connected) edits save on this device only. More → Save a backup copy / Load a backup copy moves them.
- Updating an older school: paste the new Code.gs and Core.gs and deploy a new version; the Page Edits and Page Pictures tabs are added by themselves.

## Features each school picks

In **Admin → Features**: public page, staff feed, family feed, letters and shout-outs, staff pages, collab groups, family messages, tool network, calendar, announcements, staff directory, spaces. Also: approve family posts first, approve staff posts first, family replies, reaction words, tool groups, a school code for join requests, and emoji on tabs (off by default).

## Signing in

- People tap **Ask for an account** (or an admin adds them in People). An approver picks their role and classroom.
- The site shows a **one-time PIN** to send them (copy or open in email). They sign in with their email and that PIN, then pick their own PIN.
- PINs are stored scrambled (salted SHA-256). Five wrong tries locks the account for 15 minutes. Sign-ins last 30 days.
- Removing someone removes everything they posted, replied, wrote or sent.

## Editing in place

- Admins tap the school name, tagline, about text and contact details anywhere to change them. Tapping away saves.
- Everyone drags the dots on their dash cards to reorder, taps the small x to hide a card, and adds hidden cards back from the bottom. Their sticky note saves as they type. All of this saves to the sheet, so phone and computer match.
- Tools: star a tool to keep it on your dash. Tool editors tap **Edit tools** to rename, drag, hide, set the link and choose which roles see each tool.
- Staff tap the text on **My Page** to write it, and pick a page colour.

## Setting up a school

**Step-by-step with pictures:** open `setup.html` on the site (for the main copy: https://cap136.github.io/SchoolHub/setup.html). It walks through making the school's copy of the site, the school's Google Sheet, and connecting the two, one step at a time.


1. Make a Google Sheet in the school's own Google account. Extensions → Apps Script.
2. Paste `apps-script/Code.gs` as Code.gs. Add a script file named **Core** and paste `core.js` into it. Put the admin's email in `ADMIN_EMAIL`.
3. Run `setup()` once and approve the permissions. The admin's one-time PIN shows in the Execution log.
4. Deploy → New deployment → Web app. Execute as **Me**, access **Anyone**. Copy the link.
5. Paste the link into `config.js` after `api:`.
6. Sign in, pick a PIN, and follow **Getting started** on Admin → Overview.

## Copying for another school

Use this repo as a template (or fork it), turn on GitHub Pages, and follow **Setting up a school** with a new sheet. The copy starts blank. **Admin → Copy for another school** shows the same steps on the site, and can download a school's settings, classrooms and tool list (no people or posts) as a record.

## Updating the Apps Script

Paste the new `Code.gs` and `core.js` (as Core.gs), then Deploy → Manage deployments → edit (pencil) → Version: New version → Deploy. The link stays the same and new columns are added by themselves.

## Starter tool network

Teacher Dash, Visuals Studio, Lesson Planner, made4u, Social Story Builder, aac4me, PATHS Extended, Behavior Lessons, Staff Training, Brain Games, Behavior Sim, Timeline Builder and Activity Recipes link to the public sites. Behavior Hub, MSWOR, RBT Supervision Tracker, IEP Caseload Tracker, Site Scheduling and Break Spaces hold student or staff data, so they start without a link: each school connects its own copy in Tools → Edit tools.
