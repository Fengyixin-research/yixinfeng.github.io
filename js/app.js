(function () {
  "use strict";

  const DATA = window.SITE_DATA;
  if (!DATA) return;

  // Safe localStorage wrapper (works reliably even under file://)
  const storage = {
    get(key, fallback) {
      try {
        const val = window.localStorage.getItem(key);
        return val !== null ? val : fallback;
      } catch (_) {
        return fallback;
      }
    },
    set(key, val) {
      try {
        window.localStorage.setItem(key, val);
      } catch (_) {
        /* ignore */
      }
    }
  };

  // Application State (Default Chinese per user preference)
  const state = {
    lang: storage.get("yf_lang", "zh") === "en" ? "en" : "zh",
    theme: storage.get("yf_theme", "light") === "dark" ? "dark" : "light",
    category: "all",
    role: "all",
    query: "",
    openAbstracts: new Set()
  };

  // Inline crisp SVG icons
  const ICONS = {
    scholar: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`,
    researchgate: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9 17V7h4a3 3 0 0 1 0 6H9"/><path d="m13 13 3.5 4"/></svg>`,
    ctgu: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/></svg>`,
    mail: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`,
    pin: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
    copy: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`,
    external: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>`,
    quote: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/></svg>`,
    chevron: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`
  };

  function el(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Toast feedback
  let toastTimer = null;
  function showToast(msg) {
    const t = el("toast");
    t.textContent = msg;
    t.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
  }

  async function copyText(text, successMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      showToast(successMsg);
      return true;
    } catch (_) {
      showToast(text);
      return false;
    }
  }

  // Apply Theme
  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const ui = DATA.ui[state.lang];
    el("themeToggle").title = state.theme === "dark" ? ui.themeLight : ui.themeDark;
  }

  // Render Navigation
  function renderNav() {
    const ui = DATA.ui[state.lang];
    const items = [
      ["#about", ui.nav.about],
      ["#news", ui.nav.news],
      ["#research", ui.nav.research],
      ["#publications", ui.nav.publications],
      ["#projects", ui.nav.projects],
      ["#biography", ui.nav.biography],
      ["#admissions", ui.nav.admissions]
    ];

    const html = items
      .map(([href, label]) => `<a class="nav-link" href="${href}">${escapeHtml(label)}</a>`)
      .join("");

    el("navLinks").innerHTML = html;
    el("mobileNavLinks").innerHTML = html;

    el("brandName").textContent = state.lang === "zh" ? DATA.profile.nameZh : DATA.profile.nameEn;
    el("brandSub").textContent = state.lang === "zh" ? "Yixin Feng · CTGU" : "冯易鑫 · CTGU";
    el("langToggleText").textContent = ui.langToggle;

    // Close mobile menu when a link is clicked
    el("mobileNavLinks").querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        el("mobileDrawer").hidden = true;
        el("menuToggle").setAttribute("aria-expanded", "false");
      });
    });
  }

  // Render Hero
  function renderHero() {
    const lang = state.lang;
    const p = DATA.profile;
    const ui = DATA.ui[lang];

    el("heroTitle").textContent = p.title[lang];
    el("heroName").innerHTML =
      lang === "zh"
        ? `<span>${escapeHtml(p.nameZh)}</span><span class="hero-name-alt">${escapeHtml(p.nameEn)}</span>`
        : `<span>${escapeHtml(p.nameEn)}</span><span class="hero-name-alt">${escapeHtml(p.nameZh)}</span>`;

    el("heroAffiliations").innerHTML = `
      <div>${escapeHtml(p.department[lang])}</div>
      <div class="hero-lab">${escapeHtml(p.lab[lang])}</div>
    `;
    el("heroTagline").textContent = p.tagline[lang];

    el("heroKeywords").innerHTML = p.keywords[lang]
      .map((kw) => `<span class="kw-pill">${escapeHtml(kw)}</span>`)
      .join("");

    const externalLinksHtml = p.links
      .map((item) => {
        const label = lang === "zh" ? item.labelZh : item.labelEn;
        return `<a class="action-pill" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${ICONS[item.id] || ICONS.external}<span>${escapeHtml(label)}</span></a>`;
      })
      .join("");

    el("heroLinks").innerHTML = `
      <button type="button" class="action-pill primary" id="heroCopyEmail">
        ${ICONS.mail}
        <span>${escapeHtml(ui.copyEmail)}</span>
      </button>
      ${externalLinksHtml}
    `;

    el("heroCopyEmail").addEventListener("click", () => {
      copyText(p.email, `${ui.emailCopied}: ${p.email}`);
    });

    const piCount = DATA.projects.filter((pr) => pr.role === "pi").length;
    el("heroMetrics").innerHTML = `
      <div class="metric-item">
        <span class="metric-value">${DATA.publications.length}</span>
        <span class="metric-label">${escapeHtml(ui.metrics.papers)}</span>
      </div>
      <div class="metric-item">
        <span class="metric-value">${piCount}</span>
        <span class="metric-label">${escapeHtml(ui.metrics.piGrants)}</span>
      </div>
    `;

    el("portraitMeta").innerHTML = `
      <div class="meta-row">
        ${ICONS.mail}
        <a class="meta-email" href="mailto:${escapeHtml(p.email)}">${escapeHtml(p.email)}</a>
      </div>
      <div class="meta-row">
        ${ICONS.pin}
        <span>${escapeHtml(p.location[lang])}</span>
      </div>
      <div class="meta-row">
        ${ICONS.ctgu}
        <span>${escapeHtml(p.college[lang])}</span>
      </div>
    `;
  }

  // Render About & News
  function renderAboutAndNews() {
    const lang = state.lang;
    const s = DATA.ui[lang].sections;

    el("aboutKicker").textContent = s.aboutKicker;
    el("aboutTitle").textContent = s.aboutTitle;
    el("bioProse").innerHTML = DATA.profile.bioParagraphs[lang]
      .map((para) => `<p>${escapeHtml(para)}</p>`)
      .join("");

    el("newsKicker").textContent = s.newsKicker;
    el("newsTitle").textContent = s.newsTitle;
    el("newsList").innerHTML = DATA.news
      .map((n) => {
        const tag = lang === "zh" ? n.tagZh : n.tagEn;
        const body = lang === "zh" ? n.textZh : n.textEn;
        return `
          <li class="news-item">
            <span class="news-date">${escapeHtml(n.date)}</span>
            <div class="news-body">
              <span class="news-tag">[${escapeHtml(tag)}]</span>${body}
            </div>
          </li>
        `;
      })
      .join("");
  }

  // Render Research Areas
  function renderResearch() {
    const lang = state.lang;
    const s = DATA.ui[lang].sections;

    el("researchKicker").textContent = s.researchKicker;
    el("researchTitle").textContent = s.researchTitle;
    el("researchSubtitle").textContent = s.researchSubtitle;

    el("researchGrid").innerHTML = DATA.researchAreas
      .map((area) => {
        const title = lang === "zh" ? area.titleZh : area.titleEn;
        const summary = lang === "zh" ? area.summaryZh : area.summaryEn;
        const methodsHtml = area.methods
          .map((m) => `<span class="method-tag">${escapeHtml(m)}</span>`)
          .join("");
        return `
          <article class="research-card">
            <div class="research-figure-box" data-lightbox-src="${escapeHtml(area.figure)}" data-lightbox-caption="${escapeHtml(title)}">
              <span class="research-index">${escapeHtml(area.index)}</span>
              <img src="${escapeHtml(area.figure)}" alt="${escapeHtml(title)}" decoding="async" />
            </div>
            <div class="research-content">
              <h3 class="research-title">${escapeHtml(title)}</h3>
              <p class="research-summary">${escapeHtml(summary)}</p>
              <div class="research-footer">
                <div class="method-tags">${methodsHtml}</div>
                <button type="button" class="text-link-btn" data-jump-category="${escapeHtml(area.id)}">
                  ${escapeHtml(s.viewRelatedPapers)} →
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    // Bind research card jump-to-publications & lightbox
    el("researchGrid").querySelectorAll("[data-jump-category]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.category = btn.getAttribute("data-jump-category");
        state.role = "all";
        renderPubFilters();
        renderPublications();
        el("publications").scrollIntoView({ behavior: "smooth" });
      });
    });

    el("researchGrid").querySelectorAll("[data-lightbox-src]").forEach((box) => {
      box.addEventListener("click", () => {
        openLightbox(box.getAttribute("data-lightbox-src"), box.getAttribute("data-lightbox-caption"));
      });
    });
  }

  // Render Publication Filters
  function renderPubFilters() {
    const lang = state.lang;
    const s = DATA.ui[lang].sections;

    el("pubsKicker").textContent = s.pubsKicker;
    el("pubsTitle").textContent = s.pubsTitle;
    el("pubsSubtitle").textContent = s.pubsSubtitle;
    el("pubSearch").placeholder = s.searchPlaceholder;
    el("pubSearch").value = state.query;

    const catCounts = { all: DATA.publications.length };
    DATA.researchAreas.forEach((a) => {
      catCounts[a.id] = DATA.publications.filter((p) => p.categories.includes(a.id)).length;
    });

    const catItems = [
      { id: "all", label: `${s.filterAll} (${catCounts.all})` },
      ...DATA.researchAreas.map((a) => ({
        id: a.id,
        label: `${lang === "zh" ? a.titleZh.split("与")[0] : a.titleEn.split("&")[0].trim()} (${catCounts[a.id]})`
      }))
    ];

    el("categoryFilters").innerHTML = catItems
      .map(
        (c) =>
          `<button type="button" class="filter-pill${state.category === c.id ? " active" : ""}" data-cat="${escapeHtml(c.id)}" role="tab" aria-selected="${state.category === c.id}">${escapeHtml(c.label)}</button>`
      )
      .join("");

    el("categoryFilters").querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.category = btn.getAttribute("data-cat");
        renderPubFilters();
        renderPublications();
      });
    });

    const roleItems = [
      { id: "all", label: s.roleAll },
      { id: "first", label: s.roleFirst },
      { id: "corr", label: s.roleCorr }
    ];

    el("roleFilters").innerHTML = roleItems
      .map(
        (r) =>
          `<button type="button" class="role-btn${state.role === r.id ? " active" : ""}" data-role="${escapeHtml(r.id)}">${escapeHtml(r.label)}</button>`
      )
      .join("");

    el("roleFilters").querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.role = btn.getAttribute("data-role");
        renderPubFilters();
        renderPublications();
      });
    });
  }

  // Render Publications List
  function renderPublications() {
    const lang = state.lang;
    const s = DATA.ui[lang].sections;
    const badges = DATA.ui[lang].badges;
    const q = state.query.trim().toLowerCase();

    const filtered = DATA.publications.filter((pub) => {
      if (state.category !== "all" && !pub.categories.includes(state.category)) {
        return false;
      }
      if (state.role !== "all" && pub.role !== state.role) {
        return false;
      }
      if (q) {
        const hay = [
          pub.title,
          pub.titleZh || "",
          pub.titleEn || "",
          pub.journal,
          pub.doi,
          String(pub.year),
          pub.abstractZh,
          pub.abstractEn,
          pub.authors.map((a) => a.name).join(" ")
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    el("pubsCount").textContent = s.showingCount
      .replace("{n}", String(filtered.length))
      .replace("{total}", String(DATA.publications.length));

    if (filtered.length === 0) {
      el("pubsList").innerHTML = `
        <div class="pub-empty">
          <p>${escapeHtml(s.noResults)}</p>
          <button type="button" class="pub-btn" id="resetPubFilters">${escapeHtml(s.resetFilters)}</button>
        </div>
      `;
      el("resetPubFilters").addEventListener("click", () => {
        state.category = "all";
        state.role = "all";
        state.query = "";
        renderPubFilters();
        renderPublications();
      });
      return;
    }

    el("pubsList").innerHTML = filtered
      .map((pub) => {
        const roleBadge =
          pub.role === "first"
            ? badges.firstAuthor
            : pub.corrType === "co-corr"
              ? badges.coCorrAuthor
              : badges.corrAuthor;

        const highlight = lang === "zh" ? pub.highlightBadgeZh : pub.highlightBadgeEn;
        const caption = lang === "zh" ? pub.figureCaptionZh : pub.figureCaptionEn;
        const abstract = lang === "zh" ? pub.abstractZh : pub.abstractEn;
        const isOpen = state.openAbstracts.has(pub.id);

        // Primary & optional secondary bilingual title
        let primaryTitle = pub.title;
        let secondaryTitle = "";
        if (lang === "zh") {
          secondaryTitle = pub.titleZh || "";
        } else if (pub.titleEn) {
          primaryTitle = pub.titleEn;
          secondaryTitle = pub.title;
        }

        const authorsHtml = pub.authors
          .map((a) => {
            const star = a.isCorr ? "<sup>*</sup>" : "";
            const cls = a.isSelf ? ` class="author-self"` : "";
            return `<span${cls}>${escapeHtml(a.name)}${star}</span>`;
          })
          .join(", ");

        const doiUrl = `https://doi.org/${pub.doi}`;

        return `
          <article class="pub-card" data-pub-id="${escapeHtml(pub.id)}">
            <button type="button" class="pub-thumb-btn" data-lightbox-src="${escapeHtml(pub.figure)}" data-lightbox-caption="${escapeHtml(caption)}" aria-label="${escapeHtml(s.zoomHint)}">
              <img src="${escapeHtml(pub.figure)}" alt="${escapeHtml(primaryTitle)}" decoding="async" />
              <span class="thumb-zoom-badge">${escapeHtml(s.zoomHint)}</span>
            </button>

            <div class="pub-body">
              <div class="pub-badges">
                <span class="badge-year">${escapeHtml(pub.displayYear)}</span>
                <span class="badge-role">${escapeHtml(roleBadge)}</span>
                <span class="badge-highlight">${escapeHtml(highlight)}</span>
              </div>

              <h3 class="pub-title">${escapeHtml(primaryTitle)}</h3>
              ${secondaryTitle ? `<p class="pub-title-secondary">${escapeHtml(secondaryTitle)}</p>` : ""}

              <p class="pub-authors">${authorsHtml}</p>
              <p class="pub-venue">
                <span class="pub-journal">${escapeHtml(pub.journal)}</span>, ${escapeHtml(pub.volumeInfo)}
                <span class="pub-doi-inline">DOI: ${escapeHtml(pub.doi)}</span>
              </p>

              <div class="pub-actions">
                <a class="pub-btn doi-primary" href="${escapeHtml(doiUrl)}" target="_blank" rel="noopener noreferrer">
                  ${ICONS.external}
                  <span>${escapeHtml(s.doiBtn)}</span>
                </a>
                <button type="button" class="pub-btn" data-toggle-abstract="${escapeHtml(pub.id)}" aria-expanded="${isOpen}">
                  ${ICONS.chevron}
                  <span>${escapeHtml(s.abstractBtn)}</span>
                </button>
                <button type="button" class="pub-btn" data-copy-bibtex="${escapeHtml(pub.id)}">
                  ${ICONS.quote}
                  <span>${escapeHtml(s.bibtexBtn)}</span>
                </button>
              </div>

              ${
                isOpen
                  ? `<div class="pub-abstract-panel"><p>${escapeHtml(abstract)}</p></div>`
                  : ""
              }
            </div>
          </article>
        `;
      })
      .join("");

    // Bind interactions inside publication cards
    el("pubsList").querySelectorAll("[data-lightbox-src]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openLightbox(btn.getAttribute("data-lightbox-src"), btn.getAttribute("data-lightbox-caption"));
      });
    });

    el("pubsList").querySelectorAll("[data-toggle-abstract]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-toggle-abstract");
        if (state.openAbstracts.has(id)) {
          state.openAbstracts.delete(id);
        } else {
          state.openAbstracts.add(id);
        }
        renderPublications();
      });
    });

    el("pubsList").querySelectorAll("[data-copy-bibtex]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-copy-bibtex");
        const pub = DATA.publications.find((p) => p.id === id);
        if (!pub) return;
        const ok = await copyText(pub.bibtex, s.bibtexCopied);
        if (ok) {
          btn.classList.add("copied");
          setTimeout(() => btn.classList.remove("copied"), 1600);
        }
      });
    });
  }

  // Render Projects
  function renderProjects() {
    const lang = state.lang;
    const s = DATA.ui[lang].sections;

    el("projectsKicker").textContent = s.projectsKicker;
    el("projectsTitle").textContent = s.projectsTitle;

    el("projectsGrid").innerHTML = DATA.projects
      .map((pr) => {
        const roleLabel = pr.role === "pi" ? s.rolePi : s.roleMember;
        const statusLabel = pr.status === "ongoing" ? s.statusOngoing : s.statusCompleted;
        const title = lang === "zh" ? pr.titleZh : pr.titleEn;
        const agency = lang === "zh" ? pr.agencyZh : pr.agencyEn;

        return `
          <article class="project-card${pr.role === "member" ? " is-member" : ""}">
            <div class="project-top">
              <div class="project-badges">
                <span class="proj-role">${escapeHtml(roleLabel)}</span>
                <span class="proj-status ${pr.status}">${escapeHtml(statusLabel)}</span>
              </div>
              <span class="proj-period">${escapeHtml(pr.period)}</span>
            </div>
            <h3 class="project-title">${escapeHtml(title)}</h3>
            <div class="project-meta">
              <span>${escapeHtml(agency)}</span>
              <span class="proj-grant-no">No. ${escapeHtml(pr.grantNo)}</span>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // Render Biography & Honors
  function renderBiography() {
    const lang = state.lang;
    const s = DATA.ui[lang].sections;

    el("bioKicker").textContent = s.bioKicker;
    el("bioTitle").textContent = s.bioTitle;
    el("eduTitle").textContent = s.eduTitle;
    el("expTitle").textContent = s.expTitle;
    el("honorsTitle").textContent = s.honorsTitle;

    el("eduTimeline").innerHTML = DATA.education
      .map(
        (ed) => `
          <li class="timeline-item">
            <span class="tl-period">${escapeHtml(ed.period)}</span>
            <h4 class="tl-inst">${escapeHtml(lang === "zh" ? ed.institutionZh : ed.institutionEn)}</h4>
            <p class="tl-role">${escapeHtml(lang === "zh" ? ed.degreeZh : ed.degreeEn)}</p>
            <p class="tl-detail">${escapeHtml(lang === "zh" ? ed.detailZh : ed.detailEn)}</p>
          </li>
        `
      )
      .join("");

    el("expTimeline").innerHTML = DATA.experience
      .map(
        (ex) => `
          <li class="timeline-item">
            <span class="tl-period">${escapeHtml(lang === "zh" ? ex.periodZh : ex.periodEn)}</span>
            <h4 class="tl-inst">${escapeHtml(lang === "zh" ? ex.institutionZh : ex.institutionEn)}</h4>
            <p class="tl-role">${escapeHtml(lang === "zh" ? ex.roleZh : ex.roleEn)}</p>
          </li>
        `
      )
      .join("");

    el("honorsList").innerHTML = DATA.honors
      .map(
        (h) => `
          <div class="honor-item">
            <span class="honor-year">${escapeHtml(h.year)} · ${escapeHtml(lang === "zh" ? h.badgeZh : h.badgeEn)}</span>
            <div class="honor-content">
              <p class="honor-title">${escapeHtml(lang === "zh" ? h.titleZh : h.titleEn)}</p>
              <p class="honor-detail">${escapeHtml(lang === "zh" ? h.detailZh : h.detailEn)}</p>
            </div>
          </div>
        `
      )
      .join("");
  }

  // Render Admissions & Collaboration (Two parallel side-by-side panels)
  function renderAdmissions() {
    const lang = state.lang;
    const ui = DATA.ui[lang];
    const email = DATA.profile.email;

    el("admissionsSplitGrid").innerHTML = DATA.admissions.panels
      .map((panel) => {
        const kicker = lang === "zh" ? panel.kickerZh : panel.kickerEn;
        const title = lang === "zh" ? panel.titleZh : panel.titleEn;
        const lead = lang === "zh" ? panel.leadZh : panel.leadEn;
        const items = lang === "zh" ? panel.itemsZh : panel.itemsEn;
        const cta = lang === "zh" ? panel.ctaZh : panel.ctaEn;
        const isCopper = panel.accent === "copper";

        return `
          <article class="admissions-panel${isCopper ? " is-copper" : ""}">
            <div class="admissions-panel-header">
              <span class="section-kicker">${escapeHtml(kicker)}</span>
              <h2 class="admissions-panel-title">${escapeHtml(title)}</h2>
            </div>
            <p class="admissions-lead">${escapeHtml(lead)}</p>
            <ul class="admissions-list">
              ${items.map((it) => `<li>${escapeHtml(it)}</li>`).join("")}
            </ul>
            <div class="admissions-cta-bar">
              <a class="action-pill ${isCopper ? "copper" : "primary"}" href="mailto:${escapeHtml(email)}">
                ${ICONS.mail}
                <span>${escapeHtml(cta)}</span>
              </a>
              <button type="button" class="action-pill" data-copy-email>
                ${ICONS.copy}
                <span>${escapeHtml(email)}</span>
              </button>
            </div>
          </article>
        `;
      })
      .join("");

    el("admissionsSplitGrid").querySelectorAll("[data-copy-email]").forEach((btn) => {
      btn.addEventListener("click", () => {
        copyText(email, `${ui.emailCopied}: ${email}`);
      });
    });
  }

  // Render Footer & Meta
  function renderFooterAndMeta() {
    const lang = state.lang;
    const meta = DATA.meta[lang];
    const s = DATA.ui[lang].sections;

    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.title = meta.pageTitle;
    const descTag = document.querySelector('meta[name="description"]');
    if (descTag) descTag.setAttribute("content", meta.pageDescription);

    el("footerBrand").textContent =
      lang === "zh"
        ? `${DATA.profile.nameZh} (${DATA.profile.nameEn})`
        : `${DATA.profile.nameEn} (${DATA.profile.nameZh})`;
    el("footerNote").textContent = s.footerNote;
    el("footerUpdated").textContent = s.footerUpdated;
  }

  // Lightbox Controls
  function openLightbox(src, caption) {
    el("lightboxImg").src = src;
    el("lightboxImg").alt = caption || "";
    el("lightboxCaption").textContent = caption || "";
    el("lightbox").hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    el("lightbox").hidden = true;
    el("lightboxImg").src = "";
    document.body.style.overflow = "";
  }

  // Keep scrollable News list bottom-aligned with the end of Biography on desktop
  function syncNewsHeight() {
    const bio = el("bioProse");
    const news = el("newsList");
    if (!bio || !news) return;
    if (window.innerWidth > 980) {
      const h = Math.round(bio.getBoundingClientRect().height);
      if (h > 120) {
        news.style.maxHeight = `${h}px`;
      }
    } else {
      news.style.maxHeight = "";
    }
  }

  // Render All
  function renderAll() {
    applyTheme();
    renderFooterAndMeta();
    renderNav();
    renderHero();
    renderAboutAndNews();
    renderResearch();
    renderPubFilters();
    renderPublications();
    renderProjects();
    renderBiography();
    renderAdmissions();
    updateActiveNav();
    window.requestAnimationFrame(syncNewsHeight);
  }

  // Scroll-spy for top navigation
  function updateActiveNav() {
    const sections = ["about", "news", "research", "publications", "projects", "biography", "admissions"];
    const scrollPos = window.scrollY + 120;
    let current = "about";

    for (const id of sections) {
      const node = el(id);
      if (node && node.offsetTop <= scrollPos) {
        current = id;
      }
    }

    el("navLinks").querySelectorAll(".nav-link").forEach((a) => {
      const target = a.getAttribute("href").slice(1);
      a.classList.toggle("active", target === current);
    });
  }

  // Global Event Bindings
  function initEvents() {
    el("langToggle").addEventListener("click", () => {
      state.lang = state.lang === "zh" ? "en" : "zh";
      storage.set("yf_lang", state.lang);
      renderAll();
    });

    el("themeToggle").addEventListener("click", () => {
      state.theme = state.theme === "light" ? "dark" : "light";
      storage.set("yf_theme", state.theme);
      applyTheme();
    });

    el("menuToggle").addEventListener("click", () => {
      const drawer = el("mobileDrawer");
      const open = drawer.hidden;
      drawer.hidden = !open;
      el("menuToggle").setAttribute("aria-expanded", String(open));
    });

    el("pubSearch").addEventListener("input", (e) => {
      state.query = e.target.value;
      renderPublications();
    });

    el("lightboxClose").addEventListener("click", closeLightbox);
    el("lightboxBackdrop").addEventListener("click", closeLightbox);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !el("lightbox").hidden) {
        closeLightbox();
      }
    });

    window.addEventListener("scroll", updateActiveNav, { passive: true });
    window.addEventListener("resize", syncNewsHeight, { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncNewsHeight);
    }
  }

  // Boot
  initEvents();
  renderAll();
})();
