import { CATEGORIES, RESOURCE_TYPES, store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";

const CAT_COLORS = {
  "Computer Science": "#1D4ED8",
  Engineering: "#B45309",
  Science: "#0E7490",
  Literature: "#881337",
  Mathematics: "#4338CA",
  "Social Sciences": "#047857",
};

const ANNOUNCEMENT_TAG_OPTIONS = [
  { tag: "New Arrival", type: "update" },
  { tag: "Library Hours", type: "info" },
  { tag: "Digital Access", type: "info" },
  { tag: "Academic Notice", type: "info" },
  { tag: "Exam Alert", type: "warning" },
  { tag: "Campus Update", type: "update" },
];

const ANNOUNCEMENT_IMAGE_PRESETS = [
  { label: "Central Library Shelves", url: "https://images.unsplash.com/photo-1568667256549-094345857637?auto=format&fit=crop&w=900&q=80" },
  { label: "New Textbook Arrivals", url: "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=900&q=80" },
  { label: "Digital Research Access", url: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80" },
  { label: "Academic Notice & Exam Prep", url: "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=80" },
];

function bindModalClose(modalMount) {
  const close = () => {
    document.removeEventListener("keydown", onKey);
    modalMount.innerHTML = "";
  };
  const onKey = (e) => {
    if (e.key === "Escape") close();
  };
  document.addEventListener("keydown", onKey);
  modalMount.querySelector("#modal-close-btn")?.addEventListener("click", close);
  modalMount.querySelector("#modal-dismiss-btn")?.addEventListener("click", close);
  modalMount.querySelector("#modal-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") close();
  });
  return close;
}

