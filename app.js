(() => {
"use strict";
/* ============================================================
   OrderFlow – Order vs Dispatch dashboard
   Static front-end app: Google Sheet (CSV) -> charts, with
   client-side login + per-user access (see README note on security).
   ============================================================ */

const SAMPLE = "order_vs_dispatch_data.csv";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const INR = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const INR2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = v => { const a = Math.abs(v); return a >= 1e7 ? "₹" + (v / 1e7).toFixed(2) + " Cr" : a >= 1e5 ? "₹" + (v / 1e5).toFixed(2) + " L" : "₹" + INR2.format(v); };
const short = v => { const a = Math.abs(v); return a >= 1e7 ? (v / 1e7).toFixed(1) + "Cr" : a >= 1e5 ? (v / 1e5).toFixed(1) + "L" : a >= 1e3 ? (v / 1e3).toFixed(0) + "K" : String(v); };
const pct = v => (isFinite(v) ? v : 0).toFixed(2) + "%";
const ROLE_NAME = { admin: "System Admin", manager: "Manager", employee: "Order Employee" };
const roleName = r => ROLE_NAME[r] || r;
const SUBTITLE = "Figures calculate dynamically, formatted to 2 decimal places.";
const sum = (a, k) => a.reduce((s, r) => s + r[k], 0);
const uid = () => Math.random().toString(36).slice(2, 10);
const initials = n => (n || "?").split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } },
  del(k) { try { localStorage.removeItem(k); } catch { } }
};

/* ---------- icons ---------- */
const IC = {
  overview: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  analysis: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
  orders: '<path d="M6 2h12l2 4v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6z"/><path d="M4 6h16"/><path d="M9 10h6"/>',
  customers: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18 14.8c1.8.7 3 2.4 3.5 5.2"/>',
  admin: '<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  team: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M19 8v6M16 11h6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4-2v-4z"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6"/>',
  down: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  up: '<path d="M12 15V3M7 8l5-5 5 5M4 21h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  truck: '<path d="M1 6h13v10H1z"/><path d="M14 9h4l3 3v4h-7z"/><circle cx="5.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/>',
  box: '<path d="M21 8l-9-5-9 5 9 5z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>'
};
const ico = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

/* ---------- toasts / busy ---------- */
function toast(msg, type = "") {
  const t = document.createElement("div"); t.className = "toast " + type; t.textContent = msg;
  $("#toasts").append(t); setTimeout(() => t.remove(), 4200);
}
let busyN = 0;
function busy(on) {
  const b = $("#bar"); busyN = Math.max(0, busyN + (on ? 1 : -1));
  if (on && busyN === 1) { b.className = ""; void b.offsetWidth; b.className = "on"; }
  if (!busyN) b.className = "done";
}

/* ============================================================
   CONFIG STORE (users, default source) + AUTH
   ============================================================ */
const PAGES = [
  { id: "overview", label: "Overview" }, { id: "analysis", label: "Analysis" },
  { id: "orders", label: "Orders" }, { id: "customers", label: "Customers" }
];
const PRESETS = {
  viewer: { pages: ["overview"], regions: [], categories: [], export: false, source: false },
  analyst: { pages: ["overview", "analysis", "orders", "customers"], regions: [], categories: [], export: true, source: false },
  manager: { pages: ["overview", "analysis", "orders", "customers"], regions: [], categories: [], export: true, source: true }
};
let CFG = null, FILE_V = 0, ME = null;

const enc = new TextEncoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const newSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)));
async function hashPw(pw, salt) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: unb64(salt), iterations: 100000, hash: "SHA-256" }, k, 256));
}

async function loadConfig() {
  let file = null;
  try { const r = await fetch("users.json?" + Date.now(), { cache: "no-store" }); if (r.ok) file = await r.json(); } catch { }
  if (file && !Array.isArray(file.users)) file = null;
  const local = LS.get("ovd_cfg", null);
  FILE_V = file?.v || 0;
  CFG = local && (!file || (local.v || 0) >= (file.v || 0)) ? local : file;
  CFG ||= { v: 0, sheetUrl: "", refresh: 0, users: [], known: { regions: [], categories: [] } };
  CFG.users ||= []; CFG.known ||= { regions: [], categories: [] };
  for (const u of CFG.users) { // migrate older saved configs
    if (u.role === "user") u.role = "employee";
    if (u.role === "admin" && /^administrator$/i.test(u.name)) u.name = "System Admin";
  }
  if (!CFG.users.some(u => u.role === "admin")) {
    const salt = newSalt();
    CFG.users.unshift({ id: uid(), username: "admin", name: "System Admin", role: "admin", active: true, salt, hash: await hashPw("admin123", salt), mustChange: true, access: { ...PRESETS.manager }, created: Date.now() });
  }
}
const persist = () => LS.set("ovd_cfg", CFG);
const saveCfg = () => { CFG.v = Date.now(); persist(); };

const isAdmin = () => ME?.role === "admin";
const isManager = () => ME?.role === "manager";
const canExport = () => isAdmin() || !!ME?.access?.export;
const canSource = () => isAdmin() || !!ME?.access?.source;
const allowedPages = () => isAdmin() ? [...PAGES.map(p => p.id), "admin"]
  : [...PAGES.map(p => p.id).filter(id => ME?.access?.pages?.includes(id)), ...(isManager() ? ["team"] : [])];
/* who may the current user edit? admin: everyone; manager: only Order Employees they created */
const canManage = u => isAdmin() || (isManager() && u.role === "employee" && u.createdBy === ME.id);

/* session */
const SKEY = "ovd_sess";
function startSession(u, remember) {
  const s = JSON.stringify({ u: u.id, exp: Date.now() + (remember ? 30 : 1) * 864e5 });
  try { (remember ? localStorage : sessionStorage).setItem(SKEY, s); } catch { }
}
function readSession() {
  for (const st of [sessionStorage, localStorage]) {
    try { const s = JSON.parse(st.getItem(SKEY) || "null"); if (s && s.exp > Date.now()) return s; } catch { }
  }
  return null;
}
function endSession() { try { sessionStorage.removeItem(SKEY); localStorage.removeItem(SKEY); } catch { } }

/* login form */
let fails = 0, lockUntil = 0;
$("#loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const err = $("#lErr"), form = $("#loginForm");
  if (Date.now() < lockUntil) { err.textContent = `Too many attempts. Try again in ${Math.ceil((lockUntil - Date.now()) / 1000)}s.`; return; }
  const btn = $("#lBtn"); btn.disabled = true; err.textContent = "";
  try {
    const name = $("#lUser").value.trim().toLowerCase(), pw = $("#lPass").value;
    const u = CFG.users.find(x => x.username.toLowerCase() === name);
    const ok = u && u.active && (await hashPw(pw, u.salt)) === u.hash;
    if (!ok) {
      if (++fails >= 5) { lockUntil = Date.now() + 30000; fails = 0; }
      err.textContent = u && !u.active ? "This account is disabled. Contact your admin." : "Invalid username or password.";
      $("#lReset").hidden = false;
      form.classList.remove("shake"); void form.offsetWidth; form.classList.add("shake");
      return;
    }
    fails = 0; ME = u; u.last = Date.now(); persist();
    startSession(u, $("#lRemember").checked);
    $("#lPass").value = "";
    enter();
  } catch (x) { err.textContent = "Sign-in failed: " + x.message; }
  finally { btn.disabled = false; }
});

