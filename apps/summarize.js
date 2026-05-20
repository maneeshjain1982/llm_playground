/* ============================================================
   APP · SUMMARIZE
   Hits POST /api/apps/summarize
============================================================ */
registerApp({
  id: "summarize",
  name: "Summarize",
  glyph: "§",
  builtin: true,

  render: () => `
    <div class="view-head">
      <span class="kicker">Application &middot; summarize</span>
      <h1 class="display">Document & text <em>summarizer</em>.</h1>
      <p class="lede">Default system prompt is editable, but ships ready-to-use.</p>
    </div>

    <div class="work-grid two">
      <article class="panel pad">
        <label class="field">
          <span class="field-label">System prompt <em>(default · editable)</em></span>
          <textarea id="smSys" rows="5" class="mono">You are a concise summarizer. Produce:
1) a 1-sentence tl;dr
2) 3 key bullets
3) suggested follow-up questions (max 3).
No filler. No introductions.</textarea>
        </label>
        <label class="field">
          <span class="field-label">Text to summarize</span>
          <textarea id="smInput" rows="9">The Reserve Bank of India kept the repo rate unchanged at 6.50% for the eleventh consecutive policy review, citing sticky food inflation and global energy uncertainty. The MPC voted 5-1 to hold; the dissenting member pushed for a 25 bp cut, arguing the transmission lag warranted earlier action. Forward guidance was unchanged, with the Governor noting that headline CPI remains above the upper tolerance band.</textarea>
        </label>
        <div class="head-tools">
          <button class="btn solid" id="smRun"><span class="play">&#9654;</span> Summarize</button>
          <button class="btn ghost">Save preset</button>
          <button class="btn ghost">API snippet</button>
        </div>
      </article>
      <article class="panel pad">
        <div class="field-row tight">
          <span class="panel-kicker">Output</span>
          <span class="meta mono small" id="smMeta">&mdash;</span>
        </div>
        <div class="output prose" id="smOut">Output will appear here.</div>
      </article>
    </div>
  `,

  bind: () => {
    document.getElementById("smRun")?.addEventListener("click", async () => {
      const btn = document.getElementById("smRun");
      const out = document.getElementById("smOut");
      const meta = document.getElementById("smMeta");
      btn.disabled = true;
      out.textContent = "summarizing";
      out.classList.add("loading");
      meta.textContent = "—";
      try {
        const data = await GP.api("/api/apps/summarize", {
          body: {
            text: GP.val("smInput"),
            system_prompt: GP.val("smSys"),
            model: GP.val("globalModel"),
          },
        });
        out.classList.remove("loading");
        out.innerHTML = renderSummary(data.text);
        meta.innerHTML = GP.fmtMeta(data);
      } catch (e) {
        out.classList.remove("loading");
        out.textContent = "Error: " + e.message;
      } finally {
        btn.disabled = false;
      }
    });

    function renderSummary(t) {
      return t.split("\n").map(l => l.trim()).filter(Boolean).map(line => {
        if (/^tl;?dr/i.test(line))
          return `<p><strong style="font-family:var(--f-display); font-size:17px; color:var(--accent)">${line}</strong></p>`;
        if (/^[•\-\*]/.test(line))
          return `<div style="padding-left:14px; position:relative; margin:6px 0;"><span style="position:absolute;left:0;color:var(--accent)">·</span>${line.replace(/^[•\-\*]\s*/, "")}</div>`;
        if (/^\d+\)/i.test(line)) return `<div style="margin:6px 0;">${line}</div>`;
        if (/^followups?|^suggested/i.test(line))
          return `<p style="margin-top:14px; font-family:var(--f-mono); font-size:11px; text-transform:uppercase; letter-spacing:0.14em; color:var(--ink-3)">${line}</p>`;
        return `<p>${line}</p>`;
      }).join("");
    }
  },
});
