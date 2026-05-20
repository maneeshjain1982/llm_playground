/* ============================================================
   APP · IMAGE GENERATION
   Hits POST /api/apps/imagegen
============================================================ */
registerApp({
  id: "imagegen",
  name: "Image generation",
  glyph: "✶",
  builtin: true,

  render: () => `
    <div class="view-head">
      <span class="kicker">Application &middot; imagegen</span>
      <h1 class="display">Image <em>generation</em>.</h1>
      <p class="lede">Compose with a system prompt that shapes style, then iterate on the user prompt. Outputs are versioned with their seeds.</p>
    </div>

    <div class="work-grid two">
      <article class="panel pad">
        <label class="field">
          <span class="field-label">System prompt <em>(default · editable)</em></span>
          <textarea id="igSys" rows="4" class="mono">You are an art director. Refine the user's idea into a prompt with subject, style, lighting, lens, palette, and mood.</textarea>
        </label>

        <label class="field">
          <span class="field-label">User prompt</span>
          <textarea id="igUser" rows="3">A foggy harbor at dawn, single fishing boat returning, painterly, 50mm, muted teal and ochre.</textarea>
        </label>

        <div class="grid-3">
          <label class="field">
            <span class="field-label">Aspect</span>
            <select id="igAspect" class="select">
              <option>16:9</option>
              <option>1:1</option>
              <option>4:5</option>
              <option>9:16</option>
            </select>
          </label>
          <label class="field">
            <span class="field-label">Style strength <em class="val" id="igStyleV">0.70</em></span>
            <input id="igStyle" type="range" min="0" max="1" step="0.05" value="0.7"/>
          </label>
          <label class="field">
            <span class="field-label">Seed</span>
            <input id="igSeed" type="number" value="48211" class="input"/>
          </label>
        </div>

        <div class="head-tools">
          <button class="btn solid" id="igRun"><span class="play">&#10038;</span> Generate</button>
          <button class="btn ghost">Save preset</button>
        </div>
      </article>

      <article class="panel pad">
        <div class="field-row tight">
          <span class="panel-kicker">Variants</span>
          <span class="meta mono small" id="igMeta">&mdash;</span>
        </div>
        <div class="image-grid" id="igGrid">
          <div class="image-tile placeholder"><span>variants will appear here</span></div>
          <div class="image-tile placeholder"></div>
          <div class="image-tile placeholder"></div>
          <div class="image-tile placeholder"></div>
        </div>
      </article>
    </div>
  `,

  bind: () => {
    const s = document.getElementById("igStyle");
    const sV = document.getElementById("igStyleV");
    s?.addEventListener("input", () => sV.textContent = parseFloat(s.value).toFixed(2));

    document.getElementById("igRun")?.addEventListener("click", async () => {
      const btn = document.getElementById("igRun");
      const grid = document.getElementById("igGrid");
      const meta = document.getElementById("igMeta");
      btn.disabled = true;
      grid.innerHTML = `
        <div class="image-tile placeholder">generating</div>
        <div class="image-tile placeholder">generating</div>
        <div class="image-tile placeholder">generating</div>
        <div class="image-tile placeholder">generating</div>`;
      meta.textContent = "—";
      try {
        const data = await GP.api("/api/apps/imagegen", {
          body: {
            prompt:         GP.val("igUser"),
            system_prompt:  GP.val("igSys"),
            aspect_ratio:   GP.val("igAspect"),
            style_strength: parseFloat(GP.val("igStyle")),
            seed:           parseInt(GP.val("igSeed"), 10),
          },
        });
        grid.innerHTML = data.images.map((img, i) =>
          `<div class="image-tile"><img src="${img.url}" alt="variant ${i+1}"/><span class="tile-seed">seed ${img.seed}</span></div>`
        ).join("");
        meta.innerHTML = `${data.latency_ms} ms · ${data.images.length} variants${data.stub ? ' · <span style="color:var(--warn)">stub</span>' : ''}`;
      } catch (e) {
        grid.innerHTML = `<div class="image-tile placeholder" style="grid-column: span 2; color:var(--err)">${e.message}</div>`;
      } finally {
        btn.disabled = false;
      }
    });
  },
});