$("#lReset").onclick = () => {
  if (!confirm("Is device par saved users/settings delete honge aur default login (admin / admin123) wapas aa jayega. Continue?")) return;
  try { Object.keys(localStorage).filter(k => k.startsWith("ovd_")).forEach(k => localStorage.removeItem(k)); sessionStorage.clear(); } catch { }
  location.replace(location.pathname + "?r=" + Date.now());
};

function logout() {
  endSession(); ME = null; RAW = []; SCOPED = []; VIEW = []; clearTimeout(timer); clearInterval(timer);
  Object.values(charts).forEach(c => c.destroy()); charts = {};
  document.body.classList.remove("nav-open");
  $("#app").hidden = true; history.replaceState(null, "", location.pathname);
  showLogin();
}
function showLogin() { $("#login").hidden = false; $("#app").hidden = true; $("#lUser").focus(); }

/* ============================================================
   DATA: parse, normalise, scope
   ============================================================ */
let RAW = [], SCOPED = [], VIEW = [], ANCHOR = Date.now(), SOURCE_LABEL = "", UPDATED = null;

function parseCSV(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); f = ""; if (row.length > 1 || row[0] !== "") rows.push(row); row = []; }
    else f += c;
  }
  if (f !== "" || row.length) { row.push(f); rows.push(row); }
  return rows;
}
const num = v => { const n = parseFloat(String(v ?? "").replace(/[₹,\s]/g, "")); return isNaN(n) ? 0 : n; };
function parseDate(s) {
  s = String(s || "").trim(); if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
  if (m) { let y = +m[3]; if (y < 100) y += 2000; return new Date(y, +m[2] - 1, +m[1]); }
  const d = new Date(s); return isNaN(d) ? null : d;
}
const ymd = d => d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "";

