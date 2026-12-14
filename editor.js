/* SchoolHub page editor (Dec 2026). Ported from the Staff Training page editor.
   SchoolHub changes: shows only for people whose role can "Edit how pages look" (Admin, Roles);
   edits and pictures save to the school's own sheet (Page Edits and Page Pictures tabs) through
   the SchoolHub sign-in, so there is no separate Editor PIN. In sample mode they save on this device.
   Each copy (SchoolHub, SchoolHub-sh01, ...) keeps its own edits. Posts, tools, letters, events,
   people and dash cards have fixed names, so edits stay with them as new things are added.

   Original notes:
/* Staff Training page editor  (v1, Dec 2026)
   Turn on with "Edit page" in the top bar. Works on every page of the site.
   - Tap anything to pick it. Tap again to type new words (or adjust a picture).
   - Drag a picked thing to move it. Drop a card on another card to swap the order.
   - Corner dots resize, the handle underneath turns it (snaps straight).
   - Small toolbar over the picked thing; floating edit box (drag it, shrink it) for colors and sizes.
   - Add picture frames (slide, zoom and crop the picture inside the frame), text and shapes.
   - Undo / Redo. Nothing to save: every change saves as you go, on this device.
   - "Save a copy" / "Load a copy" moves your edits to another device.
   Edits are stored per page (the part of the address after #).
   v2: edits and pictures save to the "Staff Training – Page Edits" Google Sheet (through its
   Apps Script web app, API below), so every phone and computer matches. Saving needs the
   Editor PIN from the sheet's Settings tab (typed once per device); anyone can view. */
(function(){
"use strict";
const view=document.getElementById("view");if(!view)return;
const SITEK=(location.pathname.split("/")[1]||"site").toLowerCase();
const LS=SITEK+":sh-pe",DB=SITEK+":sh-pe";
const HOOK=()=>window.SH_PAGES||null;  /* set by app.js: canEdit(), page(), data(), savePage(), savePic(), render() */
const API=!!(window.SH_CONFIG&&window.SH_CONFIG.api);  /* no sheet connected (sample mode) = save on this device only */
const $=(s,r)=>(r||document).querySelector(s);
const esc=t=>String(t==null?"":t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const norm=t=>String(t||"").replace(/\s+/g," ").trim();
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const uid=()=>"i"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};

/* ---------- saved data ---------- */
let E=lsGet(LS,{v:1,pages:{}});if(!E.pages)E={v:1,pages:{}};
let ON=lsGet(LS+"-on",false);
let pk=pageKey();
function pageKey(){const h=window.SH_PAGES;const t=h&&h.page&&h.page();return t||(location.hash||"").slice(1)||"home"}
function P(make){let p=E.pages[pk];if(!p&&make)p=E.pages[pk]={el:{},ord:{},items:[]};if(p){p.el=p.el||{};p.ord=p.ord||{};p.items=p.items||[]}return p}
/* the top header (title, line under it, badge) is the same on every page: its edits live in "_site" */
const MAST=document.querySelector("header.top");
const SITE="_site";
const isM=path=>/^m/.test(path||"");
function SP(make){let p=E.pages[SITE];if(!p&&make)p=E.pages[SITE]={el:{},ord:{},items:[]};if(p){p.el=p.el||{};p.ord=p.ord||{};p.items=p.items||[]}return p}
function PX(make){return sel&&sel.kind==="el"&&isM(sel.path)?SP(make):P(make)}
const inRoot=t=>!!t&&(view.contains(t)||(!!MAST&&MAST.contains(t)));
function tidy(){for(const k in E.pages){const p=E.pages[k];if(!Object.keys(p.el||{}).length&&!Object.keys(p.ord||{}).length&&!(p.items||[]).length&&!p.grid)delete E.pages[k]}}
let savedT;
function say(m){const s=document.querySelector(".pe-bar .saved");if(!s)return;s.textContent=m;s.classList.add("show");clearTimeout(savedT);savedT=setTimeout(()=>s.classList.remove("show"),3500)}
let lastSite=null;
function save(keys){tidy();keys=(keys||[pk]).slice();const sj=JSON.stringify(E.pages[SITE]||null);if(lastSite!==null&&sj!==lastSite)keys.push(SITE);lastSite=sj;const ok=lsSet(LS,E);keys.forEach(k=>DIRTY.add(k));lsSet(LS+"-dirty",[...DIRTY]);
 if(API){say("Saving...");clearTimeout(pushT);pushT=setTimeout(push,700)}else say(ok?"Saved":"Not saved: this device is full")}

/* ---------- the Google Sheet ---------- */
const DIRTY=new Set(lsGet(LS+"-dirty",[]));let PICQ=lsGet(LS+"-picq",[]);let pushT,pushing=false;
let PIN="signin";  /* SchoolHub: saving uses the SchoolHub sign-in */
async function post(body,keep){const h=HOOK();if(!h)throw new Error('not ready');if(body.action==="savePic")return h.savePic(body.id,body.data);if(body.action==="savePage")return h.savePage(body.page,body.data,keep);return {ok:false,error:'Unknown'}}
async function push(keep){
 if(!API||pushing||!canEdit())return;pushing=true;let bad=false;
 try{
  for(const id of PICQ.slice()){const d=IMG[id];if(!d||!/^data:/.test(d)){PICQ=PICQ.filter(x=>x!==id);continue}const j=await post({action:"savePic",id,data:d});if(j&&j.ok){PICQ=PICQ.filter(x=>x!==id);REMOTE[id]=j.url}else{bad=j;break}}
  lsSet(LS+"-picq",PICQ);
  if(!bad)for(const k of [...DIRTY]){const pg=E.pages[k];const j=await post({action:"savePage",page:k,data:pg?JSON.stringify(pg):""},keep);if(j&&j.ok)DIRTY.delete(k);else{bad=j;break}}
  lsSet(LS+"-dirty",[...DIRTY]);
  if(bad&&bad.signin){say("Sign in again to save your page edits.")}
  else say(bad?"Saved on this device. The sheet said: "+(bad.error||"error"):"Saved to the sheet");
 }catch(e){say("Saved on this device. Can't reach the sheet; will try again.");clearTimeout(pushT);pushT=setTimeout(push,15000)}
 pushing=false;if(DIRTY.size&&!keepRetry){keepRetry=true;setTimeout(()=>{keepRetry=false;push()},4000)}
}
let keepRetry=false;
const REMOTE={};
async function pull(){
 if(!API)return false;
 try{const h=HOOK();const j=h&&h.data();if(!j||!j.ok)return false;
  Object.assign(REMOTE,j.pics||{});for(const id in j.pics)if(!IMG[id]||!/^data:/.test(IMG[id]))IMG[id]=j.pics[id];
  const before=JSON.stringify(E.pages);
  const local=E.pages;E.pages=j.pages||{};
  for(const k of DIRTY)if(local[k])E.pages[k]=local[k];else delete E.pages[k]; /* changes not sent yet win */
  if(canEdit()&&!lsGet(LS+"-moved",0)){for(const k in local)if(!E.pages[k]){E.pages[k]=local[k];DIRTY.add(k)}for(const k in E.pages)for(const it of (E.pages[k].items||[]))if(it.img&&IMG[it.img]&&/^data:/.test(IMG[it.img])&&!REMOTE[it.img]&&!PICQ.includes(it.img))PICQ.push(it.img);lsSet(LS+"-moved",1);lsSet(LS+"-picq",PICQ);if(DIRTY.size||PICQ.length)push()}
  lsSet(LS,E);return before!==JSON.stringify(E.pages);
 }catch(e){return false}
}
window.addEventListener("pagehide",()=>{if(DIRTY.size)push(true)});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"){if(DIRTY.size)push(true)}else if(!typing&&!g){pull().then(ch=>{if(ch){deselect();rerender()}})}});

/* pictures live in IndexedDB (they're too big for normal browser storage) */
const IMG={};
const dbp=new Promise(res=>{try{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore("img");r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)}catch(e){res(null)}});
async function putImg(id,data,noSend){IMG[id]=data;if(API&&!noSend&&!PICQ.includes(id)){PICQ.push(id);lsSet(LS+"-picq",PICQ)}const db=await dbp;if(!db)return false;return new Promise(res=>{try{const t=db.transaction("img","readwrite");t.objectStore("img").put(data,id);t.oncomplete=()=>res(true);t.onerror=()=>res(false)}catch(e){res(false)}})}
async function loadAllImg(){const db=await dbp;if(!db)return;await new Promise(res=>{try{const t=db.transaction("img","readonly"),s=t.objectStore("img"),r=s.openCursor();r.onsuccess=()=>{const c=r.result;if(c){IMG[c.key]=c.value;c.continue()}else res()};r.onerror=()=>res()}catch(e){res()}})}

/* ---------- undo / redo (per page) ---------- */
const UNDO={},REDO={};
function snap(){const p=JSON.stringify({p:P()||null,s:E.pages[SITE]||null});(UNDO[pk]=UNDO[pk]||[]).push(p);if(UNDO[pk].length>80)UNDO[pk].shift();REDO[pk]=[];barState()}
function restoreSnap(j){const o=JSON.parse(j);if(o&&("p" in o||"s" in o)){if(o.p)E.pages[pk]=o.p;else delete E.pages[pk];if(o.s)E.pages[SITE]=o.s;else delete E.pages[SITE];resetMast()}else E.pages[pk]=o}
function curSnap(){return JSON.stringify({p:P()||null,s:E.pages[SITE]||null})}
function undo(){const u=UNDO[pk];if(!u||!u.length)return;(REDO[pk]=REDO[pk]||[]).push(curSnap());restoreSnap(u.pop());save();deselect();rerender();barState()}
function redo(){const r=REDO[pk];if(!r||!r.length)return;(UNDO[pk]=UNDO[pk]||[]).push(curSnap());restoreSnap(r.pop());save();deselect();rerender();barState()}
function rerender(){try{const h=HOOK();if(h)h.render()}catch(e){}apply()}

/* ---------- icons (no emojis) ---------- */
const I=(d,extra)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra||""}>${d}</svg>`;
const IC={
 pencil:I('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>'),
 pic:I('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>'),
 frame:I('<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="10" height="10" rx="1" stroke-dasharray="2 2"/>'),
 text:I('<path d="M5 6V4h14v2M12 4v16M9 20h6"/>'),
 shape:I('<circle cx="8" cy="8" r="5"/><rect x="11" y="11" width="10" height="10" rx="1"/>'),
 undo:I('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
 redo:I('<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>'),
 more:I('<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'),
 check:I('<path d="M5 12l5 5L20 7"/>'),
 sliders:I('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'),
 type:I('<path d="M4 7V5h12v2M10 5v14M7 19h6"/><path d="M17 13v6M15 13h4M15 19h4"/>'),
 copy:I('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
 fwd:I('<rect x="9" y="9" width="11" height="11" rx="1" fill="currentColor" fill-opacity=".35"/><path d="M4 15V5a1 1 0 0 1 1-1h10"/>'),
 back:I('<rect x="4" y="4" width="11" height="11" rx="1"/><path d="M20 9v10a1 1 0 0 1-1 1H9" /><path d="M9 20v-5"/>'),
 trash:I('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
 hide:I('<path d="M3 3l18 18"/><path d="M10.6 6.1A10 10 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.2 3.9M6.6 7.6C4 9.4 2.5 12 2.5 12S6 18 12 18a9.6 9.6 0 0 0 4-.9"/>'),
 show:I('<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="3"/>'),
 reset:I('<path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/>'),
 adjust:I('<path d="M12 3v18M3 12h18"/><path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'),
 bigger:I('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
 min:I('<path d="M5 12h14"/>'),
 x:I('<path d="M6 6l12 12M18 6L6 18"/>'),
 rot:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" aria-hidden="true"><path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M20 4v5h-5"/></svg>',
 down:I('<path d="M12 4v12M6 11l6 6 6-6M5 20h14"/>'),
 up:I('<path d="M12 20V8M6 13l6-6 6 6M5 4h14"/>'),
 move:I('<path d="M5 3l12 8-5 1.5L9.5 18z"/>'),
 multi:I('<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/><path d="M13 3h8v8M3 13v8h8" stroke-dasharray="2 2"/>'),
 cut:I('<circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8 16L19 4M16 16L5 4"/>'),
 pen:I('<path d="M3 21l3.5-1L19 7.5 16.5 5 4 17.5z"/><path d="M14 7.5l2.5 2.5"/>'),
 marker:I('<path d="M9 15l-4 4h6l2-2"/><path d="M9 15l8-8 3 3-8 8z"/><path d="M4 21h16" stroke-width="3" opacity=".45"/>'),
 note:I('<path d="M4 4h16v11l-5 5H4z"/><path d="M15 20v-5h5"/>'),
 box:I('<rect x="4" y="5" width="16" height="14" rx="1"/>'),
 cover:I('<rect x="3" y="6" width="18" height="12" rx="1" fill="currentColor"/>'),
 erase:I('<path d="M8 20h12M5.5 14.5l7-7a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L12 18H9z"/>'),
 paste:I('<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9z"/>'),
 group:I('<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 2"/><rect x="7" y="7" width="5" height="5"/><rect x="12" y="12" width="5" height="5"/>'),
 lock:I('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
 unlock:I('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>'),
 alL:I('<path d="M4 3v18M8 7h10M8 12h6M8 17h12"/>'),alC:I('<path d="M12 3v18M6 7h12M8 12h8M5 17h14"/>'),alR:I('<path d="M20 3v18M6 7h10M10 12h6M4 17h12"/>'),
 alT:I('<path d="M3 4h18M7 8v10M12 8v6M17 8v12"/>'),alM:I('<path d="M3 12h18M7 6v12M12 8v8M17 5v14"/>'),alB:I('<path d="M3 20h18M7 6v10M12 10v6M17 4v12"/>'),
 distH:I('<path d="M3 4v16M21 4v16"/><rect x="8" y="8" width="3" height="8"/><rect x="13" y="8" width="3" height="8"/>'),distV:I('<path d="M4 3h16M4 21h16"/><rect x="8" y="8" width="8" height="3"/><rect x="8" y="13" width="8" height="3"/>'),
 gridI:I('<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>'),
 openI:I('<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
 backI:I('<path d="M15 6l-6 6 6 6"/>'),
 tools:I('<path d="M4 20l6-6M14 4l6 6-8 8-6-6z"/><path d="M15 3l6 6"/>')
};

/* ---------- shapes ---------- */
const SH={
 rect:'<rect x="0" y="0" width="100" height="100"/>',
 round:'<rect x="0" y="0" width="100" height="100" rx="14" ry="14"/>',
 circle:'<ellipse cx="50" cy="50" rx="50" ry="50"/>',
 triangle:'<path d="M50 0L100 100H0Z"/>',
 diamond:'<path d="M50 0L100 50L50 100L0 50Z"/>',
 hexagon:'<path d="M25 0H75L100 50L75 100H25L0 50Z"/>',
 star:'<path d="M50 0L61 35H98L68 57L79 92L50 71L21 92L32 57L2 35H39Z"/>',
 heart:'<path d="M50 94C14 68 0 48 0 29 0 12 13 1 28 1c10 0 18 6 22 14C54 7 62 1 72 1c15 0 28 11 28 28 0 19-14 39-50 65z"/>',
 badge:'<path d="M50 2L60 22L82 12L78 36L98 46L80 60L90 82L66 80L58 98L46 82L26 94L26 70L4 64L18 46L6 26L30 26L34 4Z"/>',
 blob:'<path d="M52 2C80 2 99 22 98 48C97 76 76 99 47 98C18 97 1 77 2 50C3 22 24 2 52 2Z"/>',
 arch:'<path d="M0 100V50A50 50 0 0 1 100 50V100Z"/>',
 speech:'<path d="M8 0H92Q100 0 100 8V62Q100 70 92 70H40L18 94V70H8Q0 70 0 62V8Q0 0 8 0Z"/>',
 arrow:'<path d="M0 35H62V8L100 50L62 92V65H0Z"/>',
 banner:'<path d="M0 0H100L88 50L100 100H0L12 50Z"/>',
 line:'<line x1="0" y1="50" x2="100" y2="50"/>',
 dash:'<line x1="0" y1="50" x2="100" y2="50" stroke-dasharray="8 6"/>'
};
const SHN={rect:"Square",round:"Rounded",circle:"Circle",triangle:"Triangle",diamond:"Diamond",hexagon:"Hexagon",star:"Star",heart:"Heart",badge:"Badge",blob:"Blob",arch:"Arch",speech:"Speech bubble",arrow:"Arrow",banner:"Banner",line:"Line",dash:"Dashed line"};
const shapeIcon=k=>`<svg viewBox="-4 -4 108 108" preserveAspectRatio="xMidYMid meet"><g fill="${k==="line"||k==="dash"?"none":"#3dc1d3"}" stroke="#13201f" stroke-width="7">${SH[k]}</g></svg>`;
/* picture frame shapes */
const FR={rect:["Square corners",""],round:["Rounded","border-radius:9%"],circle:["Circle","border-radius:50%"],arch:["Arch","border-radius:50% 50% 0 0 / 38% 38% 0 0"],blob:["Blob","border-radius:42% 58% 55% 45% / 48% 40% 60% 52%"],hexagon:["Hexagon","clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)"],star:["Star","clip-path:polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 92%,50% 71%,21% 92%,32% 57%,2% 35%,39% 35%)"]};
const PAL=["#13201f","#ffffff","#9aa5a4","#0d8f8a","#3dc1d3","#4b8bff","#9b6bff","#f78fb3","#ff5a5f","#ff8a3d","#ffd60a","#a3cb38","#26de81","#7a4b1e"];
const FONTS=[["Inter","Inter,system-ui,sans-serif"],["Fraunces","Fraunces,Georgia,serif"],["Nunito","Nunito,system-ui,sans-serif"],["Easy to read","'Atkinson Hyperlegible',system-ui,sans-serif"],["Handwriting","'Patrick Hand','Comic Sans MS',cursive"]];

