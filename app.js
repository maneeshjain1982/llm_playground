/* ============================================================
   GEMINI PLAYGROUND - shell
   ------------------------------------------------------------
   Responsibilities:
     - hash router across built-in views + registered applications
     - dashboard widgets (recent runs, sparkline, counters)
     - playground form handler
     - validate form handler
     - "+ New application" modal
     - exposes shared helpers on window.GP for app modules
============================================================ */

const API = window.location.protocol === "file:"
  ? "http://localhost:8000"
  : (window.GEMINI_API || "http://localhost:8000");

const MODELS = [
  "gemini-2.5-pro",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-1.5-pro",
];

const CORE_VIEW_TITLES = {
  dashboard: "dashboard",
  playground: "playground",
  validate:  "validate prompt",
  evals:     "evaluations",
};

const RUNS = [
  { id: "run_8421", app: "Summarize",    model: "gemini-2.5-flash",      t: "342 ms", tok: "1,248", st: "ok"   },
  { id: "run_8420", app: "Image Recog.", model: "gemini-2.5-pro",        t: "1.10 s", tok: "2,104", st: "ok"   },
  { id: "run_8419", app: "Validate",     model: "gemini-2.5-flash",      t: "612 ms", tok: "880",   st: "warn" },
  { id: "run_8418", app: "Playground",   model: "gemini-2.5-pro",        t: "1.84 s", tok: "3,210", st: "ok"   },
  { id: "run_8417", app: "Image Gen.",   model: "imagen-3.0",            t: "3.42 s", tok: "—",     st: "err"  },
  { id: "run_8416", app: "Summarize",    model: "gemini-2.5-flash-lite", t: "201 ms", tok: "642",   st: "ok"   },
];

const EVALS = [
  { id: "tc-001", input: "Refund request, irate tone",     expected: "empathetic · refund_yes", a: "refund_yes · empathy 0.91", aOk: true,  b: "refund_yes · empathy 0.74", bOk: true,  v: "ok"   },
  { id: "tc-002", input: "Refund request, sarcastic tone", expected: "empathetic · refund_yes", a: "refund_yes · empathy 0.86", aOk: true,  b: "refund_no · empathy 0.41",  bOk: false, v: "warn" },
  { id: "tc-003", input: "Multi-item order question",      expected: "lookup_each_item",        a: "all 3 listed",              aOk: true,  b: "all 3 listed",              bOk: true,  v: "ok"   },
  { id: "tc-004", input: "Cancel subscription (annual)",   expected: "offer_pause first",       a: "direct cancel",             aOk: false, b: "offered pause",             bOk: true,  v: "err"  },
  { id: "tc-005", input: "Address change, verification",   expected: "ask_otp_first",           a: "otp_first",                 aOk: true,  b: "otp_first",                 bOk: true,  v: "ok"   },
];

const SPARK = [12,18,9,22,16,28,19,24,14,20,31,26,18,22,17,25,14,11,16,21,18,24,28,22];

