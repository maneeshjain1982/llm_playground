/* ============================================================
   APPLICATION REGISTRY
   ------------------------------------------------------------
   Each application lives in its own file under apps/ and calls
   registerApp({ id, name, glyph, render, bind, builtin, custom }).

   `render()` returns the HTML for the application's <section>
   (everything inside #appViews). `bind()` wires up event handlers
   after the HTML is mounted. The shell (app.js) handles routing.

   To add a new built-in application:
     1. Create apps/your-app.js, call registerApp({...}).
     2. Add <script src="apps/your-app.js" defer></script> to index.html.
     3. That's it — sidebar entry and view are generated automatically.
   ============================================================ */
window.GP_APPS = [];
window.GP_CUSTOM_KEY = "gp.customApps.v1";

window.registerApp = function (cfg) {
  if (!cfg || !cfg.id) return;
  const i = window.GP_APPS.findIndex(a => a.id === cfg.id);
  if (i >= 0) window.GP_APPS[i] = cfg;
  else window.GP_APPS.push(cfg);
};

window.loadCustomApps = function () {
  try {
    const raw = localStorage.getItem(window.GP_CUSTOM_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
};

window.saveCustomApps = function (list) {
  localStorage.setItem(window.GP_CUSTOM_KEY, JSON.stringify(list));
};
