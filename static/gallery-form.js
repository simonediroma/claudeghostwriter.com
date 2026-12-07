// Gallery form on /add-your-book/: posts to the edge Worker (POST /gallery/submit, edge/gallery.js), which opens the
// same "book-submission" issue as the GitHub form. No GitHub account needed. Also a declarative WebMCP tool
// (toolname on the form): a browser agent gets the outcome through e.respondWith.
(function () {
  const form = document.getElementById("book-form");
  if (!form) return;
  const status = document.getElementById("form-status");
  const ENDPOINT = "/gallery/submit";
  const GH_FORM = "https://github.com/simonediroma/claudeghostwriter.com/issues/new?template=add-book.yml";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const words = (t) => t.trim().split(/\s+/).filter(Boolean).length;

  // Live counters
  const counters = {
    description: (v) => `${v.length}/300`,
    text: (v) => `${words(v)} words`,
  };
  for (const [name, fmt] of Object.entries(counters)) {
    const field = form.elements[name], out = form.querySelector(`[data-count="${name}"]`);
    if (field && out) field.addEventListener("input", () => { out.textContent = fmt(field.value); });
  }

  // Cloudflare Turnstile, only when a site key is configured (hugo.toml → params.turnstileSiteKey)
  const siteKey = form.dataset.turnstile;
  if (siteKey) {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js"; s.async = true;
    document.head.appendChild(s);
    document.getElementById("turnstile").innerHTML = `<div class="cf-turnstile" data-sitekey="${esc(siteKey)}"></div>`;
  }

  function collect() {
    const fd = new FormData(form);
    const labels = fd.getAll("link_label"), urls = fd.getAll("link_url");
    const links = urls.map((u, i) => ({ label: String(labels[i] || "").trim() || "Link", url: String(u).trim() }))
      .filter((l) => l.url);
    const yearRaw = String(fd.get("year") || "").trim();
    return {
      title: fd.get("title"), author: fd.get("author"), genres: fd.getAll("genres"),
      language: String(fd.get("language") || "").trim().toLowerCase(), year: yearRaw,
      description: fd.get("description"), links, text: fd.get("text"),
      authorship_note: fd.get("authorship_note"), cover_url: String(fd.get("cover_url") || "").trim(),
      ghost_writer: fd.get("ghost_writer") === "on", consent: fd.get("consent") === "on",
      website: fd.get("website") || "", turnstile: fd.get("cf-turnstile-response") || "",
    };
  }

  // Same checks as the server, so people see problems before sending (the server checks again).
  function check(d) {
    const p = [];
    if (!String(d.title).trim()) p.push("Add the title.");
    if (!String(d.author).trim()) p.push("Add the author.");
    if (!d.genres.length) p.push("Choose at least one genre.");
    if (!String(d.description).trim()) p.push("Add a short description.");
    if (d.year && !/^\d{4}$/.test(d.year)) p.push("The year must have 4 digits.");
    for (const l of d.links) if (!/^https:\/\/\S+$/.test(l.url)) p.push(`This link must start with https:// : ${l.url}`);
    if (!d.links.length && words(String(d.text)) < 300) p.push("Add at least one link, or an excerpt of at least 300 words.");
    if (d.cover_url && !/^https:\/\/\S+$/.test(d.cover_url)) p.push("The cover link must start with https://");
    if (!d.ghost_writer) p.push("Confirm the book was written with Ghost Writer.");
    if (!d.consent) p.push("Accept that the submission is published.");
    return p;
  }

  function show(kind, html) { status.className = "full form-status " + kind; status.innerHTML = html; }

  async function send(byAgent) {
    const data = collect();
    const problems = check(data);
    if (problems.length) {
      show("err", "<b>Please fix:</b><ul>" + problems.map((x) => `<li>${esc(x)}</li>`).join("") + "</ul>");
      return { ok: false, problems };
    }
    show("", "Sending…");
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(byAgent ? { "X-Agent-Via": "webmcp" } : {}) },
        body: JSON.stringify(data),
      });
      let out = {};
      try { out = await res.json(); } catch { /* not JSON: the Worker is not in front of the site */ }
      if (res.status === 400 && out.problems) {
        show("err", "<b>Please fix:</b><ul>" + out.problems.map((x) => `<li>${esc(x)}</li>`).join("") + "</ul>");
        return { ok: false, problems: out.problems };
      }
      if (!res.ok || !out.number) {
        if (out.ok && !out.number) { show("ok", "Thanks! Your book was sent."); return { ok: true }; }
        throw new Error(out.message || `The site could not take the submission (${res.status}).`);
      }
      show("ok", `<b>Thanks! Your book was sent</b> (submission #${out.number}). We review every book by hand, usually within a few days.
        Keep this link to see where it stands: <a href="${esc(out.issue_url)}" target="_blank" rel="noopener">${esc(out.issue_url)}</a>`);
      form.reset();
      if (window.turnstile) window.turnstile.reset();
      return { ok: true, number: out.number, issue_url: out.issue_url, status_url: out.status_url };
    } catch (err) {
      show("err", `${esc(err.message)} Nothing was published. Try again later, or use the
        <a href="${GH_FORM}" target="_blank" rel="noopener">form on GitHub</a> if you have an account.`);
      return { ok: false, error: err.message };
    } finally {
      button.disabled = false;
    }
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const done = send(Boolean(e.agentInvoked));
    if (e.agentInvoked && typeof e.respondWith === "function") e.respondWith(done);
  });
})();
