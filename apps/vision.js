/* ============================================================
   APP · IMAGE RECOGNITION
   Hits POST /api/apps/vision (multipart)
============================================================ */
registerApp({
  id: "vision",
  name: "Image recognition",
  glyph: "◉",
  builtin: true,

  render: () => `
    <div class="view-head">
      <span class="kicker">Application &middot; vision</span>
      <h1 class="display"><em>Image</em> recognition &amp; analysis.</h1>
      <p class="lede">Drop an image with an instruction. The default system prompt enforces structured JSON output; override to suit your task.</p>
    </div>

    <div class="work-grid two">
      <article class="panel pad">
        <label class="field">
          <span class="field-label">System prompt <em>(default · editable)</em></span>
          <textarea id="vsSys" rows="5" class="mono">You are a careful image analyst. Describe:
- subject & scene
- notable objects (with rough bbox)
- inferred context
- safety flags, if any.
Output JSON only.</textarea>
        </label>

        <label class="field">
          <span class="field-label">Image</span>
          <label class="drop slim">
            <input type="file" id="vsImage" accept="image/*" hidden/>
            <div class="drop-icon">&#8682;</div>
            <div class="drop-title" id="vsImageTitle">Drop an image or click to upload</div>
            <div class="drop-sub mono small">PNG &middot; JPG &middot; WEBP</div>
          </label>
        </label>

        <label class="field">
          <span class="field-label">Instruction &middot; user prompt</span>
          <textarea id="vsUser" rows="3">Identify any safety hazards in the workplace photo.</textarea>
        </label>

        <div class="head-tools">
          <button class="btn solid" id="vsRun"><span class="play">&#9654;</span> Analyze</button>
          <button class="btn ghost">Save preset</button>
        </div>
      </article>

      <article class="panel pad">
        <div class="field-row tight">
          <span class="panel-kicker">Output</span>
          <span class="meta mono small" id="vsMeta">&mdash;</span>
        </div>
        <pre class="output" id="vsOut">JSON output will appear here.</pre>
      </article>
    </div>
  `,

  bind: () => {
    document.getElementById("vsImage")?.addEventListener("change", e => {
      const f = e.target.files[0];
      document.getElementById("vsImageTitle").textContent =
        f ? f.name : "Drop an image or click to upload";
    });

    document.getElementById("vsRun")?.addEventListener("click", async () => {
      const btn = document.getElementById("vsRun");
      const out = document.getElementById("vsOut");
      const meta = document.getElementById("vsMeta");
      const file = document.getElementById("vsImage").files[0];
      if (!file) { out.textContent = "Upload an image first."; return; }
      btn.disabled = true;
      out.textContent = "analyzing";
      out.classList.add("loading");
      meta.textContent = "—";
      try {
        const fd = new FormData();
        fd.append("prompt", GP.val("vsUser"));
        fd.append("system_prompt", GP.val("vsSys"));
        fd.append("model", GP.val("globalModel"));
        fd.append("image", file);
        const data = await GP.api("/api/apps/vision", { body: fd });
        out.classList.remove("loading");
        out.textContent = data.text;
        meta.innerHTML = GP.fmtMeta(data);
      } catch (e) {
        out.classList.remove("loading");
        out.textContent = "Error: " + e.message;
      } finally {
        btn.disabled = false;
      }
    });
  },
});