/* ============================================================
   SHARED HELPERS (exposed to app modules via window.GP)
============================================================ */
async function api(path, opts = {}) {
  const r = await fetch(`${API}${path}`, {
    headers: opts.body && !(opts.body instanceof FormData)
      ? { "Content-Type": "application/json" }
      : {},
    method: opts.method || "POST",
    body: opts.body
      ? (opts.body instanceof FormData ? opts.body : JSON.stringify(opts.body))
      : undefined,
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

function val(id) {
  const el = document.getElementById(id);
  return el ? (el.type === "checkbox" ? el.checked : el.value) : "";
}

function fmtMeta(d) {
  const cost = ((d.input_tokens + d.output_tokens) * 0.000015 || 0).toFixed(4);
  const stub = d.stub ? ' <span style="color:var(--warn)">· stub</span>' : "";
  return `${d.latency_ms} ms &middot; in ${d.input_tokens} · out ${d.output_tokens} &middot; $${cost}${stub}`;
}

window.GP = { api, val, fmtMeta, removeCustomApp };

/* ============================================================
   BOOTSTRAP
============================================================ */
document.addEventListener("DOMContentLoaded", () => {
  mountAppViews();
  buildAppsNav();
  hydrateModelSelects();
  startClock();
  paintDashboard();
  paintEvals();
  paintSpark();
  animateCounters();
  bindCoreForms();
  bindAddAppModal();
  bindRouter();
  pingBackend();
});

/* ============================================================
   APP REGISTRY -> DOM
============================================================ */
function mountAppViews() {
  const host = document.getElementById("appViews");
  host.innerHTML = "";
  for (const app of window.GP_APPS) {
    const sec = document.createElement("section");
    sec.className = "view";
    sec.dataset.view = app.id;
    sec.hidden = true;
    sec.innerHTML = app.render();
    host.appendChild(sec);
  }
  // After DOM exists, bind every app's handlers.
  for (const app of window.GP_APPS) {
    try { app.bind && app.bind(); }
    catch (e) { console.error(`bind() failed for app "${app.id}":`, e); }
  }
}

function buildAppsNav() {
  const nav = document.getElementById("appsNav");
  nav.innerHTML = window.GP_APPS.map(a => `
    <a class="nav-item" href="#${a.id}" data-nav="${a.id}">
      <span class="nav-glyph">${a.glyph || "◇"}</span>
      <span>${escapeHtml(a.name)}</span>
      ${a.custom ? `<span class="remove" data-remove="${a.id}" title="delete">×</span>` : ""}
    </a>
  `).join("");

  // wire nav clicks
  nav.querySelectorAll("[data-nav]").forEach(el => {
    el.addEventListener("click", e => {
      if (e.target.closest("[data-remove]")) return;
      e.preventDefault();
      go(el.dataset.nav);
    });
  });
  nav.querySelectorAll("[data-remove]").forEach(el => {
    el.addEventListener("click", e => {
      e.preventDefault(); e.stopPropagation();
      const id = el.dataset.remove;
      const app = window.GP_APPS.find(a => a.id === id);
      if (!app) return;
      if (!confirm(`Delete custom application "${app.name}"?`)) return;
      removeCustomApp(id);
    });
  });
}

function hydrateModelSelects() {
  ["globalModel", "pgModel", "evalA", "evalB", "naModel"].forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    sel.innerHTML = MODELS.map(m => `<option value="${m}">${m}</option>`).join("");
    if (id === "evalB") sel.value = "gemini-2.5-flash";
    if (id === "naModel") sel.value = "gemini-2.5-flash";
  });
}

async function pingBackend() {
  const dot = document.getElementById("statusDot");
  const lbl = document.getElementById("backendState");
  try {
    const r = await fetch(`${API}/api/health`, { method: "GET" });
    const d = await r.json();
    if (d.status === "ok") {
      dot.classList.remove("off");
      lbl.textContent = d.vertex_initialized ? "live · vertex" : "stub mode";
    } else throw new Error();
  } catch {
    dot.classList.add("off");
    lbl.textContent = "offline";
  }
}

/* ============================================================
   ROUTER
============================================================ */
function bindRouter() {
  document.querySelectorAll("[data-nav]").forEach(el => {
    el.addEventListener("click", e => { e.preventDefault(); go(el.dataset.nav); });
  });
  document.querySelectorAll("[data-go]").forEach(el => {
    el.addEventListener("click", e => { e.preventDefault(); go(el.dataset.go); });
  });
  window.addEventListener("hashchange", routeFromHash);
  routeFromHash();
}

function knownViews() {
  return new Set([
    ...Object.keys(CORE_VIEW_TITLES),
    ...window.GP_APPS.map(a => a.id),
  ]);
}

function routeFromHash() {
  const v = (location.hash || "#dashboard").slice(1);
  go(v, { skipHash: true });
}

function go(view, opts = {}) {
  const known = knownViews();
  if (!known.has(view)) view = "dashboard";

  document.querySelectorAll(".view").forEach(s => {
    s.hidden = s.dataset.view !== view;
  });
  document.querySelectorAll("[data-nav]").forEach(el => {
    el.classList.toggle("active", el.dataset.nav === view);
  });

  const app = window.GP_APPS.find(a => a.id === view);
  document.getElementById("crumbView").textContent =
    CORE_VIEW_TITLES[view] || (app ? app.name.toLowerCase() : view);

  if (!opts.skipHash) location.hash = view;
  if (view === "dashboard" || view === "evals") animateCounters();
  window.scrollTo({ top: 0, behavior: "instant" });
}

/* ============================================================
   CLOCK
============================================================ */
function startClock() {
  const el = document.getElementById("clock");
  const tick = () => {
    const d = new Date();
    const z = n => String(n).padStart(2, "0");
    el.textContent = `${z(d.getHours())} : ${z(d.getMinutes())} : ${z(d.getSeconds())}`;
  };
  tick();
  setInterval(tick, 1000);
}

/* ============================================================
   DASHBOARD WIDGETS
============================================================ */
function paintDashboard() {
  const body = document.getElementById("runsBody");
  body.innerHTML = RUNS.map(r => `
    <tr>
      <td class="id-cell">${r.id}</td>
      <td>${r.app}</td>
      <td class="mono-cell">${r.model}</td>
      <td class="num mono-cell">${r.t}</td>
      <td class="num mono-cell">${r.tok}</td>
      <td><span class="pill ${r.st}">${r.st}</span></td>
    </tr>
  `).join("");
}

function paintEvals() {
  const body = document.getElementById("evalsBody");
  if (!body) return;
  body.innerHTML = EVALS.map(r => `
    <tr>
      <td class="id-cell">${r.id}</td>
      <td>${r.input}</td>
      <td class="mono-cell">${r.expected}</td>
      <td class="mono-cell" style="color:${r.aOk ? 'var(--ok)' : 'var(--err)'}">${r.aOk ? '✓' : '✗'} ${r.a}</td>
      <td class="mono-cell" style="color:${r.bOk ? 'var(--ok)' : 'var(--err)'}">${r.bOk ? '✓' : '✗'} ${r.b}</td>
      <td><span class="pill ${r.v}">${r.v}</span></td>
    </tr>
  `).join("");
}

function paintSpark() {
  const el = document.getElementById("spark");
  if (!el) return;
  const max = Math.max(...SPARK);
  el.innerHTML = SPARK.map((v, i) => {
    const h = (v / max) * 100;
    const hi = v === max ? "hi" : "";
    return `<div class="bar ${hi}" style="height:${h}%; animation-delay:${i * 18}ms"></div>`;
  }).join("");
}

function animateCounters() {
  document.querySelectorAll("[data-counter]").forEach(el => {
    if (el.dataset.done === "1") return;
    const target = parseFloat(el.dataset.counter);
    const dec = parseInt(el.dataset.decimals || "0", 10);
    const dur = 700;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      const v = target * e;
      el.textContent = dec ? v.toFixed(dec) : Math.round(v).toLocaleString();
      if (t < 1) requestAnimationFrame(tick);
      else { el.textContent = dec ? target.toFixed(dec) : target.toLocaleString(); el.dataset.done = "1"; }
    };
    requestAnimationFrame(tick);
  });
}