/* ---------- what can be picked on the page ---------- */
const CARD="button,a[href],svg,img,figure,.card,.li,.tool,.chip,.btn,.stat,.post,.letter,.pagecard,.hero,.logo,.bubble,.bk,.datebox,.av,.reacts,.cmt,.notice";
const TEXTSEL="h1,h2,h3,h4,h5,h6,p,li,td,th,label,b,strong,em,.chip,.n,.meta,.unum,.lede,span,a,button,div,summary,caption,figcaption,dt,dd";
const INLINE=/^(B|I|EM|STRONG|BR|SMALL|U|SUB|SUP)$/;
function isTexty(n){
 if(!n||n.nodeType!==1||n.closest("svg")||!n.matches(TEXTSEL))return false;
 if(!norm(n.textContent))return false;
 for(const c of n.children){if(INLINE.test(c.tagName))continue;if(c.tagName==="SPAN"&&!c.querySelector("*:not(span):not(b):not(i)"))continue;return false}
 return true;
}
let mastHTML=MAST?MAST.innerHTML:"";
function resetMast(){if(!MAST)return;MAST.removeAttribute("style");MAST.classList.remove("pe-hid");MAST.innerHTML=mastHTML;MAST.querySelectorAll("*").forEach(n=>{n.removeAttribute("data-pe")});stamp(MAST,"m")}
const CLICKY='a[href],button,[data-go],[data-act],[onclick],[role="button"],summary,.lk,.tile,.urow,label[for]';
function clickableOf(n){if(!n||n===MAST||n===view)return null;const c=n.closest(CLICKY);return c&&inRoot(c)&&!c.closest(".pe-layer")?c:null}
function selectable(n){if(n&&n===MAST)return true;return n&&n!==view&&n.nodeType===1&&inRoot(n)&&!n.closest(".pe-layer")&&(n.matches(CARD)||isTexty(n))}
function chainOf(t){const a=[];for(let n=t;n&&n!==view;n=n.parentElement){if(n.closest&&n.closest("svg")&&n.tagName.toLowerCase()!=="svg"){continue}if(selectable(n))a.push(n);if(n===MAST)break}return a}

/* ---------- stamping: every part of the page gets a stable name ---------- */
function stamp(root,base){let i=0;for(const c of root.children){if(c.classList.contains("pe-layer")||c.classList.contains("pe-draw"))continue;if(!c.dataset.pe){const nm=c.dataset.peName||c.dataset.key||(c.dataset.form?c.dataset.form+(c.dataset.aud||""):"");let p=nm?base+"."+nm:base+"."+i,k=0;while(document.querySelector(`[data-pe="${p}"]`))p=base+"."+i+"n"+(++k);c.dataset.pe=p}if(c.tagName.toLowerCase()!=="svg"&&c.tagName!=="SCRIPT"&&c.tagName!=="STYLE")stamp(c,c.dataset.pe);i++}}
const q=path=>path==="v"?view:path==="m"?MAST:((isM(path)?MAST:view)||view).querySelector(`[data-pe="${CSS.escape(path)}"]`);
function pathOf(n){if(n===MAST)return "m";if(n===view)return "v";if(!n.dataset.pe){if(MAST&&MAST.contains(n))stamp(MAST,"m");else stamp(view,"v")}return n.dataset.pe}

