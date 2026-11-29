import { CATEGORIES, RESOURCE_TYPES, store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";
import { TRASH_ICON, openConfirmDeleteModal } from "../components/AdminSidebar.js";
import { renderEmptyState, renderSkeletonTableRows, renderSkeletonWorkspace, renderTableEmptyState } from "../components/PortalUI.js";
import { formatDisplayDate } from "../../demo-data.js";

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

function renderStackedCategoryChart(categoryBreakdown, totalCatalog) {
  const grandTotal = Math.max(1, Number(totalCatalog || 0));
  const maxCatTotal = Math.max(1, ...categoryBreakdown.map((c) => Number(c.total || 0)));

  return `
    <div class="mgmt-stacked-list">
      ${categoryBreakdown
        .map((c) => {
          const total = Number(c.total || 0);
          const avail = Number(c.available || 0);
          const borrowed = Number(c.borrowed || 0);
          const digital = Number(c.digital || 0);
          const catSharePct = Math.round((total / grandTotal) * 100);
          const rowFillPct = Math.max(12, Math.round((total / maxCatTotal) * 100));
          const availW = total > 0 ? (avail / total) * 100 : 0;
          const borrowedW = total > 0 ? (borrowed / total) * 100 : 0;
          const digitalW = Math.max(0, 100 - availW - borrowedW);
          const accent = CAT_COLORS[c.category] || "#003C71";

          return `
            <div
              class="mgmt-stacked-row"
              tabindex="0"
              data-cat-tooltip="${escapeHtml(c.category)}: ${total} items (${avail} physical avail, ${borrowed} borrowed, ${digital} digital downloads)"
            >
              <div class="mgmt-stacked-top">
                <div class="mgmt-stacked-title-group">
                  <span class="mgmt-cat-dot" style="background:${accent};"></span>
                  <span class="mgmt-bar-name">${escapeHtml(c.category)}</span>
                  <span class="mgmt-cat-share-pill">${catSharePct}% of catalog</span>
                </div>
                <div class="mgmt-stacked-counts">
                  <span class="mgmt-split-tag is-avail">${avail} avail</span>
                  <span class="mgmt-split-tag is-borr">${borrowed} borrowed</span>
                  <span class="mgmt-split-tag is-dig">${digital} digital</span>
                  <strong class="mgmt-bar-count">${total}</strong>
                </div>
              </div>
              <div class="mgmt-stacked-track">
                <div class="mgmt-stacked-bar-shell" style="width:${rowFillPct}%;">
                  <span class="mgmt-seg mgmt-seg--avail" style="width:${availW.toFixed(1)}%;" title="Available Physical: ${avail}"></span>
                  <span class="mgmt-seg mgmt-seg--borrowed" style="width:${borrowedW.toFixed(1)}%;" title="Currently Borrowed: ${borrowed}"></span>
                  <span class="mgmt-seg mgmt-seg--digital" style="width:${digitalW.toFixed(1)}%;" title="Digital Downloads: ${digital}"></span>
                </div>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

function renderDonutSectionHtml(summary) {
  const avail = Number(summary.availablePhysical || 0);
  const borrowed = Number(summary.borrowedPhysical || 0);
  const digital = Number(summary.digitalResources || 0);
  const total = Math.max(1, avail + borrowed + digital);

  const availPct = Math.round((avail / total) * 100);
  const borrowedPct = Math.round((borrowed / total) * 100);
  const digitalPct = Math.max(0, 100 - availPct - borrowedPct);

  const r = 48;
  const circ = 2 * Math.PI * r;
  const seg1 = (avail / total) * circ;
  const seg2 = (borrowed / total) * circ;
  const seg3 = Math.max(0, circ - seg1 - seg2);

  return `
    <div class="mgmt-donut-showcase">
      <svg class="mgmt-donut-svg mgmt-donut-svg--lg" viewBox="0 0 130 130" width="190" height="190" role="img" aria-label="Circulation and resource breakdown chart">
        <circle cx="65" cy="65" r="${r}" fill="none" stroke="rgba(148,163,184,0.2)" stroke-width="16" />
        <circle
          cx="65" cy="65" r="${r}" fill="none" stroke="#0E7490" stroke-width="16"
          class="mgmt-donut-slice"
          tabindex="0"
          data-slice-val="${avail}"
          data-slice-label="Available"
          stroke-dasharray="${seg1.toFixed(2)} ${(circ - seg1).toFixed(2)}"
          stroke-dashoffset="0" transform="rotate(-90 65 65)"
        />
        <circle
          cx="65" cy="65" r="${r}" fill="none" stroke="#C59B27" stroke-width="16"
          class="mgmt-donut-slice"
          tabindex="0"
          data-slice-val="${borrowed}"
          data-slice-label="Borrowed"
          stroke-dasharray="${seg2.toFixed(2)} ${(circ - seg2).toFixed(2)}"
          stroke-dashoffset="${(-seg1).toFixed(2)}" transform="rotate(-90 65 65)"
        />
        <circle
          cx="65" cy="65" r="${r}" fill="none" stroke="#1D4ED8" stroke-width="16"
          class="mgmt-donut-slice"
          tabindex="0"
          data-slice-val="${digital}"
          data-slice-label="Digital"
          stroke-dasharray="${seg3.toFixed(2)} ${(circ - seg3).toFixed(2)}"
          stroke-dashoffset="${(-(seg1 + seg2)).toFixed(2)}" transform="rotate(-90 65 65)"
        />
        <text x="65" y="61" text-anchor="middle" class="mgmt-donut-total" id="mgmt-donut-center-val" data-default-val="${summary.totalCatalog || 0}">${summary.totalCatalog || 0}</text>
        <text x="65" y="77" text-anchor="middle" class="mgmt-donut-caption" id="mgmt-donut-center-lbl" data-default-lbl="Total Items">Total Items</text>
      </svg>

      <div class="mgmt-legend-cards">
        <div class="mgmt-legend-card" data-slice-hover="${avail}|Available">
          <span class="mgmt-legend-dot" style="background:#0E7490;"></span>
          <div>
            <span>Available Physical</span>
            <small>${availPct}% of collection</small>
          </div>
          <strong>${avail}</strong>
        </div>
        <div class="mgmt-legend-card" data-slice-hover="${borrowed}|Borrowed">
          <span class="mgmt-legend-dot" style="background:#C59B27;"></span>
          <div>
            <span>Currently Borrowed</span>
            <small>${borrowedPct}% checked out</small>
          </div>
          <strong>${borrowed}</strong>
        </div>
        <div class="mgmt-legend-card" data-slice-hover="${digital}|Digital">
          <span class="mgmt-legend-dot" style="background:#1D4ED8;"></span>
          <div>
            <span>Digital Downloads</span>
            <small>${digitalPct}% PDF &amp; DOCX</small>
          </div>
          <strong>${digital}</strong>
        </div>
      </div>
    </div>
  `;
}

export async function renderManagementDashboardView(mount, bodyEl, shell, navigate) {
  bodyEl.innerHTML = renderSkeletonWorkspace();

  const state = {
    activeTab: "catalog",
    catQ: "",
    catCategory: "",
    catType: "",
    catStatus: "",
    catPage: 1,
  };

  let analytics;
  let livePollTimer = null;

  try {
    analytics = await store.getManagementAnalytics();
  } catch (err) {
    bodyEl.innerHTML = `<div class="portal-panel-box"><div class="alert alert-error">${escapeHtml(err.message || "Could not load analytics.")}</div></div>`;
    return;
  }
  if (!document.body.contains(bodyEl)) return;

  function wireDonutHover(containerEl) {
    const valEl = containerEl.querySelector("#mgmt-donut-center-val");
    const lblEl = containerEl.querySelector("#mgmt-donut-center-lbl");
    if (!valEl || !lblEl) return;
    const defVal = valEl.getAttribute("data-default-val") || "0";
    const defLbl = lblEl.getAttribute("data-default-lbl") || "Total Items";

    const setReadout = (val, lbl) => {
      valEl.textContent = String(val);
      lblEl.textContent = lbl;
    };

    containerEl.querySelectorAll(".mgmt-donut-slice").forEach((slice) => {
      const val = slice.getAttribute("data-slice-val") || defVal;
      const lbl = slice.getAttribute("data-slice-label") || defLbl;
      slice.addEventListener("mouseenter", () => setReadout(val, lbl));
      slice.addEventListener("focus", () => setReadout(val, lbl));
      slice.addEventListener("mouseleave", () => setReadout(defVal, defLbl));
      slice.addEventListener("blur", () => setReadout(defVal, defLbl));
    });

    containerEl.querySelectorAll("[data-slice-hover]").forEach((card) => {
      const [val, lbl] = (card.getAttribute("data-slice-hover") || "").split("|");
      card.addEventListener("mouseenter", () => setReadout(val || defVal, lbl || defLbl));
      card.addEventListener("mouseleave", () => setReadout(defVal, defLbl));
    });
  }

  function wireCategoryTooltips(containerEl) {
    const tooltipEl = containerEl.querySelector("#mgmt-bar-tooltip");
    containerEl.querySelectorAll("[data-cat-tooltip]").forEach((bar) => {
      const showTip = () => {
        if (tooltipEl) tooltipEl.textContent = bar.getAttribute("data-cat-tooltip") || "";
      };
      bar.addEventListener("mouseenter", showTip);
      bar.addEventListener("focus", showTip);
    });
  }

  function updateAnalyticsPanelsInPlace(nextData) {
    if (!document.body.contains(bodyEl)) return;
    const prevSummary = analytics?.summary || {};
    analytics = nextData;
    const s = store.getSharedMetrics(nextData.summary || {});

    const setKpi = (id, newText, changed) => {
      const el = bodyEl.querySelector(id);
      if (!el) return;
      el.textContent = newText;
      if (changed) {
        el.classList.remove("mgmt-val-pulse");
        void el.offsetWidth;
        el.classList.add("mgmt-val-pulse");
      }
    };

    const pendingTotal = Number(s.pendingOnlineBookings || 0) + Number(s.pendingBookRequests || 0);
    const prevPendingTotal =
      Number(prevSummary.pendingOnlineBookings || 0) + Number(prevSummary.pendingBookRequests || 0);

    setKpi("#mgmt-kpi-val-catalog", Number(s.totalCatalog || 0).toLocaleString("en-US"), s.totalCatalog !== prevSummary.totalCatalog);
    setKpi("#mgmt-kpi-val-pending", String(pendingTotal), pendingTotal !== prevPendingTotal);
    setKpi("#mgmt-kpi-val-active", String(s.activeBorrowings || 0), s.activeBorrowings !== prevSummary.activeBorrowings);
    setKpi(
      "#mgmt-kpi-val-overdue",
      `${s.overdueBorrowings || 0} overdue · Rs. ${Number(s.totalOverdueFines || 0).toLocaleString("en-US")}`,
      s.overdueBorrowings !== prevSummary.overdueBorrowings || s.totalOverdueFines !== prevSummary.totalOverdueFines
    );

    const donutMount = bodyEl.querySelector("#mgmt-donut-mount");
    if (donutMount) {
      donutMount.innerHTML = renderDonutSectionHtml(s);
      wireDonutHover(donutMount);
    }

    const barsMount = bodyEl.querySelector("#mgmt-bars-mount");
    if (barsMount) {
      barsMount.innerHTML = renderStackedCategoryChart(nextData.categoryBreakdown || [], s.totalCatalog);
      wireCategoryTooltips(bodyEl);
    }

    const qOnline = bodyEl.querySelector("#mgmt-q-online");
    const qVerify = bodyEl.querySelector("#mgmt-q-verify");
    const qReqs = bodyEl.querySelector("#mgmt-q-reqs");
    const qOverdue = bodyEl.querySelector("#mgmt-q-overdue");
    if (qOnline) qOnline.textContent = String(s.pendingOnlineBookings || 0);
    if (qVerify) qVerify.textContent = String(s.pendingVerifications || 0);
    if (qReqs) qReqs.textContent = String(s.pendingBookRequests || 0);
    if (qOverdue) qOverdue.textContent = String(s.overdueBorrowings || 0);
    shell.refreshCounts();
  }

  async function refreshAnalyticsFull() {
    analytics = await store.getManagementAnalytics();
    shell.refreshCounts();
    renderFullDashboard();
  }

  function startLiveAnalyticsPolling() {
    if (livePollTimer) clearInterval(livePollTimer);
    livePollTimer = setInterval(async () => {
      if (!document.body.contains(bodyEl)) {
        clearInterval(livePollTimer);
        livePollTimer = null;
        return;
      }
      if (document.hidden) return;
      try {
        const fresh = await store.getManagementAnalytics();
        if (document.body.contains(bodyEl)) {
          updateAnalyticsPanelsInPlace(fresh);
        }
      } catch {
        // Ignore transient network ticks cleanly
      }
    }, 15000);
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
              <div class="form-group" id="mb-isbn-group" ${(existingBook?.resourceType || "Book") !== "Book" ? "hidden" : ""}>
                <label class="form-label" for="mb-isbn">ISBN</label>
                <input id="mb-isbn" name="isbn" type="text" class="form-input" value="${escapeHtml((existingBook?.resourceType || "Book") === "Book" ? existingBook?.isbn || "" : "")}" placeholder="Auto-generated if left blank" />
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
    const typeSelectEl = modalMount.querySelector("#mb-type");
    const isbnGroupEl = modalMount.querySelector("#mb-isbn-group");
    const isbnInputEl = modalMount.querySelector("#mb-isbn");

    const syncIsbnVisibility = () => {
      const isBook = (typeSelectEl?.value || "Book") === "Book";
      if (isbnGroupEl) isbnGroupEl.hidden = !isBook;
      if (!isBook && isbnInputEl) isbnInputEl.value = "";
    };
    typeSelectEl?.addEventListener("change", syncIsbnVisibility);
    syncIsbnVisibility();

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      errEl.hidden = true;
      const resourceType = form.resourceType.value;
      const payload = {
        title: form.title.value.trim(),
        author: form.author.value.trim(),
        category: form.category.value,
        resourceType,
        isbn: resourceType === "Book" ? form.isbn.value.trim() : "",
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
        await refreshAnalyticsFull();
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
        showToast(`Deleted "${book.title}" from catalog.`);
        await refreshAnalyticsFull();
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
        await refreshAnalyticsFull();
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
        <div id="mg-cat-count" class="br-count-text" style="margin:12px 0;"><span class="kiu-skeleton kiu-skeleton-line" style="width:210px; height:14px;"></span></div>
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
            <tbody id="mg-cat-tbody">${renderSkeletonTableRows(7, 6)}</tbody>
          </table>
        </div>
        <nav id="mg-cat-pagination" class="catalog-pagination" aria-label="Catalog pagination"></nav>
      `;

      const resetCatFilters = () => {
        state.catQ = "";
        state.catCategory = "";
        state.catType = "";
        state.catStatus = "";
        state.catPage = 1;
        const qEl = tabBody.querySelector("#mg-cat-q");
        const cEl = tabBody.querySelector("#mg-cat-sel");
        const tEl = tabBody.querySelector("#mg-type-sel");
        const sEl = tabBody.querySelector("#mg-status-sel");
        if (qEl) qEl.value = "";
        if (cEl) cEl.value = "";
        if (tEl) tEl.value = "";
        if (sEl) sEl.value = "";
        loadCatalogRows();
      };

      const loadCatalogRows = async () => {
        const tbodyEl = tabBody.querySelector("#mg-cat-tbody");
        if (tbodyEl) tbodyEl.innerHTML = renderSkeletonTableRows(7, 6);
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

        const hasCatFilters = Boolean(state.catQ || state.catCategory || state.catType || state.catStatus);
        countEl.textContent = `Showing ${books.length} of ${Number(res.total || 0).toLocaleString("en-US")} catalog items (Page ${res.page} of ${res.totalPages})`;
        if (!books.length) {
          tbody.innerHTML = renderTableEmptyState(7, {
            icon: "book",
            title: hasCatFilters ? "No matching resources found" : "Catalog is empty",
            message: hasCatFilters
              ? "Try clearing your search or filter selections to browse all catalog entries."
              : "Click + Add Book / Resource to add physical books or digital materials.",
            showClear: hasCatFilters,
          });
          tbody.querySelector("[data-clear-filters]")?.addEventListener("click", resetCatFilters);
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
                <td>${(b.resourceType || "Book") === "Book" && b.isbn ? `<code>${escapeHtml(b.isbn)}</code>` : `<span style="color:var(--text-muted);">—</span>`}</td>
                <td><span class="status-badge ${b.status === "Available" ? "status-available" : "status-borrowed"}">${escapeHtml(b.status)}</span></td>
                <td style="text-align:right; white-space:nowrap;">
                  <div class="admin-action-cluster">
                    <button type="button" class="admin-row-btn" data-mg-edit="${escapeHtml(b.id)}">Edit</button>
                    <button type="button" class="admin-row-btn is-danger" data-mg-del="${escapeHtml(b.id)}" aria-label="Delete ${escapeHtml(b.title)}" title="Delete Resource">${TRASH_ICON}</button>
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
      tabBody.innerHTML = `<div class="lms-table-wrap br-table-shell"><table class="lms-table"><tbody>${renderSkeletonTableRows(4, 4)}</tbody></table></div>`;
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
                  ? renderTableEmptyState(4, {
                      icon: "bell",
                      title: "No announcements published",
                      message: "Click + Publish Announcement to notify students across campus portals.",
                    })
                  : notifs
                      .map(
                        (n) => `
                        <tr>
                          <td class="kiu-date-cell">${escapeHtml(formatDisplayDate(n.createdAt))}</td>
                          <td><span class="status-badge status-active">${escapeHtml(n.tag || n.type || "Notice")}</span></td>
                          <td>
                            <strong>${escapeHtml(n.title)}</strong>
                            <div style="font-size:0.83rem; color:var(--text-muted); margin-top:3px;">${escapeHtml(n.message)}</div>
                          </td>
                          <td style="text-align:right;">
                            <button type="button" class="admin-row-btn is-danger" data-ann-del="${escapeHtml(n.id)}" aria-label="Delete Announcement" title="Delete Announcement">${TRASH_ICON}</button>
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
        btn.addEventListener("click", () => {
          const nid = btn.getAttribute("data-ann-del");
          const item = notifs.find((x) => x.id === nid);
          openConfirmDeleteModal({
            title: "Delete Announcement?",
            message: `Remove announcement <strong>${escapeHtml(item?.title || nid)}</strong> from Homepage &amp; database?`,
            confirmLabel: "Delete Announcement",
            onConfirm: async () => {
              await store.deleteNotificationAdmin(nid);
              showToast("Announcement deleted from Homepage & database.");
              await refreshAnalyticsFull();
            },
          });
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
            <h3>One-Click Database Reports &amp; Executive Printout</h3>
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
                      <span class="mgmt-activity-time kiu-date-cell">${escapeHtml(formatDisplayDate(ev.timestamp))}</span>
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
    const s = store.getSharedMetrics(analytics.summary || {});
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
              <span>
                Real-time analytics, catalog administration, announcements, and reports for KIU Smart Library.
              </span>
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
            <div class="mgmt-kpi-value" id="mgmt-kpi-val-catalog">${Number(s.totalCatalog || 0).toLocaleString("en-US")}</div>
            <div class="mgmt-kpi-sub">${s.physicalBooks || 0} Physical · ${s.digitalResources || 0} Digital</div>
          </div>

          <button type="button" class="mgmt-kpi-card mgmt-kpi--teal mgmt-kpi-btn" id="mgmt-kpi-approvals">
            <div class="mgmt-kpi-label">Pending Approvals</div>
            <div class="mgmt-kpi-value" id="mgmt-kpi-val-pending">${pendingTotal}</div>
            <div class="mgmt-kpi-sub">${s.pendingOnlineBookings || 0} Online Bookings · ${s.pendingBookRequests || 0} Book Requests →</div>
          </button>

          <div class="mgmt-kpi-card mgmt-kpi--emerald">
            <div class="mgmt-kpi-label">Active Circulation</div>
            <div class="mgmt-kpi-value" id="mgmt-kpi-val-active">${s.activeBorrowings || 0}</div>
            <div class="mgmt-kpi-sub">${s.totalStudents || 0} Registered KIU Students</div>
          </div>

          <div class="mgmt-kpi-card mgmt-kpi--crimson">
            <div class="mgmt-kpi-label">
              Due Alerts &amp; Fines
              <button type="button" class="kpi-info-tip" title="Fine policy: Rs. 50 per day overdue after the due date." aria-label="Fine policy: Rs. 50 per day overdue">ⓘ</button>
            </div>
            <div class="mgmt-kpi-value portal-kpi-value--duo" id="mgmt-kpi-val-overdue">${s.overdueBorrowings || 0} overdue · Rs. ${Number(s.totalOverdueFines || 0).toLocaleString("en-US")}</div>
            <div class="mgmt-kpi-sub">${Number(s.overdueBorrowings || 0) > 0 ? "Overdue circulation follow-up needed" : "All active loans within due window"}</div>
          </div>
        </div>

        <!-- Row 2: Reordered Full-Width Stacked Analytics Cards -->
        <div class="mgmt-analytics-stack">
          <div class="portal-panel-box mgmt-analytics-card">
            <div class="mgmt-analytics-headbar">
              <div>
                <h3>Circulation &amp; Resource Breakdown</h3>
                <p>Interactive inventory breakdown &amp; staff circulation queues</p>
              </div>
              <div class="mgmt-live-status">
                <span class="demo-data-badge">Demo data</span>
              </div>
            </div>

            <div class="mgmt-breakdown-full-grid">
              <div id="mgmt-donut-mount">${renderDonutSectionHtml(s)}</div>

              <div class="mgmt-queue-panel">
                <div class="mgmt-queue-panel-title">Staff Action Queue</div>
                <div class="mgmt-queue-2x2">
                  <button type="button" class="mgmt-queue-tile is-gold" data-mgmt-jump="/borrowing?tab=pending">
                    <span class="mgmt-q-tile-top">
                      <span class="mgmt-q-label">Online Borrow Requests</span>
                      <span class="mgmt-q-arrow">→</span>
                    </span>
                    <strong class="mgmt-q-num" id="mgmt-q-online">${s.pendingOnlineBookings || 0}</strong>
                    <small>Awaiting shelf pickup confirmation</small>
                  </button>

                  <button type="button" class="mgmt-queue-tile is-teal" data-mgmt-jump="/management?view=verifications">
                    <span class="mgmt-q-tile-top">
                      <span class="mgmt-q-label">Pending Student Verifications</span>
                      <span class="mgmt-q-arrow">→</span>
                    </span>
                    <strong class="mgmt-q-num" id="mgmt-q-verify">${s.pendingVerifications || 0}</strong>
                    <small>Unverified student accounts</small>
                  </button>

                  <button type="button" class="mgmt-queue-tile is-navy" data-mgmt-jump="/management?view=requests">
                    <span class="mgmt-q-tile-top">
                      <span class="mgmt-q-label">Pending Book Requests</span>
                      <span class="mgmt-q-arrow">→</span>
                    </span>
                    <strong class="mgmt-q-num" id="mgmt-q-reqs">${s.pendingBookRequests || 0}</strong>
                    <small>Student acquisition submissions</small>
                  </button>

                  <button type="button" class="mgmt-queue-tile is-crimson" data-mgmt-jump="/borrowing?tab=overdue">
                    <span class="mgmt-q-tile-top">
                      <span class="mgmt-q-label">Overdue Alerts</span>
                      <span class="mgmt-q-arrow">→</span>
                    </span>
                    <strong class="mgmt-q-num" id="mgmt-q-overdue">${s.overdueBorrowings || 0}</strong>
                    <small>Rs. ${Number(s.totalOverdueFines || 0).toLocaleString("en-US")} accrued fines</small>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- CARD 2 (SECOND): Catalog Distribution by Academic Category -->
          <div class="portal-panel-box mgmt-analytics-card">
            <div class="mgmt-analytics-headbar mgmt-analytics-headbar--sub">
              <div>
                <h3>Catalog Distribution by Academic Category</h3>
                <p id="mgmt-bar-tooltip">Hover any department bar to inspect available physical, borrowed, and digital splits.</p>
              </div>
              <div class="mgmt-seg-legend-row">
                <span class="mgmt-split-tag is-avail">Available Physical</span>
                <span class="mgmt-split-tag is-borr">Borrowed</span>
                <span class="mgmt-split-tag is-dig">Digital (PDF / DOCX)</span>
              </div>
            </div>
            <div class="mgmt-analytics-inner" id="mgmt-bars-mount">
              ${renderStackedCategoryChart(catBreakdown, s.totalCatalog)}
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

    wireDonutHover(bodyEl);
    wireCategoryTooltips(bodyEl);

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
  startLiveAnalyticsPolling();
}
