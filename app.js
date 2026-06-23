"use strict";

const state = { q: "", cat: "All", loc: "All", alumniOnly: false };
let PERFORMERS = [];

const $ = (s) => document.querySelector(s);
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };

// ---- helpers ---------------------------------------------------------------
const ICON = {
  insta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-5 h-5"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>',
  play:  '<svg viewBox="0 0 24 24" fill="currentColor" class="w-5 h-5"><path d="M8 5v14l11-7z"/></svg>',
  mail:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-5 h-5"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-5 h-5"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.6a2 2 0 0 1-.5 2.1L8.1 9.6a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.4c.8.3 1.7.6 2.6.7a2 2 0 0 1 1.7 2Z"/></svg>',
  globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-5 h-5"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg>',
  link:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-5 h-5"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>',
  copy:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-4 h-4"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
};

const isInsta = (u) => /instagram\.com/i.test(u);
const isYouTube = (u) => /youtu\.?be/i.test(u);
const instaOf = (p) => (p.socials.find((s) => isInsta(s.url)) || {}).url;
const webOf = (p) => (p.socials.find((s) => !isInsta(s.url) && !/youtube/i.test(s.url)) || {}).url;
const videoOf = (p) => {
  const yt = p.media.find((m) => isYouTube(m.url));
  return (yt || p.media[0] || {}).url;
};
const initials = (n) => n.split(/[\s/]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

function avatar(p, big) {
  const size = big ? "w-full aspect-[4/5]" : "w-full aspect-[4/5]";
  if (p.image) return `<img src="images/${encodeURIComponent(p.image)}" alt="${p.name}" loading="lazy" class="${size} object-cover">`;
  return `<div class="${size} grid place-items-center bg-gradient-to-br from-panel2 to-ink">
    <span class="font-display text-5xl text-rouge/70">${initials(p.name)}</span></div>`;
}

// a round quick-action button
function qbtn(href, icon, label, cls = "") {
  if (!href) return "";
  return `<a href="${href}" target="_blank" rel="noopener" aria-label="${label}" onclick="event.stopPropagation()"
    class="tap grid place-items-center rounded-full bg-white/5 hover:bg-white/10 active:scale-95 text-white ${cls}">${icon}</a>`;
}

// ---- render: card ----------------------------------------------------------
function card(p) {
  const c = el("button", "group text-left bg-panel rounded-2xl overflow-hidden border border-white/5 hover:border-rouge/40 transition active:scale-[.99] flex flex-col");
  c.onclick = () => openSheet(p);

  const flag = p.schedulingFlag
    ? `<span class="absolute top-2 left-2 bg-rouge text-white text-[10px] font-semibold px-2 py-1 rounded-full shadow">⚠ Don't book first</span>` : "";
  const alum = p.performedBefore
    ? `<span class="absolute top-2 ${p.schedulingFlag ? "right-2" : "left-2"} bg-gold text-ink text-[10px] font-bold px-2 py-1 rounded-full shadow">★ ALUM</span>` : "";

  const ig = instaOf(p), vid = videoOf(p), web = webOf(p);
  const mail = p.emails[0] ? `mailto:${p.emails[0]}` : null;

  c.innerHTML = `
    <div class="relative">
      ${avatar(p)}
      ${flag}${alum}
      <div class="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-panel to-transparent"></div>
      <span class="absolute bottom-2 right-2 bg-ink/80 text-gold text-[11px] font-medium px-2 py-1 rounded-full">${p.duration || "flexible"}</span>
    </div>
    <div class="p-3 flex flex-col gap-2 flex-1">
      <div>
        <h3 class="font-display text-2xl leading-none tracking-wide">${p.name}</h3>
        <p class="text-muted text-xs mt-1">${p.category}${p.pronouns ? " · " + p.pronouns : ""}</p>
      </div>
      <p class="text-sm text-white/80 clamp-2">${p.bio || ""}</p>
      <p class="text-muted text-xs mt-auto flex items-center gap-1">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-3.5 h-3.5"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
        ${p.based || "—"}</p>
      <div class="flex gap-2 pt-1">
        ${qbtn(ig, ICON.insta, "Instagram", "w-9 h-9 hover:text-rouge2")}
        ${qbtn(vid, ICON.play, "Watch video", "w-9 h-9 hover:text-gold")}
        ${qbtn(mail, ICON.mail, "Email", "w-9 h-9 hover:text-rouge2")}
        ${qbtn(web, ICON.globe, "Website", "w-9 h-9 hover:text-gold")}
      </div>
    </div>`;
  return c;
}

// ---- render: detail sheet --------------------------------------------------
function row(label, value) {
  if (!value) return "";
  return `<div class="py-2.5 border-t border-white/5">
    <div class="text-muted text-xs uppercase tracking-wide mb-1">${label}</div>
    <div class="text-sm text-white/90 whitespace-pre-line">${value}</div></div>`;
}

function linkList(items) {
  if (!items.length) return "";
  return items.map((m) => `<a href="${m.url}" target="_blank" rel="noopener"
     class="flex items-center gap-2 py-2 text-rouge2 hover:underline text-sm break-all">
     ${isYouTube(m.url) ? ICON.play : ICON.link}<span>${m.text}</span></a>`).join("");
}

function openSheet(p) {
  const ig = instaOf(p), vid = videoOf(p), web = webOf(p);
  const mail = p.emails[0] ? `mailto:${p.emails[0]}` : null;
  const tel = p.phones[0] ? `tel:${p.phones[0].replace(/\s+/g, "")}` : null;
  const sms = p.phones[0] ? `sms:${p.phones[0].replace(/\s+/g, "")}` : null;

  const bigActions = [
    ig && actionBtn(ig, ICON.insta, "Instagram"),
    vid && actionBtn(vid, ICON.play, "Video"),
    mail && actionBtn(mail, ICON.mail, "Email"),
    tel && actionBtn(tel, ICON.phone, "Call"),
    web && actionBtn(web, ICON.globe, "Website"),
  ].filter(Boolean).join("");

  const flag = p.schedulingFlag
    ? `<div class="mb-3 rounded-xl bg-rouge/15 border border-rouge/40 px-3 py-2 text-sm text-rouge2">⚠ <b>Scheduling:</b> do not place first on the bill.</div>` : "";

  const contactCopy = (p.emails[0] || p.phones[0])
    ? `<button onclick='copyText(${JSON.stringify((p.emails[0] || "") + (p.phones[0] ? " · " + p.phones[0] : ""))})'
        class="mt-1 inline-flex items-center gap-1.5 text-xs text-muted hover:text-white">${ICON.copy} copy contact</button>` : "";

  $("#sheetBody").innerHTML = `
    <div class="-mx-5 -mt-1">
      <div class="relative">${avatar(p, true)}
        <div class="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-panel to-transparent"></div>
        <div class="absolute bottom-3 left-5 right-5">
          <h2 class="font-display text-4xl tracking-wide leading-none">${p.name}</h2>
          <p class="text-muted text-sm mt-1">${p.category}${p.pronouns ? " · " + p.pronouns : ""} · ${p.based}</p>
        </div>
      </div>
    </div>

    <div class="flex flex-wrap gap-2 my-3">
      ${p.performedBefore ? `<span class="bg-gold text-ink text-xs font-bold px-2.5 py-1 rounded-full">★ Hot Rats alum</span>` : ""}
      <span class="bg-panel2 text-gold text-xs px-2.5 py-1 rounded-full">${p.actType}</span>
      <span class="bg-panel2 text-white/80 text-xs px-2.5 py-1 rounded-full">${p.duration || "flexible"}</span>
    </div>

    ${flag}

    <div class="grid grid-cols-4 gap-2 my-4">${bigActions || '<p class="text-muted text-sm col-span-4">No links provided.</p>'}</div>

    <p class="text-sm text-white/90 leading-relaxed">${p.bio || ""}</p>

    ${row("Tech / venue", p.tech)}
    ${row("Accessibility", p.accessibility)}
    ${p.media.length ? `<div class="py-2.5 border-t border-white/5"><div class="text-muted text-xs uppercase tracking-wide mb-1">Video / links</div>${linkList(p.media)}</div>` : ""}
    ${p.contactRaw ? `<div class="py-2.5 border-t border-white/5">
      <div class="text-muted text-xs uppercase tracking-wide mb-1">Contact</div>
      <div class="text-sm text-white/90">${p.contactRaw}</div>
      ${contactCopy}
    </div>` : ""}`;

  $("#sheetWrap").classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function actionBtn(href, icon, label) {
  return `<a href="${href}" target="_blank" rel="noopener"
    class="tap flex flex-col items-center justify-center gap-1 rounded-xl bg-panel2 hover:bg-white/10 active:scale-95 py-2.5 text-white">
    ${icon}<span class="text-[11px] text-muted">${label}</span></a>`;
}

function closeSheet() {
  $("#sheetWrap").classList.add("hidden");
  document.body.style.overflow = "";
}
window.copyText = (t) => navigator.clipboard?.writeText(t);

// ---- filtering -------------------------------------------------------------
function apply() {
  const q = state.q.trim().toLowerCase();
  const list = PERFORMERS.filter((p) => {
    if (state.alumniOnly && !p.performedBefore) return false;
    if (state.cat !== "All" && p.category !== state.cat) return false;
    if (state.loc !== "All" && p.location !== state.loc) return false;
    if (q) {
      const hay = `${p.name} ${p.bio} ${p.category} ${p.actType} ${p.based}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const grid = $("#grid");
  grid.innerHTML = "";
  list.forEach((p) => grid.appendChild(card(p)));
  $("#empty").classList.toggle("hidden", list.length > 0);
  $("#count").innerHTML = `<b class="text-white">${list.length}</b> of ${PERFORMERS.length}<br>performers`;
}

function buildFilters() {
  const cats = ["All", ...[...new Set(PERFORMERS.map((p) => p.category))].sort()];
  const chips = $("#chips");
  cats.forEach((c) => {
    const b = el("button", "chip shrink-0 tap px-3 rounded-full text-sm whitespace-nowrap border transition");
    b.textContent = c;
    b.dataset.cat = c;
    b.onclick = () => { state.cat = c; paintChips(); apply(); };
    chips.appendChild(b);
  });
  paintChips();

  const locs = ["All", ...[...new Set(PERFORMERS.map((p) => p.location).filter(Boolean))].sort()];
  const sel = $("#location");
  sel.innerHTML = locs.map((l) => `<option value="${l}">${l === "All" ? "All locations" : l}</option>`).join("");
  sel.onchange = () => { state.loc = sel.value; apply(); };
}

function paintChips() {
  document.querySelectorAll(".chip").forEach((b) => {
    const on = b.dataset.cat === state.cat;
    b.className = "chip shrink-0 tap px-3 rounded-full text-sm whitespace-nowrap border transition " +
      (on ? "bg-rouge border-rouge text-white font-semibold" : "bg-panel border-white/10 text-muted hover:text-white");
  });
}

// ---- init ------------------------------------------------------------------
async function init() {
  $("#search").addEventListener("input", (e) => { state.q = e.target.value; apply(); });
  const at = $("#alumniToggle");
  at.addEventListener("click", () => {
    state.alumniOnly = !state.alumniOnly;
    at.setAttribute("aria-pressed", String(state.alumniOnly));
    at.className = "shrink-0 tap px-3 rounded-full text-sm whitespace-nowrap border transition " +
      (state.alumniOnly ? "bg-gold border-gold text-ink font-bold" : "border-gold/40 bg-panel text-gold/90");
    apply();
  });
  $("#scrim").addEventListener("click", closeSheet);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSheet(); });

  try {
    PERFORMERS = await (await fetch("performers.json")).json();
  } catch (e) {
    $("#grid").innerHTML = `<p class="text-rouge2">Could not load performers.json — run <code>python3 build.py</code> and serve over http.</p>`;
    return;
  }
  buildFilters();
  apply();
}
init();