/* ---------- apply saved edits after each page draw ---------- */
let layer,selBox,tools,guide,hguide;
let pu=1;
let applying=false;
const obs=new MutationObserver(()=>{if(!applying)queueMicrotask(apply)});
function apply(){
 applying=true;obs.disconnect();
 try{
  const npk=pageKey();if(npk!==pk){pk=npk;deselect(true)}
  pu=(view.clientWidth||1000)/1000;
  stamp(view,"v");if(MAST){stamp(MAST,"m");const sp=SP();if(sp){for(const pp in sp.ord){const par=q(pp);if(!par)continue;const kids=sp.ord[pp].map(k=>par.querySelector(`:scope > [data-pe="${CSS.escape(k)}"]`)).filter(Boolean);kids.concat([...par.children].filter(c=>!kids.includes(c))).forEach(c=>par.appendChild(c))}for(const path in sp.el){const n=q(path);if(n)applyEl(n,sp.el[path])}}}
  const p=P();
  if(p){
   for(const pp in p.ord){const par=q(pp);if(!par)continue;const kids=p.ord[pp].map(k=>par.querySelector(`:scope > [data-pe="${CSS.escape(k)}"]`)).filter(Boolean);const rest=[...par.children].filter(c=>!kids.includes(c)&&!c.classList.contains("pe-layer")&&!c.classList.contains("pe-draw"));kids.concat(rest).forEach(c=>par.appendChild(c))}
   for(const path in p.el){const n=q(path);if(n)applyEl(n,p.el[path])}
  }
  if(!layer||!view.contains(layer)){layer=document.createElement("div");layer.className="pe-layer";view.appendChild(layer)}
  else view.appendChild(layer);
  drawItems();placeDraw();
  if(sel&&sel.kind==="multi"){sel.ids=sel.ids.filter(id=>itemOf(id));if(!sel.ids.length)deselect(true);else markMulti()}
  if(sel&&sel.kind==="el"){const n=q(sel.path);if(n){sel.node=n;n.classList.add("pe-cur")}else deselect(true)}
  if(sel&&sel.kind==="item"){if(!itemOf(sel.id))deselect(true);else{const n=nodeOfItem(sel.id);if(n)n.classList.add("pe-cur")}}
  drawSel();
 }catch(e){console.error("editor",e)}
 obs.observe(view,{childList:true});applying=false;
}
function applyEl(n,d){
 if(d.t!=null){const cur=norm(n.textContent);if(cur===d.o||n.dataset.peT==="1"){n.textContent=d.t;n.dataset.peT="1"}}
 if((d.x||d.y||d.r||(d.s&&d.s!==1))&&getComputedStyle(n).display==="inline")n.style.display="inline-block";
 n.style.translate=(d.x||d.y)?`${(d.x||0)*pu}px ${(d.y||0)*pu}px`:"";
 n.style.rotate=d.r?d.r+"deg":"";
 n.style.scale=(d.s&&d.s!==1)?String(d.s):"";
 if(d.z!=null){if(getComputedStyle(n).position==="static")n.style.position="relative";n.style.zIndex=d.z}else n.style.zIndex="";
 n.style.color=d.c||"";
 if(d.f!=null)n.style.background=d.f==="none"?"transparent":d.f;else n.style.background="";
 if(d.fs)n.style.fontSize=d.fs+"px";else n.style.fontSize="";
 if(d.w||d.hh){if(getComputedStyle(n).display==="inline")n.style.display="inline-block";n.style.boxSizing="border-box"}
 n.style.textAlign=d.ta||"";n.style.padding=d.pad!=null?d.pad*pu+"px":"";n.style.lineHeight=d.lh||"";n.style.letterSpacing=d.ls?d.ls*pu+"px":"";
 if(d.va){Object.assign(n.style,{display:"flex",flexDirection:"column",justifyContent:{top:"flex-start",middle:"center",bottom:"flex-end"}[d.va],alignItems:{left:"flex-start",center:"center",right:"flex-end",justify:"stretch"}[d.ta||"left"]||"flex-start"});if(!d.hh&&!n.style.minHeight)n.style.minHeight=n.offsetHeight+"px"}else if(n.style.flexDirection==="column"){n.style.display="";n.style.flexDirection="";n.style.justifyContent="";n.style.alignItems=""}
 n.style.width=d.w?d.w*pu+"px":"";n.style.maxWidth=d.w?"none":"";n.style.minHeight=d.hh?d.hh*pu+"px":"";
 n.classList.toggle("pe-hid",!!d.h);n.classList.toggle("pe-del",!!d.del);
 if(d.sv||n.dataset.peSv){const map=d.sv||{};svgParts(n).forEach(el=>{for(const a of ["fill","stroke"]){const o=normC(el.getAttribute(a));el.style[a]=o&&map[o]?map[o]:""}});if(d.sv)n.dataset.peSv="1";else delete n.dataset.peSv}
}
function svgParts(n){const out=[];if(n.tagName&&n.tagName.toLowerCase()!=="svg"&&!n.querySelector("svg"))return out;(n.matches("svg *,svg")?[n]:[]).concat([...n.querySelectorAll("svg, svg *")]).forEach(el=>{if(el.hasAttribute("fill")||el.hasAttribute("stroke"))out.push(el)});return out}
const _cx=document.createElement("canvas").getContext("2d");
function normC(c){if(!c)return "";c=String(c).trim().toLowerCase();if(!c||c==="none"||c==="transparent"||c==="currentcolor"||c.startsWith("url("))return "";_cx.fillStyle="#000";_cx.fillStyle=c;const v=_cx.fillStyle;return /^#[0-9a-f]{6}$/.test(v)?v:""}
function svgColors(n){const set=[];svgParts(n).forEach(el=>{for(const a of ["fill","stroke"]){const c=normC(el.getAttribute(a));if(c&&!set.includes(c))set.push(c)}});return set}

/* ---------- added things: picture frames, text, shapes ---------- */
const itemOf=id=>{const p=P();return p&&p.items.find(x=>x.id===id)};
function drawItems(){
 const p=P();layer.innerHTML="";
 (p?p.items:[]).forEach(it=>layer.appendChild(itemNode(it)));
 selBox=document.createElement("div");selBox.className="pe-sel";selBox.hidden=true;
 selBox.innerHTML=["nw","ne","sw","se","n","e","s","w"].map(h=>`<span class="pe-h" data-h="${h}"></span>`).join("")+`<span class="pe-h" data-h="rot" title="Turn">${IC.rot}</span>`;
 guide=document.createElement("div");guide.className="pe-guide";hguide=document.createElement("div");hguide.className="pe-guide h";
 const gr=GR();if(gr.on){const ov=document.createElement("div");ov.className="pe-gridov";ov.style.height=Math.max(view.scrollHeight,view.offsetHeight)+"px";const cw=(1000-2*gr.m-(gr.cols-1)*gr.gap)/gr.cols;let h="";for(let i=0;i<gr.cols;i++)h+=`<i style="left:${(gr.m+i*(cw+gr.gap))*pu}px;width:${cw*pu}px"></i>`;if(gr.rows)ov.style.backgroundSize=`100% ${gr.rows*pu}px`;ov.classList.toggle("rows",!!gr.rows);ov.innerHTML=h;layer.appendChild(ov)}
 tools=document.createElement("div");tools.className="pe-tools";tools.hidden=true;
 layer.append(selBox,guide,hguide,tools);
}
function itemNode(it){
 const d=document.createElement("div");d.className="pe-item pe-"+it.k;d.dataset.id=it.id;layoutItem(d,it);return d;
}
function layoutItem(d,it){
 d.style.left=it.x*pu+"px";d.style.top=it.y*pu+"px";d.style.width=it.w*pu+"px";
 d.style.rotate=it.r?it.r+"deg":"";d.style.opacity=it.op!=null?it.op:"";d.style.zIndex=it.zi||"";
 if(it.k==="pic"){
  d.style.height=it.h*pu+"px";
  d.setAttribute("style",d.getAttribute("style").replace(/border-radius:[^;]*;?|clip-path:[^;]*;?/g,"")+(FR[it.sh]||FR.rect)[1]);
  d.style.border=it.bw?`${it.bw*pu}px solid ${it.bc||"#13201f"}`:"";
  const src=it.img&&IMG[it.img];d.classList.toggle("empty",!src);
  if(!src){d.innerHTML=`<div class="pe-ph">${IC.pic}<span>Tap again to<br>choose a picture</span></div>`;return}
  let im=d.querySelector("img");if(!im){d.innerHTML="";im=document.createElement("img");im.alt="";im.draggable=false;d.appendChild(im)}
  if(im.getAttribute("src")!==src)im.src=src;
  placeImg(im,it);
 }else if(it.k==="text"){
  d.style.height="";d.style.minHeight="1em";
  const f=FONTS.find(x=>x[0]===it.font)||FONTS[0];
  Object.assign(d.style,{fontFamily:f[1],fontSize:(it.fs||28)*pu+"px",color:it.c||"#13201f",fontWeight:it.b?"900":"400",fontStyle:it.it?"italic":"",textAlign:it.al||"left",background:it.bg&&it.bg!=="none"?it.bg:"",borderRadius:it.bg&&it.bg!=="none"?8*pu+"px":""});
  d.style.padding=it.pad!=null?it.pad*pu+"px":it.note?.45*(it.fs||28)*pu+"px":"";d.style.boxShadow=it.note?"0 3px 8px #0003":"";d.style.minHeight=(it.note||it.va||it.hset)?it.h*pu+"px":"1em";
  d.style.lineHeight=it.lh||"";d.style.letterSpacing=it.ls?it.ls*pu+"px":"";
  if(it.al==="justify")d.style.textAlign="justify";
  if(it.va){Object.assign(d.style,{display:"flex",flexDirection:"column",justifyContent:{top:"flex-start",middle:"center",bottom:"flex-end"}[it.va],alignItems:{left:"flex-start",center:"center",right:"flex-end"}[it.al||"left"]||"stretch"})}else{d.style.display="";d.style.flexDirection="";d.style.justifyContent="";d.style.alignItems=""}
  if(!d.isContentEditable)d.textContent=it.t||"";
 }else if(it.k==="shape"){
  d.style.height=it.h*pu+"px";
  const ln=it.sh==="line"||it.sh==="dash";
  const fill=ln||it.hol?"none":(it.fill||"#3dc1d3");
  d.innerHTML=`<svg viewBox="0 0 100 100" preserveAspectRatio="none"><g fill="${esc(fill)}" stroke="${esc(it.sw?it.st||"#13201f":"none")}" stroke-width="${it.sw||0}" vector-effect="non-scaling-stroke">${SH[it.sh]||SH.rect}</g></svg>`;
  d.querySelectorAll("svg *").forEach(e=>e.setAttribute("vector-effect","non-scaling-stroke"));
  if(it.sw)d.querySelector("g").setAttribute("stroke-width",Math.max(1,it.sw*pu));
 }else if(it.k==="ink"){
  d.style.height=it.h*pu+"px";
  d.innerHTML=`<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" style="width:100%;height:100%;overflow:visible;display:block"><path d="${inkD(it.pts)}" fill="none" stroke="${esc(it.c||"#13201f")}" stroke-width="${Math.max(1,(it.lw||4)*pu)}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"${it.hl?' stroke-opacity=".4" style="mix-blend-mode:multiply"':""}/></svg>`;
 }
 d.classList.toggle("pe-lk",!!it.lk);
}
function inkD(a){if(!a||!a.length)return "";let d="M"+a[0]+" "+a[1];for(let i=2;i<a.length;i+=2)d+="L"+a[i]+" "+a[i+1];if(a.length===2)d+="l.1 0";return d}
function imgBox(it){const W=it.w*pu,H=it.h*pu,iw=it.iw||1,ih=it.ih||1,base=it.fit==="whole"?Math.min(W/iw,H/ih):Math.max(W/iw,H/ih),z=it.z||1,dw=iw*base*z,dh=ih*base*z;return {W,H,dw,dh}}
function clampPan(it){const b=imgBox(it),mx=Math.abs(b.dw-b.W)/2/b.W,my=Math.abs(b.dh-b.H)/2/b.H;it.px=clamp(it.px||0,-mx,mx);it.py=clamp(it.py||0,-my,my)}
function placeImg(im,it){clampPan(it);const b=imgBox(it);Object.assign(im.style,{width:b.dw+"px",height:b.dh+"px",left:(b.W-b.dw)/2+(it.px||0)*b.W+"px",top:(b.H-b.dh)/2+(it.py||0)*b.H+"px"})}
const nodeOfItem=id=>layer&&layer.querySelector(`.pe-item[data-id="${CSS.escape(id)}"]`);
function refreshItem(it){const n=nodeOfItem(it.id);if(n)layoutItem(n,it);drawSel()}

/* ---------- selection ---------- */
let sel=null,adjust=false,typing=null;
function markMulti(){if(!layer)return;layer.querySelectorAll(".pe-msel").forEach(n=>n.classList.remove("pe-msel"));if(sel&&sel.kind==="multi")sel.ids.forEach(id=>{const n=nodeOfItem(id);if(n)n.classList.add("pe-msel")})}
function select(s){
 if(s&&s.kind==="item"&&!s.drill){const it=itemOf(s.id);if(it&&it.g){const ids=P().items.filter(x=>x.g===it.g).map(x=>x.id);if(ids.length>1)s={kind:"multi",ids}}}
 if(s&&s.kind==="multi"&&s.ids.length===1)s={kind:"item",id:s.ids[0],drill:true};
 if(s&&s.kind==="multi"&&!s.ids.length)s=null;
 if(typing)endTyping();
 if(sel&&sel.kind==="el"&&sel.node)sel.node.classList.remove("pe-cur");
 if(sel&&sel.kind==="item"){const n=nodeOfItem(sel.id);if(n)n.classList.remove("pe-cur")}
 sel=s;adjust=false;
 if(sel&&sel.kind==="el")sel.node.classList.add("pe-cur");
 if(sel&&sel.kind==="item"){const n=nodeOfItem(sel.id);if(n)n.classList.add("pe-cur")}
 markMulti();drawSel();panelDraw();
}
function deselect(quiet){if(typing)endTyping();if(sel&&sel.kind==="el"&&sel.node)sel.node.classList.remove("pe-cur");if(sel&&sel.kind==="item"){const n=nodeOfItem(sel.id);if(n)n.classList.remove("pe-cur")}sel=null;adjust=false;markMulti();if(!quiet||selBox){drawSel()}panelDraw()}
function selRect(){
 if(!sel)return null;const vr=view.getBoundingClientRect();
 if(sel.kind==="multi"){const its=sel.ids.map(itemOf).filter(Boolean);if(!its.length)return null;let a=1e9,b=1e9,c=-1e9,d=-1e9;its.forEach(it=>{const n=nodeOfItem(it.id),h=it.k==="text"&&n?n.offsetHeight/pu:it.h;a=Math.min(a,it.x);b=Math.min(b,it.y);c=Math.max(c,it.x+it.w);d=Math.max(d,it.y+h)});return {l:a*pu,t:b*pu,w:(c-a)*pu,h:(d-b)*pu,r:0}}
 if(sel.kind==="item"){const it=itemOf(sel.id);if(!it)return null;const n=nodeOfItem(it.id);return {l:it.x*pu,t:it.y*pu,w:it.w*pu,h:(it.k==="text"&&n?n.offsetHeight:it.h*pu),r:it.r||0}}
 const r=sel.node.getBoundingClientRect();return {l:r.left-vr.left,t:r.top-vr.top,w:r.width,h:r.height,r:0};
}
function drawSel(){
 if(!selBox)return;const R=ON&&selRect();
 if(!R){selBox.hidden=true;tools.hidden=true;return}
 Object.assign(selBox.style,{left:R.l+"px",top:R.t+"px",width:R.w+"px",height:R.h+"px",rotate:R.r?R.r+"deg":""});
 selBox.hidden=false;selBox.classList.toggle("adj",adjust);
 const lkd=sel.kind==="multi"||(sel.kind==="item"&&(itemOf(sel.id)||{}).lk);
 selBox.querySelectorAll(".pe-h").forEach(h=>h.style.display=typing||adjust||lkd?"none":"");selBox.classList.toggle("multi",sel.kind==="multi");selBox.classList.toggle("txt",sel.kind==="item"&&(itemOf(sel.id)||{}).k==="text");
 drawTools(R);
}
function tb(act,icon,label,pressed){return `<button type="button" data-t="${act}" title="${label}" aria-label="${label}"${pressed!=null?` aria-pressed="${pressed}"`:""}>${icon}</button>`}
function drawTools(R){
 const it=sel.kind==="item"&&itemOf(sel.id);let h="";
 if(sel.kind==="multi"){const its=sel.ids.map(itemOf).filter(Boolean),grp=its.length>1&&its[0].g&&its.every(x=>x.g===its[0].g),lk=its.every(x=>x.lk);
  h+=(grp?tb("ungroup",IC.multi,"Ungroup"):tb("group",IC.group,"Group (they move together)"))+tb("lock",lk?IC.unlock:IC.lock,lk?"Unlock":"Lock in place")
   +tb("al",IC.alL,"Line up left").replace('data-t="al"','data-t="al" data-v="l"')+tb("al",IC.alC,"Line up centers").replace('data-t="al"','data-t="al" data-v="c"')+tb("al",IC.alR,"Line up right").replace('data-t="al"','data-t="al" data-v="r"')
   +tb("al",IC.alT,"Line up tops").replace('data-t="al"','data-t="al" data-v="t"')+tb("al",IC.alM,"Line up middles").replace('data-t="al"','data-t="al" data-v="m"')+tb("al",IC.alB,"Line up bottoms").replace('data-t="al"','data-t="al" data-v="b"')
   +(its.length>2?tb("dist",IC.distH,"Space evenly across").replace('data-t="dist"','data-t="dist" data-v="h"')+tb("dist",IC.distV,"Space evenly up and down").replace('data-t="dist"','data-t="dist" data-v="v"'):"")
   +tb("clip",IC.paste,"Copy to paste on another page")+tb("copy",IC.copy,"Duplicate")+tb("fwd",IC.fwd,"Bring forward")+tb("back",IC.back,"Send back")+tb("del",IC.trash,"Delete");
 }else if(it){
  h+=tb("panel",IC.sliders,"Edit box")+tb("almenu",IC.alC,"Line up");
  if(it.k==="pic"){h+=tb("photo",IC.pic,it.img?"Change picture":"Choose picture");if(it.img)h+=tb("adjust",IC.adjust,adjust?"Done adjusting":"Slide and zoom inside the frame",adjust)}
  if(it.k==="text")h+=tb("type",IC.type,"Type");
  h+=tb("lock",it.lk?IC.unlock:IC.lock,it.lk?"Unlock":"Lock in place")+tb("clip",IC.paste,"Copy to paste on another page")+tb("copy",IC.copy,"Duplicate")+tb("fwd",IC.fwd,"Bring forward")+tb("back",IC.back,"Send back")+tb("del",IC.trash,"Delete");
 }else{
  const d=(PX()||{el:{}}).el[sel.path]||{};
  h+=tb("panel",IC.sliders,"Edit box");
  if(isTexty(sel.node))h+=tb("type",IC.type,"Type new words");
  const par=chainOf(sel.node.parentElement||view)[0];if(par)h+=tb("bigger",IC.bigger,"Pick the bigger part");
  h+=tb("fwd",IC.fwd,"Bring forward")+tb("back",IC.back,"Send back");
  if(d.del){tools.innerHTML=tb("restore",IC.reset,"Bring it back");tools.hidden=false;const tw0=tools.offsetWidth;tools.style.left=clamp(R.l+R.w/2-tw0/2,-4,Math.max(0,view.clientWidth-tw0+4))+"px";tools.style.top=Math.max(-60,R.t-tools.offsetHeight-12)+"px";return}
  h+=d.h?tb("hide",IC.show,"Show it again"):tb("hide",IC.hide,"Hide");
  h+=tb("delel",IC.trash,"Delete");
  if(clickableOf(sel.node))h=tb("open",IC.openI,"Open it (go there)")+h;
  h=h.replace(tb("panel",IC.sliders,"Edit box"),tb("panel",IC.sliders,"Edit box")+tb("almenu",IC.alC,"Line up"));
  h+=tb("putback",IC.reset,"Put back how it was");
 }
 tools.innerHTML=h;tools.hidden=false;
 const tw=tools.offsetWidth,vw=view.clientWidth;let top=R.t-tools.offsetHeight-12;if(top<-60)top=R.t+R.h+44;
 tools.style.left=clamp(R.l+R.w/2-tw/2,-4,Math.max(0,vw-tw+4))+"px";tools.style.top=top+"px";
}

/* ---------- typing ---------- */
function startTyping(){
 if(!sel||sel.kind==="multi")return;
 if(sel.kind==="item"){const it=itemOf(sel.id);if(!it||it.k!=="text")return;const n=nodeOfItem(it.id);snap();n.contentEditable=plainOK()?"plaintext-only":"true";typing={kind:"item",node:n,it};}
 else{const n=sel.node;if(!isTexty(n))return;const d=(PX()||{el:{}}).el[sel.path];snap();typing={kind:"el",node:n,path:sel.path,orig:d&&d.o!=null?d.o:norm(n.textContent)};n.contentEditable=plainOK()?"plaintext-only":"true"}
 const n=typing.node;n.focus();try{const r=document.createRange();r.selectNodeContents(n);const s=getSelection();s.removeAllRanges();s.addRange(r)}catch(e){}
 drawSel();
}
let _pok;function plainOK(){if(_pok==null){const d=document.createElement("div");try{d.contentEditable="plaintext-only";_pok=d.contentEditable==="plaintext-only"}catch(e){_pok=false}}return _pok}
function endTyping(){
 const T=typing;if(!T)return;typing=null;const n=T.node;
 const t=(n.innerText||n.textContent||"").replace(/ /g," ").replace(/\n{3,}/g,"\n\n").trim();
 n.removeAttribute("contenteditable");
 if(T.kind==="item"){T.it.t=t;if(!t){const p=P();p.items=p.items.filter(x=>x!==T.it);save();drawItems();deselect(true);return}save();refreshItem(T.it);return}
 const p=PX(true),d=p.el[T.path]=p.el[T.path]||{};
 if(!t||t===T.orig){delete d.t;delete d.o;n.textContent=T.orig;delete n.dataset.peT}else{d.o=T.orig;d.t=t;n.textContent=t;n.dataset.peT="1"}
 if(!Object.keys(d).length)delete p.el[T.path];
 save();drawSel();
}

/* ---------- pointer: pick, drag, resize, turn, slide, pinch ---------- */
let g=null;const ptrs=new Map();
function inUI(t){return t.closest&&t.closest(".pe-bar,.pe-panel,.pe-pal,.pe-menu,.pe-tools,.pe-tip,.pe-toggle")}
function hit(t){
 const itn=t.closest&&t.closest(".pe-item");if(itn&&view.contains(itn))return {kind:"item",id:itn.dataset.id};
 if(!inRoot(t)||t===view||t===layer)return null;
 const ch=chainOf(t);if(!ch.length)return null;
 if(sel&&sel.kind==="el"){const i=ch.indexOf(sel.node);if(i>0)return {kind:"el",node:ch[i-1]};if(i===0)return {kind:"el",node:ch[0]}}
 const card=[...ch].reverse().find(n=>n.matches(".lk,.tile,.urow,.btn,.umenu > *,.otr,.ws"));
 const n=card||ch[0];return {kind:"el",node:n};
}
const same=(a,b)=>a&&b&&((b.kind==="multi"&&a.kind==="item")?b.ids.includes(a.id):a.kind===b.kind&&(a.kind==="item"?a.id===b.id:a.node===b.node));
document.addEventListener("pointerdown",e=>{
 if(!ON)return;const t=e.target;
 if(t.closest&&t.closest(".pe-draw"))return;
 if(t.closest&&t.closest(".pe-h")){startHandle(e,t.closest(".pe-h").dataset.h);return}
 if(inUI(t))return;
 closeMenus();
 if(typing&&typing.node.contains(t))return;
 if(!inRoot(t)){if(typing)endTyping();if(sel&&!t.closest(".crumbs,#crumbs"))deselect();return}
 ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(ptrs.size===2&&g&&g.pinch!==false&&sel&&sel.kind==="item"){const it=itemOf(sel.id);if(it&&it.k==="pic"&&it.img){const [a,b]=[...ptrs.values()];g={mode:"pinch",it,d0:Math.hypot(a.x-b.x,a.y-b.y),z0:it.z||1,started:true};snap();e.preventDefault();return}}
 if(typing)endTyping();
 const h=hit(t);
 if(e.shiftKey&&h&&h.kind==="item"){e.preventDefault();toggleMulti(h.id);return}
 const isSel=same(h,sel);const inSel=!!(sel&&sel.kind==="el"&&sel.node&&sel.node.contains(t)&&!t.closest(".pe-item"));
 g={h,isSel,inSel,x0:e.clientX,y0:e.clientY,moved:false,mouse:e.pointerType==="mouse",pid:e.pointerId,started:false};
 if(h&&(isSel||inSel||g.mouse)){e.preventDefault()}
},true);
document.addEventListener("pointermove",e=>{
 if(ptrs.has(e.pointerId))ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(!g||!ON)return;
 if(g.mode==="pinch"){const v=[...ptrs.values()];if(v.length<2)return;const d=Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y);g.it.z=clamp(g.z0*d/g.d0,g.it.fit==="whole"?0.3:1,8);refreshItem(g.it);panelSync();return}
 if(g.handle){moveHandle(e);return}
 if(e.pointerId!==g.pid)return;
 const dx=e.clientX-g.x0,dy=e.clientY-g.y0;
 if(!g.moved&&Math.hypot(dx,dy)<6)return;
 g.moved=true;
 if(!g.h||!(g.isSel||g.inSel||g.mouse))return;
 e.preventDefault();
 if(!g.started){
  if(!g.isSel&&!g.inSel)select(g.h.kind==="el"?{kind:"el",node:g.h.node,path:pathOf(g.h.node)}:{kind:"item",id:g.h.id});
  snap();g.started=true;
  if(sel.kind==="multi"){g.many=sel.ids.map(itemOf).filter(x=>x&&!x.lk);g.s0=g.many.map(x=>[x.x,x.y])}
  else if(sel.kind==="item"){const it=itemOf(sel.id);g.it=it;g.s0={x:it.x,y:it.y,px:it.px||0,py:it.py||0};g.pan=adjust&&it.k==="pic";if(it.lk&&!g.pan){g.it=null;g.locked=true}}
  else{const p=PX(true),d=p.el[sel.path]=p.el[sel.path]||{};g.d=d;g.s0={x:d.x||0,y:d.y||0};sel.node.style.pointerEvents="none"}
 }
 if(g.many){let ddx=dx/pu,ddy=dy/pu;if(!g.T){g.T=targets(new Set(g.many.map(x=>x.id)));const R=selRect();g.U={x:R.l/pu,y:R.t/pu,w:R.w/pu,h:R.h/pu}}
  if(!e.altKey){const sn=snapBox({x:g.U.x+ddx,y:g.U.y+ddy,w:g.U.w,h:g.U.h},g.T);ddx+=sn.dx;ddy+=sn.dy;showGuides(sn.gx,sn.gy)}
  g.many.forEach((x,i)=>{x.x=g.s0[i][0]+ddx;x.y=g.s0[i][1]+ddy;const n=nodeOfItem(x.id);if(n)layoutItem(n,x)});drawSel();return}
 if(g.locked)return;
 if(g.it&&g.pan){const it=g.it,b=imgBox(it),a=-(it.r||0)*Math.PI/180,lx=dx*Math.cos(a)-dy*Math.sin(a),ly=dx*Math.sin(a)+dy*Math.cos(a);it.px=g.s0.px+lx/b.W;it.py=g.s0.py+ly/b.H;refreshItem(it);return}
 if(g.it){const it=g.it;let x=g.s0.x+dx/pu,y=g.s0.y+dy/pu;if(!g.T)g.T=targets(new Set([it.id]));const n0=nodeOfItem(it.id),hh=it.k==="text"&&n0?n0.offsetHeight/pu:it.h;const sn=e.altKey?{dx:0,dy:0,gx:null,gy:null}:snapBox({x,y,w:it.w,h:hh},g.T);x+=sn.dx;y+=sn.dy;showGuides(sn.gx,sn.gy);it.x=x;it.y=y;refreshItem(it);return}
 if(g.d){const d=g.d;d.x=g.s0.x+dx/pu;d.y=g.s0.y+dy/pu;applyEl(sel.node,d);
  if(!g.T)g.T=targets(null,sel.node);const R=selRect();const sn=e.altKey?{dx:0,dy:0,gx:null,gy:null}:snapBox({x:R.l/pu,y:R.t/pu,w:R.w/pu,h:R.h/pu},g.T);if(sn.dx||sn.dy){d.x+=sn.dx;d.y+=sn.dy;applyEl(sel.node,d)}showGuides(sn.gx,sn.gy);
  markDrop(e);drawSel()}
},{passive:false});
function guideOn(on){showGuides(on?500:null,null)}
function showGuides(gx,gy){if(!guide)return;const H=view.scrollHeight;guide.style.top="0";guide.style.height=H+"px";guide.classList.toggle("on",gx!=null);if(gx!=null)guide.style.left=gx*pu+"px";
 if(hguide){hguide.classList.toggle("on",gy!=null);if(gy!=null){hguide.style.top=gy*pu+"px"}}}
