/* ============================================================
   CUSTOM APPS
   ------------------------------------------------------------
   Loads user-defined applications from localStorage and registers
   each one. Every custom app uses POST /api/playground/generate
   under the hood, with the system prompt the user configured.

   A custom app definition looks like:
   {
     id: "custom-translator-x1y2",   // generated
     name: "Translator",
     glyph: "◇",
     systemPrompt: "Translate the user's text into French...",
     inputLabel: "Text to translate",
     placeholder: "Paste text here...",
     model: "gemini-2.5-flash"
   }
============================================================ */
(function () {
  const apps = (window.loadCustomApps && window.loadCustomApps()) || [];
  apps.forEach(registerCustomApp);
})();

function registerCustomApp(def) {
  registerApp({
    id: def.id,
    name: def.name,
    glyph: def.glyph || "◇",
    builtin: false,
    custom: true,
    definition: def,

    render: () => `
      <div class="view-head">
        <span class="kicker">
          Custom application &middot; ${escapeHtml(def.id)}
          <span class="custom-app-tag">user-defined</span>
        </span>
        <h1 class="display">${escapeHtml(def.name)} <em>—</em> custom app.</h1>
        <p class="lede">${escapeHtml(def.description || "User-defined application backed by Gemini text generation.")}</p>
      </div>

      <div class="work-grid two">
        <article class="panel pad">
          <label class="field">
            <span class="field-label">System prompt <em>(editable)</em></span>
            <textarea id="ca_sys_${def.id}" rows="6" class="mono">${escapeHtml(def.systemPrompt || "")}</textarea>
          </label>
          <label class="field">
            <span class="field-label">${escapeHtml(def.inputLabel || "Input")}</span>
            <textarea id="ca_input_${def.id}" rows="8" placeholder="${escapeHtml(def.placeholder || "")}"></textarea>
          </label>
          <div class="head-tools">
            <button class="btn solid" id="ca_run_${def.id}"><span class="play">&#9654;</span> Run</button>
            <button class="btn ghost" id="ca_delete_${def.id}">Delete app</button>
          </div>
        </article>

        <article class="panel pad">
          <div class="field-row tight">
            <span class="panel-kicker">Output</span>
            <span class="meta mono small" id="ca_meta_${def.id}">&mdash;</span>
          </div>
          <pre class="output" id="ca_out_${def.id}">Press Run to call Gemini.</pre>
        </article>
      </div>
    `,

    bind: () => {
      const runBtn = document.getElementById(`ca_run_${def.id}`);
      const out    = document.getElementById(`ca_out_${def.id}`);
      const meta   = document.getElementById(`ca_meta_${def.id}`);

      runBtn?.addEventListener("click", async () => {
        runBtn.disabled = true;
        out.textContent = "running";
        out.classList.add("loading");
        meta.textContent = "—";
        try {
          const data = await GP.api("/api/playground/generate", {
            body: {
              system_prompt: GP.val(`ca_sys_${def.id}`),
              user_prompt:   GP.val(`ca_input_${def.id}`),
              model:         def.model || GP.val("globalModel"),
              temperature:   0.7,
              top_p:         0.95,
              max_tokens:    2048,
              json_mode:     false,
            },
          });
          out.classList.remove("loading");
          out.textContent = data.text;
          meta.innerHTML = GP.fmtMeta(data);
        } catch (e) {
          out.classList.remove("loading");
          out.textContent = "Error: " + e.message;
        } finally {
          runBtn.disabled = false;
        }
      });

      document.getElementById(`ca_delete_${def.id}`)?.addEventListener("click", () => {
        if (!confirm(`Delete custom application "${def.name}"?`)) return;
        GP.removeCustomApp(def.id);
      });
    },
  });
}

function escapeHtml(s) {
  return String(s || "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// Expose so the modal in app.js can re-register newly created apps
window.registerCustomApp = registerCustomApp;