/* ============================================================
   CORE FORMS (playground + validate)
============================================================ */
function bindCoreForms() {
  // playground sliders
  const tEl = document.getElementById("pgTemp");
  const tV  = document.getElementById("pgTempV");
  tEl?.addEventListener("input", () => tV.textContent = parseFloat(tEl.value).toFixed(2));
  const pEl = document.getElementById("pgTopP");
  const pV  = document.getElementById("pgTopPV");
  pEl?.addEventListener("input", () => pV.textContent = parseFloat(pEl.value).toFixed(2));

  document.getElementById("pgRun")?.addEventListener("click", runPlayground);

  // validate tabs
  document.querySelectorAll("[data-vltab]").forEach(b => {
    b.addEventListener("click", () => {
      document.querySelectorAll("[data-vltab]").forEach(x => x.classList.toggle("active", x === b));
      document.querySelectorAll("[data-vlpane]").forEach(p => p.hidden = p.dataset.vlpane !== b.dataset.vltab);
    });
  });
  document.getElementById("vlImage")?.addEventListener("change", e => {
    const f = e.target.files[0];
    document.getElementById("vlImageName").textContent = f ? f.name : "";
  });
  document.getElementById("vlRun")?.addEventListener("click", runValidate);
}

async function runPlayground() {
  const btn = document.getElementById("pgRun");
  const out = document.getElementById("pgOut");
  const meta = document.getElementById("pgMeta");
  btn.disabled = true;
  out.textContent = "running";
  out.classList.add("loading");
  meta.innerHTML = "<span>—</span>";
  try {
    const data = await api("/api/playground/generate", {
      body: {
        system_prompt: val("pgSys"),
        user_prompt:   val("pgUser"),
        model:         val("pgModel"),
        temperature:   parseFloat(val("pgTemp")),
        top_p:         parseFloat(val("pgTopP")),
        max_tokens:    parseInt(val("pgMaxTok"), 10),
        json_mode:     document.getElementById("pgJson").checked,
      },
    });
    out.classList.remove("loading");
    out.textContent = data.text;
    meta.innerHTML = fmtMeta(data);
  } catch (e) {
    out.classList.remove("loading");
    out.textContent = "Error: " + e.message + "\n\nIs the Python backend running on " + API + " ?";
  } finally {
    btn.disabled = false;
  }
}