/* ---------- snapping: smart guides + layout grid ---------- */
function GR(){return Object.assign({on:false,cols:12,gap:20,m:40,rows:0,smart:true},(E.pages[SITE]||{}).grid||{})}
const BLOCKS=".card,.hero,.li,.tool,.post,.letter,.pagecard,.stat,.cols,.grid2,.dash,.toolgrid,h2,h3,.btn";
function targets(skipIds,skipNode){const gr=GR(),xs=[500],ys=[];
 if(gr.on){const cw=(1000-2*gr.m-(gr.cols-1)*gr.gap)/gr.cols;for(let i=0;i<gr.cols;i++){const l=gr.m+i*(cw+gr.gap);xs.push(l,l+cw/2,l+cw)}}
 if(gr.smart!==false){const p=P();(p?p.items:[]).forEach(it=>{if(skipIds&&skipIds.has(it.id))return;const n=nodeOfItem(it.id),h=it.k==="text"&&n?n.offsetHeight/pu:it.h;xs.push(it.x,it.x+it.w/2,it.x+it.w);ys.push(it.y,it.y+h/2,it.y+h)});
  const vr=view.getBoundingClientRect();let k=0;for(const n of view.querySelectorAll(BLOCKS)){if(k++>120)break;if(skipNode&&(n===skipNode||n.contains(skipNode)||skipNode.contains(n)))continue;if(n.closest(".pe-layer"))continue;const r=n.getBoundingClientRect();if(!r.width||!r.height)continue;const l=(r.left-vr.left)/pu,t=(r.top-vr.top)/pu,w=r.width/pu,h=r.height/pu;xs.push(l,l+w/2,l+w);ys.push(t,t+h/2,t+h)}}
 return {xs,ys,rows:gr.on?gr.rows:0}}
function near(vals,list,th){let best=null;vals.forEach((v,i)=>list.forEach(t=>{const d=t-v;if(Math.abs(d)<=th&&(!best||Math.abs(d)<Math.abs(best.d)))best={d,t,i}}));return best}
function snapBox(b,T,edges){const th=8/pu;edges=edges||"lcrtmb";
 const xv=[],xi=[];if(edges.includes("l")){xv.push(b.x);xi.push(0)}if(edges.includes("c")){xv.push(b.x+b.w/2);xi.push(1)}if(edges.includes("r")){xv.push(b.x+b.w);xi.push(2)}
 const yv=[];if(edges.includes("t"))yv.push(b.y);if(edges.includes("m"))yv.push(b.y+b.h/2);if(edges.includes("b"))yv.push(b.y+b.h);
 const bx=near(xv,T.xs,th);let by=near(yv,T.ys,th);
 if(T.rows&&edges.includes("t")){const r=Math.round(b.y/T.rows)*T.rows,d=r-b.y;if(Math.abs(d)<=th&&(!by||Math.abs(d)<Math.abs(by.d)))by={d,t:r}}
 return {dx:bx?bx.d:0,dy:by?by.d:0,gx:bx?bx.t:null,gy:by?by.t:null}}
function snapPt(x,y,T){const th=8/pu,bx=near([x],T.xs,th),by=near([y],T.ys,th);let gy=by?by.t:null,yy=by?y+by.d:y;if(T.rows&&!by){const r=Math.round(y/T.rows)*T.rows;if(Math.abs(r-y)<=th){yy=r;gy=r}}return {x:bx?bx.t:x,y:yy,gx:bx?bx.t:null,gy}}
let dropT=null;
function sibsOf(n){const par=n.parentElement;if(!par||n===MAST||par===view||par===MAST||par===document.body)return null;if(!n.matches(".card,.li,.tool,.stat,.chip,.btn,.post,.letter,.lk,.tile,.urow,.umenu > *,.otr,li")&&!par.matches(".grid,.ulist,.umenu,.row,ul,ol,[class^='L-'],[class*=' L-']"))return null;const kids=[...par.children].filter(c=>c!==n&&!c.classList.contains("pe-layer"));if(kids.length<1)return null;return kids}
function markDrop(e){
 if(dropT)dropT.classList.remove("pe-hov");dropT=null;
 const sibs=sibsOf(sel.node);if(!sibs)return;
 const over=document.elementFromPoint(e.clientX,e.clientY);if(!over)return;
 const s=sibs.find(c=>c.contains(over));if(s){dropT=s;s.classList.add("pe-hov")}
}
document.addEventListener("pointerup",endPtr,true);document.addEventListener("pointercancel",endPtr,true);
function endPtr(e){
 ptrs.delete(e.pointerId);if(!g||!ON)return;
 if(g.mode==="pinch"){if(ptrs.size<2){save();g=null}return}
 if(g.handle){g=null;guideOn(false);save();drawSel();panelSync();return}
 if(e.pointerId!==g.pid)return;
 const G=g;g=null;guideOn(false);
 if(sel&&sel.kind==="el"&&sel.node)sel.node.style.pointerEvents="";
 if(!G.moved){
  if(!G.h){deselect();return}
  if(G.isSel&&sel&&sel.kind==="multi"){const its=sel.ids.map(itemOf);if(G.h.kind==="item"&&its.length&&its[0]&&its[0].g&&its.every(x=>x&&x.g===its[0].g))select({kind:"item",id:G.h.id,drill:true});return}
  if(G.isSel)secondTap();
  else select(G.h.kind==="el"?{kind:"el",node:G.h.node,path:pathOf(G.h.node)}:{kind:"item",id:G.h.id});
  return;
 }
 if(!G.started)return;
 if(G.d&&dropT){ /* dropped on another card: swap the order instead of moving */
  const n=sel.node,par=n.parentElement,kids=[...par.children];const before=kids.indexOf(n)>kids.indexOf(dropT);
  dropT.classList.remove("pe-hov");par.insertBefore(n,before?dropT:dropT.nextSibling);
  G.d.x=0;G.d.y=0;applyEl(n,G.d);
  PX(true).ord[pathOf(par)]=[...par.children].filter(c=>c.dataset.pe&&!c.classList.contains("pe-layer")).map(c=>c.dataset.pe);
  dropT=null;
 }
 if(G.d){const p=PX(true);cleanEl(p,sel.path)}
 save();drawSel();
}
function cleanEl(p,path){const d=p.el[path];if(!d)return;for(const k of ["x","y","r","z","w","hh","ta","va","lh","ls"])if(!d[k])delete d[k];if(d.s===1)delete d.s;if(!Object.keys(d).length)delete p.el[path]}
function secondTap(){
 if(sel.kind==="item"){const it=itemOf(sel.id);if(!it)return;if(it.k==="text")startTyping();else if(it.k==="pic"){if(!it.img)onClick(()=>choosePic(it));else{adjust=!adjust;drawSel();panelDraw()}}else panelOpen();return}
 if(isTexty(sel.node))startTyping();else panelOpen();
}
function startHandle(e,h){
 e.preventDefault();e.stopPropagation();if(!sel||sel.kind==="multi"||(sel.kind==="item"&&(itemOf(sel.id)||{}).lk))return;snap();
 const R=selRect(),vr=view.getBoundingClientRect();const cx=vr.left+R.l+R.w/2,cy=vr.top+R.t+R.h/2;
 g={handle:h,x0:e.clientX,y0:e.clientY,cx,cy,pid:e.pointerId};
 if(sel.kind==="item"){const it=itemOf(sel.id);g.it=it;g.s0={x:it.x,y:it.y,w:it.w,h:it.h,r:it.r||0,fs:it.fs}}
 else{const p=PX(true),d=p.el[sel.path]=p.el[sel.path]||{};g.d=d;const n=sel.node;g.s0={s:d.s||1,r:d.r||0,dist:Math.hypot(e.clientX-cx,e.clientY-cy)||1,w0:n.offsetWidth,h0:n.offsetHeight,x:d.x||0,y:d.y||0}}
}
const HD={n:[0,-1],s:[0,1],e:[1,0],w:[-1,0],nw:[-1,-1],ne:[1,-1],sw:[-1,1],se:[1,1]};
function moveHandle(e){
 e.preventDefault();
 if(g.handle==="rot"){let a=Math.atan2(e.clientY-g.cy,e.clientX-g.cx)*180/Math.PI-90;a=((a+540)%360)-180;for(const s of [-180,-90,0,90,180])if(Math.abs(a-s)<5)a=s;a=Math.round(a);if(a===-180)a=180;
  if(g.it){g.it.r=a;refreshItem(g.it)}else{g.d.r=a;applyEl(sel.node,g.d);drawSel()}return}
 const [sx,sy]=HD[g.handle]||[1,1];
 if(g.d){const s0=g.s0,d=g.d;
  if(sx&&sy){const s=clamp(s0.s*Math.hypot(e.clientX-g.cx,e.clientY-g.cy)/s0.dist,.2,5);d.s=Math.round(s*100)/100}
  else{const ddx=(e.clientX-g.x0)/s0.s,ddy=(e.clientY-g.y0)/s0.s;
   if(sx){const w=Math.max(24,s0.w0+sx*ddx);d.w=Math.round(w/pu*10)/10;if(sx<0)d.x=s0.x+(s0.w0-w)*s0.s/pu}
   if(sy){const h=Math.max(12,s0.h0+sy*ddy);d.hh=Math.round(h/pu*10)/10;if(sy<0)d.y=s0.y+(s0.h0-h)*s0.s/pu}}
  applyEl(sel.node,d);drawSel();return}
 const it=g.it,s0=g.s0;
 const a=-(s0.r)*Math.PI/180,dx=(e.clientX-g.x0)/pu,dy=(e.clientY-g.y0)/pu,lx=dx*Math.cos(a)-dy*Math.sin(a),ly=dx*Math.sin(a)+dy*Math.cos(a);
 let w=s0.w,h=s0.h;
 if(sx&&sy){ /* corners: grow evenly (Shift = stretch freely); words get bigger too */
  if(e.shiftKey&&it.k!=="text"){w=Math.max(20,s0.w+sx*lx);h=Math.max(12,s0.h+sy*ly)}
  else{let k=it.k==="text"?(s0.w+sx*lx)/s0.w:Math.max((s0.w+sx*lx)/s0.w,(s0.h+sy*ly)/s0.h);k=Math.max(k,24/Math.max(1,Math.min(s0.w,s0.h)),.05);w=s0.w*k;h=s0.h*k;if(it.k==="text"&&s0.fs)it.fs=clamp(Math.round(s0.fs*k*10)/10,6,300)}
 }else{if(sx)w=Math.max(20,s0.w+sx*lx);if(sy){h=Math.max(it.k==="text"?20:8,s0.h+sy*ly);if(it.k==="text")it.hset=1}}
 const ra=(s0.r)*Math.PI/180,ddx=sx*(w-s0.w)/2,ddy=sy*(h-s0.h)/2;
 const ccx=s0.x+s0.w/2+ddx*Math.cos(ra)-ddy*Math.sin(ra),ccy=s0.y+s0.h/2+ddx*Math.sin(ra)+ddy*Math.cos(ra);
 it.w=w;it.h=h;it.x=ccx-w/2;it.y=ccy-h/2;
 if(!(sx&&sy)&&!it.r&&!e.altKey){if(!g.T)g.T=targets(new Set([it.id]));const th=8/pu;let gx=null,gy=null;
  if(sx>0){const b=near([it.x+it.w],g.T.xs,th);if(b){it.w+=b.d;gx=b.t}}if(sx<0){const b=near([it.x],g.T.xs,th);if(b){it.x+=b.d;it.w-=b.d;gx=b.t}}
  if(sy>0){const b=near([it.y+it.h],g.T.ys,th);if(b){it.h+=b.d;gy=b.t}}if(sy<0){const b=near([it.y],g.T.ys,th);if(b){it.y+=b.d;it.h-=b.d;gy=b.t}}
  showGuides(gx,gy)}
 refreshItem(it);
}
view.addEventListener("wheel",e=>{if(!ON||!sel||sel.kind!=="item")return;const it=itemOf(sel.id);if(!it||it.k!=="pic"||!it.img)return;const n=nodeOfItem(it.id);if(!n||!n.contains(e.target))return;e.preventDefault();snapOnce();it.z=clamp((it.z||1)*Math.exp(-e.deltaY*.0015),it.fit==="whole"?0.3:1,8);refreshItem(it);panelSync();clearTimeout(wheelT);wheelT=setTimeout(save,300)},{passive:false});
let wheelT;
/* quick line up for one picked thing */
function quickAlign(v){if(!sel)return;snap();
 if(sel.kind==="item"){const it=itemOf(sel.id);if(!it||it.lk)return;const gr=GR(),m=gr.on?gr.m:20;
  if(v==="l")it.x=m;if(v==="c")it.x=500-it.w/2;if(v==="r")it.x=1000-m-it.w;
  if(v==="m"){const vr=view.getBoundingClientRect(),n=nodeOfItem(it.id),h=it.k==="text"&&n?n.offsetHeight/pu:it.h;it.y=((window.innerHeight/2)-vr.top)/pu-h/2}
  refreshItem(it);save();return}
 if(sel.kind!=="el")return;const n=sel.node,par=(n.parentElement&&n.parentElement!==document.body)?n.parentElement:view;const R=n.getBoundingClientRect(),Q=par.getBoundingClientRect();
 const cs=getComputedStyle(par),pl=parseFloat(cs.paddingLeft)||0,pr=parseFloat(cs.paddingRight)||0,pt=parseFloat(cs.paddingTop)||0,pb=parseFloat(cs.paddingBottom)||0;
 let dx=0,dy=0;if(v==="l")dx=Q.left+pl-R.left;if(v==="r")dx=Q.right-pr-R.right;if(v==="c")dx=(Q.left+pl+Q.right-pr)/2-(R.left+R.right)/2;
 if(v==="t")dy=Q.top+pt-R.top;if(v==="b")dy=Q.bottom-pb-R.bottom;if(v==="m")dy=(Q.top+pt+Q.bottom-pb)/2-(R.top+R.bottom)/2;
 const pe=PX(true),d=pe.el[sel.path]=pe.el[sel.path]||{};d.x=(d.x||0)+dx/pu;d.y=(d.y||0)+dy/pu;applyEl(n,d);cleanEl(pe,sel.path);save();drawSel()}
/* opening buttons while editing: the click goes through, editing stays on */
let passClick=false;
function openIt(n){const c=clickableOf(n);if(!c)return;if(typing)endTyping();deselect();passClick=true;try{c.click()}finally{passClick=false}setTimeout(()=>{apply();window.scrollTo({top:0})},30)}
/* file pickers must open from a real click (iPhone and Chrome need that) */
let clickAct=null,clickT;
function onClick(f){clickAct=f;clearTimeout(clickT);clickT=setTimeout(()=>{if(clickAct){const x=clickAct;clickAct=null;x()}},450)}
/* stop taps on the page from opening games while editing */
["click","dblclick","contextmenu","submit"].forEach(ev=>document.addEventListener(ev,e=>{if(!ON||passClick)return;const t=e.target;if(inUI(t))return;
 if(ev==="click"&&(e.metaKey||e.ctrlKey)&&inRoot(t)&&clickableOf(t)&&!t.closest(".pe-draw")){e.preventDefault();e.stopPropagation();openIt(t);return}if(inRoot(t)){e.preventDefault();e.stopPropagation();if(ev==="click"&&clickAct){const x=clickAct;clickAct=null;clearTimeout(clickT);x()}}},true));