function renderCategoryBarChart(categoryBreakdown) {
  const maxVal = Math.max(1, ...categoryBreakdown.map((c) => Number(c.total || 0)));
  return `
    <div class="mgmt-bars-list">
      ${categoryBreakdown
        .map((c) => {
          const pct = Math.max(6, Math.round((Number(c.total || 0) / maxVal) * 100));
          const color = CAT_COLORS[c.category] || "#003C71";
          return `
            <div
              class="mgmt-bar-row"
              tabindex="0"
              data-cat-tooltip="${escapeHtml(c.category)}: ${c.total} total (${c.available} physical avail, ${c.borrowed} borrowed, ${c.digital} digital)"
            >
              <div class="mgmt-bar-meta">
                <span class="mgmt-bar-name">${escapeHtml(c.category)}</span>
                <strong class="mgmt-bar-count">${c.total}</strong>
              </div>
              <div class="mgmt-bar-track">
                <div class="mgmt-bar-fill" style="width:${pct}%; background:${color};"></div>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

function renderDonutChart(summary) {
  const avail = Number(summary.availablePhysical || 0);
  const borrowed = Number(summary.borrowedPhysical || 0);
  const digital = Number(summary.digitalResources || 0);
  const total = Math.max(1, avail + borrowed + digital);

  const r = 46;
  const circ = 2 * Math.PI * r;
  const seg1 = (avail / total) * circ;
  const seg2 = (borrowed / total) * circ;
  const seg3 = Math.max(0, circ - seg1 - seg2);

  return `
    <div class="mgmt-donut-wrap">
      <svg class="mgmt-donut-svg" viewBox="0 0 120 120" width="160" height="160" role="img" aria-label="Circulation and resource breakdown chart">
        <circle cx="60" cy="60" r="${r}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="15" />
        <circle cx="60" cy="60" r="${r}" fill="none" stroke="#0E7490" stroke-width="15"
          stroke-dasharray="${seg1.toFixed(2)} ${(circ - seg1).toFixed(2)}"
          stroke-dashoffset="0" transform="rotate(-90 60 60)" />
        <circle cx="60" cy="60" r="${r}" fill="none" stroke="#C59B27" stroke-width="15"
          stroke-dasharray="${seg2.toFixed(2)} ${(circ - seg2).toFixed(2)}"
          stroke-dashoffset="${(-seg1).toFixed(2)}" transform="rotate(-90 60 60)" />
        <circle cx="60" cy="60" r="${r}" fill="none" stroke="#1D4ED8" stroke-width="15"
          stroke-dasharray="${seg3.toFixed(2)} ${(circ - seg3).toFixed(2)}"
          stroke-dashoffset="${(-(seg1 + seg2)).toFixed(2)}" transform="rotate(-90 60 60)" />
        <text x="60" y="57" text-anchor="middle" class="mgmt-donut-total">${summary.totalCatalog || 0}</text>
        <text x="60" y="72" text-anchor="middle" class="mgmt-donut-caption">Total Items</text>
      </svg>

      <div class="mgmt-donut-legend">
        <div class="mgmt-legend-item">
          <span class="mgmt-legend-dot" style="background:#0E7490;"></span>
          <span>Available Physical</span>
          <strong>${avail}</strong>
        </div>
        <div class="mgmt-legend-item">
          <span class="mgmt-legend-dot" style="background:#C59B27;"></span>
          <span>Currently Borrowed</span>
          <strong>${borrowed}</strong>
        </div>
        <div class="mgmt-legend-item">
          <span class="mgmt-legend-dot" style="background:#1D4ED8;"></span>
          <span>Digital Downloads</span>
          <strong>${digital}</strong>
        </div>
      </div>
    </div>
  `;
}

export async function renderManagementDashboardView(mount, bodyEl, shell, navigate) {
  bodyEl.innerHTML = `<div class="portal-panel-box"><p style="color:var(--text-muted); margin:0;">Loading Executive Management Dashboard...</p></div>`;

  const state = {
    activeTab: "catalog",
    catQ: "",
    catCategory: "",
    catType: "",
    catStatus: "",
    catPage: 1,
  };

  let analytics;
  try {
    analytics = await store.getManagementAnalytics();
  } catch (err) {
    bodyEl.innerHTML = `<div class="portal-panel-box"><div class="alert alert-error">${escapeHtml(err.message || "Could not load analytics.")}</div></div>`;
    return;
  }
  if (!document.body.contains(bodyEl)) return;

  async function refreshAnalyticsDom() {
    analytics = await store.getManagementAnalytics();
    shell.refreshCounts();
    renderFullDashboard();
  }

  function openResourceModal(existingBook = null) {
    const modalMount = document.getElementById("modal-mount");
    if (!modalMount) return;
    const isEdit = Boolean(existingBook);

    modalMount.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="mgmt-book-modal-title">
        <div class="modal-dialog br-modal-dialog" style="max-width:600px;">
          <div class="br-modal-gold-strip" aria-hidden="true"></div>
          <div class="br-modal-navy-head">
            <div>
              <span class="br-modal-kicker">KIU Catalog Administration</span>
              <h2 id="mgmt-book-modal-title">${isEdit ? `Edit Resource (${escapeHtml(existingBook.id)})` : "Add Book or Digital Resource"}</h2>
            </div>
            <button type="button" class="modal-close modal-close--light" id="modal-close-btn">×</button>
          </div>
          <form id="mgmt-book-form" style="padding:22px 24px;" novalidate>
            <div id="mgmt-book-err" class="alert alert-error auth-compact-alert" hidden></div>
            <div class="form-group">
              <label class="form-label" for="mb-title">Title *</label>
              <input id="mb-title" name="title" type="text" class="form-input" value="${escapeHtml(existingBook?.title || "")}" placeholder="Enter resource title" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="mb-author">Author(s) *</label>
              <input id="mb-author" name="author" type="text" class="form-input" value="${escapeHtml(existingBook?.author || "")}" placeholder="e.g., Thomas H. Cormen" required />
            </div>
            <div class="auth-grid-2">
              <div class="form-group">
                <label class="form-label" for="mb-cat">Academic Category *</label>
                <select id="mb-cat" name="category" class="form-select">
                  ${CATEGORIES.map(
                    (c) => `<option value="${escapeHtml(c)}" ${existingBook?.category === c ? "selected" : ""}>${escapeHtml(c)}</option>`
                  ).join("")}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="mb-type">Resource Type *</label>
                <select id="mb-type" name="resourceType" class="form-select">
                  ${RESOURCE_TYPES.map(
                    (t) => `<option value="${escapeHtml(t)}" ${existingBook?.resourceType === t ? "selected" : ""}>${escapeHtml(t)}</option>`
                  ).join("")}
                </select>
              </div>
            </div>
            <div class="auth-grid-2">
              <div class="form-group">
                <label class="form-label" for="mb-isbn">ISBN / Catalog Code</label>
                <input id="mb-isbn" name="isbn" type="text" class="form-input" value="${escapeHtml(existingBook?.isbn || "")}" placeholder="Auto-generated if left blank" />
              </div>
              <div class="form-group">
                <label class="form-label" for="mb-status">Availability Status</label>
                <select id="mb-status" name="status" class="form-select">
                  <option value="Available" ${(existingBook?.status || "Available") === "Available" ? "selected" : ""}>Available</option>
                  <option value="Borrowed" ${existingBook?.status === "Borrowed" ? "selected" : ""}>Borrowed</option>
                </select>
              </div>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
              <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
              <button type="submit" class="btn btn-primary" id="mb-save-btn">${isEdit ? "Save Changes" : "+ Add to Catalog"}</button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = bindModalClose(modalMount);
    const form = modalMount.querySelector("#mgmt-book-form");
    const errEl = modalMount.querySelector("#mgmt-book-err");
    const saveBtn = modalMount.querySelector("#mb-save-btn");

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      errEl.hidden = true;
      const payload = {
        title: form.title.value.trim(),
        author: form.author.value.trim(),
        category: form.category.value,
        resourceType: form.resourceType.value,
        isbn: form.isbn.value.trim(),
        status: form.status.value,
      };
      if (!payload.title || !payload.author) {
        errEl.textContent = "Title and author are required.";
        errEl.hidden = false;
        return;
      }
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving...";
      try {
        if (isEdit) {
          await store.updateBookAdmin(existingBook.id, payload);
          showToast(`Updated "${payload.title}" in catalog.`);
        } else {
          await store.createBookAdmin(payload);
          showToast(`Added "${payload.title}" to KIU Library catalog.`);
        }
        close();
        await refreshAnalyticsDom();
      } catch (err) {
        errEl.textContent = err.message || "Could not save catalog resource.";
        errEl.hidden = false;
        saveBtn.disabled = false;
        saveBtn.textContent = isEdit ? "Save Changes" : "+ Add to Catalog";
      }
    });
  }

  function openDeleteResourceModal(book) {
    const modalMount = document.getElementById("modal-mount");
    if (!modalMount) return;
    modalMount.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true">
        <div class="modal-dialog gate-modal-dialog" style="max-width:460px;">
          <div class="modal-header" style="margin-bottom:10px;">
            <h2 style="font-size:1.22rem;">Delete Catalog Resource?</h2>
            <button type="button" class="modal-close" id="modal-close-btn">×</button>
          </div>
          <div id="mgmt-del-err" class="alert alert-error auth-compact-alert" hidden></div>
          <p style="color:var(--text-muted); font-size:0.9rem; line-height:1.6; margin:0 0 18px;">
            Are you sure you want to remove <strong>${escapeHtml(book.title)}</strong> (<code>${escapeHtml(book.id)}</code>)? Currently borrowed items cannot be deleted.
          </p>
          <div style="display:flex; justify-content:flex-end; gap:10px;">
            <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
            <button type="button" class="btn admin-btn-danger" id="mgmt-confirm-del-btn">Delete Resource</button>
          </div>
        </div>
      </div>
    `;
    const close = bindModalClose(modalMount);
    const errEl = modalMount.querySelector("#mgmt-del-err");
    const delBtn = modalMount.querySelector("#mgmt-confirm-del-btn");

    delBtn?.addEventListener("click", async () => {
      errEl.hidden = true;
      delBtn.disabled = true;
      delBtn.textContent = "Deleting...";
      try {
        await store.deleteBookAdmin(book.id);
        close();
        showToast(`Deleted "${book.title}" from SQLite catalog.`);
        await refreshAnalyticsDom();
      } catch (err) {
        errEl.textContent = err.message || "Could not delete resource.";
        errEl.hidden = false;
        delBtn.disabled = false;
        delBtn.textContent = "Delete Resource";
      }
    });
  }

  function openPublishAnnouncementModal() {
    const modalMount = document.getElementById("modal-mount");
    if (!modalMount) return;
    modalMount.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="mgmt-ann-title">
        <div class="modal-dialog br-modal-dialog" style="max-width:580px;">
          <div class="br-modal-gold-strip" aria-hidden="true"></div>
          <div class="br-modal-navy-head">
            <div>
              <span class="br-modal-kicker">Homepage Live Announcement</span>
              <h2 id="mgmt-ann-title">Publish KIU Library Announcement</h2>
            </div>
            <button type="button" class="modal-close modal-close--light" id="modal-close-btn">×</button>
          </div>
          <form id="mgmt-ann-form" style="padding:22px 24px;" novalidate>
            <div id="mgmt-ann-err" class="alert alert-error auth-compact-alert" hidden></div>
            <div class="form-group">
              <label class="form-label" for="ma-title">Announcement Title *</label>
              <input id="ma-title" name="title" type="text" class="form-input" placeholder="e.g., Extended Exam Study Hours This Week" required />
            </div>
            <div class="auth-grid-2">
              <div class="form-group">
                <label class="form-label" for="ma-tag">Category Tag *</label>
                <select id="ma-tag" name="tag" class="form-select">
                  ${ANNOUNCEMENT_TAG_OPTIONS.map(
                    (o) => `<option value="${escapeHtml(o.tag)}" data-ntf-type="${o.type}">${escapeHtml(o.tag)}</option>`
                  ).join("")}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="ma-preset">Image Preset</label>
                <select id="ma-preset" class="form-select">
                  ${ANNOUNCEMENT_IMAGE_PRESETS.map(
                    (p) => `<option value="${escapeHtml(p.url)}">${escapeHtml(p.label)}</option>`
                  ).join("")}
                </select>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="ma-image">Banner Image URL</label>
              <input id="ma-image" name="image" type="url" class="form-input" value="${escapeHtml(ANNOUNCEMENT_IMAGE_PRESETS[0].url)}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="ma-body">Announcement Body *</label>
              <textarea id="ma-body" name="message" rows="3" class="form-input" style="resize:vertical;" placeholder="Enter full details shown in the Homepage Announcements carousel..." required></textarea>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
              <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
              <button type="submit" class="btn btn-primary" id="ma-publish-btn">Publish to Homepage</button>
            </div>
          </form>
        </div>
      </div>
    `;
    const close = bindModalClose(modalMount);
    const form = modalMount.querySelector("#mgmt-ann-form");
    const errEl = modalMount.querySelector("#mgmt-ann-err");
    const publishBtn = modalMount.querySelector("#ma-publish-btn");
    const presetEl = modalMount.querySelector("#ma-preset");
    const imgInput = modalMount.querySelector("#ma-image");
    const tagSelect = modalMount.querySelector("#ma-tag");

    presetEl?.addEventListener("change", () => {
      if (imgInput) imgInput.value = presetEl.value;
    });

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      errEl.hidden = true;
      const title = form.title.value.trim();
      const message = form.message.value.trim();
      const tag = tagSelect.value;
      const selectedOpt = tagSelect.options[tagSelect.selectedIndex];
      const type = selectedOpt?.getAttribute("data-ntf-type") || "info";
      const image = form.image.value.trim();

      if (!title || !message) {
        errEl.textContent = "Announcement title and message are required.";
        errEl.hidden = false;
        return;
      }
      publishBtn.disabled = true;
      publishBtn.textContent = "Publishing...";
      try {
        await store.createNotificationAdmin({ title, message, tag, type, image });
        close();
        showToast("Announcement published and synced with the Homepage carousel!");
        state.activeTab = "announcements";
        await refreshAnalyticsDom();
      } catch (err) {
        errEl.textContent = err.message || "Could not publish announcement.";
        errEl.hidden = false;
        publishBtn.disabled = false;
        publishBtn.textContent = "Publish to Homepage";
      }
    });
  }

  async function renderWorkspaceTabBody(tabBody) {
    if (!tabBody) return;
    if (state.activeTab === "catalog") {
      tabBody.innerHTML = `
        <div class="mgmt-cat-filters">
          <input type="search" id="mg-cat-q" class="form-input" value="${escapeHtml(state.catQ)}" placeholder="Search title, author, ISBN, or BK-ID..." />
          <select id="mg-cat-sel" class="form-select">
            <option value="">All Categories</option>
            ${CATEGORIES.map((c) => `<option value="${escapeHtml(c)}" ${state.catCategory === c ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
          </select>
          <select id="mg-type-sel" class="form-select">
            <option value="">All Types</option>
            ${RESOURCE_TYPES.map((t) => `<option value="${escapeHtml(t)}" ${state.catType === t ? "selected" : ""}>${escapeHtml(t)}</option>`).join("")}
          </select>
          <select id="mg-status-sel" class="form-select">
            <option value="">All Statuses</option>
            <option value="Available" ${state.catStatus === "Available" ? "selected" : ""}>Available</option>
            <option value="Borrowed" ${state.catStatus === "Borrowed" ? "selected" : ""}>Borrowed</option>
          </select>
          <button type="button" class="btn btn-primary btn-sm" id="mg-cat-add-btn">+ Add Book / Resource</button>
        </div>
        <div id="mg-cat-count" class="br-count-text" style="margin:12px 0;">Loading catalog...</div>
        <div class="lms-table-wrap br-table-shell">
          <table class="lms-table">
            <thead>
              <tr>
                <th>ID &amp; Title</th>
                <th>Author</th>
                <th>Category</th>
                <th>Type</th>
                <th>ISBN</th>
                <th>Status</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody id="mg-cat-tbody"></tbody>
          </table>
        </div>
        <nav id="mg-cat-pagination" class="catalog-pagination" aria-label="Catalog pagination"></nav>
      `;

      const loadCatalogRows = async () => {
        const res = await store.listBooksPaginated({
          q: state.catQ,
          category: state.catCategory,
          type: state.catType,
          status: state.catStatus,
          sort: "recent",
          page: state.catPage,
          limit: 10,
        });
        const books = res.books || [];
        const tbody = tabBody.querySelector("#mg-cat-tbody");
        const countEl = tabBody.querySelector("#mg-cat-count");
        const pagEl = tabBody.querySelector("#mg-cat-pagination");
        if (!tbody || !document.body.contains(tabBody)) return;

        countEl.textContent = `Showing ${books.length} of ${Number(res.total || 0).toLocaleString("en-US")} catalog items (Page ${res.page} of ${res.totalPages})`;
        if (!books.length) {
          tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:26px; color:var(--text-muted);">No matching resources found.</td></tr>`;
        } else {
          tbody.innerHTML = books
            .map(
              (b) => `
              <tr>
                <td>
                  <div class="lms-book-cell">
                    <strong>${escapeHtml(b.title)}</strong>
                    <code>${escapeHtml(b.id)}</code>
                  </div>
                </td>
                <td>${escapeHtml(b.author)}</td>
                <td>${escapeHtml(b.category)}</td>
                <td><span class="status-badge status-active">${escapeHtml(b.resourceType || "Book")}</span></td>
                <td><code>${escapeHtml(b.isbn)}</code></td>
                <td><span class="status-badge ${b.status === "Available" ? "status-available" : "status-borrowed"}">${escapeHtml(b.status)}</span></td>
                <td style="text-align:right; white-space:nowrap;">
                  <div class="admin-action-cluster">
                    <button type="button" class="admin-row-btn" data-mg-edit="${escapeHtml(b.id)}">Edit</button>
                    <button type="button" class="admin-row-btn is-danger" data-mg-del="${escapeHtml(b.id)}">Delete</button>
                  </div>
                </td>
              </tr>
            `
            )
            .join("");

          const bMap = new Map(books.map((b) => [b.id, b]));
          tbody.querySelectorAll("[data-mg-edit]").forEach((btn) => {
            btn.addEventListener("click", () => openResourceModal(bMap.get(btn.getAttribute("data-mg-edit"))));
          });
          tbody.querySelectorAll("[data-mg-del]").forEach((btn) => {
            btn.addEventListener("click", () => openDeleteResourceModal(bMap.get(btn.getAttribute("data-mg-del"))));
          });
        }

        if (pagEl) {
          if (res.totalPages <= 1) {
            pagEl.innerHTML = "";
          } else {
            pagEl.innerHTML = `
              <button type="button" class="page-btn page-btn--nav" data-mg-page="${res.page - 1}" ${res.page <= 1 ? "disabled" : ""}>← Previous</button>
              <span style="font-size:0.86rem; color:var(--text-muted); padding:0 10px;">Page ${res.page} / ${res.totalPages}</span>
              <button type="button" class="page-btn page-btn--nav" data-mg-page="${res.page + 1}" ${res.page >= res.totalPages ? "disabled" : ""}>Next →</button>
            `;
            pagEl.querySelectorAll("[data-mg-page]").forEach((pbtn) => {
              pbtn.addEventListener("click", () => {
                if (pbtn.disabled) return;
                state.catPage = Number(pbtn.getAttribute("data-mg-page")) || 1;
                loadCatalogRows();
              });
            });
          }
        }
      };

      let deb = null;
      tabBody.querySelector("#mg-cat-q")?.addEventListener("input", (e) => {
        state.catQ = e.target.value;
        state.catPage = 1;
        clearTimeout(deb);
        deb = setTimeout(loadCatalogRows, 180);
      });
      tabBody.querySelector("#mg-cat-sel")?.addEventListener("change", (e) => {
        state.catCategory = e.target.value;
        state.catPage = 1;
        loadCatalogRows();
      });
      tabBody.querySelector("#mg-type-sel")?.addEventListener("change", (e) => {
        state.catType = e.target.value;
        state.catPage = 1;
        loadCatalogRows();
      });
      tabBody.querySelector("#mg-status-sel")?.addEventListener("change", (e) => {
        state.catStatus = e.target.value;
        state.catPage = 1;
        loadCatalogRows();
      });
      tabBody.querySelector("#mg-cat-add-btn")?.addEventListener("click", () => openResourceModal(null));
      await loadCatalogRows();
    } else if (state.activeTab === "announcements") {
      tabBody.innerHTML = `<p style="color:var(--text-muted); margin:0;">Loading announcements...</p>`;
      const notifs = await store.listNotifications();
      if (!document.body.contains(tabBody)) return;

      tabBody.innerHTML = `
        <div class="portal-panel-head">
          <div>
            <h3>KIU Library Announcements Manager</h3>
            <p>Items published here appear immediately in the Homepage Deep Navy Announcements &amp; Notifications carousel.</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="mg-pub-ann-btn">+ Publish Announcement</button>
        </div>
        <div class="lms-table-wrap br-table-shell">
          <table class="lms-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Category Tag</th>
                <th>Title &amp; Message</th>
                <th style="text-align:right;">Action</th>
              </tr>
            </thead>
            <tbody>
              ${
                !notifs.length
                  ? `<tr><td colspan="4" style="text-align:center; padding:26px; color:var(--text-muted);">No announcements found.</td></tr>`
                  : notifs
                      .map(
                        (n) => `
                        <tr>
                          <td style="white-space:nowrap;">${escapeHtml(n.createdAt || "—")}</td>
                          <td><span class="status-badge status-active">${escapeHtml(n.tag || n.type || "Notice")}</span></td>
                          <td>
                            <strong>${escapeHtml(n.title)}</strong>
                            <div style="font-size:0.83rem; color:var(--text-muted); margin-top:3px;">${escapeHtml(n.message)}</div>
                          </td>
                          <td style="text-align:right;">
                            <button type="button" class="admin-row-btn is-danger" data-ann-del="${escapeHtml(n.id)}">Delete</button>
                          </td>
                        </tr>
                      `
                      )
                      .join("")
              }
            </tbody>
          </table>
        </div>
      `;

      tabBody.querySelector("#mg-pub-ann-btn")?.addEventListener("click", openPublishAnnouncementModal);
      tabBody.querySelectorAll("[data-ann-del]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const nid = btn.getAttribute("data-ann-del");
          btn.disabled = true;
          try {
            await store.deleteNotificationAdmin(nid);
            showToast("Announcement deleted from Homepage & SQLite.");
            await refreshAnalyticsDom();
          } catch (err) {
            btn.disabled = false;
            showToast(err.message || "Could not delete announcement.");
          }
        });
      });
    } else if (state.activeTab === "reports") {
      const s = analytics.summary || {};
      const reportCards = [
        {
          type: "inventory",
          title: "Full Inventory Report",
          metric: `${Number(s.totalCatalog || 0).toLocaleString("en-US")} Catalog Items`,
          desc: "Complete CSV list of Physical Books, E-Books, Notes, Papers, ISBNs, and live availability statuses.",
        },
        {
          type: "borrowings",
          title: "Circulation & Borrowings Report",
          metric: `${s.activeBorrowings || 0} Active · ${s.pendingOnlineBookings || 0} Pending`,
          desc: "Full borrowing audit trail including student IDs, issue dates, due dates, returns, and online requests.",
        },
        {
          type: "overdue_fines",
          title: "Overdue & Fines Report (PKR)",
          metric: `${s.overdueBorrowings || 0} Overdue · Rs. ${Number(s.totalOverdueFines || 0).toLocaleString("en-US")}`,
          desc: "Detailed overdue roster calculating exact days overdue and accrued penalties at Rs. 50/day.",
        },
        {
          type: "students",
          title: "Registered Students Directory",
          metric: `${s.totalStudents || 0} Students (${s.activeStudents || 0} Active)`,
          desc: "Official KIU directory export with 2025-KIU-BS0000 IDs, academic programs, semesters, and loan counts.",
        },
      ];

      tabBody.innerHTML = `
        <div class="portal-panel-head">
          <div>
            <h3>One-Click SQLite Reports &amp; Executive Printout</h3>
            <p>Download instant spreadsheet-ready CSV exports or print a clean executive snapshot.</p>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="mg-print-btn">🖨 Print Executive Summary</button>
        </div>

        <div class="mgmt-reports-grid">
          ${reportCards
            .map(
              (rc) => `
              <article class="mgmt-report-card">
                <div class="mgmt-report-metric">${escapeHtml(rc.metric)}</div>
                <h4>${escapeHtml(rc.title)}</h4>
                <p>${escapeHtml(rc.desc)}</p>
                <button type="button" class="btn btn-primary btn-sm mgmt-csv-btn" data-csv-export="${rc.type}">Download CSV ↓</button>
              </article>
            `
            )
            .join("")}
        </div>
      `;

      tabBody.querySelector("#mg-print-btn")?.addEventListener("click", () => window.print());
      tabBody.querySelectorAll("[data-csv-export]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const rType = btn.getAttribute("data-csv-export");
          const prev = btn.textContent;
          btn.disabled = true;
          btn.textContent = "Generating CSV...";
          try {
            const fname = await store.downloadReportCsv(rType);
            showToast(`Downloaded ${fname}`);
          } catch (err) {
            showToast(err.message || "Could not export CSV report.");
          } finally {
            btn.disabled = false;
            btn.textContent = prev;
          }
        });
      });
    } else {
      const feed = analytics.recentActivity || [];
      tabBody.innerHTML = `
        <div class="portal-panel-head">
          <div>
            <h3>Recent System Activity Log</h3>
            <p>Chronological feed of latest circulation updates, student signups, book requests, and notices.</p>
          </div>
        </div>
        ${
          !feed.length
            ? `<p style="color:var(--text-muted); margin:0;">No recent activity recorded yet.</p>`
            : `<div class="mgmt-activity-list">
                ${feed
                  .map(
                    (ev) => `
                    <div class="mgmt-activity-row">
                      <span class="status-badge status-active">${escapeHtml(ev.kind)}</span>
                      <div class="mgmt-activity-copy">
                        <strong>${escapeHtml(ev.title)}</strong>
                        <span>${escapeHtml(ev.subtitle)}</span>
                      </div>
                      <span class="mgmt-activity-time">${escapeHtml(ev.timestamp || "")}</span>
                    </div>
                  `
                  )
                  .join("")}
              </div>`
        }
      `;
    }
  }

  function renderFullDashboard() {
    const s = analytics.summary || {};
    const catBreakdown = analytics.categoryBreakdown || [];
    const pendingTotal = Number(s.pendingOnlineBookings || 0) + Number(s.pendingBookRequests || 0);

    bodyEl.innerHTML = `
      <div class="mgmt-executive-shell">
        <!-- Hero Banner inside Management Dashboard -->
        <section class="mgmt-hero-banner">
          <div>
            <span class="section-kicker catalog-hero-kicker">KIU SMART LIBRARY · EXECUTIVE COMMAND</span>
            <h2 class="mgmt-hero-title">Library Management Dashboard</h2>
            <p class="mgmt-hero-sub">
              Real-time analytics, catalog administration, announcements, and reports for KIU Smart Library.
            </p>
          </div>
          <div class="mgmt-hero-actions">
            <button type="button" class="btn btn-gold-gloss btn-sm" id="mgmt-hero-add-book">+ Add Resource</button>
            <button type="button" class="btn br-frost-btn btn-sm" id="mgmt-hero-add-notif">+ Post Announcement</button>
            <button type="button" class="btn btn-outline btn-sm mgmt-hero-export-btn" id="mgmt-hero-export-btn">↓ Export Reports</button>
          </div>
        </section>

        <!-- Row 1: 4 Deep-Toned Executive KPI Cards -->
        <div class="mgmt-kpi-grid">
          <div class="mgmt-kpi-card mgmt-kpi--navy">
            <div class="mgmt-kpi-label">Catalog Inventory</div>
            <div class="mgmt-kpi-value">${Number(s.totalCatalog || 0).toLocaleString("en-US")}</div>
            <div class="mgmt-kpi-sub">${s.physicalBooks || 0} Physical · ${s.digitalResources || 0} Digital</div>
          </div>

          <button type="button" class="mgmt-kpi-card mgmt-kpi--teal mgmt-kpi-btn" id="mgmt-kpi-approvals">
            <div class="mgmt-kpi-label">Pending Approvals</div>
            <div class="mgmt-kpi-value">${pendingTotal}</div>
            <div class="mgmt-kpi-sub">${s.pendingOnlineBookings || 0} Online Bookings · ${s.pendingBookRequests || 0} Book Requests →</div>
          </button>

          <div class="mgmt-kpi-card mgmt-kpi--emerald">
            <div class="mgmt-kpi-label">Active Circulation</div>
            <div class="mgmt-kpi-value">${s.activeBorrowings || 0}</div>
            <div class="mgmt-kpi-sub">${s.totalStudents || 0} Registered KIU Students</div>
          </div>

          <div class="mgmt-kpi-card mgmt-kpi--crimson">
            <div class="mgmt-kpi-label">Overdue &amp; Accrued Fines</div>
            <div class="mgmt-kpi-value">${s.overdueBorrowings || 0}</div>
            <div class="mgmt-kpi-sub">Rs. ${Number(s.totalOverdueFines || 0).toLocaleString("en-US")} est. (Rs. 50/day)</div>
          </div>
        </div>

        <!-- Row 2: Interactive Visual Analytics -->
        <div class="mgmt-charts-grid">
          <div class="portal-panel-box">
            <div class="portal-panel-head">
              <div>
                <h3>Catalog Distribution by Academic Category</h3>
                <p id="mgmt-bar-tooltip">Hover any category bar to inspect exact available &amp; digital counts.</p>
              </div>
            </div>
            ${renderCategoryBarChart(catBreakdown)}
          </div>

          <div class="portal-panel-box">
            <div class="portal-panel-head">
              <div>
                <h3>Circulation &amp; Resource Breakdown</h3>
                <p>Live inventory split + staff action queue summary.</p>
              </div>
            </div>
            <div class="mgmt-donut-queue-split">
              ${renderDonutChart(s)}
              <div class="mgmt-queue-summary">
                <button type="button" class="mgmt-queue-row" data-mgmt-jump="/borrowing?tab=pending">
                  <span>Online Borrow Requests</span>
                  <strong class="status-badge status-pending-approval">${s.pendingOnlineBookings || 0}</strong>
                </button>
                <button type="button" class="mgmt-queue-row" data-mgmt-jump="/management?view=requests">
                  <span>Pending Book Requests</span>
                  <strong class="status-badge status-active">${s.pendingBookRequests || 0}</strong>
                </button>
                <button type="button" class="mgmt-queue-row" data-mgmt-jump="/borrowing?tab=overdue">
                  <span>Overdue Alerts</span>
                  <strong class="status-badge status-overdue">${s.overdueBorrowings || 0}</strong>
                </button>
                <button type="button" class="mgmt-queue-row" data-mgmt-jump="/management?view=messages">
                  <span>Unread Student Inbox Notices</span>
                  <strong class="status-badge status-due-soon">${s.unreadMessages || 0}</strong>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Row 3: Tabbed Administration Workspace -->
        <div class="br-workspace-panel" id="mgmt-workspace-panel">
          <div class="br-navy-header-bar">
            <div class="br-tabs-row" role="tablist" aria-label="Management Workspace Tabs">
              <button type="button" class="br-tab-pill ${state.activeTab === "catalog" ? "active" : ""}" data-mgmt-tab="catalog">Catalog Manager</button>
              <button type="button" class="br-tab-pill ${state.activeTab === "announcements" ? "active" : ""}" data-mgmt-tab="announcements">Announcements (${s.notificationsCount || 0})</button>
              <button type="button" class="br-tab-pill ${state.activeTab === "reports" ? "active" : ""}" data-mgmt-tab="reports">Reports &amp; Exports</button>
              <button type="button" class="br-tab-pill ${state.activeTab === "activity" ? "active" : ""}" data-mgmt-tab="activity">Recent Activity Log</button>
            </div>
          </div>
          <div class="br-workspace-body" id="mgmt-tab-body"></div>
        </div>
      </div>
    `;

    bodyEl.querySelector("#mgmt-hero-add-book")?.addEventListener("click", () => openResourceModal(null));
    bodyEl.querySelector("#mgmt-hero-add-notif")?.addEventListener("click", openPublishAnnouncementModal);
    bodyEl.querySelector("#mgmt-hero-export-btn")?.addEventListener("click", async () => {
      state.activeTab = "reports";
      renderFullDashboard();
      bodyEl.querySelector("#mgmt-workspace-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    bodyEl.querySelector("#mgmt-kpi-approvals")?.addEventListener("click", () => {
      navigate(Number(s.pendingOnlineBookings || 0) > 0 ? "/borrowing?tab=pending" : "/management?view=requests");
    });

    bodyEl.querySelectorAll("[data-mgmt-jump]").forEach((btn) => {
      btn.addEventListener("click", () => navigate(btn.getAttribute("data-mgmt-jump")));
    });

    const tooltipEl = bodyEl.querySelector("#mgmt-bar-tooltip");
    bodyEl.querySelectorAll("[data-cat-tooltip]").forEach((bar) => {
      const showTip = () => {
        if (tooltipEl) tooltipEl.textContent = bar.getAttribute("data-cat-tooltip") || "";
      };
      bar.addEventListener("mouseenter", showTip);
      bar.addEventListener("focus", showTip);
    });

    const tabBodyEl = bodyEl.querySelector("#mgmt-tab-body");
    bodyEl.querySelectorAll("[data-mgmt-tab]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.activeTab = btn.getAttribute("data-mgmt-tab") || "catalog";
        bodyEl.querySelectorAll("[data-mgmt-tab]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        await renderWorkspaceTabBody(tabBodyEl);
      });
    });

    renderWorkspaceTabBody(tabBodyEl);
  }

  renderFullDashboard();
}