function toCsvUrl(u) {
  u = u.trim();
  if (!/^https?:\/\//i.test(u)) throw new Error("That does not look like a link.");
  if (/output=csv|format=csv|tqx=out:csv/i.test(u)) return u;
  const gid = (u.match(/[#?&]gid=(\d+)/) || [])[1];
  let m = u.match(/spreadsheets\/d\/e\/([\w-]+)/);
  if (m) return `https://docs.google.com/spreadsheets/d/e/${m[1]}/pub?output=csv` + (gid ? `&gid=${gid}` : "");
  m = u.match(/spreadsheets\/d\/([\w-]+)/);
  if (m) return `https://docs.google.com/spreadsheets/d/${m[1]}/gviz/tq?tqx=out:csv` + (gid ? `&gid=${gid}` : "");
  return u;
}

function normalise(rows) {
  if (rows.length < 2) throw new Error("The sheet is empty.");
  const hdr = rows[0].map(h => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""));
  const ix = k => hdr.indexOf(k);
  const miss = ["order_date", "customer", "qty_ordered", "order_value"].filter(k => ix(k) < 0);
  if (miss.length) throw new Error("Missing column(s): " + miss.join(", ") + ". Check the link points to the right tab.");
  const g = (r, k) => ix(k) < 0 ? "" : (r[ix(k)] ?? "").trim();
  const out = [];
  for (const r of rows.slice(1)) {
    if (!g(r, "order_date") && !g(r, "customer")) continue;
    const qo = num(g(r, "qty_ordered")), qd = num(g(r, "qty_dispatched"));
    const ov = num(g(r, "order_value")) || qo * num(g(r, "unit_price"));
    const dv = g(r, "dispatch_value") !== "" ? num(g(r, "dispatch_value")) : (qo ? ov * qd / qo : 0);
    const od = parseDate(g(r, "order_date")), dd = parseDate(g(r, "dispatch_date"));
    let status = g(r, "status"); if (!status) status = qd <= 0 ? "Pending" : qd < qo ? "Partial" : "Dispatched";
    out.push({
      id: g(r, "order_id"), od, ts: od ? od.getTime() : 0, ds: ymd(od), ym: ymd(od).slice(0, 7),
      customer: g(r, "customer") || "—", region: g(r, "region") || "—", state: g(r, "state") || "—",
      sales: g(r, "salesperson") || "—", cat: g(r, "category") || "—", product: g(r, "product"),
      qo, qd, ov, dv, pv: Math.max(ov - dv, 0), pq: Math.max(qo - qd, 0), status,
      wh: g(r, "warehouse"), trans: g(r, "transporter"),
      lead: (od && dd && qd > 0) ? Math.round((dd - od) / 864e5) : null
    });
  }
  if (!out.length) throw new Error("No data rows found.");
  return out;
}

const inScope = r => {
  const a = ME?.access; if (isAdmin() || !a) return true;
  return (!a.regions?.length || a.regions.includes(r.region)) && (!a.categories?.length || a.categories.includes(r.cat));
};

function setData(rows, label) {
  RAW = rows; SOURCE_LABEL = label; UPDATED = new Date();
  if (isAdmin()) { // remember values so the user form can offer them
    const k = CFG.known, add = (arr, key) => { for (const v of new Set(rows.map(r => r[key]))) if (v && v !== "—" && !arr.includes(v)) arr.push(v); arr.sort(); };
    add(k.regions, "region"); add(k.categories, "cat"); persist();
  }
  SCOPED = RAW.filter(inScope);
  ANCHOR = SCOPED.reduce((m, r) => Math.max(m, r.ts), 0) || Date.now();
  buildFilterOptions(); applyFilters(); route();
}

/* loading from sources */
let timer = null, LOAD_ERR = "";
/* Default data source: used on every device/browser until an admin sets another one in Admin panel */
const DEFAULT_SHEET = "https://docs.google.com/spreadsheets/d/10MSB0okApaMNOLQS8OsJ7c1uOlR-_mFanMs0gUVm7-Q/edit?gid=0#gid=0";
const getUrl = () => (canSource() && LS.get("ovd_url", "")) || CFG.sheetUrl || DEFAULT_SHEET;
const getRefresh = () => (canSource() && LS.get("ovd_refresh", null)) ?? CFG.refresh ?? 0;

async function loadUrl(url, quiet) {
  busy(true);
  const SHARE = 'Google Sheet ko "Share → General access → Anyone with the link → Viewer" karein (ya File → Share → Publish to web → CSV link paste karein), phir Reload dabayein.';
  try {
    const first = toCsvUrl(url), tries = [first];
    const id = url.match(/spreadsheets\/d\/([\w-]+)/)?.[1], gid = (url.match(/[#?&]gid=(\d+)/) || [])[1];
    if (id && !/\/d\/e\//.test(url) && first.includes("gviz")) tries.push(`https://docs.google.com/spreadsheets/d/${id}/export?format=csv` + (gid ? `&gid=${gid}` : ""));
    let text = "", last = null;
    for (const u of tries) {
      try {
        const res = await fetch(u, { cache: "no-store" });
        if (!res.ok) { last = new Error(`Sheet nahi padh paaye (HTTP ${res.status}). ${SHARE}`); continue; }
        const t = await res.text();
        if (/^\s*<(!doctype|html)/i.test(t)) { last = new Error("Google ne sign-in page bheja – sheet private hai. " + SHARE); continue; }
        text = t; break;
      } catch (e) { last = new Error("Sheet tak pahunch nahi paaye (Failed to fetch) – aksar sheet private hoti hai ya internet/link galat hota hai. " + SHARE); }
    }
    if (!text && id) { // fallback that works even when the page is opened from a file (no CORS needed)
      try { const rows = await jsonpSheet(id, gid); setData(normalise(rows), "Google Sheet"); if (!quiet) toast(`Loaded ${INR.format(RAW.length)} rows`, "ok"); LOAD_ERR = ""; return true; }
      catch (e) { if (!last || /Failed to fetch/.test(last.message)) last = new Error("Sheet padh nahi paaye – " + e.message + " " + SHARE); }
    }
    if (!text) throw last;
    setData(normalise(parseCSV(text)), "Google Sheet");
    if (!quiet) toast(`Loaded ${INR.format(RAW.length)} rows`, "ok");
    LOAD_ERR = ""; return true;
  } catch (e) { LOAD_ERR = e.message || String(e); toast(LOAD_ERR, "err"); route(); return false; }
  finally { busy(false); }
}
function jsonpSheet(id, gid) {
  return new Promise((resolve, reject) => {
    const fn = "__gv" + Date.now(), s = document.createElement("script");
    const done = () => { clearTimeout(t); delete window[fn]; s.remove(); };
    const t = setTimeout(() => { done(); reject(new Error("Google se jawab nahi aaya.")); }, 20000);
    window[fn] = o => {
      done();
      if (!o || o.status !== "ok") return reject(new Error("Google ne data dene se mana kiya."));
      const cols = o.table.cols, hdr = cols.map(c => c.label || c.id);
      const cell = c => {
        if (!c || c.v == null) return "";
        const m = typeof c.v === "string" && c.v.match(/^Date\((\d+),(\d+),(\d+)/);
        return m ? `${m[1]}-${String(+m[2] + 1).padStart(2, "0")}-${m[3].padStart(2, "0")}` : String(c.v);
      };
      resolve([hdr, ...o.table.rows.map(r => cols.map((_, i) => cell(r.c[i])))]);
    };
    s.onerror = () => { done(); reject(new Error("Sheet private lagti hai.")); };
    s.src = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?headers=1&tqx=out:json;responseHandler:${fn}` + (gid ? `&gid=${gid}` : "");
    document.head.append(s);
  });
}
async function loadSample() {
  busy(true);
  try {
    const r = await fetch(SAMPLE); if (!r.ok) throw new Error("Sample CSV not found next to index.html.");
    setData(normalise(parseCSV(await r.text())), "Sample data"); toast("Sample data loaded", "ok");
  } catch (e) { toast(e.message, "err"); } finally { busy(false); }
}
function setupTimer() {
  clearInterval(timer); const m = +getRefresh();
  if (m > 0) timer = setInterval(() => { const u = getUrl(); if (u && !document.hidden) loadUrl(u, true); }, m * 60000);
}

/* ============================================================
   FILTERS
   ============================================================ */
const FIELDS = [["region", "Region"], ["state", "State"], ["cat", "Category"], ["customer", "Customer"], ["sales", "Salesperson"], ["status", "Status"]];
const FS = { period: "all", from: "", to: "", region: "", state: "", cat: "", customer: "", sales: "", status: "" };

function buildFilters() {
  $("#filters").innerHTML =
    `<label class="field">Period<select id="f_period"><option value="all">All time</option><option value="month">Latest month</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="fy">This financial year</option><option value="custom">Custom range…</option></select></label>
     <label class="field" id="w_from" hidden>From<input type="date" id="f_from"></label>
     <label class="field" id="w_to" hidden>To<input type="date" id="f_to"></label>` +
    FIELDS.map(([k, l]) => `<label class="field">${l}<select id="f_${k}"></select></label>`).join("") +
    `<button class="btn reset" id="f_reset">Reset</button>`;
  $("#filters").addEventListener("change", e => {
    if (!e.target.id?.startsWith("f_")) return;
    const k = e.target.id.slice(2); FS[k] = e.target.value;
    if (k === "period") { $("#w_from").hidden = $("#w_to").hidden = FS.period !== "custom"; }
    applyFilters(); renderActive();
  });
  $("#f_reset").onclick = () => { Object.assign(FS, { period: "all", from: "", to: "", region: "", state: "", cat: "", customer: "", sales: "", status: "" }); syncFilterUI(); applyFilters(); renderActive(); };
}
function syncFilterUI() {
  for (const k of Object.keys(FS)) { const el = $("#f_" + k); if (el) el.value = FS[k]; }
  $("#w_from").hidden = $("#w_to").hidden = FS.period !== "custom";
}
function buildFilterOptions() {
  for (const [k] of FIELDS) {
    const el = $("#f_" + k), vals = [...new Set(SCOPED.map(r => r[k]))].filter(Boolean).sort();
    el.innerHTML = '<option value="">All</option>' + vals.map(v => `<option>${esc(v)}</option>`).join("");
    if (!vals.includes(FS[k])) FS[k] = "";
  }
  syncFilterUI();
}
function periodRange() {
  const a = new Date(ANCHOR), end = ymd(a);
  switch (FS.period) {
    case "month": return [ymd(new Date(a.getFullYear(), a.getMonth(), 1)), end];
    case "30d": return [ymd(new Date(ANCHOR - 29 * 864e5)), end];
    case "90d": return [ymd(new Date(ANCHOR - 89 * 864e5)), end];
    case "fy": return [ymd(new Date(a.getMonth() >= 3 ? a.getFullYear() : a.getFullYear() - 1, 3, 1)), end];
    case "custom": return [FS.from, FS.to];
    default: return ["", ""];
  }
}
function applyFilters() {
  const [from, to] = periodRange();
  VIEW = SCOPED.filter(r => {
    if (from && (!r.ds || r.ds < from)) return false;
    if (to && (!r.ds || r.ds > to)) return false;
    for (const [k] of FIELDS) if (FS[k] && r[k] !== FS[k]) return false;
    return true;
  });
  const n = (FS.period !== "all" ? 1 : 0) + FIELDS.filter(([k]) => FS[k]).length;
  const b = $("#fCount"); b.hidden = !n; b.textContent = n;
}

/* ============================================================
   CHARTS
   ============================================================ */
let charts = {};
function mk(id, cfg) {
  if (!window.Chart) { toast("Chart library failed to load (check internet).", "err"); return; }
  charts[id]?.destroy(); charts[id] = new Chart($("#" + id), cfg);
}
const COL = () => ({ order: css("--order"), disp: css("--disp"), pend: css("--pend"), bad: css("--bad"), brand: css("--brand"), muted: css("--muted"), line: css("--line") });
function baseOpts(c, o = {}) {
  const horiz = o.horizontal, money$ = o.fmt !== "plain";
  const val = (x, ds) => ds.fmt === "pct" ? pct(x) : ds.fmt === "days" ? (+x).toFixed(2) + " days" : money(x);
  return {
    responsive: true, maintainAspectRatio: false, animation: { duration: 350 }, indexAxis: horiz ? "y" : "x",
    interaction: { mode: horiz ? "nearest" : "index", intersect: false },
    plugins: {
      legend: { display: o.legend !== false, position: "bottom", labels: { usePointStyle: true, boxWidth: 8, padding: 14, color: c.muted } },
      tooltip: { padding: 10, cornerRadius: 10, callbacks: { label: ctx => `${ctx.dataset.label}: ${val(horiz ? ctx.parsed.x : ctx.parsed.y, ctx.dataset)}` } }
    },
    scales: {
      [horiz ? "x" : "y"]: { beginAtZero: true, grid: { color: c.line }, border: { display: false }, ticks: { color: c.muted, callback: v => o.axis ? o.axis(v) : short(v) }, ...(o.scale || {}) },
      [horiz ? "y" : "x"]: { grid: { display: false }, border: { display: false }, ticks: { color: c.muted, autoSkip: true, maxRotation: 0 } },
      ...(o.extraScales || {})
    }
  };
}
function groupBy(rows, fn) {
  const m = new Map();
  for (const r of rows) {
    const k = fn(r); if (k == null || k === "") continue;
    let a = m.get(k); if (!a) { a = { ov: 0, dv: 0, pv: 0, n: 0, open: 0, ls: 0, ln: 0 }; m.set(k, a); }
    a.ov += r.ov; a.dv += r.dv; a.pv += r.pv; a.n++; if (r.status !== "Dispatched") a.open++; if (r.lead != null) { a.ls += r.lead; a.ln++; }
  }
  return m;
}
const bar2 = (id, m, horiz, limit) => {
  const c = COL(), e = [...m].sort((a, b) => b[1].ov - a[1].ov).slice(0, limit || 99);
  mk(id, { type: "bar", data: { labels: e.map(x => x[0]), datasets: [
    { label: "Order value", data: e.map(x => x[1].ov), backgroundColor: c.order, borderRadius: 6, maxBarThickness: 28 },
    { label: "Dispatch value", data: e.map(x => x[1].dv), backgroundColor: c.disp, borderRadius: 6, maxBarThickness: 28 }] }, options: baseOpts(c, { horizontal: horiz }) });
};

/* sparkline / ring */
function spark(vals, color) {
  if (vals.length < 2) return "";
  const w = 110, h = 36, mx = Math.max(...vals), mn = Math.min(...vals), d = (mx - mn) || 1;
  const p = vals.map((v, i) => [i / (vals.length - 1) * w, h - 4 - ((v - mn) / d) * (h - 10)]);
  const ln = p.map((q, i) => (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1)).join("");
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${ln}L${w} ${h}L0 ${h}Z" style="fill:var(${color});opacity:.13"/><path d="${ln}" fill="none" style="stroke:var(${color})" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}
function ring(p, color) {
  const r = 22, c = 2 * Math.PI * r, f = Math.max(0, Math.min(100, p)) / 100 * c;
  return `<svg class="ring" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="${r}" class="ring-bg"/><circle cx="28" cy="28" r="${r}" class="ring-fg" style="stroke:var(${color});stroke-dasharray:${f} ${c}" transform="rotate(-90 28 28)"/></svg>`;
}

/* ============================================================
   VIEWS
   ============================================================ */
function totals(R) {
  const ov = sum(R, "ov"), dv = sum(R, "dv"), pv = sum(R, "pv"), qo = sum(R, "qo"), qd = sum(R, "qd");
  const L = R.filter(r => r.lead != null);
  return { ov, dv, pv, qo, qd, open: R.filter(r => r.status !== "Dispatched").length,
    lead: L.length ? L.reduce((a, r) => a + r.lead, 0) / L.length : 0,
    aged: R.filter(r => r.pq > 0 && (ANCHOR - r.ts) / 864e5 > 30).reduce((a, r) => a + r.pv, 0) };
}

function renderOverview() {
  const R = VIEW, T = totals(R), c = COL();
  const mo = [...groupBy(R, r => r.ym)].sort((a, b) => a[0] < b[0] ? -1 : 1), S = f => mo.map(x => f(x[1]));
  const fr = T.ov ? T.dv / T.ov * 100 : 0;
  const K = [
    ["Order value", money(T.ov), `${INR.format(R.length)} orders`, "--order", "orders", spark(S(a => a.ov), "--order")],
    ["Dispatched", money(T.dv), `${INR.format(T.qd)} units shipped`, "--disp", "truck", spark(S(a => a.dv), "--disp")],
    ["Pending", money(T.pv), `${INR.format(Math.max(T.qo - T.qd, 0))} units pending`, "--pend", "clock", spark(S(a => a.pv), "--pend")],
    ["Fulfilment", pct(fr), `Qty basis ${pct(T.qo ? T.qd / T.qo * 100 : 0)}`, "--disp", "target", ring(fr, "--disp")],
    ["Open orders", INR.format(T.open), `${pct(R.length ? T.open / R.length * 100 : 0)} of all orders`, "--bad", "box", spark(S(a => a.open), "--bad")],
    ["Avg lead time", T.lead.toFixed(2) + " days", "order → dispatch", "--brand", "clock", spark(S(a => a.ln ? a.ls / a.ln : 0), "--brand")],
    ["Aged > 30 days", money(T.aged), `pending, as of ${ymd(new Date(ANCHOR))}`, "--bad", "alert", ""]
  ];
  $("#kpis").innerHTML = K.map(([l, v, s, col, ic, extra]) => `<div class="card kpi" style="--c:var(${col})"><div class="l"><i>${ico(ic, 15)}</i>${l}</div><div class="v">${v}</div><div class="s">${s}</div>${extra}</div>`).join("");

  mk("chMonth", { type: "bar", data: { labels: mo.map(x => x[0]), datasets: [
    { label: "Order value", data: mo.map(x => x[1].ov), backgroundColor: c.order, borderRadius: 6, maxBarThickness: 26, order: 2 },
    { label: "Dispatch value", data: mo.map(x => x[1].dv), backgroundColor: c.disp, borderRadius: 6, maxBarThickness: 26, order: 2 },
    { label: "Fulfilment %", type: "line", yAxisID: "y2", fmt: "pct", data: mo.map(x => x[1].ov ? x[1].dv / x[1].ov * 100 : 0), borderColor: c.pend, backgroundColor: c.pend, tension: .35, pointRadius: 3, borderWidth: 2, order: 1 }] },
    options: baseOpts(c, { extraScales: { y2: { position: "right", min: 0, max: 100, grid: { display: false }, border: { display: false }, ticks: { color: c.muted, callback: v => v + "%" } } } }) });

  const st = groupBy(R, r => r.status), sl = [...st.keys()], sc = { Dispatched: c.disp, Partial: c.pend, Pending: c.bad };
  mk("chStatus", { type: "doughnut", data: { labels: sl, datasets: [{ data: sl.map(k => st.get(k).n), backgroundColor: sl.map(k => sc[k] || c.order), borderWidth: 3, borderColor: css("--surface"), hoverOffset: 6 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: "68%", plugins: { legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 8, padding: 14, color: c.muted } }, tooltip: { padding: 10, cornerRadius: 10 } } } });

  bar2("chRegion", groupBy(R, r => r.region));
  bar2("chCat", groupBy(R, r => r.cat), true);
}

function renderAnalysis() {
  const R = VIEW, c = COL();
  const cu = [...groupBy(R, r => r.customer)].sort((a, b) => b[1].pv - a[1].pv).slice(0, 10);
  mk("chCust", { type: "bar", data: { labels: cu.map(x => x[0]), datasets: [{ label: "Pending value", data: cu.map(x => x[1].pv), backgroundColor: c.pend, borderRadius: 6, maxBarThickness: 22 }] }, options: baseOpts(c, { horizontal: true, legend: false }) });

  const B = [["0–7 d", 0, 7], ["8–15 d", 8, 15], ["16–30 d", 16, 30], ["31–60 d", 31, 60], ["60+ d", 61, 1e9]], bv = B.map(() => 0);
  for (const r of R) if (r.pq > 0) { const a = (ANCHOR - r.ts) / 864e5; const i = B.findIndex(b => a >= b[1] && a <= b[2] + .999); if (i >= 0) bv[i] += r.pv; }
  $("#ageHint").textContent = "as of " + ymd(new Date(ANCHOR));
  mk("chAge", { type: "bar", data: { labels: B.map(b => b[0]), datasets: [{ label: "Pending value", data: bv, backgroundColor: [c.disp, c.order, c.pend, "#f97316", c.bad], borderRadius: 6, maxBarThickness: 44 }] }, options: baseOpts(c, { legend: false }) });

  const sp = [...groupBy(R, r => r.sales)].map(([k, a]) => [k, a.ov ? a.dv / a.ov * 100 : 0]).sort((a, b) => b[1] - a[1]);
  mk("chSales", { type: "bar", data: { labels: sp.map(x => x[0]), datasets: [{ label: "Fulfilment %", fmt: "pct", data: sp.map(x => +x[1].toFixed(2)), backgroundColor: c.brand, borderRadius: 6, maxBarThickness: 22 }] }, options: baseOpts(c, { horizontal: true, legend: false, axis: v => v + "%", scale: { max: 100 } }) });

  bar2("chWh", groupBy(R.filter(r => r.wh), r => r.wh));
  bar2("chState", groupBy(R, r => r.state), true, 10);

  const tr = [...groupBy(R.filter(r => r.trans), r => r.trans)].filter(x => x[1].ln).map(x => [x[0], x[1].ls / x[1].ln]).sort((a, b) => a[1] - b[1]);
  mk("chTrans", { type: "bar", data: { labels: tr.map(x => x[0]), datasets: [{ label: "Avg lead", fmt: "days", data: tr.map(x => +x[1].toFixed(2)), backgroundColor: c.order, borderRadius: 6, maxBarThickness: 40 }] }, options: baseOpts(c, { legend: false, axis: v => v + "d" }) });
}

/* ----- generic data table ----- */
function DataTable(host, o) {
  const S = { rows: [], q: "", key: o.key, dir: o.dir ?? -1, page: 1, size: o.size || 15 };
  host.innerHTML = '<div class="tw"><table class="tbl cards"></table></div><div class="pager"></div>';
  const tbl = $("table", host), pg = $(".pager", host);
  const view = () => {
    let r = S.rows; if (S.q) { const q = S.q.toLowerCase(); r = r.filter(x => o.search(x).toLowerCase().includes(q)); }
    const c = o.cols.find(c => c.key === S.key);
    if (c) r = [...r].sort((a, b) => { const x = c.val(a), y = c.val(b); return (x > y ? 1 : x < y ? -1 : 0) * S.dir; });
    return r;
  };
  function draw() {
    const all = view(), pages = Math.max(1, Math.ceil(all.length / S.size)); S.page = Math.min(S.page, pages);
    const sl = all.slice((S.page - 1) * S.size, S.page * S.size);
    tbl.innerHTML = "<thead><tr>" + o.cols.map(c => `<th data-k="${c.key}" class="${c.num ? "n" : ""} ${c.key === S.key ? "sorted" : ""}">${c.label}${c.key === S.key ? (S.dir > 0 ? " ▲" : " ▼") : ""}</th>`).join("") + "</tr></thead><tbody>" +
      (sl.length ? sl.map(r => "<tr>" + o.cols.map(c => `<td data-label="${c.label}" class="${c.num ? "n" : ""}">${c.html ? c.html(r) : esc(c.fmt ? c.fmt(c.val(r)) : c.val(r))}</td>`).join("") + "</tr>").join("") : `<tr class="none"><td colspan="${o.cols.length}">No records match.</td></tr>`) + "</tbody>";
    pg.innerHTML = `<span>${all.length ? INR.format((S.page - 1) * S.size + 1) + "–" + INR.format(Math.min(S.page * S.size, all.length)) : 0} of ${INR.format(all.length)}</span><div><button class="btn sm" data-p="-1" ${S.page <= 1 ? "disabled" : ""}>‹ Prev</button><span>Page ${S.page} / ${pages}</span><button class="btn sm" data-p="1" ${S.page >= pages ? "disabled" : ""}>Next ›</button></div>`;
  }
  tbl.addEventListener("click", e => { const th = e.target.closest("th"); if (!th) return; const k = th.dataset.k; if (S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } draw(); });
  pg.addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (!b) return; S.page += +b.dataset.p; draw(); });
  return { set(rows) { S.rows = rows; S.page = 1; draw(); }, search(q) { S.q = q; S.page = 1; draw(); }, all: view };
}
function exportCSV(name, cols, rows) {
  const q = v => '"' + String(v ?? "").replace(/"/g, '""') + '"';
  const txt = [cols.map(c => q(c.label)).join(",")].concat(rows.map(r => cols.map(c => q(c.val(r))).join(","))).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const debounce = (f, t = 180) => { let h; return (...a) => { clearTimeout(h); h = setTimeout(() => f(...a), t); }; };

/* orders */
const tag = s => `<span class="tag ${esc(s)}">${esc(s)}</span>`;
const oCols = [
  { key: "id", label: "Order", val: r => r.id }, { key: "ds", label: "Date", val: r => r.ds }, { key: "customer", label: "Customer", val: r => r.customer },
  { key: "region", label: "Region", val: r => r.region }, { key: "cat", label: "Category", val: r => r.cat }, { key: "product", label: "Product", val: r => r.product },
  { key: "qo", label: "Qty ord.", num: 1, val: r => r.qo, fmt: INR.format }, { key: "qd", label: "Qty disp.", num: 1, val: r => r.qd, fmt: INR.format },
  { key: "ov", label: "Order ₹", num: 1, val: r => r.ov, fmt: INR2.format }, { key: "pv", label: "Pending ₹", num: 1, val: r => r.pv, fmt: INR2.format },
  { key: "status", label: "Status", val: r => r.status, html: r => tag(r.status) }
];
let oTable, oStatus = "";
function renderOrders() {
  if (!oTable) {
    oTable = DataTable($("#oTable"), { cols: oCols, key: "ds", dir: -1, size: 15, search: r => `${r.id} ${r.customer} ${r.product} ${r.region} ${r.cat}` });
    $("#oSearch").addEventListener("input", debounce(e => oTable.search(e.target.value)));
    $("#oSeg").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; oStatus = b.dataset.s; $$("#oSeg button").forEach(x => x.classList.toggle("on", x === b)); renderOrders(); });
    $("#oExport").innerHTML = ico("down", 16) + "<span class='t'>Export CSV</span>";
    $("#oExport").onclick = () => canExport() ? exportCSV("orders.csv", oCols, oTable.all()) : toast("You don't have export permission.", "err");
  }
  $("#oExport").hidden = !canExport();
  oTable.set(oStatus ? VIEW.filter(r => r.status === oStatus) : VIEW);
}

/* customers */
const cCols = [
  { key: "customer", label: "Customer", val: r => r.customer }, { key: "region", label: "Region", val: r => r.region },
  { key: "n", label: "Orders", num: 1, val: r => r.n, fmt: INR.format }, { key: "ov", label: "Order ₹", num: 1, val: r => r.ov, fmt: INR2.format },
  { key: "dv", label: "Dispatched ₹", num: 1, val: r => r.dv, fmt: INR2.format }, { key: "pv", label: "Pending ₹", num: 1, val: r => r.pv, fmt: INR2.format },
  { key: "fr", label: "Fulfilment", num: 1, val: r => r.fr, html: r => `<span class="meter"><i><b style="width:${Math.min(100, r.fr).toFixed(0)}%"></b></i>${pct(r.fr)}</span>` }
];
let cTable;
function renderCustomers() {
  if (!cTable) {
    cTable = DataTable($("#cTable"), { cols: cCols, key: "pv", dir: -1, size: 15, search: r => r.customer + " " + r.region });
    $("#cSearch").addEventListener("input", debounce(e => cTable.search(e.target.value)));
    $("#cExport").innerHTML = ico("down", 16) + "<span class='t'>Export CSV</span>";
    $("#cExport").onclick = () => canExport() ? exportCSV("customers.csv", cCols.map(c => ({ ...c, val: c.val })), cTable.all()) : toast("You don't have export permission.", "err");
  }
  $("#cExport").hidden = !canExport();
  const regionOf = new Map(); for (const r of VIEW) if (!regionOf.has(r.customer)) regionOf.set(r.customer, r.region);
  cTable.set([...groupBy(VIEW, r => r.customer)].map(([k, a]) => ({ customer: k, region: regionOf.get(k), n: a.n, ov: a.ov, dv: a.dv, pv: a.pv, fr: a.ov ? a.dv / a.ov * 100 : 0 })));
}

/* ============================================================
   ADMIN PANEL
   ============================================================ */
const teamOf = () => CFG.users.filter(u => u.role === "employee" && u.createdBy === ME.id);
function renderAdmin() {
  const adm = isAdmin();
  $$("[data-admin-only]").forEach(el => el.hidden = !adm);
  $("#usersTitle").textContent = adm ? "Users & access" : "Order Employees";
  $("#addUserBtn").innerHTML = ico("plus", 14) + (adm ? " Add user" : " Add Order Employee");
  $("#teamExport").hidden = adm; $("#teamExport").innerHTML = ico("down", 14) + " Export team file";
  $("#adminBanner").innerHTML = adm
    ? (CFG.v > FILE_V ? `<div class="notice" style="margin-bottom:16px"><span><b>Unpublished changes.</b> Users and settings are saved in this browser only. Download <b>users.json</b> and commit it to your repo so other devices get them.</span><button class="btn sm" id="bannerDl">Download users.json</button></div>` : "")
    : `<div class="notice" style="margin-bottom:16px"><span>Order Employees you create are saved in this browser. Click <b>Export team file</b> and send it to the System Admin so the accounts are published for all devices.</span></div>`;
  $("#bannerDl")?.addEventListener("click", downloadCfg);
  const src = getUrl();
  $("#srcSummary").textContent = src ? `Default source: ${src.length > 70 ? src.slice(0, 70) + "…" : src}. Auto-refresh: ${+getRefresh() ? "every " + getRefresh() + " min" : "off"}.` : "No Google Sheet connected yet. Click below to paste your sheet link.";
  const when = t => t ? new Date(t).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Never";
  const summ = u => u.role === "admin" ? '<div class="mini"><span>Full access</span></div>' :
    `<div class="mini">${(u.access.pages.length ? u.access.pages.map(p => `<span>${esc(p)}</span>`).join("") : "<span>No pages</span>")}<span>${u.access.regions.length ? esc(u.access.regions.join(", ")) : "All regions"}</span><span>${u.access.categories.length ? esc(u.access.categories.join(", ")) : "All categories"}</span>${u.access.export ? "<span>Export</span>" : ""}${u.access.source ? "<span>Source</span>" : ""}</div>`;
  const list = adm ? CFG.users : teamOf();
  $("#userList").innerHTML = !list.length ? '<p class="help" style="padding:24px;text-align:center">No Order Employees yet. Click “Add Order Employee” to create one.</p>' : `<div class="tw"><table class="tbl cards"><thead><tr><th>User</th><th>Role</th><th>Access</th><th>Status</th><th>Last sign-in</th><th></th></tr></thead><tbody>` +
    list.map(u => `<tr>
      <td data-label="User"><div class="who"><span class="avatar">${esc(initials(u.name))}</span><div><b>${esc(u.name)}</b><small>@${esc(u.username)}${u.id === ME.id ? " · you" : ""}</small></div></div></td>
      <td data-label="Role"><span class="tag ${u.role}">${roleName(u.role)}</span></td>
      <td data-label="Access">${summ(u)}</td>
      <td data-label="Status"><span class="tag ${u.active ? "on" : "off"}">${u.active ? "Active" : "Disabled"}</span></td>
      <td data-label="Last sign-in">${when(u.last)}</td>
      <td><div class="btns"><button class="btn sm" data-act="edit" data-id="${u.id}">${ico("edit", 14)} Edit</button><button class="btn sm danger" data-act="del" data-id="${u.id}" ${u.id === ME.id ? "disabled" : ""}>${ico("trash", 14)}</button></div></td></tr>`).join("") + "</tbody></table></div>";
}
$("#userList").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return; const u = CFG.users.find(x => x.id === b.dataset.id); if (!u) return;
  if (!canManage(u)) return toast("You can only manage Order Employees you created.", "err");
  if (b.dataset.act === "edit") openUser(u);
  if (b.dataset.act === "del") {
    if (u.role === "admin" && CFG.users.filter(x => x.role === "admin" && x.active).length < 2) return toast("Keep at least one active admin.", "err");
    if (!confirm(`Delete user "${u.username}"? This cannot be undone.`)) return;
    CFG.users = CFG.users.filter(x => x.id !== u.id); saveCfg(); renderAdmin(); toast("User deleted", "ok");
  }
});
function chips(host, items, checked, name) {
  host.innerHTML = items.length ? items.map(v => `<label class="chip-check"><input type="checkbox" name="${name}" value="${esc(v)}" ${checked.includes(v) ? "checked" : ""}><span>${esc(v)}</span></label>`).join("") : '<span class="help">Load data first to list values.</span>';
}
let editing = null;
function openUser(u) {
  editing = u || null; $("#uErr").textContent = "";
  $("#userTitle").textContent = (u ? "Edit " : "Add ") + (isAdmin() ? "user" : "Order Employee");
  const roles = isAdmin() ? ["admin", "manager", "employee"] : ["employee"];
  $("#uRole").innerHTML = roles.map(r => `<option value="${r}">${roleName(r)}</option>`).join(""); $("#uRole").disabled = roles.length < 2;
  $("#uName").value = u?.name || ""; $("#uUser").value = u?.username || ""; $("#uPass").value = ""; $("#uPass").placeholder = u ? "Leave blank to keep current" : "Min 6 characters";
  $("#uPass").required = !u;
  $("#uRole").value = u?.role || "employee"; $("#uActive").checked = u ? u.active : true;
  const a = u?.access || PRESETS.analyst, mgr = !isAdmin(), my = ME.access;
  /* a Manager can only hand out what they have themselves */
  const regs = mgr && my.regions.length ? my.regions : [...new Set([...CFG.known.regions, ...RAW.map(r => r.region), ...a.regions])].filter(v => v && v !== "—").sort();
  const cats = mgr && my.categories.length ? my.categories : [...new Set([...CFG.known.categories, ...RAW.map(r => r.cat), ...a.categories])].filter(v => v && v !== "—").sort();
  const pgs = PAGES.map(p => p.id).filter(id => !mgr || my.pages.includes(id));
  chips($("#uPages"), pgs, u ? a.pages : (mgr ? pgs : a.pages), "pg"); chips($("#uRegions"), regs, a.regions, "rg"); chips($("#uCats"), cats, a.categories, "ct");
  $("#uExport").disabled = mgr && !my.export; $("#uSource").disabled = mgr && !my.source;
  $("#uExport").checked = !!a.export && !$("#uExport").disabled; $("#uSource").checked = !!a.source && !$("#uSource").disabled; $("#uPreset").value = "";
  $("#accessBox").hidden = $("#uRole").value === "admin";
  $("#dlgUser").showModal();
}
$("#addUserBtn").onclick = () => openUser(null);
$("#uRole").onchange = () => $("#accessBox").hidden = $("#uRole").value === "admin";
$("#teamExport").onclick = () => {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ type: "team", manager: ME.username, users: teamOf() }, null, 2)], { type: "application/json" }));
  a.download = `team_${ME.username}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
/* eye toggle on every password field */
document.querySelectorAll('input[type="password"]').forEach(inp => {
  const w = document.createElement("span"); w.className = "pwwrap";
  inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
  const b = document.createElement("button"); b.type = "button"; b.className = "eye"; b.setAttribute("aria-label", "Show password"); b.title = "Show / hide password";
  const OPEN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const SHUT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.9 17.9A10.4 10.4 0 0 1 12 19C5.6 19 2 12 2 12a18 18 0 0 1 4.1-5M9.9 5.2A9.7 9.7 0 0 1 12 5c6.4 0 10 7 10 7a18 18 0 0 1-2.2 3.2M1 1l22 22M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
  b.innerHTML = OPEN;
  b.onclick = () => { const show = inp.type === "password"; inp.type = show ? "text" : "password"; b.innerHTML = show ? SHUT : OPEN; b.setAttribute("aria-label", show ? "Hide password" : "Show password"); inp.focus(); };
  w.appendChild(b);
});
$("#uPreset").onchange = e => {
  const p = PRESETS[e.target.value]; if (!p) return;
  $$("#uPages input").forEach(i => i.checked = p.pages.includes(i.value));
  $("#uExport").checked = p.export && !$("#uExport").disabled; $("#uSource").checked = p.source && !$("#uSource").disabled;
};
$("#userForm").addEventListener("submit", async e => {
  e.preventDefault(); const err = $("#uErr"); err.textContent = "";
  try {
    const name = $("#uName").value.trim(), username = $("#uUser").value.trim(), pw = $("#uPass").value, active = $("#uActive").checked;
    const role = isAdmin() ? $("#uRole").value : "employee"; // a Manager can only ever create Order Employees
    if (editing && !canManage(editing)) return err.textContent = "You are not allowed to edit this user.";
    if (!/^[A-Za-z0-9._-]{3,30}$/.test(username)) return err.textContent = "Username: 3–30 letters, numbers, . _ -";
    if (CFG.users.some(x => x.id !== editing?.id && x.username.toLowerCase() === username.toLowerCase())) return err.textContent = "That username is already taken.";
    if ((!editing || pw) && pw.length < 6) return err.textContent = "Password must be at least 6 characters.";
    const others = CFG.users.filter(x => x.id !== editing?.id && x.role === "admin" && x.active).length;
    if (editing && editing.role === "admin" && (role !== "admin" || !active) && !others) return err.textContent = "Keep at least one active admin.";
    if (editing && editing.id === ME.id && !active) return err.textContent = "You cannot disable your own account.";
    const vals = n => $$(`input[name=${n}]:checked`).map(i => i.value);
    let access = role === "admin" ? { ...PRESETS.manager } : { pages: vals("pg"), regions: vals("rg"), categories: vals("ct"), export: $("#uExport").checked, source: $("#uSource").checked };
    if (!isAdmin()) { // clamp to the Manager's own scope
      const my = ME.access;
      access = { pages: access.pages.filter(p => my.pages.includes(p)),
        regions: my.regions.length ? (access.regions.length ? access.regions.filter(r => my.regions.includes(r)) : [...my.regions]) : access.regions,
        categories: my.categories.length ? (access.categories.length ? access.categories.filter(r => my.categories.includes(r)) : [...my.categories]) : access.categories,
        export: access.export && !!my.export, source: access.source && !!my.source };
    }
    const u = editing || { id: uid(), created: Date.now(), ...(isManager() ? { createdBy: ME.id } : {}) };
    Object.assign(u, { name, username, role, active, access });
    if (pw) { u.salt = newSalt(); u.hash = await hashPw(pw, u.salt); u.mustChange = false; }
    if (!editing) CFG.users.push(u);
    saveCfg(); $("#dlgUser").close(); renderAdmin(); toast(editing ? "User updated" : "User created", "ok");
    if (u.id === ME.id) { ME = u; setupShell(); SCOPED = RAW.filter(inScope); buildFilterOptions(); applyFilters(); route(); }
  } catch (x) { err.textContent = x.message; }
});
function downloadCfg() {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(CFG, null, 2)], { type: "application/json" })); a.download = "users.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
$("#dlCfg").onclick = downloadCfg;
$("#impCfg").onclick = () => $("#impFile").click();
$("#impFile").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    if (j.type === "team") { // team file from a Manager: merge Order Employees only
      let added = 0, skipped = 0;
      for (const t of j.users || []) {
        if (t.role !== "employee" || !t.hash || !t.salt || !t.username) { skipped++; continue; }
        const i = CFG.users.findIndex(x => x.id === t.id);
        if (CFG.users.some(x => x.id !== t.id && x.username.toLowerCase() === t.username.toLowerCase())) { skipped++; continue; }
        if (i >= 0) CFG.users[i] = t; else CFG.users.push(t); added++;
      }
      saveCfg(); renderAdmin(); return toast(`Team merged: ${added} account(s)` + (skipped ? `, ${skipped} skipped` : ""), "ok");
    }
    if (!Array.isArray(j.users) || !j.users.some(u => u.role === "admin" && u.hash && u.salt)) throw new Error("File must contain users with at least one admin.");
    CFG = { v: 0, sheetUrl: "", refresh: 0, known: { regions: [], categories: [] }, ...j }; saveCfg();
    if (!CFG.users.some(u => u.id === ME.id && u.active)) { toast("Config imported. Please sign in again.", "ok"); return logout(); }
    ME = CFG.users.find(u => u.id === ME.id); setupShell(); renderAdmin(); toast("Config imported", "ok");
  } catch (x) { toast("Import failed: " + x.message, "err"); }
};
$("#resetLocal").onclick = () => { if (confirm("Discard changes made in this browser and reload the published users.json (or defaults)?")) { LS.del("ovd_cfg"); LS.del("ovd_url"); LS.del("ovd_refresh"); endSession(); location.reload(); } };

/* ============================================================
   SHELL: nav, routing, theme, dialogs
   ============================================================ */
let CUR = "overview";
const LABEL = { overview: "Overview", analysis: "Analysis", orders: "Orders", customers: "Customers", admin: "Admin panel", team: "My Team" };
const SUBS = { admin: "Manage System Admins, Managers and Order Employees", team: "Create and manage your Order Employee accounts" };

function setupShell() {
  $("#nav").innerHTML = allowedPages().map(id => (id === "admin" || id === "team" ? `<div class="nav-sep">${id === "admin" ? "Administration" : "Management"}</div>` : "") +
    `<a href="#/${id}" data-p="${id}">${ico(id)}<span>${LABEL[id]}</span></a>`).join("");
  $("#meAv").textContent = initials(ME.name); $("#meName").textContent = ME.name; $("#meRole").textContent = roleName(ME.role);
  $("#sourceBtn").hidden = !canSource();
  const fs = $("#filters"); if (!fs.children.length) buildFilters();
}
function notice() {
  const n = $("#notice");
  n.innerHTML = ME.mustChange ? `<div class="notice"><span><b>Security:</b> you are using the default password. Change it now.</span><button class="btn sm" id="chgNow">Change password</button></div>` : "";
  $("#chgNow")?.addEventListener("click", () => $("#acctBtn").click());
}
function route() {
  if (!ME) return;
  const ok = allowedPages();
  let p = location.hash.replace(/^#\/?/, "") || ok[0];
  if (!ok.includes(p)) p = ok[0];
  CUR = p; $$(".view").forEach(v => v.hidden = true); $("#v-empty").hidden = true;
  $$("#nav a").forEach(a => a.classList.toggle("active", a.dataset.p === p));
  const dataPage = p && p !== "admin" && p !== "team";
  $("#pageEyebrow").textContent = p ? LABEL[p] : "";
  $("#pageTitle").textContent = !p ? "No access" : dataPage ? "Order Vs Dispatch Dashboard" : LABEL[p];
  $("#pageSub").textContent = dataPage ? SUBTITLE : (SUBS[p] || "");
  /* row count / source / refresh time stay available as a tooltip */
  $("#pageSub").title = RAW.length ? `${SOURCE_LABEL} · ${INR.format(VIEW.length)} of ${INR.format(SCOPED.length)} rows · updated ${UPDATED?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "";
  document.title = (p ? LABEL[p] + " · " : "") + "Order Vs Dispatch Dashboard";
  $("#filters").hidden = !(dataPage && RAW.length); $("#filterBtn").hidden = !(dataPage && RAW.length);
  $("#refreshBtn").hidden = !dataPage;
  document.body.classList.remove("nav-open");
  if (!p) return showEmpty("shield", "No pages assigned", "Your account has no page access yet. Ask an administrator to grant access.");
  if (dataPage && !RAW.length) {
    const src = getUrl();
    return showEmpty("db", src ? "Data load nahi hua" : "No data connected", src ? (LOAD_ERR || "Data abhi load nahi hua. Reload karein.") : canSource() ? "Paste your Google Sheet link to power the dashboard." : "An administrator has not connected a Google Sheet yet.",
      src ? [["Reload", () => loadUrl(src)], ...(canSource() ? [["Change source", openSource], ["Load sample data", loadSample]] : [])] : canSource() ? [["Connect Google Sheet", openSource], ["Load sample data", loadSample]] : []);
  }
  $("#v-" + (p === "team" ? "admin" : p)).hidden = false;
  renderActive(); window.scrollTo(0, 0);
}
function showEmpty(icon, title, text, btns = []) {
  const e = $("#v-empty"); e.hidden = false;
  e.innerHTML = `<div class="big">${ico(icon === "shield" ? "admin" : "db", 30)}</div><h2>${esc(title)}</h2><p class="help">${esc(text)}</p><div class="row" style="justify-content:center" id="emptyBtns"></div>`;
  btns.forEach(([l, f], i) => { const b = document.createElement("button"); b.className = "btn" + (i ? "" : " primary"); b.textContent = l; b.onclick = f; $("#emptyBtns").append(b); });
}
function renderActive() {
  if (!ME) return;
  if (RAW.length && CUR !== "admin" && CUR !== "team") $("#pageSub").title = `${SOURCE_LABEL} · ${INR.format(VIEW.length)} of ${INR.format(SCOPED.length)} rows · updated ${UPDATED?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  notice();
  requestAnimationFrame(() => ({ overview: renderOverview, analysis: renderAnalysis, orders: renderOrders, customers: renderCustomers, admin: renderAdmin, team: renderAdmin }[CUR] || (() => { }))());
}

/* source dialog */
function openSource() {
  $("#srcUrl").value = getUrl(); $("#srcRefresh").value = String(getRefresh());
  $("#srcGlobalWrap").hidden = !isAdmin(); $("#srcGlobal").checked = isAdmin();
  $("#dlgSource").showModal();
}
$("#sourceBtn").onclick = openSource; $("#adminSrc").onclick = openSource;
$("#srcForm").addEventListener("submit", async e => {
  e.preventDefault();
  const url = $("#srcUrl").value.trim(), ref = +$("#srcRefresh").value;
  if (!url) return toast("Paste a Google Sheet link.", "err");
  try { toCsvUrl(url); } catch (x) { return toast(x.message, "err"); }
  if (isAdmin() && $("#srcGlobal").checked) { CFG.sheetUrl = url; CFG.refresh = ref; saveCfg(); LS.del("ovd_url"); LS.del("ovd_refresh"); }
  else { LS.set("ovd_url", url); LS.set("ovd_refresh", ref); }
  $("#dlgSource").close(); setupTimer();
  if (await loadUrl(url) && (CUR === "admin" || CUR === "team")) renderAdmin();
});
$("#srcFile").onclick = () => $("#srcFileIn").click();
$("#srcFileIn").onchange = e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  const rd = new FileReader(); rd.onload = () => { try { setData(normalise(parseCSV(rd.result)), f.name); $("#dlgSource").close(); toast("File loaded", "ok"); } catch (x) { toast(x.message, "err"); } }; rd.readAsText(f);
};
$("#srcSample").onclick = () => { $("#dlgSource").close(); loadSample(); };

/* account dialog */
$("#acctBtn").onclick = () => { $("#acctForm").reset(); $("#aErr").textContent = ""; $("#dlgAcct").showModal(); };
$("#acctForm").addEventListener("submit", async e => {
  e.preventDefault(); const err = $("#aErr"); err.textContent = "";
  try {
    if ((await hashPw($("#aOld").value, ME.salt)) !== ME.hash) return err.textContent = "Current password is incorrect.";
    const n = $("#aNew").value; if (n.length < 6) return err.textContent = "New password must be at least 6 characters.";
    if (n !== $("#aNew2").value) return err.textContent = "New passwords do not match.";
    ME.salt = newSalt(); ME.hash = await hashPw(n, ME.salt); ME.mustChange = false; saveCfg();
    $("#dlgAcct").close(); notice(); toast("Password changed", "ok");
  } catch (x) { err.textContent = x.message; }
});
document.addEventListener("click", e => { if (e.target.closest("[data-close]")) e.target.closest("dialog").close(); });
$$("dialog").forEach(d => d.addEventListener("mousedown", e => { if (e.target === d) d.close(); }));

/* menu, misc */
$("#menuBtn").onclick = () => document.body.classList.toggle("nav-open");
$("#scrim").onclick = () => document.body.classList.remove("nav-open");
$("#filterBtn").onclick = () => $("#filters").classList.toggle("open");
$("#refreshBtn").onclick = () => { const u = getUrl(); if (u) loadUrl(u); else toast("Reload works for Google Sheet sources. Use the data source button.", ""); };
$("#logoutBtn").onclick = logout;
window.addEventListener("hashchange", route);
document.addEventListener("keydown", e => { if (e.key === "Escape") document.body.classList.remove("nav-open"); });
let rz; window.addEventListener("beforeprint", () => Object.values(charts).forEach(c => c.resize()));

/* ============================================================
   BOOT
   ============================================================ */
function enter() {
  $("#login").hidden = true; $("#app").hidden = false;
  $("#menuBtn").innerHTML = ico("menu"); $("#filterIco").innerHTML = ico("filter", 16);
  $("#refreshBtn").innerHTML = ico("refresh"); $("#sourceBtn").innerHTML = ico("db");
  $("#acctBtn").innerHTML = ico("user", 14) + " Account"; $("#logoutBtn").innerHTML = ico("out", 14) + " Sign out";
  $("#adminSrc").innerHTML = ico("db", 16) + " Configure data source";
  $("#dlCfg").innerHTML = ico("down", 16) + " Download users.json"; $("#impCfg").innerHTML = ico("up", 16) + " Import";
  setupShell(); route();
  const url = getUrl();
  if (url) loadUrl(url, true).then(() => setupTimer()); else setupTimer();
}
(async function boot() {
  if (!window.crypto?.subtle) {
    $("#login").hidden = false; $("#lErr").textContent = "Secure context required: open this page over https:// or http://localhost."; $("#lBtn").disabled = true; return;
  }
  await loadConfig();
  const s = readSession(), u = s && CFG.users.find(x => x.id === s.u && x.active);
  if (u) { ME = u; enter(); } else { endSession(); showLogin(); }
})();
})();