document.addEventListener("dragstart",e=>{if(ON&&inRoot(e.target))e.preventDefault()},true);
document.addEventListener("keydown",e=>{
 if(!ON)return;
 if(typing){if(e.key==="Escape"||(e.key==="Enter"&&typing.kind==="el"&&!e.shiftKey)){e.preventDefault();endTyping()}return}
 if(/INPUT|TEXTAREA|SELECT/.test((e.target.tagName||""))||e.target.isContentEditable)return;
 const m=e.metaKey||e.ctrlKey;
 if(m&&e.key.toLowerCase()==="z"){e.preventDefault();e.shiftKey?redo():undo();return}
 if(m&&e.key.toLowerCase()==="y"){e.preventDefault();redo();return}
 if(m&&e.key.toLowerCase()==="v"&&CLIP){e.preventDefault();paste();return}
 if(m&&e.key.toLowerCase()==="a"){e.preventDefault();const p=P();if(p&&p.items.length)select({kind:"multi",ids:p.items.map(x=>x.id)});return}
 if(!sel)return;
 if(e.key==="Escape"){deselect();return}
 if(m&&e.key.toLowerCase()==="c"&&sel.kind!=="el"){e.preventDefault();act("clip");return}
 if(m&&e.key.toLowerCase()==="g"&&sel.kind==="multi"){e.preventDefault();act(e.shiftKey?"ungroup":"group");return}
 if(sel.kind==="multi"){if(e.key==="Delete"||e.key==="Backspace"){e.preventDefault();act("del");return}const ar0={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(ar0){e.preventDefault();snap();const st=e.shiftKey?10:1;sel.ids.map(itemOf).forEach(x=>{if(x&&!x.lk){x.x+=ar0[0]*st;x.y+=ar0[1]*st;refreshItem(x)}});save()}if(m&&e.key.toLowerCase()==="d"){e.preventDefault();act("copy")}return}
 if(m&&e.key.toLowerCase()==="d"&&sel.kind==="item"){e.preventDefault();act("copy");return}
 if((e.key==="Delete"||e.key==="Backspace")){e.preventDefault();act(sel.kind==="item"?"del":"delel");return}
 const ar={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
 if(ar){e.preventDefault();snap();const st=e.shiftKey?10:1;if(sel.kind==="item"){const it=itemOf(sel.id);it.x+=ar[0]*st;it.y+=ar[1]*st;refreshItem(it)}else{const p=PX(true),d=p.el[sel.path]=p.el[sel.path]||{};d.x=(d.x||0)+ar[0]*st;d.y=(d.y||0)+ar[1]*st;applyEl(sel.node,d);drawSel()}save()}
});
window.addEventListener("resize",()=>{clearTimeout(rzT);rzT=setTimeout(()=>{if(view.isConnected)apply()},120)});let rzT;

/* ---------- actions (toolbar + edit box) ---------- */
document.addEventListener("click",e=>{const b=e.target.closest(".pe-tools [data-t],.pe-panel [data-t]");if(!b||!ON)return;e.preventDefault();act(b.dataset.t,b.dataset.v)});
function act(a,v){
 if(!sel)return;
 if(sel.kind==="multi"||a==="lock"||a==="clip"){if(multiAct(a,v))return}
 const p=PX(true);
 const it=sel.kind==="item"?itemOf(sel.id):null;
 const d=sel.kind==="el"&&/^(fwd|back|hide|delel|restore)$/.test(a)?(p.el[sel.path]=p.el[sel.path]||{}):null;
 switch(a){
  case "panel":panelOpen();return;
  case "type":startTyping();return;
  case "photo":choosePic(it);return;
  case "adjust":adjust=!adjust;drawSel();panelDraw();return;
  case "bigger":{const par=chainOf(sel.node.parentElement||view)[0];if(par)select({kind:"el",node:par,path:pathOf(par)});return}
  case "copy":{snap();const c=JSON.parse(JSON.stringify(it));c.id=uid();c.x+=24;c.y+=24;p.items.push(c);save();drawItems();select({kind:"item",id:c.id});return}
  case "fwd":case "back":{snap();const up=a==="fwd";if(it){const i=p.items.indexOf(it);p.items.splice(i,1);if(up)p.items.push(it);else p.items.unshift(it);save();drawItems();select({kind:"item",id:it.id})}else{d.z=(d.z||0)+(up?1:-1);if(!d.z)delete d.z;applyEl(sel.node,d);cleanEl(p,sel.path);save();drawSel()}return}
  case "del":{snap();p.items=p.items.filter(x=>x!==it);save();drawItems();deselect();return}
  case "open":{openIt(sel.node);return}
  case "almenu":{const b=tools.querySelector('[data-t="almenu"]');const isEl=sel.kind==="el";const q=(v,ic,l)=>`<button type="button" data-qal="${v}">${ic}${l}</button>`;
   openMenu(b,(isEl?`<p class="pe-note" style="margin:2px 6px">Inside the section it sits in</p>`:`<p class="pe-note" style="margin:2px 6px">On the page</p>`)+q("l",IC.alL,"Left")+q("c",IC.alC,"Center")+q("r",IC.alR,"Right")+(isEl?q("t",IC.alT,"Top")+q("m",IC.alM,"Middle")+q("b",IC.alB,"Bottom"):q("m",IC.alM,"Middle of the screen")));
   const r=b.getBoundingClientRect();menu.style.top=Math.min(window.innerHeight-menu.offsetHeight-6,r.bottom+8)+"px";return}
  case "delel":{snap();d.del=true;applyEl(sel.node,d);save();deselect();say("Deleted. Undo, or More > Show deleted parts, brings it back.");return}
  case "restore":{snap();delete d.del;applyEl(sel.node,d);cleanEl(p,sel.path);save();drawSel();panelDraw();say("Brought back");return}
  case "hide":{snap();d.h=!d.h;if(!d.h)delete d.h;applyEl(sel.node,d);cleanEl(p,sel.path);save();drawSel();panelDraw();return}
 case "putbackM":return;
  case "putback":if(isM(sel.path)){snap();const path=sel.path;delete SP(true).el[path];save();resetMast();apply();const n=q(path);if(n)select({kind:"el",node:n,path});else deselect();return}
  {snap();delete p.el[sel.path];const path=sel.path;save();rerender();const n=q(path);if(n)select({kind:"el",node:n,path});else deselect();return}
  case "fit":{snap();it.fit=v;it.z=1;it.px=0;it.py=0;save();refreshItem(it);panelDraw();return}
  case "recenter":{snap();it.z=1;it.px=0;it.py=0;save();refreshItem(it);panelSync();return}
  case "frame":{snap();it.sh=v;save();refreshItem(it);panelDraw();return}
  case "shape":{snap();it.sh=v;save();refreshItem(it);panelDraw();return}
  case "font":{snap();it.font=v;save();refreshItem(it);panelDraw();return}
  case "bold":{snap();it.b=!it.b;save();refreshItem(it);panelDraw();return}
  case "ital":{snap();it.it=!it.it;save();refreshItem(it);panelDraw();return}
  case "align":{snap();it.al=v;save();refreshItem(it);panelDraw();return}
  case "ta":{snap();if(it){it.al=v;refreshItem(it)}else{const pe=PX(true),dd=pe.el[sel.path]=pe.el[sel.path]||{};if(v==="left")delete dd.ta;else dd.ta=v;applyEl(sel.node,dd);cleanEl(pe,sel.path)}save();drawSel();panelDraw();return}
  case "va":{snap();if(it){if(v){it.va=v;if(it.h*pu<(nodeOfItem(it.id)||{}).offsetHeight)it.h=(nodeOfItem(it.id).offsetHeight/pu)+40}else delete it.va;refreshItem(it)}else{const pe=PX(true),dd=pe.el[sel.path]=pe.el[sel.path]||{};if(v){dd.va=v;if(!dd.hh)dd.hh=Math.round(sel.node.offsetHeight/pu+40)}else{delete dd.va}applyEl(sel.node,dd);cleanEl(pe,sel.path)}save();drawSel();panelDraw();return}
  case "qal":{quickAlign(v);return}
  case "hol":{snap();it.hol=!it.hol;if(it.hol&&!it.sw)it.sw=4;save();refreshItem(it);panelDraw();return}
  case "svreset":{if(sel.kind!=="el")return;snap();const p2=PX(true),d2=p2.el[sel.path];if(d2){delete d2.sv;applyEl(sel.node,d2);cleanEl(p2,sel.path)}save();panelDraw();return}
  case "nopic":{snap();it.img=null;save();refreshItem(it);panelDraw();return}
 }
}
/* colors */
function setColor(key,val){
 if(!sel||sel.kind==="multi")return;const p=PX(true);snapOnce();
 if(sel.kind==="item"){const it=itemOf(sel.id);if(val==null&&key==="bc"){it.bw=0}else if(val==null&&key==="st"){it.sw=0}else{it[key]=val;if(key==="fill")it.hol=false;if(key==="bc"&&!it.bw)it.bw=4;if(key==="st"&&!it.sw)it.sw=4}refreshItem(it)}
 else{const d=p.el[sel.path]=p.el[sel.path]||{};if(val==null)delete d[key];else d[key]=val;applyEl(sel.node,d);cleanEl(p,sel.path)}
 save();panelDraw();
}
let snapT=0;function snapOnce(){const n=Date.now();if(n-snapT>800)snap();snapT=n}

/* ---------- adding things ---------- */
function visibleSpot(w,h){const vr=view.getBoundingClientRect(),top=Math.max(0,vr.top),bot=Math.max(top+100,Math.min(window.innerHeight-90,vr.bottom));const cy=(top+bot)/2-vr.top;return {x:500-w/2,y:Math.max(0,cy/pu-h/2)}}
function addItem(it){snap();const p=P(1);it.id=uid();const s=visibleSpot(it.w,it.h||60);it.x=s.x;it.y=s.y;p.items.push(it);save();drawItems();select({kind:"item",id:it.id});return it}
function addText(kind){const pr={h:{t:"Heading",font:"Fraunces",fs:56},s:{t:"Subheading",font:"Inter",fs:34,b:true},p:{t:"Type your words",font:"Inter",fs:24},w:{t:"A little note",font:"Handwriting",fs:34},n:{t:"Sticky note",font:"Handwriting",fs:28,bg:"#ffef8a"}}[kind];const it=addItem(Object.assign({k:"text",w:kind==="h"?520:kind==="n"?260:420,h:60,c:"#13201f",al:kind==="n"?"center":"left"},pr));setTimeout(startTyping,30);return it}
function addShape(sh){return addItem({k:"shape",sh,w:sh==="line"||sh==="dash"?300:200,h:sh==="line"||sh==="dash"?20:200,fill:"#3dc1d3",st:"#13201f",sw:sh==="line"||sh==="dash"?6:4})}
let pendingPic=null;
const fileIn=document.createElement("input");fileIn.type="file";fileIn.accept="image/*";fileIn.hidden=true;document.body.appendChild(fileIn);
function choosePic(it){pendingPic=it||null;fileIn.value="";fileIn.click()}
fileIn.addEventListener("change",async()=>{const f=fileIn.files&&fileIn.files[0];if(!f)return;
 const r=await shrink(f);if(!r){say("That picture couldn't be opened. Try a JPG or PNG.");return}
 const id=uid();await putImg(id,r.data);
 let it=pendingPic&&itemOf(pendingPic.id);
 if(it){snap();it.img=id;it.iw=r.w;it.ih=r.h;it.z=1;it.px=0;it.py=0;save();refreshItem(it);panelDraw()}
 else{const w=340,h=Math.round(clamp(w*r.h/r.w,120,520));it=addItem({k:"pic",w,h,img:id,iw:r.w,ih:r.h,z:1,px:0,py:0,fit:"fill",sh:"round",bw:0,bc:"#13201f"})}
 pendingPic=null;
});
function shrink(f){return new Promise(res=>{const u=URL.createObjectURL(f),im=new Image();im.onload=()=>{const M=1600,k=Math.min(1,M/Math.max(im.naturalWidth,im.naturalHeight)),w=Math.round(im.naturalWidth*k),h=Math.round(im.naturalHeight*k);const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").drawImage(im,0,0,w,h);const png=/png|gif|webp/.test(f.type)&&f.size<1500000;let data;try{data=c.toDataURL(png?"image/png":"image/jpeg",.86)}catch(e){data=null}URL.revokeObjectURL(u);res(data?{data,w,h}:null)};im.onerror=()=>{URL.revokeObjectURL(u);res(null)};im.src=u})}

/* ---------- several things at once ---------- */
function toggleMulti(id){let ids=sel&&sel.kind==="multi"?sel.ids.slice():sel&&sel.kind==="item"?[sel.id]:[];const it=itemOf(id);const grp=it&&it.g?P().items.filter(x=>x.g===it.g).map(x=>x.id):[id];
 const on=grp.every(x=>ids.includes(x));ids=on?ids.filter(x=>!grp.includes(x)):ids.concat(grp.filter(x=>!ids.includes(x)));select(ids.length?{kind:"multi",ids,drill:true}:null)}
function multiAct(a,v){
 const p=P(true);const its=sel.kind==="multi"?sel.ids.map(itemOf).filter(Boolean):sel.kind==="item"?[itemOf(sel.id)].filter(Boolean):[];
 if(a==="clip"){if(!its.length)return true;CLIP=JSON.parse(JSON.stringify(its));lsSet(LS+"-clip",CLIP);say(`Copied ${its.length}. Go to any page and tap Paste.`);palDraw();barState();return true}
 if(a==="lock"){if(!its.length)return true;snap();const all=its.every(x=>x.lk);its.forEach(x=>{if(all)delete x.lk;else x.lk=true});save();drawItems();select(sel.kind==="multi"?{kind:"multi",ids:sel.ids,drill:true}:{kind:"item",id:sel.id,drill:true});say(all?"Unlocked":"Locked in place");return true}
 if(sel.kind!=="multi")return false;
 if(a==="group"){snap();const gid=uid();its.forEach(x=>x.g=gid);save();say("Grouped. Tapping any of them picks up the whole group.");drawSel();return true}
 if(a==="ungroup"){snap();its.forEach(x=>delete x.g);save();drawSel();return true}
 if(a==="al"){snap();const R=selRect();const L=R.l/pu,T=R.t/pu,W=R.w/pu,H=R.h/pu;its.forEach(x=>{if(x.lk)return;const n=nodeOfItem(x.id),h=x.k==="text"&&n?n.offsetHeight/pu:x.h;
   if(v==="l")x.x=L;if(v==="r")x.x=L+W-x.w;if(v==="c")x.x=L+W/2-x.w/2;if(v==="t")x.y=T;if(v==="b")x.y=T+H-h;if(v==="m")x.y=T+H/2-h/2;refreshItem(x)});save();return true}
 if(a==="dist"){if(its.length<3)return true;snap();const hz=v==="h",hOf=x=>{const n=nodeOfItem(x.id);return x.k==="text"&&n?n.offsetHeight/pu:x.h};const L=its.filter(x=>!x.lk).sort((a,b)=>hz?a.x-b.x:a.y-b.y);if(L.length<3)return true;
  const first=L[0],last=L[L.length-1],span=hz?(last.x+last.w)-first.x:(last.y+hOf(last))-first.y,sum=L.reduce((t,x)=>t+(hz?x.w:hOf(x)),0),gap=(span-sum)/(L.length-1);let pos=hz?first.x:first.y;
  L.forEach(x=>{if(hz){x.x=pos;pos+=x.w+gap}else{x.y=pos;pos+=hOf(x)+gap}refreshItem(x)});save();say("Spaced evenly");return true}
 if(a==="copy"){snap();const add=cloneItems(its,24);p.items.push(...add);save();drawItems();select({kind:"multi",ids:add.map(x=>x.id),drill:true});return true}
 if(a==="del"){snap();const ids=new Set(sel.ids);p.items=p.items.filter(x=>!ids.has(x.id));save();drawItems();deselect();return true}
 if(a==="fwd"||a==="back"){snap();const rest=p.items.filter(x=>!its.includes(x));p.items=a==="fwd"?rest.concat(its):its.concat(rest);save();drawItems();select({kind:"multi",ids:sel.ids,drill:true});return true}
 return true;
}
function cloneItems(list,off){const gm={};return list.map(x=>{const c=JSON.parse(JSON.stringify(x));c.id=uid();if(c.g)c.g=gm[c.g]||(gm[c.g]=uid());c.x+=off;c.y+=off;return c})}
let CLIP=lsGet(LS+"-clip",null);let SHOWDEL=false;
function paste(){if(!CLIP||!CLIP.length)return;snap();const p=P(1);const add=cloneItems(CLIP,20);
 const vs=visibleSpot(0,0);let a=1e9,b=1e9;add.forEach(x=>{a=Math.min(a,x.x);b=Math.min(b,x.y)});const top=vs.y-100;if(b<top-400||b>top+600)add.forEach(x=>x.y+=top-b);
 p.items.push(...add);save();drawItems();setTool("move");select(add.length>1?{kind:"multi",ids:add.map(x=>x.id),drill:true}:{kind:"item",id:add[0].id,drill:true});say(`Pasted ${add.length}`)}

/* ---------- Tools box: draw, cover, cut and more right on the page ---------- */
const TOOLS=[["move","Pick and move",IC.move],["multi","Pick several",IC.multi],["cut","Cut & move",IC.cut],["text","Text",IC.text],["note","Sticky note",IC.note],["pen","Pen",IC.pen],["hl","Marker",IC.marker],["box","Box",IC.box],["cover","Cover up",IC.cover],["shape","Shape",IC.shape],["erase","Eraser",IC.erase],["pic","Picture",IC.pic],["frame","Frame",IC.frame],["grid","Snap & grid",IC.gridI]];
let GRIDV=false;
let TOOL="move";
const TS=Object.assign({pen:{c:"#13201f",lw:4},hl:{c:"#ffd60a",lw:24},box:{c:"#ff5a5f",lw:4},cover:{c:"#ffffff"},shape:{sh:"circle",fill:"#3dc1d3",st:"#13201f"},text:{c:"#13201f",font:"Inter"},note:{bg:"#ffef8a"},cut:{keep:false}},lsGet(LS+"-tools",{}));
const saveTS=()=>lsSet(LS+"-tools",TS);
const pal=document.createElement("div");pal.className="pe-pal";pal.hidden=true;pal.setAttribute("role","toolbar");pal.setAttribute("aria-label","Tools");
pal.innerHTML=`<div class="pe-ph2"><span>Tools</span><button type="button" data-pl="min" title="Shrink" aria-label="Shrink">${IC.min}</button><button type="button" data-pl="x" title="Close" aria-label="Close">${IC.x}</button></div><div class="pe-tgrid"></div><div class="pe-topt"></div>`;
document.body.appendChild(pal);
let PL=lsGet(LS+"-pal",{x:null,y:null,small:false,open:true});
function placePal(){const w=pal.offsetWidth||240,h=pal.offsetHeight||200;let x=PL.x,y=PL.y;const ph=window.innerWidth<480;if(x==null){x=ph?6:14;y=ph?6:120}x=clamp(x,4,Math.max(4,window.innerWidth-w-4));y=clamp(y,4,Math.max(4,window.innerHeight-60));pal.style.left=x+"px";pal.style.top=y+"px";pal.classList.toggle("small",!!PL.small)}
function palDraw(){
 if(!ON||!PL.open){pal.hidden=true;return}
 pal.hidden=false;
 pal.querySelector(".pe-tgrid").innerHTML=TOOLS.map(([k,l,ic])=>`<button type="button" data-tl="${k}" aria-pressed="${k==="grid"?GRIDV:TOOL===k&&!GRIDV}" title="${l}">${ic}<span>${l}</span></button>`).join("");
 const o=pal.querySelector(".pe-topt");const cs=(key,cur,list)=>`<div class="pe-row">${(list||PAL).map(c=>`<button type="button" class="pe-sw" style="background:${c}" data-ts="${key}" data-v="${c}" aria-label="Color ${c}" aria-pressed="${(cur||"").toLowerCase()===c}"></button>`).join("")}<label class="pe-any"><input type="color" data-tsa="${key}" value="${/^#[0-9a-f]{6}$/i.test(cur||"")?cur:"#ff4fa3"}" aria-label="Any color"></label></div>`;
 const th=(key,vals,cur)=>`<div class="pe-row">${["Thin","Medium","Thick"].map((l,i)=>`<button type="button" class="pe-b" data-ts="${key}" data-v="${vals[i]}" aria-pressed="${cur===vals[i]}">${l}</button>`).join("")}</div>`;
 let h="";
 if(TOOL==="move")h=`<p class="pe-note">Tap anything to pick it, tap again to type or adjust. Shift-click (or Pick several) to pick more than one.</p>`;
 if(TOOL==="multi")h=`<p class="pe-note">Tap things to add or take them out. Drag across an empty spot to pick everything in a box. Then drag any of them to move them together.</p><div class="pe-row"><button type="button" class="pe-b" data-tx="all">Pick everything I added</button></div>`;
 if(TOOL==="cut")h=`<div class="pe-row"><button type="button" class="pe-b" data-ts="cut.keep" data-v="" aria-pressed="${!TS.cut.keep}">Cut out</button><button type="button" class="pe-b" data-ts="cut.keep" data-v="1" aria-pressed="${!!TS.cut.keep}">Copy, leave it</button></div><p class="pe-note">Drag a box around any part of the page. It lifts out as a picture you can move, resize or copy to another page.</p>`;
 if(TOOL==="text")h=`<h4>Color</h4>`+cs("text.c",TS.text.c)+`<div class="pe-row">${FONTS.map(f=>`<button type="button" class="pe-b" data-ts="text.font" data-v="${f[0]}" aria-pressed="${TS.text.font===f[0]}" style="font-family:${f[1].replace(/"/g,"'")}">${f[0]}</button>`).join("")}</div><p class="pe-note">Tap or drag on the page where the words go.</p>`;
 if(TOOL==="note")h=`<h4>Note color</h4>`+cs("note.bg",TS.note.bg,["#ffef8a","#ffc2d4","#bde8ff","#c8f2c2","#ffd8a8","#ffffff"])+`<p class="pe-note">Tap or drag on the page to stick a note.</p>`;
 if(TOOL==="pen")h=`<h4>Color</h4>`+cs("pen.c",TS.pen.c)+th("pen.lw",[2,4,9],TS.pen.lw)+`<p class="pe-note">Draw right on the page.</p>`;
 if(TOOL==="hl")h=`<h4>Color</h4>`+cs("hl.c",TS.hl.c,["#ffd60a","#9ff0a0","#9fd8ff","#ffb3d1","#ffa94d"])+th("hl.lw",[14,24,40],TS.hl.lw);
 if(TOOL==="box")h=`<h4>Color</h4>`+cs("box.c",TS.box.c)+th("box.lw",[2,4,9],TS.box.lw)+`<p class="pe-note">Drag to draw a box around something.</p>`;
 if(TOOL==="cover")h=`<h4>Cover color</h4>`+cs("cover.c",TS.cover.c)+`<p class="pe-note">Drag over anything to cover it up. White works like white-out.</p>`;
 if(TOOL==="shape")h=`<div class="pe-shp">${Object.keys(SH).map(k=>`<button type="button" data-ts="shape.sh" data-v="${k}" title="${SHN[k]}" aria-label="${SHN[k]}" aria-pressed="${TS.shape.sh===k}">${shapeIcon(k)}</button>`).join("")}</div><h4>Fill</h4>`+cs("shape.fill",TS.shape.fill)+`<h4>Outline</h4>`+cs("shape.st",TS.shape.st)+`<p class="pe-note">Drag on the page to draw it.</p>`;
 if(TOOL==="erase")h=`<p class="pe-note">Tap or drag over things you added (drawings, notes, shapes, pictures) to erase them. Undo brings them back.</p>`;
 if(TOOL==="frame")h=`<p class="pe-note">Drag on the page to draw a picture frame, then pick a picture for it.</p>`;
 if(GRIDV){const gr=GR(),gb=(k,v,l)=>`<button type="button" class="pe-b" data-gr="${k}" data-v="${v}" aria-pressed="${String(gr[k])===String(v)}">${l}</button>`;
  h=`<div class="pe-row">${gb("smart",true,"Snap to other things")}${gb("smart",false,"Don't")}</div><p class="pe-note">Pink lines show when edges or centers line up. Hold Alt (Option) while dragging on a computer to skip snapping.</p>
  <h4>Layout grid</h4><div class="pe-row">${gb("on",false,"Off")}${gb("on",true,"On")}</div>`+(gr.on?`<h4>Columns</h4><div class="pe-row">${[2,3,4,6,12].map(n=>gb("cols",n,n)).join("")}</div><h4>Space between</h4><div class="pe-row">${gb("gap",10,"Tight")}${gb("gap",20,"Normal")}${gb("gap",40,"Wide")}</div><h4>Side margins</h4><div class="pe-row">${gb("m",20,"Small")}${gb("m",40,"Normal")}${gb("m",80,"Wide")}</div><h4>Row lines</h4><div class="pe-row">${gb("rows",0,"Off")}${gb("rows",20,"Close")}${gb("rows",40,"Far")}</div><p class="pe-note">Things snap into the columns and rows. The grid only shows while you edit and is the same on every page.</p>`:`<p class="pe-note">Turn on a column grid that things snap into, like a page template.</p>`);}
 if(CLIP&&CLIP.length)h+=`<div class="pe-row"><button type="button" class="pe-b" data-tx="paste">${IC.paste}Paste (${CLIP.length})</button></div>`;
 o.innerHTML=h;placePal();
}
pal.addEventListener("click",e=>{
 const pl=e.target.closest("[data-pl]");if(pl){if(pl.dataset.pl==="min")PL.small=!PL.small;else{PL.open=false;setTool("move")}lsSet(LS+"-pal",PL);palDraw();barState();return}
 const tl=e.target.closest("[data-tl]");if(tl){const k=tl.dataset.tl;if(k==="pic"){choosePic(null);return}if(k==="grid"){GRIDV=!GRIDV;palDraw();return}GRIDV=false;setTool(TOOL===k&&k!=="move"?"move":k);return}
 const gb=e.target.closest("[data-gr]");if(gb){snap();const sp=SP(true);const gr=GR();let v=gb.dataset.v;v=v==="true"?true:v==="false"?false:+v;gr[gb.dataset.gr]=v;sp.grid=gr;save([SITE]);drawItems();if(sel)drawSel();palDraw();return}
 const ts=e.target.closest("[data-ts]");if(ts){const [a,b]=ts.dataset.ts.split(".");let v=ts.dataset.v;if(b==="lw")v=+v;if(b==="keep")v=!!v;TS[a][b]=v;saveTS();palDraw();return}
 const tx=e.target.closest("[data-tx]");if(tx){if(tx.dataset.tx==="paste")paste();else{const p=P();setTool("move");if(p&&p.items.length)select({kind:"multi",ids:p.items.map(x=>x.id),drill:true})}}
});
pal.addEventListener("input",e=>{const k=e.target.dataset.tsa;if(!k)return;const [a,b]=k.split(".");TS[a][b]=e.target.value;saveTS()});
pal.addEventListener("change",e=>{if(e.target.dataset.tsa)palDraw()});
(()=>{const hb=pal.querySelector(".pe-ph2");let d=null;
 hb.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;const r=pal.getBoundingClientRect();d={dx:e.clientX-r.left,dy:e.clientY-r.top};hb.setPointerCapture(e.pointerId);e.preventDefault()});
 hb.addEventListener("pointermove",e=>{if(!d)return;PL.x=e.clientX-d.dx;PL.y=e.clientY-d.dy;placePal()});
 hb.addEventListener("pointerup",()=>{if(d){d=null;lsSet(LS+"-pal",PL)}});
})();

/* drawing layer: covers the page while a drawing tool is on, so taps draw instead of picking */
const draw=document.createElement("div");draw.className="pe-draw";
function drawOn(){return ON&&TOOL!=="move"}
function placeDraw(){if(drawOn()){if(draw.parentNode!==view)view.appendChild(draw);draw.style.height=Math.max(view.scrollHeight,view.offsetHeight)+"px";draw.dataset.tool=TOOL}else if(draw.parentNode)draw.remove()}
function setTool(t){TOOL=t;if(t!=="move"&&t!=="multi"&&sel&&sel.kind==="el")deselect();if(typing)endTyping();placeDraw();palDraw();drawSel()}
const vpt=e=>{const vr=view.getBoundingClientRect();return {x:(e.clientX-vr.left)/pu,y:(e.clientY-vr.top)/pu}};
function itemUnder(e){draw.style.pointerEvents="none";const el=document.elementFromPoint(e.clientX,e.clientY);draw.style.pointerEvents="";const n=el&&el.closest&&el.closest(".pe-item");return n&&itemOf(n.dataset.id)}
function pushItem(it){const p=P(1);it.id=it.id||uid();p.items.push(it);return it}
let D=null;
draw.addEventListener("pointerdown",e=>{
 if(!ON)return;e.preventDefault();e.stopPropagation();closeMenus();if(typing)endTyping();
 let pt=vpt(e);const DT=(TOOL==="pen"||TOOL==="hl"||TOOL==="erase"||TOOL==="multi")?null:targets();if(DT&&!e.altKey){const sp=snapPt(pt.x,pt.y,DT);pt={x:sp.x,y:sp.y};showGuides(sp.gx,sp.gy)}D={x0:pt.x,y0:pt.y,pid:e.pointerId,cx:e.clientX,cy:e.clientY,T:DT};try{draw.setPointerCapture(e.pointerId)}catch(x){}
 if(TOOL==="pen"||TOOL==="hl"){D.pts=[pt.x,pt.y];D.svg=document.createElementNS("http://www.w3.org/2000/svg","svg");D.svg.setAttribute("class","pe-live");D.path=document.createElementNS("http://www.w3.org/2000/svg","path");const T=TS[TOOL];D.path.setAttribute("fill","none");D.path.setAttribute("stroke",T.c);D.path.setAttribute("stroke-width",T.lw*pu);D.path.setAttribute("stroke-linecap","round");D.path.setAttribute("stroke-linejoin","round");if(TOOL==="hl")D.path.setAttribute("stroke-opacity",".4");D.svg.appendChild(D.path);draw.appendChild(D.svg);return}
 if(TOOL==="erase"){snap();D.n=0;eraseAt(e);return}
 if(TOOL==="multi"){const it=itemUnder(e);if(it){if(sel&&sel.kind==="multi"&&sel.ids.includes(it.id)&&!e.shiftKey){D.mv=true;D.its=sel.ids.map(itemOf).filter(x=>x&&!x.lk);D.s0=D.its.map(x=>[x.x,x.y])}else D.tog=it.id;return}}
 D.box=document.createElement("div");D.box.className="pe-rub"+(TOOL==="cut"?" cut":"");draw.appendChild(D.box);
});
draw.addEventListener("pointermove",e=>{
 if(!D||e.pointerId!==D.pid)return;let pt=vpt(e);
 if(D.pts){const a=D.pts,lx=a[a.length-2],ly=a[a.length-1];if(Math.hypot(pt.x-lx,pt.y-ly)>1.2){a.push(+pt.x.toFixed(1),+pt.y.toFixed(1));let d="M"+a[0]*pu+" "+a[1]*pu;for(let i=2;i<a.length;i+=2)d+="L"+a[i]*pu+" "+a[i+1]*pu;D.path.setAttribute("d",d)}return}
 if(TOOL==="erase"){eraseAt(e);return}
 if(D.mv){if(!D.started){snap();D.started=true}const dx=pt.x-D.x0,dy=pt.y-D.y0;D.its.forEach((x,i)=>{x.x=D.s0[i][0]+dx;x.y=D.s0[i][1]+dy;const n=nodeOfItem(x.id);if(n)layoutItem(n,x)});drawSel();return}
 if(D.box){if(D.T&&!e.altKey){const sp=snapPt(pt.x,pt.y,D.T);pt.x=sp.x;pt.y=sp.y;showGuides(sp.gx,sp.gy)}const r={x:Math.min(pt.x,D.x0),y:Math.min(pt.y,D.y0),w:Math.abs(pt.x-D.x0),h:Math.abs(pt.y-D.y0)};D.r=r;Object.assign(D.box.style,{left:r.x*pu+"px",top:r.y*pu+"px",width:r.w*pu+"px",height:r.h*pu+"px"})}
});
draw.addEventListener("pointerup",endDraw);draw.addEventListener("pointercancel",endDraw);
function eraseAt(e){const it=itemUnder(e);if(it&&!it.lk){const p=P();p.items=p.items.filter(x=>x!==it);D.n++;if(sel&&(sel.id===it.id||(sel.ids||[]).includes(it.id)))deselect(true);drawItems()}}
function endDraw(e){
 if(!D||e.pointerId!==D.pid)return;const d=D;D=null;showGuides(null,null);if(d.box)d.box.remove();if(d.svg)d.svg.remove();
 if(d.pts){if(d.pts.length<2)return;snap();const a=d.pts,T=TS[TOOL],m=T.lw/2;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let i=0;i<a.length;i+=2){x0=Math.min(x0,a[i]);x1=Math.max(x1,a[i]);y0=Math.min(y0,a[i+1]);y1=Math.max(y1,a[i+1])}
  x0-=m;y0-=m;x1+=m;y1+=m;const w=Math.max(4,x1-x0),h=Math.max(4,y1-y0);const pts=[];for(let i=0;i<a.length;i+=2)pts.push(Math.round((a[i]-x0)/w*1000),Math.round((a[i+1]-y0)/h*1000));
  pushItem({k:"ink",x:x0,y:y0,w,h,pts,c:T.c,lw:T.lw,hl:TOOL==="hl"});save();drawItems();return}
 if(TOOL==="erase"){if(d.n)save();else UNDO[pk]&&UNDO[pk].pop();barState();return}
 if(TOOL==="multi"){if(d.mv){if(d.started)save();return}if(d.tog){toggleMulti(d.tog);return}
  const r=d.r;if(!r||r.w<4||r.h<4){deselect();return}const p=P();const ids=(p?p.items:[]).filter(x=>x.x<r.x+r.w&&x.x+x.w>r.x&&x.y<r.y+r.h&&x.y+(x.h||30)>r.y).map(x=>x.id);
  if(sel&&sel.kind==="multi"&&e.shiftKey)ids.push(...sel.ids.filter(x=>!ids.includes(x)));select(ids.length?{kind:"multi",ids,drill:true}:null);return}
 let r=d.r;const tiny=!r||r.w<8||r.h<8;
 if(TOOL==="cut"){if(!tiny)cutOut(r);return}
 const dflt={text:[360,50],note:[240,170],box:[240,160],cover:[240,80],shape:[180,180],frame:[300,220]}[TOOL]||[200,120];
 if(tiny)r={x:d.x0-(TOOL==="text"?0:dflt[0]/2),y:d.y0-(TOOL==="text"?dflt[1]/2:dflt[1]/2),w:dflt[0],h:dflt[1]};
 snap();let it;
 if(TOOL==="text")it=pushItem({k:"text",x:r.x,y:r.y,w:Math.max(160,r.w),h:r.h,t:"",font:TS.text.font,fs:28,c:TS.text.c,al:"left"});
 else if(TOOL==="note")it=pushItem({k:"text",x:r.x,y:r.y,w:Math.max(140,r.w),h:r.h,t:"",font:"Handwriting",fs:28,c:"#13201f",bg:TS.note.bg,al:"center",note:1});
 else if(TOOL==="box")it=pushItem({k:"shape",sh:"rect",x:r.x,y:r.y,w:r.w,h:r.h,hol:true,st:TS.box.c,sw:TS.box.lw,fill:"#ffffff"});
 else if(TOOL==="cover")it=pushItem({k:"shape",sh:"rect",x:r.x,y:r.y,w:r.w,h:r.h,fill:TS.cover.c,sw:0,st:"#13201f",cover:1});
 else if(TOOL==="shape"){const ln=TS.shape.sh==="line"||TS.shape.sh==="dash";it=pushItem({k:"shape",sh:TS.shape.sh,x:r.x,y:r.y,w:r.w,h:ln?Math.max(12,r.h):r.h,fill:TS.shape.fill,st:TS.shape.st,sw:ln?6:4})}
 else if(TOOL==="frame")it=pushItem({k:"pic",x:r.x,y:r.y,w:r.w,h:r.h,img:null,z:1,px:0,py:0,fit:"fill",sh:"round",bw:0,bc:"#13201f"});
 if(!it)return;save();drawItems();
 if(TOOL==="text"||TOOL==="note"){setTool("move");select({kind:"item",id:it.id,drill:true});setTimeout(startTyping,20);return}
 if(TOOL==="frame"){setTool("move");select({kind:"item",id:it.id,drill:true});onClick(()=>choosePic(it));return}
}
/* Cut & move: take a picture of that part of the page */
let h2c=null;
function loadH2C(){return h2c||(h2c=new Promise((res,rej)=>{if(window.html2canvas)return res(window.html2canvas);const sc=document.createElement("script");sc.src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";sc.onload=()=>res(window.html2canvas);sc.onerror=()=>{h2c=null;rej(new Error("load"))};document.head.appendChild(sc)}))}
async function cutOut(r){
 const keep=!!TS.cut.keep;say(keep?"Copying...":"Cutting...");
 try{const H=await loadH2C();const S=Math.min(2,Math.max(1,window.devicePixelRatio||1));
  const full=await H(view,{scale:S,backgroundColor:null,useCORS:true,logging:false,ignoreElements:el=>!!(el.classList&&(el.classList.contains("pe-draw")||el.classList.contains("pe-sel")||el.classList.contains("pe-tools")||el.classList.contains("pe-guide")))});
  const sx=Math.round(r.x*pu*S),sy=Math.round(r.y*pu*S),cw=Math.max(1,Math.round(r.w*pu*S)),ch=Math.max(1,Math.round(r.h*pu*S));
  const c=document.createElement("canvas");c.width=cw;c.height=ch;const cx=c.getContext("2d");cx.drawImage(full,sx,sy,cw,ch,0,0,cw,ch);
  let bg=getComputedStyle(document.body).backgroundColor;try{const px=full.getContext("2d").getImageData(Math.max(0,sx+1),Math.max(0,sy+1),1,1).data;if(px[3]>200)bg=`rgb(${px[0]},${px[1]},${px[2]})`}catch(x){}
  const data=c.toDataURL("image/png");const id=uid();await putImg(id,data);
  snap();if(!keep)pushItem({k:"shape",sh:"rect",x:r.x,y:r.y,w:r.w,h:r.h,fill:bg,sw:0,st:"#13201f",cover:1});
  const piece=pushItem({k:"pic",x:r.x+(keep?16:0),y:r.y+(keep?16:0),w:r.w,h:r.h,img:id,iw:cw,ih:ch,z:1,px:0,py:0,fit:"fill",sh:"rect",bw:0,bc:"#13201f"});
  save();drawItems();setTool("move");select({kind:"item",id:piece.id,drill:true});say(keep?"Copied. Drag the copy where you want it.":"Cut out. Drag it where you want it.");
 }catch(x){console.warn(x);say("Couldn't cut that part. Check your internet and try again.")}
}

/* ---------- floating edit box ---------- */
const panel=document.createElement("div");panel.className="pe-panel";panel.hidden=true;panel.setAttribute("role","dialog");panel.setAttribute("aria-label","Edit box");
panel.innerHTML=`<div class="pe-ph2"><span>Edit</span><button type="button" data-pp="min" title="Shrink" aria-label="Shrink">${IC.min}</button><button type="button" data-pp="x" title="Close" aria-label="Close">${IC.x}</button></div><div class="pe-pb"></div>`;
document.body.appendChild(panel);
let PP=lsGet(LS+"-panel",{x:null,y:null,small:false,open:false});
function placePanel(){const w=panel.offsetWidth||300,h=panel.offsetHeight||300;let x=PP.x,y=PP.y;if(x==null){x=window.innerWidth-w-14;y=window.innerWidth<480?window.innerHeight-h-64:90}x=clamp(x,4,Math.max(4,window.innerWidth-w-4));y=clamp(y,4,Math.max(4,window.innerHeight-60));panel.style.left=x+"px";panel.style.top=y+"px";panel.classList.toggle("small",!!PP.small)}
function panelOpen(){PP.open=true;lsSet(LS+"-panel",PP);panelDraw()}
function boxSection(cur){const ab=(t,v,l,on)=>`<button type="button" class="pe-b" data-t="${t}" data-v="${v}" aria-pressed="${!!on}">${l}</button>`;
 return `<h4>Text in its box</h4><div class="pe-row">${ab("ta","left",IC.alL+"Left",(cur.ta||"left")==="left")}${ab("ta","center",IC.alC+"Center",cur.ta==="center")}${ab("ta","right",IC.alR+"Right",cur.ta==="right")}${ab("ta","justify","Even edges",cur.ta==="justify")}</div>
 <div class="pe-row">${ab("va","top",IC.alT+"Top",cur.va==="top")}${ab("va","middle",IC.alM+"Middle",cur.va==="middle")}${ab("va","bottom",IC.alB+"Bottom",cur.va==="bottom")}${cur.va?ab("va","","Off",false):""}</div>`
 +`<label class="pe-sl">Space inside<input type="range" data-s="pad" min="0" max="80" step="1" value="${cur.pad||0}"><output>${cur.pad||0}</output></label>`
 +`<label class="pe-sl">Line spacing<input type="range" data-s="lh" min="0.8" max="2.6" step="0.05" value="${cur.lh||1.25}"><output>${cur.lh||1.25}</output></label>`
 +`<label class="pe-sl">Letter spacing<input type="range" data-s="ls" min="-2" max="12" step="0.5" value="${cur.ls||0}"><output>${cur.ls||0}</output></label>`
 +`<p class="pe-note">Top, Middle and Bottom work when the box is taller than the words. Drag the bottom bar to make it taller.</p>`}
function panelDraw(){
 if(!ON||!sel||!PP.open||sel.kind==="multi"){panel.hidden=true;return}
 panel.hidden=false;const b=panel.querySelector(".pe-pb");const it=sel.kind==="item"?itemOf(sel.id):null;
 const title=panel.querySelector(".pe-ph2 span");
 const sw=(key,cur,none)=>`<div class="pe-row">${none?`<button type="button" class="pe-sw none" data-c="${key}" data-v="" title="None" aria-label="None" aria-pressed="${!cur||cur==="none"}"></button>`:""}${PAL.map(c=>`<button type="button" class="pe-sw" style="background:${c}" data-c="${key}" data-v="${c}" title="${c}" aria-label="Color ${c}" aria-pressed="${(cur||"").toLowerCase()===c}"></button>`).join("")}<label class="pe-any">Any color <input type="color" data-ca="${key}" value="${/^#[0-9a-f]{6}$/i.test(cur||"")?cur:"#ff4fa3"}"></label></div>`;
 const sl=(key,lab,min,max,step,val,unit)=>{const L=`<label class="pe-sl"${key==="fs"?' style="flex:1;min-width:0"':""}>${lab}<input type="range" data-s="${key}" min="${min}" max="${max}" step="${step}" value="${val}"><output>${Math.round(val*100)/100}${unit||""}</output></label>`;if(key!=="fs")return L;const B=(d,t,a)=>`<button type="button" data-step="${d}" data-for="${key}" aria-label="${a}" title="${a}" style="flex:none;width:38px;height:38px;border:2px solid #13201f;border-radius:10px;background:#fff;color:#13201f;font:900 22px/1 Nunito,system-ui,sans-serif;cursor:pointer;padding:0">${t}</button>`;return `<div class="pe-slrow" style="display:flex;align-items:flex-end;gap:6px">${B(-1,"&minus;","Smaller text")}${L}${B(1,"+","Bigger text")}</div>`};
 const btn=(t,v,lab,icon,pressed,cls)=>`<button type="button" class="pe-b${cls?" "+cls:""}" data-t="${t}"${v!=null?` data-v="${v}"`:""}${pressed!=null?` aria-pressed="${!!pressed}"`:""}>${icon||""}${lab}</button>`;
 let h="";
 if(it&&it.k==="pic"){
  title.textContent="Picture frame";
  h+=`<div class="pe-row">${btn("photo",null,it.img?"Change picture":"Choose picture",IC.pic)}${it.img?btn("nopic",null,"Empty the frame",IC.frame):""}</div>`;
  if(it.img){h+=`<h4>Inside the frame</h4><div class="pe-row">${btn("adjust",null,adjust?"Done adjusting":"Slide the picture",IC.adjust,adjust)}${btn("recenter",null,"Center it",IC.reset)}</div>`+sl("z","Zoom",it.fit==="whole"?0.3:1,8,0.01,it.z||1,"x")+`<div class="pe-row">${btn("fit","fill","Fill the frame",null,it.fit!=="whole")}${btn("fit","whole","Whole picture",null,it.fit==="whole")}</div><p class="pe-note">Tap the picture again (or Slide the picture) and drag to move it inside the frame. Pinch or scroll to zoom. Drag a side bar to crop the frame, or a corner to make it bigger or smaller.</p>`}
  h+=`<h4>Frame shape</h4><div class="pe-row">${Object.keys(FR).map(k=>btn("frame",k,FR[k][0],null,(it.sh||"rect")===k)).join("")}</div>`;
  h+=`<h4>Frame border</h4>`+sw("bc",it.bw?it.bc:"",true)+sl("bw","Thickness",0,24,1,it.bw||0);
  h+=sl("op","See-through",0.1,1,0.05,it.op!=null?it.op:1)+sl("r","Turn",-180,180,1,it.r||0,"°");
  h+=`<div class="pe-row">${btn("copy",null,"Copy",IC.copy)}${btn("fwd",null,"Forward",IC.fwd)}${btn("back",null,"Back",IC.back)}${btn("del",null,"Delete",IC.trash,null,"warn")}</div>`;
 }else if(it&&it.k==="text"){
  title.textContent="Text";
  h+=`<div class="pe-row">${btn("type",null,"Type",IC.type)}${btn("bold",null,"Bold",null,it.b)}${btn("ital",null,"Italic",null,it.it)}</div>`;
  h+=`<h4>Font</h4><div class="pe-row">${FONTS.map(f=>`<button type="button" class="pe-b" data-t="font" data-v="${f[0]}" aria-pressed="${(it.font||"Inter")===f[0]}" style="font-family:${f[1].replace(/"/g,"'")}">${f[0]}</button>`).join("")}</div>`;
  h+=sl("fs","Size",10,140,1,it.fs||28)+boxSection({ta:it.al,va:it.va,pad:it.pad,lh:it.lh,ls:it.ls});
  h+=`<h4>Text color</h4>`+sw("c",it.c)+`<h4>Background</h4>`+sw("bg",it.bg,true);
  h+=sl("op","See-through",0.1,1,0.05,it.op!=null?it.op:1)+sl("r","Turn",-180,180,1,it.r||0,"°");
  h+=`<div class="pe-row">${btn("copy",null,"Copy",IC.copy)}${btn("fwd",null,"Forward",IC.fwd)}${btn("back",null,"Back",IC.back)}${btn("del",null,"Delete",IC.trash,null,"warn")}</div>`;
 }else if(it&&it.k==="shape"){
  title.textContent="Shape";const ln=it.sh==="line"||it.sh==="dash";
  h+=`<div class="pe-shp">${Object.keys(SH).map(k=>`<button type="button" data-t="shape" data-v="${k}" title="${SHN[k]}" aria-label="${SHN[k]}" aria-pressed="${it.sh===k}">${shapeIcon(k)}</button>`).join("")}</div>`;
  if(!ln)h+=`<h4>Fill</h4>`+sw("fill",it.hol?"none":it.fill)+`<div class="pe-row">${btn("hol",null,"Outline only",null,it.hol)}</div>`;
  h+=`<h4>${ln?"Line color":"Outline"}</h4>`+sw("st",it.sw?it.st:"",!ln)+sl("sw","Thickness",0,30,1,it.sw||0);
  h+=sl("op","See-through",0.1,1,0.05,it.op!=null?it.op:1)+sl("r","Turn",-180,180,1,it.r||0,"°");
  h+=`<div class="pe-row">${btn("copy",null,"Copy",IC.copy)}${btn("fwd",null,"Forward",IC.fwd)}${btn("back",null,"Back",IC.back)}${btn("del",null,"Delete",IC.trash,null,"warn")}</div>`;
 }else if(it&&it.k==="ink"){
  title.textContent=it.hl?"Marker":"Pen";
  h+=`<h4>Color</h4>`+sw("c",it.c)+sl("lw","Thickness",1,60,1,it.lw||4)+sl("op","See-through",0.1,1,0.05,it.op!=null?it.op:1)+sl("r","Turn",-180,180,1,it.r||0,"°");
  h+=`<div class="pe-row">${btn("copy",null,"Duplicate",IC.copy)}${btn("fwd",null,"Forward",IC.fwd)}${btn("back",null,"Back",IC.back)}${btn("del",null,"Delete",IC.trash,null,"warn")}</div>`;
 }else if(sel.kind==="el"){
  const d=(PX()||{el:{}}).el[sel.path]||{},tx=isTexty(sel.node);
  title.textContent=sel.node===MAST?"Top header":tx?"Words on the page":svgColors(sel.node).length?"Drawing":"Part of the page";
  if(tx)h+=`<div class="pe-row">${btn("type",null,"Type new words",IC.type)}</div>`;
  const drawingOnly=sel.node.matches("svg,.art,.burst,.die");
  if(!drawingOnly)h+=`<h4>${tx?"Text color":"Text color inside"}</h4>`+sw("c",d.c,true);
  h+=`<h4>Fill</h4>`+sw("f",d.f,true);
  if(tx)h+=sl("fs","Text size",8,120,1,d.fs||parseFloat(getComputedStyle(sel.node).fontSize)||17,"px");
  if(!drawingOnly)h+=boxSection(d);
  const svc=svgColors(sel.node);if(svc.length){h+=`<h4>Shape colors</h4><div class="pe-row">${svc.slice(0,14).map(c=>{const cur=(d.sv&&d.sv[c])||c;return `<label class="pe-svc" title="Change this color"><span style="background:${cur}"></span><input type="color" data-sv="${c}" value="${cur}" aria-label="Change color ${c}"></label>`}).join("")}</div><p class="pe-note">Tap a color to change it everywhere it's used in this drawing.</p>`+(d.sv?`<div class="pe-row">${btn("svreset",null,"Original shape colors",IC.reset)}</div>`:"")}
  h+=sl("s","Size",0.2,3,0.01,d.s||1,"x")+sl("r","Turn",-180,180,1,d.r||0,"°");
  h+=`<div class="pe-row">${btn("fwd",null,"Forward",IC.fwd)}${btn("back",null,"Back",IC.back)}${d.del?btn("restore",null,"Bring it back",IC.reset):btn("delel",null,"Delete",IC.trash,null,"warn")}${btn("hide",null,d.h?"Show it again":"Hide",d.h?IC.show:IC.hide)}${btn("putback",null,"Put back",IC.reset)}</div>`;
  h+=`<p class="pe-note">Drag it to move it. Corners make it bigger or smaller; side bars make it wider, narrower, taller or shorter. Drop a card on another card to swap them. Hidden parts only show while you're editing.</p>`;
 }
 b.innerHTML=h;placePanel();
}
function panelSync(){if(panel.hidden||!sel)return;const it=sel.kind==="item"&&itemOf(sel.id);if(!it)return;const z=panel.querySelector('[data-s="z"]');if(z){z.value=it.z||1;z.nextElementSibling.textContent=(Math.round((it.z||1)*100)/100)+"x"}}
panel.addEventListener("click",e=>{
 const stp=e.target.closest("[data-step]");if(stp){const inp=panel.querySelector(`input[data-s="${stp.dataset.for}"]`);if(inp){const v=Math.min(+inp.max,Math.max(+inp.min,(+inp.value)+(+stp.dataset.step)*(+inp.step||1)));inp.value=v;inp.dispatchEvent(new Event("input",{bubbles:true}));inp.dispatchEvent(new Event("change",{bubbles:true}))}return}
 const pp=e.target.closest("[data-pp]");if(pp){if(pp.dataset.pp==="min"){PP.small=!PP.small}else{PP.open=false}lsSet(LS+"-panel",PP);panelDraw();return}
 const c=e.target.closest("[data-c]");if(c){setColor(c.dataset.c,c.dataset.v||(c.dataset.c==="bg"||c.dataset.c==="f"?"none":null));return}
});
panel.addEventListener("input",e=>{
 const t=e.target;if(!sel||sel.kind==="multi")return;
 if(t.dataset.ca){setColorLive(t.dataset.ca,t.value);return}
 if(t.dataset.sv&&sel.kind==="el"){snapOnce();const p=PX(true),d=p.el[sel.path]=p.el[sel.path]||{};d.sv=d.sv||{};d.sv[t.dataset.sv]=t.value;applyEl(sel.node,d);const sp=t.previousElementSibling;if(sp)sp.style.background=t.value;clearTimeout(slT);slT=setTimeout(save,250);return}
 const k=t.dataset.s;if(!k)return;const v=+t.value;snapOnce();
 if(t.nextElementSibling)t.nextElementSibling.textContent=(Math.round(v*100)/100)+({z:"x",s:"x",r:"°",fs:sel.kind==="el"?"px":""}[k]||"");
 if(sel.kind==="item"){const it=itemOf(sel.id);it[k]=v;refreshItem(it)}
 else{const p=PX(true),d=p.el[sel.path]=p.el[sel.path]||{};d[k]=v;applyEl(sel.node,d);drawSel()}
 clearTimeout(slT);slT=setTimeout(()=>{if(sel&&sel.kind==="el")cleanEl(PX(true),sel.path);save()},250);
});
let slT;
function setColorLive(key,val){if(!sel)return;snapOnce();if(sel.kind==="item"){const it=itemOf(sel.id);it[key]=val;if(key==="bc"&&!it.bw)it.bw=4;if(key==="st"&&!it.sw)it.sw=4;refreshItem(it)}else{const p=PX(true),d=p.el[sel.path]=p.el[sel.path]||{};d[key]=val;applyEl(sel.node,d)}clearTimeout(slT);slT=setTimeout(save,250)}
panel.addEventListener("change",e=>{if(e.target.dataset.ca||e.target.dataset.sv)panelDraw()});
/* drag the edit box by its top bar; double-tap the bar to tuck it back in the corner */
(()=>{const bar=panel.querySelector(".pe-ph2");let d=null,lastTap=0;
 bar.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;const n=Date.now();if(n-lastTap<300){PP.x=null;PP.y=null;lsSet(LS+"-panel",PP);placePanel();lastTap=0;return}lastTap=n;const r=panel.getBoundingClientRect();d={dx:e.clientX-r.left,dy:e.clientY-r.top};bar.setPointerCapture(e.pointerId);e.preventDefault()});
 bar.addEventListener("pointermove",e=>{if(!d)return;PP.x=e.clientX-d.dx;PP.y=e.clientY-d.dy;placePanel()});
 bar.addEventListener("pointerup",()=>{if(d){d=null;lsSet(LS+"-panel",PP)}});
})();

/* ---------- bottom edit bar + menus ---------- */
const bar=document.createElement("div");bar.className="pe-bar";bar.setAttribute("role","toolbar");bar.setAttribute("aria-label","Edit page");
const bb=(a,icon,lab,cls)=>`<button type="button" data-b="${a}"${cls?` class="${cls}"`:""} title="${lab}">${icon}<span>${lab}</span></button>`;
bar.innerHTML=bb("goback",IC.backI,"Back")+bb("tools",IC.tools,"Tools")+bb("pic",IC.pic,"Picture")+bb("text",IC.text,"Text")+bb("paste",IC.paste,"Paste")+`<span class="sep"></span>`+bb("undo",IC.undo,"Undo")+bb("redo",IC.redo,"Redo")+bb("more",IC.more,"More")+`<span class="saved" aria-live="polite"></span>`+bb("done",IC.check,"Done","done");
document.body.appendChild(bar);
const tip=document.createElement("div");tip.className="pe-tip";tip.innerHTML=`Tap anything to pick it. Tap it again to type new words. Drag to move, corner dots to resize. To go into a button, pick it and tap Open; Back on the bottom bar returns. The Tools box has the pen, marker, sticky notes, cut and more. Everything saves by itself.<button type="button">Got it</button>`;document.body.appendChild(tip);
tip.querySelector("button").addEventListener("click",()=>{tip.classList.remove("show");lsSet(LS+"-tip",1)});
const menu=document.createElement("div");menu.className="pe-menu";menu.hidden=true;document.body.appendChild(menu);
function closeMenus(){menu.hidden=true}
function openMenu(btn,html){menu.innerHTML=html;menu.hidden=false;const r=btn.getBoundingClientRect(),w=menu.offsetWidth,h=menu.offsetHeight;menu.style.left=clamp(r.left+r.width/2-w/2,6,window.innerWidth-w-6)+"px";menu.style.top=Math.max(6,r.top-h-8)+"px"}
function barState(){const u=bar.querySelector('[data-b="undo"]'),r=bar.querySelector('[data-b="redo"]'),ps=bar.querySelector('[data-b="paste"]'),tl=bar.querySelector('[data-b="tools"]');if(u)u.disabled=!(UNDO[pk]&&UNDO[pk].length);if(r)r.disabled=!(REDO[pk]&&REDO[pk].length);if(ps)ps.disabled=!(CLIP&&CLIP.length);if(tl)tl.setAttribute("aria-pressed",!!PL.open)}
const mi=(a,icon,lab)=>`<button type="button" data-m="${a}">${icon||""}${lab}</button>`;
bar.addEventListener("click",e=>{const b=e.target.closest("[data-b]");if(!b)return;const a=b.dataset.b;
 if(a!=="more"&&a!=="text"&&a!=="shape")closeMenus();
 if(a==="goback"){deselect();history.back();return}
 if(a==="tools"){PL.open=!PL.open;if(PL.open)PL.small=false;lsSet(LS+"-pal",PL);if(!PL.open)setTool("move");palDraw();barState();return}
 if(a==="paste"){paste();return}
 if(a==="pic")choosePic(null);
 else if(a==="frame")addItem({k:"pic",w:300,h:220,img:null,z:1,px:0,py:0,fit:"fill",sh:"round",bw:0,bc:"#13201f"});
 else if(a==="text")openMenu(b,mi("h",IC.text,"Heading")+mi("s",IC.text,"Subheading")+mi("p",IC.text,"A little text")+mi("w",IC.pencil,"Handwriting")+mi("n",IC.frame,"Sticky note"));
 else if(a==="shape")openMenu(b,`<div class="pe-shp">${Object.keys(SH).map(k=>`<button type="button" data-m="sh-${k}" title="${SHN[k]}" aria-label="${SHN[k]}">${shapeIcon(k)}</button>`).join("")}</div>`);
 else if(a==="more")openMenu(b,mi("save",IC.down,"Save a backup copy")+mi("load",IC.up,"Load a backup copy")+mi("showdel",IC.show,SHOWDEL?"Hide deleted parts again":"Show deleted parts")+mi("tip",IC.more,"Show the how-to tip")+mi("reset",IC.reset,"Reset this page"));
 else if(a==="undo")undo();else if(a==="redo")redo();else if(a==="done")setOn(false);
});
menu.addEventListener("click",e=>{const qa=e.target.closest("[data-qal]");if(qa){closeMenus();quickAlign(qa.dataset.qal);return}const b=e.target.closest("[data-m]");if(!b)return;const m=b.dataset.m;closeMenus();
 if(m.startsWith("sh-"))addShape(m.slice(3));
 else if("hspwn".includes(m)&&m.length===1)addText(m);
 else if(m==="save")exportCopy();else if(m==="load")importIn.click();
 else if(m==="tip"){tip.classList.add("show")}
 else if(m==="pin"){PIN="";lsSet(LS+"-pin","");setOn(false);setOn(true)}
 else if(m==="showdel"){SHOWDEL=!SHOWDEL;document.documentElement.classList.toggle("pe-showdel",SHOWDEL);if(SHOWDEL)say("Deleted parts show in red. Tap one, then Bring it back.");drawSel()}
 else if(m==="reset"){snap();delete E.pages[pk];save([pk]);deselect();rerender();say("Page reset. Tap Undo to bring it back.")}
});
document.addEventListener("pointerdown",e=>{if(!menu.hidden&&!menu.contains(e.target)&&!e.target.closest(".pe-bar"))closeMenus()},true);
/* save / load a copy (a file with every edited page and its pictures) */
async function exportCopy(){const imgs={};for(const k in E.pages)for(const it of (E.pages[k].items||[]))if(it.img&&IMG[it.img])imgs[it.img]=IMG[it.img];
 const blob=new Blob([JSON.stringify({site:"schoolhub-"+SITEK,v:1,pages:E.pages,imgs})],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="SchoolHub page edits ("+SITEK+").json";document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}
const importIn=document.createElement("input");importIn.type="file";importIn.accept=".json,application/json";importIn.hidden=true;document.body.appendChild(importIn);
importIn.addEventListener("change",async()=>{const f=importIn.files&&importIn.files[0];if(!f)return;try{const j=JSON.parse(await f.text());if(!j.pages)throw 0;for(const id in (j.imgs||{}))await putImg(id,j.imgs[id]);snap();Object.assign(E.pages,j.pages);save(Object.keys(j.pages));deselect();rerender();say("Loaded your copy")}catch(e){say("That file isn't a Staff Training edits copy")}importIn.value=""});

/* ---------- Editor PIN (once per device) ---------- */
const pinBox=document.createElement("div");pinBox.className="pe-panel pe-pin";pinBox.hidden=true;pinBox.setAttribute("role","dialog");pinBox.setAttribute("aria-label","Editor PIN");
pinBox.innerHTML=`<div class="pe-ph2"><span>Editor PIN</span><button type="button" data-pin="x" title="Close" aria-label="Close">${IC.x}</button></div><div class="pe-pb"><p class="pe-note" style="opacity:1">Type the Editor PIN from the Settings tab of your Staff Training Page Edits sheet. You only do this once on each phone or computer.</p><input type="text" inputmode="numeric" autocomplete="off" aria-label="Editor PIN" style="font:900 24px Nunito,system-ui,sans-serif;letter-spacing:.2em;padding:8px 10px;border:3px solid #13201f;border-radius:10px;width:100%"><p class="pe-note pe-pinmsg" style="min-height:1.2em"></p><div class="pe-row"><button type="button" class="pe-b" data-pin="go" style="background:#ffd60a;color:#13201f">${IC.check}Start editing</button></div></div>`;
document.body.appendChild(pinBox);
function askPin(){pinBox.hidden=false;pinBox.style.left=Math.max(8,(window.innerWidth-300)/2)+"px";pinBox.style.top="120px";const i=pinBox.querySelector("input");i.value="";pinBox.querySelector(".pe-pinmsg").textContent="";setTimeout(()=>i.focus(),30)}
async function tryPin(){const i=pinBox.querySelector("input"),m=pinBox.querySelector(".pe-pinmsg"),v=i.value.trim();if(!v)return;m.textContent="Checking...";
 try{const r=await fetch(API,{method:"POST",body:JSON.stringify({action:"check",key:v})});const j=await r.json();
  if(j.ok){PIN=v;lsSet(LS+"-pin",v);pinBox.hidden=true;await pull();rerender();setOn(true);if(DIRTY.size||PICQ.length)push()}else m.textContent="That PIN doesn't match. Check the Settings tab of the sheet."}
 catch(e){m.textContent="Can't reach the sheet right now. Check your internet and try again."}}
pinBox.addEventListener("click",e=>{const b=e.target.closest("[data-pin]");if(!b)return;if(b.dataset.pin==="x")pinBox.hidden=true;else tryPin()});
pinBox.querySelector("input").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();tryPin()}});