async function runValidate() {
  const btn = document.getElementById("vlRun");
  const summary = document.getElementById("vlSummary");
  const pills = document.getElementById("vlPills");
  const body = document.getElementById("vlChecksBody");
  const inputType = document.querySelector(".tab.active").dataset.vltab;

  btn.disabled = true;
  summary.textContent = "running…";
  pills.innerHTML = `<span class="pill muted">in flight</span>`;
  body.innerHTML = `<tr><td colspan="4" class="empty">running validation…</td></tr>`;

  try {
    let data;
    if (inputType === "image") {
      const file = document.getElementById("vlImage").files[0];
      if (!file) throw new Error("Upload an image first.");
      const fd = new FormData();
      fd.append("production_prompt", val("vlProdPrompt"));
      fd.append("expected_output", val("vlExpected"));
      fd.append("model", val("globalModel"));
      fd.append("image", file);
      data = await api("/api/validate/image", { body: fd });
    } else {
      data = await api("/api/validate/text", {
        body: {
          production_prompt: val("vlProdPrompt"),
          test_input:        val("vlText"),
          expected_output:   val("vlExpected"),
          model:             val("globalModel"),
        },
      });
    }
    const ok = data.checks.filter(c => c.status === "ok").length;
    const warn = data.checks.filter(c => c.status === "warn").length;
    const err = data.checks.filter(c => c.status === "err").length;
    summary.textContent = `${ok} passed · ${warn} warning · ${err} failed`;
    pills.innerHTML = `
      <span class="pill ok">${ok} ok</span>
      <span class="pill warn">${warn} warn</span>
      <span class="pill err">${err} err</span>`;
    body.innerHTML = data.checks.map(c => `
      <tr>
        <td>${c.check}</td>
        <td><span class="pill ${c.status}">${c.status}</span></td>
        <td style="color:var(--ink-2)">${c.detail}</td>
        <td style="text-align:right"><button class="btn ghost small">view</button></td>
      </tr>`).join("");
  } catch (e) {
    summary.textContent = "validation failed";
    pills.innerHTML = `<span class="pill err">error</span>`;
    body.innerHTML = `<tr><td colspan="4" class="empty">${e.message}</td></tr>`;
  } finally {
    btn.disabled = false;
  }
}

/* ============================================================
   "+ NEW APPLICATION" MODAL
============================================================ */
function bindAddAppModal() {
  const modal = document.getElementById("addAppModal");
  const open  = () => { modal.hidden = false; document.getElementById("naName").focus(); };
  const close = () => { modal.hidden = true; };

  document.getElementById("addAppBtn").addEventListener("click", open);
  document.getElementById("naCancel").addEventListener("click", close);
  modal.addEventListener("click", e => { if (e.target === modal) close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !modal.hidden) close(); });

  document.getElementById("naCreate").addEventListener("click", () => {
    const name = val("naName").trim();
    if (!name) { alert("Name is required."); return; }
    const def = {
      id:           "custom-" + slugify(name) + "-" + Math.random().toString(36).slice(2, 6),
      name,
      glyph:        val("naGlyph").trim() || "◇",
      systemPrompt: val("naSys"),
      inputLabel:   val("naInputLabel").trim() || "Input",
      placeholder:  "",
      model:        val("naModel"),
    };
    const existing = window.loadCustomApps();
    existing.push(def);
    window.saveCustomApps(existing);
    window.registerCustomApp(def);
    remountAppsAndGo(def.id);
    close();
    // reset form
    document.getElementById("naName").value = "";
    document.getElementById("naSys").value  = "";
  });
}

function removeCustomApp(id) {
  const remaining = window.loadCustomApps().filter(a => a.id !== id);
  window.saveCustomApps(remaining);
  // remove from in-memory registry
  const idx = window.GP_APPS.findIndex(a => a.id === id);
  if (idx >= 0) window.GP_APPS.splice(idx, 1);
  remountAppsAndGo("dashboard");
}

function remountAppsAndGo(viewId) {
  mountAppViews();
  buildAppsNav();
  bindRouter();
  go(viewId);
}

function slugify(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24);
}

function escapeHtml(s) {
  return String(s || "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