/* ---------- on / off ---------- */
function canEdit(){const h=HOOK();return !!(h&&h.canEdit())}
function setOn(v){if(v&&!canEdit()){say("Only people whose role can edit pages can use this.");v=false}ON=!!v;lsSet(LS+"-on",ON);if(!ON){SHOWDEL=false;document.documentElement.classList.remove("pe-showdel")}document.documentElement.classList.toggle("pe-on",ON);if(!ON){TOOL="move";placeDraw();deselect();closeMenus();panel.hidden=true;pal.hidden=true;tip.classList.remove("show")}else{palDraw();if(!lsGet(LS+"-tip",0))tip.classList.add("show")}toggleBtn();drawSel();barState()}
function toggleBtn(){const c=document.getElementById("crumbs");if(!c)return;let b=c.querySelector(".pe-toggle");if(!canEdit()){if(b)b.remove();if(ON)setOn(false);return}if(!b){b=document.createElement("button");b.type="button";b.className="pe-toggle";c.appendChild(b)}b.setAttribute("aria-pressed",ON);b.innerHTML=IC.pencil+(ON?"Editing":"Edit page")}
document.addEventListener("click",e=>{const b=e.target.closest(".pe-toggle");if(b){e.preventDefault();setOn(!ON)}});
new MutationObserver(()=>{const c=document.getElementById("crumbs");if(c&&!c.querySelector(".pe-toggle"))toggleBtn()}).observe(document.getElementById("crumbs")||document.body,{childList:true});
window.addEventListener("hashchange",()=>{closeMenus();if(TOOL!=="move"&&TOOL!=="multi")setTool("move")});
window.addEventListener("resize",()=>{if(!pal.hidden)placePal()});

document.documentElement.classList.toggle("pe-on",ON);
toggleBtn();apply();barState();if(ON)palDraw();lastSite=JSON.stringify(E.pages[SITE]||null);if(ON&&!lsGet(LS+"-tip",0))tip.classList.add("show");
loadAllImg().then(()=>apply()).then(()=>pull()).then(ch=>{if(ch)rerender();if(canEdit()&&(DIRTY.size||PICQ.length))push()});
if(ON&&!canEdit()){ON=false;document.documentElement.classList.remove("pe-on")}
window.PageEditor={apply,setOn,data:()=>E,on:()=>ON,refresh:async()=>{toggleBtn();const ch=await pull();if(ch){deselect();rerender()}else apply();if(canEdit()&&(DIRTY.size||PICQ.length))push()}};
})();
