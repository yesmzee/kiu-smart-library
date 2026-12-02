import { CATEGORIES, RESOURCE_TYPES, store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";
import { TRASH_ICON, openConfirmDeleteModal } from "../components/AdminSidebar.js";
import { openAddEditResourceModal } from "../components/ResourceModal.js";
import { renderEmptyState, renderSkeletonTableRows, renderSkeletonWorkspace, renderTableEmptyState } from "../components/PortalUI.js";
import { formatDisplayDate } from "../../demo-data.js";
import { animateKpiCountUp, applyStaggeredCardEntrances } from "../utils/motion.js";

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
  { label: "Reading Hall & Study Desks", url: "/assets/notices/ntf-library-hours.jpg" },
  { label: "New Textbook Arrivals", url: "/assets/notices/ntf-new-arrivals.jpg" },
  { label: "Digital Research Access", url: "/assets/notices/ntf-digital-access.jpg" },
  { label: "Academic Notice & Exam Prep", url: "/assets/notices/ntf-exam-alert.jpg" },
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
          const catSharePct = ((total / grandTotal) * 100).toFixed(1).replace(/\.0$/, "");
          const rowFillPct = Math.max(12, Math.round((total / maxCatTotal) * 100));
          const availW = total > 0 ? (avail / total) * 100 : 0;
          const borrowedW = total > 0 ? (borrowed / total) * 100 : 0;
          const digitalW = Math.max(0, 100 - availW - borrowedW);
          const accent = CAT_COLORS[c.category] || "#003C71";

          return `
            <div
              class="mgmt-stacked-row"
              tabindex="0"
              data-cat-name="${escapeHtml(c.category)}"
              data-cat-total="${total}"
              data-cat-avail="${avail}"
              data-cat-borrowed="${borrowed}"
              data-cat-digital="${digital}"
              data-cat-pct="${catSharePct}"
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
                  <span class="mgmt-seg mgmt-seg--avail" style="width:${availW.toFixed(1)}%;"></span>
                  <span class="mgmt-seg mgmt-seg--borrowed" style="width:${borrowedW.toFixed(1)}%;"></span>
                  <span class="mgmt-seg mgmt-seg--digital" style="width:${digitalW.toFixed(1)}%;"></span>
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

  const availPct = ((avail / total) * 100).toFixed(1).replace(/\.0$/, "");
  const borrowedPct = ((borrowed / total) * 100).toFixed(1).replace(/\.0$/, "");
  const digitalPct = Math.max(0, 100 - Number(availPct) - Number(borrowedPct)).toFixed(1).replace(/\.0$/, "");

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
          data-slice-label="Available Physical"
          data-slice-short="Available"
          data-slice-pct="${availPct}"
          data-slice-color="#0E7490"
          stroke-dasharray="${seg1.toFixed(2)} ${(circ - seg1).toFixed(2)}"
          stroke-dashoffset="0" transform="rotate(-90 65 65)"
        />
        <circle
          cx="65" cy="65" r="${r}" fill="none" stroke="#C59B27" stroke-width="16"
          class="mgmt-donut-slice"
          tabindex="0"
          data-slice-val="${borrowed}"
          data-slice-label="Currently Borrowed"
          data-slice-short="Borrowed"
          data-slice-pct="${borrowedPct}"
          data-slice-color="#C59B27"
          stroke-dasharray="${seg2.toFixed(2)} ${(circ - seg2).toFixed(2)}"
          stroke-dashoffset="${(-seg1).toFixed(2)}" transform="rotate(-90 65 65)"
        />
        <circle
          cx="65" cy="65" r="${r}" fill="none" stroke="#1D4ED8" stroke-width="16"
          class="mgmt-donut-slice"
          tabindex="0"
          data-slice-val="${digital}"
          data-slice-label="Digital Downloads"
          data-slice-short="Digital"
          data-slice-pct="${digitalPct}"
          data-slice-color="#1D4ED8"
          stroke-dasharray="${seg3.toFixed(2)} ${(circ - seg3).toFixed(2)}"
          stroke-dashoffset="${(-(seg1 + seg2)).toFixed(2)}" transform="rotate(-90 65 65)"
        />
        <text x="65" y="61" text-anchor="middle" class="mgmt-donut-total" id="mgmt-donut-center-val" data-default-val="${summary.totalCatalog || 0}">${summary.totalCatalog || 0}</text>
        <text x="65" y="77" text-anchor="middle" class="mgmt-donut-caption" id="mgmt-donut-center-lbl" data-default-lbl="Total Items">Total Items</text>
      </svg>

      <div class="mgmt-legend-cards">
        <div class="mgmt-legend-card" tabindex="0" data-slice-hover="${avail}|Available|Available Physical|${availPct}|#0E7490">
          <span class="mgmt-legend-dot" style="background:#0E7490;"></span>
          <div>
            <span>Available Physical</span>
            <small>${availPct}% of collection</small>
          </div>
          <strong>${avail}</strong>
        </div>
        <div class="mgmt-legend-card" tabindex="0" data-slice-hover="${borrowed}|Borrowed|Currently Borrowed|${borrowedPct}|#C59B27">
          <span class="mgmt-legend-dot" style="background:#C59B27;"></span>
          <div>
            <span>Currently Borrowed</span>
            <small>${borrowedPct}% checked out</small>
          </div>
          <strong>${borrowed}</strong>
        </div>
        <div class="mgmt-legend-card" tabindex="0" data-slice-hover="${digital}|Digital|Digital Downloads|${digitalPct}|#1D4ED8">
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
    catSort: "recent",
    catPage: 1,
  };

  let analytics;
  let livePollTimer = null;
  let initialMotionDone = false;

  try {
    analytics = await store.getManagementAnalytics();
  } catch (err) {
    bodyEl.innerHTML = `<div class="portal-panel-box"><div class="alert alert-error">${escapeHtml(err.message || "Could not load analytics.")}</div></div>`;
    return;
  }
  if (!document.body.contains(bodyEl)) return;

  function ensureChartTooltip() {
    let tip = document.getElementById("mgmt-chart-floating-tip");
    if (!tip) {
      tip = document.createElement("div");
      tip.id = "mgmt-chart-floating-tip";
      tip.className = "mgmt-floating-tooltip";
      tip.setAttribute("role", "tooltip");
      tip.hidden = true;
      document.body.appendChild(tip);
    }
    return tip;
  }

  function hideChartTooltip() {
    const tip = document.getElementById("mgmt-chart-floating-tip");
    if (tip) tip.hidden = true;
  }

  function positionChartTooltip(tip, clientX, clientY) {
    const pad = 12;
    const w = tip.offsetWidth || 210;
    const h = tip.offsetHeight || 76;
    const left = Math.max(pad, Math.min(window.innerWidth - w - pad, clientX + 14));
    const fitsBelow = clientY + 14 + h <= window.innerHeight - pad;
    const top = fitsBelow
      ? clientY + 14
      : Math.max(pad, clientY - h - 12);
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  }

  function showChartTooltipHtml(html, evtOrEl) {
    if (!document.body.contains(bodyEl)) {
      hideChartTooltip();
      return;
    }
    const tip = ensureChartTooltip();
    tip.innerHTML = html;
    tip.hidden = false;
    if (evtOrEl && typeof evtOrEl.clientX === "number" && (evtOrEl.clientX !== 0 || evtOrEl.clientY !== 0)) {
      positionChartTooltip(tip, evtOrEl.clientX, evtOrEl.clientY);
    } else if (evtOrEl && typeof evtOrEl.getBoundingClientRect === "function") {
      const rect = evtOrEl.getBoundingClientRect();
      positionChartTooltip(tip, rect.left + rect.width * 0.5, rect.top + rect.height * 0.5);
    }
  }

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

    const renderSliceTip = (label, val, pct, color) => `
      <div class="mgmt-tip-head">
        <span class="mgmt-tip-dot" style="background:${escapeHtml(color)};"></span>
        <strong>${escapeHtml(label)}</strong>
      </div>
      <div class="mgmt-tip-row">
        <span>Count</span>
        <strong>${Number(val || 0).toLocaleString("en-US")} items</strong>
      </div>
      <div class="mgmt-tip-row">
        <span>Share</span>
        <strong>${escapeHtml(String(pct))}%</strong>
      </div>
    `;

    containerEl.querySelectorAll(".mgmt-donut-slice").forEach((slice) => {
      const val = slice.getAttribute("data-slice-val") || defVal;
      const shortLbl = slice.getAttribute("data-slice-short") || defLbl;
      const fullLbl = slice.getAttribute("data-slice-label") || shortLbl;
      const pct = slice.getAttribute("data-slice-pct") || "0";
      const color = slice.getAttribute("data-slice-color") || "#0E7490";

      const onEnter = (e) => {
        setReadout(val, `${shortLbl} · ${pct}%`);
        showChartTooltipHtml(renderSliceTip(fullLbl, val, pct, color), e);
      };
      slice.addEventListener("mouseenter", onEnter);
      slice.addEventListener("mousemove", (e) => showChartTooltipHtml(renderSliceTip(fullLbl, val, pct, color), e));
      slice.addEventListener("focus", () => {
        setReadout(val, `${shortLbl} · ${pct}%`);
        showChartTooltipHtml(renderSliceTip(fullLbl, val, pct, color), slice);
      });
      slice.addEventListener("mouseleave", () => {
        setReadout(defVal, defLbl);
        hideChartTooltip();
      });
      slice.addEventListener("blur", () => {
        setReadout(defVal, defLbl);
        hideChartTooltip();
      });
    });

    containerEl.querySelectorAll("[data-slice-hover]").forEach((card) => {
      const [val, shortLbl, fullLbl, pct, color] = (card.getAttribute("data-slice-hover") || "").split("|");
      card.addEventListener("mouseenter", (e) => {
        setReadout(val || defVal, `${shortLbl || defLbl} · ${pct || 0}%`);
        showChartTooltipHtml(renderSliceTip(fullLbl || shortLbl, val, pct || 0, color || "#0E7490"), e);
      });
      card.addEventListener("mousemove", (e) => {
        showChartTooltipHtml(renderSliceTip(fullLbl || shortLbl, val, pct || 0, color || "#0E7490"), e);
      });
      card.addEventListener("focus", () => {
        setReadout(val || defVal, `${shortLbl || defLbl} · ${pct || 0}%`);
        showChartTooltipHtml(renderSliceTip(fullLbl || shortLbl, val, pct || 0, color || "#0E7490"), card);
      });
      card.addEventListener("mouseleave", () => {
        setReadout(defVal, defLbl);
        hideChartTooltip();
      });
      card.addEventListener("blur", () => {
        setReadout(defVal, defLbl);
        hideChartTooltip();
      });
    });
  }

  function wireCategoryTooltips(containerEl) {
    const tooltipEl = containerEl.querySelector("#mgmt-bar-tooltip");
    const renderBarTip = (bar) => {
      const cat = bar.getAttribute("data-cat-name") || "";
      const total = Number(bar.getAttribute("data-cat-total") || 0);
      const avail = Number(bar.getAttribute("data-cat-avail") || 0);
      const borrowed = Number(bar.getAttribute("data-cat-borrowed") || 0);
      const digital = Number(bar.getAttribute("data-cat-digital") || 0);
      const pct = bar.getAttribute("data-cat-pct") || "0";
      const accent = CAT_COLORS[cat] || "#003C71";
      return `
        <div class="mgmt-tip-head">
          <span class="mgmt-tip-dot" style="background:${escapeHtml(accent)};"></span>
          <strong>${escapeHtml(cat)}</strong>
          <span class="mgmt-tip-pct">${escapeHtml(pct)}%</span>
        </div>
        <div class="mgmt-tip-row"><span>Total Items</span><strong>${total.toLocaleString("en-US")}</strong></div>
        <div class="mgmt-tip-row"><span>Physical Available</span><strong>${avail.toLocaleString("en-US")}</strong></div>
        <div class="mgmt-tip-row"><span>Borrowed</span><strong>${borrowed.toLocaleString("en-US")}</strong></div>
        <div class="mgmt-tip-row"><span>Digital</span><strong>${digital.toLocaleString("en-US")}</strong></div>
      `;
    };
    containerEl.querySelectorAll("[data-cat-tooltip]").forEach((bar) => {
      const showTip = (e) => {
        if (tooltipEl) tooltipEl.textContent = bar.getAttribute("data-cat-tooltip") || "";
        showChartTooltipHtml(renderBarTip(bar), e);
      };
      bar.addEventListener("mouseenter", showTip);
      bar.addEventListener("mousemove", showTip);
      bar.addEventListener("focus", () => {
        if (tooltipEl) tooltipEl.textContent = bar.getAttribute("data-cat-tooltip") || "";
        showChartTooltipHtml(renderBarTip(bar), bar);
      });
      bar.addEventListener("mouseleave", hideChartTooltip);
      bar.addEventListener("blur", hideChartTooltip);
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
    const hasOverdue = Number(s.overdueBorrowings || 0) > 0 || Number(s.totalOverdueFines || 0) > 0;

    setKpi("#mgmt-kpi-val-catalog", Number(s.totalCatalog || 0).toLocaleString("en-US"), s.totalCatalog !== prevSummary.totalCatalog);
    setKpi("#mgmt-kpi-val-pending", String(pendingTotal), pendingTotal !== prevPendingTotal);
    setKpi("#mgmt-kpi-val-active", String(s.activeBorrowings || 0), s.activeBorrowings !== prevSummary.activeBorrowings);
    setKpi(
      "#mgmt-kpi-val-overdue",
      `${s.overdueBorrowings || 0} overdue · Rs. ${Number(s.totalOverdueFines || 0).toLocaleString("en-US")}`,
      s.overdueBorrowings !== prevSummary.overdueBorrowings || s.totalOverdueFines !== prevSummary.totalOverdueFines
    );

    bodyEl.querySelector("#mgmt-kpi-catalog-card")?.classList.toggle("is-kpi-quiet", Number(s.totalCatalog || 0) === 0);
    bodyEl.querySelector("#mgmt-kpi-approvals")?.classList.toggle("is-kpi-quiet", pendingTotal === 0);
    bodyEl.querySelector("#mgmt-kpi-active-card")?.classList.toggle("is-kpi-quiet", Number(s.activeBorrowings || 0) === 0);
    const overdueCard = bodyEl.querySelector("#mgmt-kpi-overdue-card");
    if (overdueCard) {
      overdueCard.classList.toggle("mgmt-kpi--crimson", hasOverdue);
      overdueCard.classList.toggle("mgmt-kpi--slate", !hasOverdue);
      overdueCard.classList.toggle("is-kpi-quiet", !hasOverdue);
    }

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
    const qUnread = bodyEl.querySelector("#mgmt-q-unread");
    if (qOnline) qOnline.textContent = String(s.pendingOnlineBookings || 0);
    if (qVerify) qVerify.textContent = String(s.pendingVerifications || 0);
    if (qReqs) qReqs.textContent = String(s.pendingBookRequests || 0);
    if (qOverdue) qOverdue.textContent = String(s.overdueBorrowings || 0);
    if (qUnread) qUnread.textContent = String(s.unreadMessages || 0);
    const totalNeeds =
      Number(s.pendingOnlineBookings || 0) +
      Number(s.pendingVerifications || 0) +
      Number(s.pendingBookRequests || 0) +
      Number(s.overdueBorrowings || 0);
    const needsBadge = bodyEl.querySelector("#mgmt-needs-total-badge");
    if (needsBadge) {
      needsBadge.textContent = totalNeeds > 0 ? `${totalNeeds} pending` : "All caught up";
      needsBadge.classList.toggle("is-active", totalNeeds > 0);
    }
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
        hideChartTooltip();
        return;
      }
      if (document.hidden) return;
      try {
        const fresh = await store.getManagementAnalytics();
        if (document.body.contains(bodyEl)) {
          updateAnalyticsPanelsInPlace(fresh);
        }
      } catch {
      }
    }, 15000);
  }

  function openResourceModal(existingBook = null) {
    openAddEditResourceModal({
      existingBook,
      kicker: "KIU Catalog Administration",
      onSaved: () => refreshAnalyticsFull(),
    });
  }

  const catalogState = {
    catQ: "",
    catCategory: "",
    catType: "",
    catStatus: "",
    catSort: "recent",
    catPage: 1,
  };

  async function renderWorkspaceTabBody(tabBody) {
    if (!tabBody) return;
    if (state.activeTab === "catalog") {
      await renderCatalogManagerPanel(tabBody, {
        kicker: "KIU Catalog Administration",
        initialState: catalogState,
        onMutate: () => refreshAnalyticsFull(),
      });
    } else if (state.activeTab === "announcements") {
      await renderAnnouncementsPanel(tabBody, {
        onMutate: () => refreshAnalyticsFull(),
      });
    } else if (state.activeTab === "reports") {
      await renderReportsPanel(tabBody, analytics.summary || {});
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
    const hasOverdue = Number(s.overdueBorrowings || 0) > 0 || Number(s.totalOverdueFines || 0) > 0;
    const totalNeeds =
      Number(s.pendingOnlineBookings || 0) +
      Number(s.pendingVerifications || 0) +
      Number(s.pendingBookRequests || 0) +
      Number(s.overdueBorrowings || 0);

    bodyEl.innerHTML = `
      <div class="mgmt-executive-shell">
        <section class="mgmt-hero-banner mgmt-hero-banner--calm">
          <div>
            <span class="section-kicker catalog-hero-kicker">KIU SMART LIBRARY · EXECUTIVE COMMAND</span>
            <h2 class="mgmt-hero-title">Library Management Dashboard</h2>
            <p class="mgmt-hero-sub">
              <span>
                Real-time circulation queues, catalog administration, announcements, and reports.
              </span>
            </p>
          </div>
          <div class="mgmt-hero-actions">
            <button type="button" class="btn btn-gold-gloss btn-sm" id="mgmt-hero-add-book">+ Add Resource</button>
            <button type="button" class="btn br-frost-btn btn-sm" id="mgmt-hero-add-notif">+ Post Announcement</button>
            <button type="button" class="btn btn-outline btn-sm mgmt-hero-export-btn" id="mgmt-hero-export-btn">↓ Export Reports</button>
          </div>
        </section>

        <div class="mgmt-kpi-grid mgmt-kpi-grid--calm">
          <div class="mgmt-kpi-card mgmt-kpi--navy ${Number(s.totalCatalog || 0) === 0 ? "is-kpi-quiet" : ""}" id="mgmt-kpi-catalog-card">
            <div class="mgmt-kpi-label">Catalog Inventory</div>
            <div class="mgmt-kpi-value" id="mgmt-kpi-val-catalog">${Number(s.totalCatalog || 0).toLocaleString("en-US")}</div>
            <div class="mgmt-kpi-sub">${s.physicalBooks || 0} Physical · ${s.digitalResources || 0} Digital</div>
          </div>

          <button type="button" class="mgmt-kpi-card mgmt-kpi--slate mgmt-kpi-btn ${pendingTotal === 0 ? "is-kpi-quiet" : ""}" id="mgmt-kpi-approvals">
            <div class="mgmt-kpi-label">Pending Approvals</div>
            <div class="mgmt-kpi-value" id="mgmt-kpi-val-pending">${pendingTotal}</div>
            <div class="mgmt-kpi-sub">${s.pendingOnlineBookings || 0} Online · ${s.pendingBookRequests || 0} Requests →</div>
          </button>

          <div class="mgmt-kpi-card mgmt-kpi--navy ${Number(s.totalStudents || 0) === 0 ? "is-kpi-quiet" : ""}" id="mgmt-kpi-active-card">
            <div class="mgmt-kpi-label">Total Registered Students</div>
            <div class="mgmt-kpi-value" id="mgmt-kpi-val-active">${Number(s.totalStudents || 0).toLocaleString("en-US")}</div>
            <div class="mgmt-kpi-sub">${s.activeBorrowings || 0} active borrowings</div>
          </div>

          <div class="mgmt-kpi-card ${hasOverdue ? "mgmt-kpi--crimson" : "mgmt-kpi--slate is-kpi-quiet"}" id="mgmt-kpi-overdue-card">
            <div class="mgmt-kpi-label">
              Due Alerts &amp; Fines
              <button type="button" class="kpi-info-tip" title="Fine policy: Rs. 50 per day overdue after the due date." aria-label="Fine policy: Rs. 50 per day overdue">ⓘ</button>
            </div>
            <div class="mgmt-kpi-value portal-kpi-value--duo" id="mgmt-kpi-val-overdue">${s.overdueBorrowings || 0} overdue · Rs. ${Number(s.totalOverdueFines || 0).toLocaleString("en-US")}</div>
            <div class="mgmt-kpi-sub">${Number(s.overdueBorrowings || 0) > 0 ? "Overdue circulation follow-up needed" : "All active borrowings within due window"}</div>
          </div>
        </div>

        <section class="portal-panel-box needs-action-strip" aria-label="Needs Action Today">
          <div class="needs-action-head">
            <div class="needs-action-title-row">
              <h3>Needs Action Today</h3>
              <span class="needs-action-badge ${totalNeeds > 0 ? "is-active" : ""}" id="mgmt-needs-total-badge">${totalNeeds > 0 ? `${totalNeeds} pending` : "All caught up"}</span>
            </div>
            <span class="needs-action-sub">Prioritized operational queues requiring review or confirmation</span>
          </div>
          <div class="needs-action-grid">
            <button type="button" class="mgmt-queue-tile is-gold" data-mgmt-jump="/borrowing?tab=pending">
              <span class="mgmt-q-tile-top">
                <span class="mgmt-q-label">Online Borrows</span>
                <span class="mgmt-q-arrow">→</span>
              </span>
              <strong class="mgmt-q-num" id="mgmt-q-online">${s.pendingOnlineBookings || 0}</strong>
              <small>Awaiting pickup confirmation</small>
            </button>

            <button type="button" class="mgmt-queue-tile is-teal" data-mgmt-jump="/management?view=verifications">
              <span class="mgmt-q-tile-top">
                <span class="mgmt-q-label">Student Verifications</span>
                <span class="mgmt-q-arrow">→</span>
              </span>
              <strong class="mgmt-q-num" id="mgmt-q-verify">${s.pendingVerifications || 0}</strong>
              <small>Pending account approvals</small>
            </button>

            <button type="button" class="mgmt-queue-tile is-navy" data-mgmt-jump="/management?view=requests">
              <span class="mgmt-q-tile-top">
                <span class="mgmt-q-label">Missing Book Requests</span>
                <span class="mgmt-q-arrow">→</span>
              </span>
              <strong class="mgmt-q-num" id="mgmt-q-reqs">${s.pendingBookRequests || 0}</strong>
              <small>Student acquisitions queue</small>
            </button>

            <button type="button" class="mgmt-queue-tile is-crimson" data-mgmt-jump="/borrowing?tab=overdue">
              <span class="mgmt-q-tile-top">
                <span class="mgmt-q-label">Overdue Alerts</span>
                <span class="mgmt-q-arrow">→</span>
              </span>
              <strong class="mgmt-q-num" id="mgmt-q-overdue">${s.overdueBorrowings || 0}</strong>
              <small>Rs. ${Number(s.totalOverdueFines || 0).toLocaleString("en-US")} accrued fines</small>
            </button>

            <button type="button" class="mgmt-queue-tile is-slate" data-mgmt-jump="/management?view=messages">
              <span class="mgmt-q-tile-top">
                <span class="mgmt-q-label">Unread Notices</span>
                <span class="mgmt-q-arrow">→</span>
              </span>
              <strong class="mgmt-q-num" id="mgmt-q-unread">${s.unreadMessages || 0}</strong>
              <small>Messages &amp; inquiries</small>
            </button>

            <button type="button" class="mgmt-queue-tile is-crimson" data-mgmt-jump="/management?view=suspensions">
              <span class="mgmt-q-tile-top">
                <span class="mgmt-q-label">Suspensions &amp; Appeals</span>
                <span class="mgmt-q-arrow">→</span>
              </span>
              <strong class="mgmt-q-num" id="mgmt-q-suspensions">${Number(s.suspensionsAttentionCount || 0)}</strong>
              <small>Appeals, violations &amp; &gt;5d holds</small>
            </button>
          </div>
        </section>

        <div class="mgmt-analytics-stack mgmt-analytics-stack--calm">
          <div class="portal-panel-box mgmt-analytics-card">
            <div class="mgmt-analytics-headbar">
              <div>
                <h3>Circulation &amp; Resource Breakdown</h3>
                <p>Interactive inventory breakdown across physical and digital holdings</p>
              </div>
              <div class="mgmt-live-status">
                <span class="demo-data-badge">Demo data</span>
              </div>
            </div>

            <div class="mgmt-breakdown-single">
              <div id="mgmt-donut-mount">${renderDonutSectionHtml(s)}</div>
            </div>
          </div>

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
  const targetAnnBtn = bodyEl.querySelector("#mgmt-hero-add-notif");
  targetAnnBtn?.addEventListener("click", () =>
    openPublishAnnouncementModal({
      onPublished: async () => {
        state.activeTab = "announcements";
        await refreshAnalyticsFull();
      },
    })
  );
    bodyEl.querySelector("#mgmt-hero-export-btn")?.addEventListener("click", async () => {
      state.activeTab = "reports";
      renderFullDashboard();
      bodyEl.querySelector("#mgmt-workspace-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    bodyEl.querySelector("#mgmt-kpi-approvals")?.addEventListener("click", () => {
      navigate(Number(s.pendingOnlineBookings || 0) > 0 ? "/borrowing?tab=pending" : "/management?view=requests");
    });

    bodyEl.querySelectorAll("[data-mgmt-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        hideChartTooltip();
        navigate(btn.getAttribute("data-mgmt-jump"));
      });
      btn.addEventListener("keydown", (e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          hideChartTooltip();
          navigate(btn.getAttribute("data-mgmt-jump"));
        }
      });
    });

    wireDonutHover(bodyEl);
    wireCategoryTooltips(bodyEl);

    if (!initialMotionDone) {
      initialMotionDone = true;
      applyStaggeredCardEntrances(bodyEl);
      animateKpiCountUp(bodyEl, ".mgmt-kpi-value");
    } else {
      bodyEl.querySelectorAll(".mgmt-kpi-value").forEach((el) => el.setAttribute("data-kpi-counted", "1"));
    }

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

export function openPublishAnnouncementModal({ onPublished = null } = {}) {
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
      await onPublished?.();
    } catch (err) {
      errEl.textContent = err.message || "Could not publish announcement.";
      errEl.hidden = false;
      publishBtn.disabled = false;
      publishBtn.textContent = "Publish to Homepage";
    }
  });
}

export async function renderCatalogManagerPanel(
  containerEl,
  {
    onMutate = null,
    kicker = "KIU Catalog Administration",
    showHeader = false,
    headerTitle = "Catalog Inventory Manager",
    headerSub = "Add physical textbooks or digital resources (PDF/DOCX), fulfill student requests, and maintain classifications.",
    initialState = null,
  } = {}
) {
  if (!containerEl) return;
  const catState = initialState || {
    catQ: "",
    catCategory: "",
    catType: "",
    catStatus: "",
    catSort: "recent",
    catPage: 1,
  };

  containerEl.innerHTML = `
    ${
      showHeader
        ? `<div class="portal-panel-head">
            <div>
              <h3>${escapeHtml(headerTitle)}</h3>
              <p>${escapeHtml(headerSub)}</p>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="mg-cat-add-head-btn">+ Add Resource</button>
          </div>`
        : ""
    }
    <div class="mgmt-cat-filters">
      <input type="search" id="mg-cat-q" class="form-input" value="${escapeHtml(catState.catQ)}" placeholder="Search title, author, or ISBN..." />
      <select id="mg-cat-sel" class="form-select">
        <option value="">All Categories</option>
        ${CATEGORIES.map((c) => `<option value="${escapeHtml(c)}" ${catState.catCategory === c ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
      </select>
      <select id="mg-type-sel" class="form-select">
        <option value="">All Types</option>
        ${RESOURCE_TYPES.map((t) => `<option value="${escapeHtml(t)}" ${catState.catType === t ? "selected" : ""}>${escapeHtml(t)}</option>`).join("")}
      </select>
      <select id="mg-status-sel" class="form-select" aria-label="Filter by Status">
        <option value="">All Statuses</option>
        <option value="Available" ${catState.catStatus === "Available" ? "selected" : ""}>Available</option>
        <option value="Borrowed" ${catState.catStatus === "Borrowed" ? "selected" : ""}>Borrowed</option>
        <option value="Digital" ${catState.catStatus === "Digital" ? "selected" : ""}>Digital</option>
      </select>
      <select id="mg-sort-sel" class="form-select" aria-label="Sort Catalog">
        <option value="recent" ${catState.catSort === "recent" ? "selected" : ""}>Newest</option>
        <option value="title_asc" ${catState.catSort === "title_asc" ? "selected" : ""}>Title A–Z</option>
        <option value="title_desc" ${catState.catSort === "title_desc" ? "selected" : ""}>Title Z–A</option>
        <option value="category" ${catState.catSort === "category" ? "selected" : ""}>Category</option>
        <option value="status" ${catState.catSort === "status" ? "selected" : ""}>Status</option>
      </select>
      <div class="mgmt-cat-actions-end">
        <button type="button" class="btn btn-outline btn-sm" id="mg-cat-clear-btn">Clear filters</button>
        ${showHeader ? "" : `<button type="button" class="btn btn-primary btn-sm" id="mg-cat-add-btn">+ Add Resource</button>`}
      </div>
    </div>
    <div id="mg-cat-count" class="br-count-text" style="margin:10px 0;"><span class="kiu-skeleton kiu-skeleton-line" style="width:210px; height:14px;"></span></div>
    <div class="lms-table-wrap br-table-shell">
      <table class="lms-table mgmt-catalog-table-compact">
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
    catState.catQ = "";
    catState.catCategory = "";
    catState.catType = "";
    catState.catStatus = "";
    catState.catSort = "recent";
    catState.catPage = 1;
    const qEl = containerEl.querySelector("#mg-cat-q");
    const cEl = containerEl.querySelector("#mg-cat-sel");
    const tEl = containerEl.querySelector("#mg-type-sel");
    const sEl = containerEl.querySelector("#mg-status-sel");
    const sortEl = containerEl.querySelector("#mg-sort-sel");
    if (qEl) qEl.value = "";
    if (cEl) cEl.value = "";
    if (tEl) tEl.value = "";
    if (sEl) sEl.value = "";
    if (sortEl) sortEl.value = "recent";
    loadCatalogRows();
  };

  const openModalFor = (book = null) => {
    openAddEditResourceModal({
      existingBook: book,
      kicker,
      onSaved: async () => {
        await loadCatalogRows();
        await onMutate?.();
      },
    });
  };

  const loadCatalogRows = async () => {
    const tbodyEl = containerEl.querySelector("#mg-cat-tbody");
    if (tbodyEl) tbodyEl.innerHTML = renderSkeletonTableRows(7, 6);
    const res = await store.listBooksPaginated({
      q: catState.catQ,
      category: catState.catCategory,
      type: catState.catType,
      status: catState.catStatus,
      sort: catState.catSort,
      page: catState.catPage,
      limit: 10,
    });
    const books = res.books || [];
    const tbody = containerEl.querySelector("#mg-cat-tbody");
    const countEl = containerEl.querySelector("#mg-cat-count");
    const pagEl = containerEl.querySelector("#mg-cat-pagination");
    if (!tbody || !document.body.contains(containerEl)) return;

    const hasCatFilters = Boolean(
      catState.catQ || catState.catCategory || catState.catType || catState.catStatus || catState.catSort !== "recent"
    );
    countEl.textContent = `Showing ${books.length} of ${Number(res.total || 0).toLocaleString("en-US")} catalog items (Page ${res.page} of ${res.totalPages})`;
    if (!books.length) {
      tbody.innerHTML = renderTableEmptyState(7, {
        icon: "book",
        title: hasCatFilters ? "No matching resources found" : "Catalog is empty",
        message: hasCatFilters
          ? "Try clearing your search or filter selections to browse all catalog entries."
          : "Click + Add Resource to add physical books or digital materials.",
        showClear: hasCatFilters,
      });
      tbody.querySelector("[data-clear-filters]")?.addEventListener("click", resetCatFilters);
    } else {
      tbody.innerHTML = books
        .map((b) => {
          const isBook = (b.resourceType || "Book") === "Book";
          const statusBadge = isBook
            ? `<span class="status-badge ${b.status === "Available" ? "status-available" : "status-borrowed"}">${escapeHtml(b.status)}</span>`
            : `<span class="status-badge status-active">Digital</span>`;
          return `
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
            <td class="mgmt-isbn-cell">${isBook && b.isbn ? `<code class="mgmt-isbn-code">${escapeHtml(b.isbn)}</code>` : `<span style="color:var(--text-muted);">—</span>`}</td>
            <td>${statusBadge}</td>
            <td style="text-align:right; white-space:nowrap;">
              <div class="admin-action-cluster">
                <button type="button" class="admin-row-btn" data-mg-edit="${escapeHtml(b.id)}">Edit</button>
                <button type="button" class="admin-row-btn is-danger" data-mg-del="${escapeHtml(b.id)}" aria-label="Delete ${escapeHtml(b.title)}" title="Delete Resource">${TRASH_ICON}</button>
              </div>
            </td>
          </tr>
        `;
        })
        .join("");

      const bMap = new Map(books.map((b) => [b.id, b]));
      tbody.querySelectorAll("[data-mg-edit]").forEach((btn) => {
        btn.addEventListener("click", () => openModalFor(bMap.get(btn.getAttribute("data-mg-edit"))));
      });
      tbody.querySelectorAll("[data-mg-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const book = bMap.get(btn.getAttribute("data-mg-del"));
          if (!book) return;
          openConfirmDeleteModal({
            title: "Delete Catalog Resource?",
            message: `Remove <strong>${escapeHtml(book.title)}</strong> (<code>${escapeHtml(book.id)}</code>) from catalog?`,
            confirmLabel: "Delete Resource",
            onConfirm: async () => {
              await store.deleteBookAdmin(book.id);
              showToast(`Deleted "${book.title}" from catalog.`);
              await loadCatalogRows();
              await onMutate?.();
            },
          });
        });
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
            catState.catPage = Number(pbtn.getAttribute("data-mg-page")) || 1;
            loadCatalogRows();
          });
        });
      }
    }
  };

  let deb = null;
  containerEl.querySelector("#mg-cat-q")?.addEventListener("input", (e) => {
    catState.catQ = e.target.value;
    catState.catPage = 1;
    clearTimeout(deb);
    deb = setTimeout(loadCatalogRows, 180);
  });
  containerEl.querySelector("#mg-cat-sel")?.addEventListener("change", (e) => {
    catState.catCategory = e.target.value;
    catState.catPage = 1;
    loadCatalogRows();
  });
  containerEl.querySelector("#mg-type-sel")?.addEventListener("change", (e) => {
    catState.catType = e.target.value;
    catState.catPage = 1;
    loadCatalogRows();
  });
  containerEl.querySelector("#mg-status-sel")?.addEventListener("change", (e) => {
    catState.catStatus = e.target.value;
    catState.catPage = 1;
    loadCatalogRows();
  });
  containerEl.querySelector("#mg-sort-sel")?.addEventListener("change", (e) => {
    catState.catSort = e.target.value || "recent";
    catState.catPage = 1;
    loadCatalogRows();
  });
  containerEl.querySelector("#mg-cat-clear-btn")?.addEventListener("click", resetCatFilters);
  containerEl.querySelector("#mg-cat-add-btn")?.addEventListener("click", () => openModalFor(null));
  containerEl.querySelector("#mg-cat-add-head-btn")?.addEventListener("click", () => openModalFor(null));
  await loadCatalogRows();
  return { openModalFor, reload: loadCatalogRows };
}

export async function renderAnnouncementsPanel(containerEl, { onMutate = null } = {}) {
  if (!containerEl) return;
  containerEl.innerHTML = `<div class="lms-table-wrap br-table-shell"><table class="lms-table"><tbody>${renderSkeletonTableRows(4, 4)}</tbody></table></div>`;
  const notifs = await store.listNotifications();
  if (!document.body.contains(containerEl)) return;

  containerEl.innerHTML = `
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

  containerEl.querySelector("#mg-pub-ann-btn")?.addEventListener("click", () =>
    openPublishAnnouncementModal({
      onPublished: async () => {
        await renderAnnouncementsPanel(containerEl, { onMutate });
        await onMutate?.();
      },
    })
  );
  containerEl.querySelectorAll("[data-ann-del]").forEach((btn) => {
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
          await renderAnnouncementsPanel(containerEl, { onMutate });
          await onMutate?.();
        },
      });
    });
  });
}

export async function renderReportsPanel(containerEl, summary = {}) {
  if (!containerEl) return;
  const s = store.getSharedMetrics(summary);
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
      desc: "Official KIU directory export with 2025-KIU-BS0000 IDs, academic programs, semesters, and borrowing counts.",
    },
  ];

  containerEl.innerHTML = `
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

  containerEl.querySelector("#mg-print-btn")?.addEventListener("click", () => window.print());
  containerEl.querySelectorAll("[data-csv-export]").forEach((btn) => {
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
}

export async function renderAdminCatalogView(mount, bodyEl, shell) {
  bodyEl.innerHTML = `<div class="portal-panel-box" id="adm-cat-panel-mount"></div>`;
  const panelMount = bodyEl.querySelector("#adm-cat-panel-mount");
  const ctrl = await renderCatalogManagerPanel(panelMount, {
    showHeader: true,
    kicker: "KIU Catalog Administration",
    onMutate: () => shell?.refreshCounts?.(),
  });
  mount.querySelector("#adm-cat-add-top")?.addEventListener("click", () => ctrl?.openModalFor(null));
}

export async function renderAdminReportsView(bodyEl, shell, navigate) {
  bodyEl.innerHTML = renderSkeletonWorkspace();
  try {
    const [analytics, studentsRes, violationsRes, appealsRes] = await Promise.all([
      store.getManagementAnalytics(),
      store.listStudentsAdmin({ page: 1, limit: 100 }),
      store.listViolationReportsAdmin(),
      store.listAppealsAdmin(),
    ]);
    if (!document.body.contains(bodyEl)) return;
    const allStudents = studentsRes.students || [];
    const overdueHoldCandidates = allStudents.filter(
      (stu) => Number(stu.maxOverdueDays || 0) > 5 && stu.suspension_status !== "Suspended"
    );
    const suspendedStudents = allStudents.filter(
      (stu) => stu.suspension_status === "Suspended" || stu.status === "Inactive"
    );
    const violationReports = violationsRes.reports || [];
    const appeals = appealsRes.appeals || [];

    const openSuspendModal = ({ studentId, studentName, studentCode, defaultType = "violation", defaultReason = "", reportId = "" }) => {
      const modalMount = document.getElementById("modal-mount");
      if (!modalMount) return;
      modalMount.innerHTML = `
        <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="adm-rep-susp-title">
          <div class="modal-dialog br-modal-dialog" style="max-width:520px;">
            <div class="br-modal-gold-strip" aria-hidden="true"></div>
            <div class="br-modal-navy-head">
              <div>
                <span class="br-modal-kicker">Admin Portal Control</span>
                <h2 id="adm-rep-susp-title">Suspend Student Portal</h2>
              </div>
              <button type="button" class="modal-close modal-close--light" id="modal-close-btn">×</button>
            </div>
            <form id="adm-rep-susp-form" style="padding:20px 24px;" novalidate>
              <div id="adm-rep-susp-err" class="alert alert-error auth-compact-alert" hidden></div>
              <p style="margin:0 0 12px; font-size:0.88rem; color:var(--text-muted);">
                Suspend <strong>${escapeHtml(studentName)}</strong> (<code>${escapeHtml(studentCode || studentId)}</code>) and send an immediate suspension notice to their inbox.
              </p>
              <div class="form-group">
                <label class="form-label" for="ars-type">Suspension Type *</label>
                <select id="ars-type" name="suspensionType" class="form-select">
                  <option value="overdue" ${defaultType === "overdue" ? "selected" : ""}>Overdue Account Hold (&gt;5 days overdue)</option>
                  <option value="violation" ${defaultType === "violation" ? "selected" : ""}>Policy Violation Suspension</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="ars-reason">Official Suspension Reason *</label>
                <textarea id="ars-reason" name="reason" class="form-input" rows="3" required placeholder="Enter official reason...">${escapeHtml(defaultReason)}</textarea>
              </div>
              <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
                <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
                <button type="submit" class="btn btn-primary" id="ars-submit">Confirm Suspension</button>
              </div>
            </form>
          </div>
        </div>
      `;
      const close = () => { modalMount.innerHTML = ""; };
      modalMount.querySelector("#modal-close-btn")?.addEventListener("click", close);
      modalMount.querySelector("#modal-dismiss-btn")?.addEventListener("click", close);
      modalMount.querySelector("#modal-backdrop")?.addEventListener("click", (e) => { if (e.target.id === "modal-backdrop") close(); });
      modalMount.querySelector("#adm-rep-susp-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const form = e.target;
        const errEl = modalMount.querySelector("#adm-rep-susp-err");
        const btn = modalMount.querySelector("#ars-submit");
        const reason = form.reason.value.trim();
        if (!reason) {
          if (errEl) { errEl.textContent = "Official suspension reason is required."; errEl.hidden = false; }
          return;
        }
        if (btn) { btn.disabled = true; btn.textContent = "Suspending..."; }
        try {
          await store.suspendStudentAdmin(studentId, {
            suspensionType: form.suspensionType.value,
            reason,
            reportId: reportId || undefined,
          });
          close();
          showToast(`Suspended ${studentName}'s Student Portal.`);
          await Promise.all([renderAdminReportsView(bodyEl, shell, navigate), shell?.refreshCounts?.()]);
        } catch (err) {
          if (errEl) { errEl.textContent = err.message || "Could not suspend student."; errEl.hidden = false; }
          if (btn) { btn.disabled = false; btn.textContent = "Confirm Suspension"; }
        }
      });
    };

    const openRejectAppealModal = (appeal) => {
      const modalMount = document.getElementById("modal-mount");
      if (!modalMount) return;
      modalMount.innerHTML = `
        <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="adm-rej-apl-title">
          <div class="modal-dialog br-modal-dialog" style="max-width:480px;">
            <div class="br-modal-gold-strip" aria-hidden="true"></div>
            <div class="br-modal-navy-head">
              <div>
                <span class="br-modal-kicker">Appeal Review</span>
                <h2 id="adm-rej-apl-title">Reject Reactivation Appeal</h2>
              </div>
              <button type="button" class="modal-close modal-close--light" id="modal-close-btn">×</button>
            </div>
            <form id="adm-rej-apl-form" style="padding:20px 24px;" novalidate>
              <div class="form-group">
                <label class="form-label" for="ara-note">Feedback Note for Student *</label>
                <textarea id="ara-note" name="note" class="form-input" rows="3" required placeholder="Explain what the student must revise or re-upload..."></textarea>
              </div>
              <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
                <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
                <button type="submit" class="btn btn-primary" id="ara-submit">Reject Appeal</button>
              </div>
            </form>
          </div>
        </div>
      `;
      const close = () => { modalMount.innerHTML = ""; };
      modalMount.querySelector("#modal-close-btn")?.addEventListener("click", close);
      modalMount.querySelector("#modal-dismiss-btn")?.addEventListener("click", close);
      modalMount.querySelector("#modal-backdrop")?.addEventListener("click", (e) => { if (e.target.id === "modal-backdrop") close(); });
      modalMount.querySelector("#adm-rej-apl-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const note = e.target.note.value.trim();
        await store.resolveAppealAdmin(appeal.id, "reject", note);
        close();
        showToast("Appeal rejected with feedback.");
        await Promise.all([renderAdminReportsView(bodyEl, shell, navigate), shell?.refreshCounts?.()]);
      });
    };

    bodyEl.innerHTML = `
      <div class="portal-overview-stack">
        <div class="portal-panel-box" id="adm-appeals-panel">
          <div class="portal-panel-head">
            <div>
              <h3>Reactivation Appeals &amp; Clearance Gate</h3>
              <p>Review HOD-signed apology files for policy violations and Staff-verified return clearances for overdue holds.</p>
            </div>
          </div>
          ${
            !appeals.length
              ? renderEmptyState({
                  icon: "shield",
                  title: "No reactivation appeals yet",
                  message: "Appeals submitted by suspended students appear here.",
                })
              : `<div class="lms-table-wrap br-table-shell">
                  <table class="lms-table">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Type &amp; Details</th>
                        <th>Gate Status</th>
                        <th style="text-align:right;">Admin Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${appeals
                        .map((a) => {
                          const isOverdue = a.appeal_type === "overdue_clearance";
                          const staffOk = Number(a.staff_approved || 0) === 1;
                          const isPending = a.admin_status === "Pending";
                          return `
                            <tr>
                              <td>
                                <div class="lms-book-cell">
                                  <strong>${escapeHtml(a.studentName)}</strong>
                                  <span class="stu-id-badge">${escapeHtml(a.studentCode || a.student_id)}</span>
                                </div>
                              </td>
                              <td style="max-width:290px;">
                                <span class="status-badge ${isOverdue ? "status-due-soon" : "status-overdue"}">${isOverdue ? "Overdue Clearance" : "Violation Apology"}</span>
                                <div style="font-size:0.8rem; color:var(--text-muted); margin-top:4px;">${escapeHtml(a.student_note || a.suspensionReason || "—")}</div>
                                ${
                                  !isOverdue && a.hasFile
                                    ? `<div style="margin-top:6px;"><button type="button" class="admin-row-btn" data-apl-download="${escapeHtml(a.id)}" data-apl-fname="${escapeHtml(a.file_name || "apology-file")}">Download / View Apology File (${escapeHtml(a.file_name || "file")})</button></div>`
                                    : ""
                                }
                              </td>
                              <td>
                                ${
                                  !isPending
                                    ? `<span class="status-badge ${a.admin_status === "Approved" ? "status-available" : "status-overdue"}">${escapeHtml(a.admin_status)}</span>`
                                    : isOverdue
                                    ? staffOk
                                      ? `<span class="status-badge status-available">Staff Return Confirmed ✓</span>`
                                      : `<span class="status-badge status-pending-approval">Waiting for Staff Return Confirmation</span>`
                                    : `<span class="status-badge status-pending-approval">Pending Admin Review</span>`
                                }
                              </td>
                              <td style="text-align:right; white-space:nowrap;">
                                ${
                                  !isPending
                                    ? `<span style="font-size:0.8rem; color:var(--text-muted);">Processed</span>`
                                    : `<div class="admin-action-cluster">
                                        ${
                                          isOverdue && !staffOk
                                            ? `<button type="button" class="admin-row-btn" disabled title="Staff must confirm book return and fee payment first">Waiting for Staff Return Confirmation</button>`
                                            : `<button type="button" class="admin-row-btn is-teal" data-apl-approve="${escapeHtml(a.id)}">${isOverdue ? "Restore Portal Access" : "Approve &amp; Restore Portal Access"}</button>`
                                        }
                                        <button type="button" class="admin-row-btn is-danger" data-apl-reject="${escapeHtml(a.id)}">Reject Appeal</button>
                                      </div>`
                                }
                              </td>
                            </tr>
                          `;
                        })
                        .join("")}
                    </tbody>
                  </table>
                </div>`
          }
        </div>

        <div class="portal-panel-box" id="adm-violation-reports-panel">
          <div class="portal-panel-head">
            <div>
              <h3>Staff Violation Reports &amp; Overdue &gt;5d Alerts</h3>
              <p>Review policy violation reports escalated by Library Staff and overdue books exceeding 5 days.</p>
            </div>
            <a href="/students" class="btn btn-outline btn-sm" data-rep-nav="/students">Manage Students →</a>
          </div>
          ${
            overdueHoldCandidates.length
              ? `
                <div style="margin-bottom:14px;">
                  <strong style="display:block; margin-bottom:8px; font-size:0.88rem;">Overdue Books Exceeding 5 Days</strong>
                  <div class="lms-table-wrap br-table-shell">
                    <table class="lms-table">
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Overdue Summary</th>
                          <th style="text-align:right;">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${overdueHoldCandidates
                          .map(
                            (stu) => `
                            <tr>
                              <td><strong>${escapeHtml(stu.fullName)}</strong> <code class="stu-id-badge">${escapeHtml(stu.studentId || stu.id)}</code></td>
                              <td>${Number(stu.maxOverdueDays || 0)} days overdue · Fine Rs. ${Number(stu.overdueFineTotal || 0).toLocaleString("en-US")}${Number(stu.extraFeeTotal || 0) > 0 ? ` + Extra Rs. ${Number(stu.extraFeeTotal).toLocaleString("en-US")}` : ""}</td>
                              <td style="text-align:right;">
                                <button type="button" class="admin-row-btn is-danger" data-ov-suspend="${escapeHtml(stu.id)}">Admin: Suspend Portal</button>
                              </td>
                            </tr>
                          `
                          )
                          .join("")}
                      </tbody>
                    </table>
                  </div>
                </div>
              `
              : ""
          }
          ${
            !violationReports.length
              ? renderEmptyState({
                  icon: "shield",
                  title: "No staff violation reports",
                  message: "Policy violation reports submitted by Library Staff appear here for Admin review.",
                })
              : `<div class="lms-table-wrap br-table-shell">
                  <table class="lms-table">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Violation Reason &amp; Staff Reporter</th>
                        <th>Status</th>
                        <th style="text-align:right;">Admin Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${violationReports
                        .map(
                          (vr) => `
                          <tr>
                            <td>
                              <div class="lms-book-cell">
                                <strong>${escapeHtml(vr.studentName || vr.student_id)}</strong>
                                <span class="stu-id-badge">${escapeHtml(vr.studentCode || vr.student_id)}</span>
                              </div>
                            </td>
                            <td style="max-width:300px;">
                              <strong>${escapeHtml(vr.reason)}</strong>
                              <div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(vr.details || "—")} · Reported by ${escapeHtml(vr.reported_by_name || "Staff")}</div>
                            </td>
                            <td><span class="status-badge ${vr.status === "Pending Review" ? "status-pending-approval" : vr.status === "Suspended" ? "status-overdue" : "status-inactive"}">${escapeHtml(vr.status)}</span></td>
                            <td style="text-align:right; white-space:nowrap;">
                              ${
                                vr.status === "Pending Review"
                                  ? `<div class="admin-action-cluster">
                                      <button type="button" class="admin-row-btn is-danger" data-vr-suspend="${escapeHtml(vr.id)}">Suspend Portal</button>
                                      <button type="button" class="admin-row-btn" data-vr-dismiss="${escapeHtml(vr.id)}">Dismiss</button>
                                    </div>`
                                  : `<span style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(vr.status)}</span>`
                              }
                            </td>
                          </tr>
                        `
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
          }
        </div>

        <div class="portal-panel-box" id="adm-reports-mount"></div>

        <div class="portal-panel-box">
          <div class="portal-panel-head">
            <div>
              <h3>Suspended &amp; Inactive Student Accounts</h3>
              <p>Accounts currently suspended or marked Inactive.</p>
            </div>
          </div>
          ${
            !suspendedStudents.length
              ? renderEmptyState({
                  icon: "shield",
                  title: "No suspended student accounts",
                  message: "All registered student accounts are currently in good standing.",
                })
              : `<div class="lms-table-wrap br-table-shell">
                  <table class="lms-table">
                    <thead>
                      <tr>
                        <th>Student ID</th>
                        <th>Full Name</th>
                        <th>Suspension / Status</th>
                        <th style="text-align:right;">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${suspendedStudents
                        .map(
                          (stu) => `
                          <tr>
                            <td><code class="stu-id-badge">${escapeHtml(stu.studentId || stu.id)}</code></td>
                            <td>
                              <div class="lms-book-cell">
                                <strong>${escapeHtml(stu.fullName)}</strong>
                                <span>${escapeHtml(stu.email)}</span>
                              </div>
                            </td>
                            <td>
                              <span class="status-badge status-overdue">${escapeHtml(stu.suspension_status === "Suspended" ? `Suspended (${stu.suspension_type || "hold"})` : stu.status)}</span>
                              ${stu.suspension_reason ? `<div style="font-size:0.78rem; color:var(--text-muted); margin-top:3px;">${escapeHtml(stu.suspension_reason)}</div>` : ""}
                            </td>
                            <td style="text-align:right;">
                              ${
                                stu.suspension_status === "Suspended"
                                  ? `<button type="button" class="admin-row-btn is-teal" data-rep-restore="${escapeHtml(stu.id)}">Restore Portal</button>`
                                  : `<button type="button" class="admin-row-btn is-teal" data-rep-reactivate="${escapeHtml(stu.id)}">Reactivate</button>`
                              }
                            </td>
                          </tr>
                        `
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
          }
        </div>
      </div>
    `;
    const repMount = bodyEl.querySelector("#adm-reports-mount");
    await renderReportsPanel(repMount, analytics.summary || {});

    bodyEl.querySelectorAll("[data-rep-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(el.getAttribute("data-rep-nav"));
      });
    });

    bodyEl.querySelectorAll("[data-apl-download]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const aid = btn.getAttribute("data-apl-download");
        const fname = btn.getAttribute("data-apl-fname") || "apology-file";
        try {
          await store.downloadAppealFile(aid, fname);
        } catch (err) {
          showToast(err.message || "Could not download apology file.");
        }
      });
    });

    const appealMap = new Map(appeals.map((a) => [a.id, a]));
    bodyEl.querySelectorAll("[data-apl-approve]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const aid = btn.getAttribute("data-apl-approve");
        btn.disabled = true;
        btn.textContent = "Restoring...";
        try {
          await store.resolveAppealAdmin(aid, "approve", "");
          showToast("Portal access restored and student notified.");
          await Promise.all([renderAdminReportsView(bodyEl, shell, navigate), shell?.refreshCounts?.()]);
        } catch (err) {
          btn.disabled = false;
          showToast(err.message || "Could not approve appeal.");
        }
      });
    });

    bodyEl.querySelectorAll("[data-apl-reject]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const apl = appealMap.get(btn.getAttribute("data-apl-reject"));
        if (apl) openRejectAppealModal(apl);
      });
    });

    const ovMap = new Map(overdueHoldCandidates.map((s) => [s.id, s]));
    bodyEl.querySelectorAll("[data-ov-suspend]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const stu = ovMap.get(btn.getAttribute("data-ov-suspend"));
        if (!stu) return;
        openSuspendModal({
          studentId: stu.id,
          studentName: stu.fullName,
          studentCode: stu.studentId,
          defaultType: "overdue",
          defaultReason: `Overdue book and fees exceeding 5 days (${Number(stu.maxOverdueDays || 0)} days overdue).`,
        });
      });
    });

    const vrMap = new Map(violationReports.map((r) => [r.id, r]));
    bodyEl.querySelectorAll("[data-vr-suspend]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const vr = vrMap.get(btn.getAttribute("data-vr-suspend"));
        if (!vr) return;
        openSuspendModal({
          studentId: vr.student_id,
          studentName: vr.studentName || vr.studentCode || vr.student_id,
          studentCode: vr.studentCode,
          defaultType: "violation",
          defaultReason: `${vr.reason}${vr.details ? `: ${vr.details}` : ""}`,
          reportId: vr.id,
        });
      });
    });

    bodyEl.querySelectorAll("[data-vr-dismiss]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const rid = btn.getAttribute("data-vr-dismiss");
        btn.disabled = true;
        try {
          await store.dismissViolationReport(rid);
          showToast("Violation report dismissed.");
          await Promise.all([renderAdminReportsView(bodyEl, shell, navigate), shell?.refreshCounts?.()]);
        } catch (err) {
          btn.disabled = false;
          showToast(err.message || "Could not dismiss report.");
        }
      });
    });

    bodyEl.querySelectorAll("[data-rep-restore]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const uid = btn.getAttribute("data-rep-restore");
        btn.disabled = true;
        try {
          await store.reactivateStudentAdmin(uid, "");
          showToast("Student portal access restored.");
          await Promise.all([renderAdminReportsView(bodyEl, shell, navigate), shell?.refreshCounts?.()]);
        } catch (err) {
          btn.disabled = false;
          showToast(err.message || "Cannot restore student portal.");
        }
      });
    });

    bodyEl.querySelectorAll("[data-rep-reactivate]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const uid = btn.getAttribute("data-rep-reactivate");
        btn.disabled = true;
        btn.textContent = "Updating...";
        try {
          await store.updateUser(uid, { status: "Active" });
          showToast("Student account reactivated.");
          await Promise.all([renderAdminReportsView(bodyEl, shell, navigate), shell?.refreshCounts?.()]);
        } catch (err) {
          btn.disabled = false;
          btn.textContent = "Reactivate";
          showToast(err.message || "Could not reactivate student.");
        }
      });
    });
  } catch (err) {
    bodyEl.innerHTML = `<div class="portal-panel-box"><div class="alert alert-error">${escapeHtml(err.message || "Could not load reports.")}</div></div>`;
  }
}

export async function renderAdminSuspensionsView(bodyEl, shell, navigate, initialTab = "appeals") {
  let activeTab = initialTab;

  async function loadAndRender() {
    bodyEl.innerHTML = renderSkeletonWorkspace();
    try {
      const [studentsRes, violationsRes, appealsRes] = await Promise.all([
        store.listStudentsAdmin({ page: 1, limit: 1000 }),
        store.listViolationReportsAdmin(),
        store.listAppealsAdmin(),
      ]);
      if (!document.body.contains(bodyEl)) return;

      const allStudents = studentsRes.students || [];
      const suspendedStudents = allStudents.filter((s) => s.suspension_status === "Suspended");
      const overdueHoldCandidates = allStudents.filter(
        (s) => Number(s.maxOverdueDays || 0) > 5 && s.suspension_status !== "Suspended"
      );
      const nonSuspendedStudents = allStudents.filter((s) => s.suspension_status !== "Suspended");
      const violationReports = violationsRes.reports || [];
      const appeals = appealsRes.appeals || [];

      const pendingAppealsCount = appeals.filter((a) => a.admin_status === "Pending").length;
      const pendingViolationsCount = violationReports.filter((v) => v.status === "Pending Review").length;

      const openSuspendModal = ({ studentId, studentName, studentCode, defaultType = "violation", defaultReason = "", reportId = "" }) => {
        const modalMount = document.getElementById("modal-mount");
        if (!modalMount) return;
        modalMount.innerHTML = `
          <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="adm-sp-title">
            <div class="modal-dialog br-modal-dialog" style="max-width:520px;">
              <div class="br-modal-gold-strip" aria-hidden="true"></div>
              <div class="br-modal-navy-head">
                <div>
                  <span class="br-modal-kicker">Admin Portal Governance</span>
                  <h2 id="adm-sp-title">Suspend Student Portal</h2>
                </div>
                <button type="button" class="modal-close modal-close--light" id="modal-close-btn">×</button>
              </div>
              <form id="adm-sp-form" style="padding:20px 24px;" novalidate>
                <div id="adm-sp-err" class="alert alert-error auth-compact-alert" hidden></div>
                <p style="margin:0 0 12px; font-size:0.88rem; color:var(--text-muted);">
                  Suspending <strong>${escapeHtml(studentName)}</strong> (<code>${escapeHtml(studentCode || studentId)}</code>) blocks catalog borrowing and displays this reason on their portal.
                </p>
                <div class="form-group">
                  <label class="form-label" for="asp-type">Suspension Type *</label>
                  <select id="asp-type" name="suspensionType" class="form-select">
                    <option value="overdue" ${defaultType === "overdue" ? "selected" : ""}>Overdue Account Hold (&gt;5 days overdue)</option>
                    <option value="violation" ${defaultType === "violation" ? "selected" : ""}>Policy Violation Suspension</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="asp-reason">Official Suspension Reason *</label>
                  <textarea id="asp-reason" name="reason" class="form-input" rows="3" required placeholder="Enter official reason shown to student...">${escapeHtml(defaultReason)}</textarea>
                </div>
                <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
                  <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
                  <button type="submit" class="btn btn-primary" id="asp-submit">Confirm Suspension</button>
                </div>
              </form>
            </div>
          </div>
        `;
        const close = () => { modalMount.innerHTML = ""; };
        modalMount.querySelector("#modal-close-btn")?.addEventListener("click", close);
        modalMount.querySelector("#modal-dismiss-btn")?.addEventListener("click", close);
        modalMount.querySelector("#modal-backdrop")?.addEventListener("click", (e) => { if (e.target.id === "modal-backdrop") close(); });
        modalMount.querySelector("#adm-sp-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const form = e.target;
          const errEl = modalMount.querySelector("#adm-sp-err");
          const btn = modalMount.querySelector("#asp-submit");
          const reason = form.reason.value.trim();
          if (!reason) {
            if (errEl) { errEl.textContent = "Official suspension reason is required."; errEl.hidden = false; }
            return;
          }
          if (btn) { btn.disabled = true; btn.textContent = "Suspending..."; }
          try {
            await store.suspendStudentAdmin(studentId, {
              suspensionType: form.suspensionType.value,
              reason,
              reportId: reportId || undefined,
            });
            close();
            showToast(`Suspended ${studentName}'s Student Portal.`);
            await Promise.all([loadAndRender(), shell?.refreshCounts?.()]);
          } catch (err) {
            if (errEl) { errEl.textContent = err.message || "Could not suspend student."; errEl.hidden = false; }
            if (btn) { btn.disabled = false; btn.textContent = "Confirm Suspension"; }
          }
        });
      };

      const openRejectModal = (appeal) => {
        const modalMount = document.getElementById("modal-mount");
        if (!modalMount) return;
        modalMount.innerHTML = `
          <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="adm-rja-title">
            <div class="modal-dialog br-modal-dialog" style="max-width:480px;">
              <div class="br-modal-gold-strip" aria-hidden="true"></div>
              <div class="br-modal-navy-head">
                <div>
                  <span class="br-modal-kicker">Appeal Review</span>
                  <h2 id="adm-rja-title">Reject Reactivation Appeal</h2>
                </div>
                <button type="button" class="modal-close modal-close--light" id="modal-close-btn">×</button>
              </div>
              <form id="adm-rja-form" style="padding:20px 24px;" novalidate>
                <div class="form-group">
                  <label class="form-label" for="arja-note">Feedback Note for Student *</label>
                  <textarea id="arja-note" name="note" class="form-input" rows="3" required placeholder="Explain what the student must revise or re-upload..."></textarea>
                </div>
                <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
                  <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
                  <button type="submit" class="btn btn-primary" id="arja-submit">Reject Appeal</button>
                </div>
              </form>
            </div>
          </div>
        `;
        const close = () => { modalMount.innerHTML = ""; };
        modalMount.querySelector("#modal-close-btn")?.addEventListener("click", close);
        modalMount.querySelector("#modal-dismiss-btn")?.addEventListener("click", close);
        modalMount.querySelector("#modal-backdrop")?.addEventListener("click", (e) => { if (e.target.id === "modal-backdrop") close(); });
        modalMount.querySelector("#adm-rja-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const note = e.target.note.value.trim();
          await store.resolveAppealAdmin(appeal.id, "reject", note);
          close();
          showToast("Appeal rejected with feedback.");
          await Promise.all([loadAndRender(), shell?.refreshCounts?.()]);
        });
      };

      const appealsTabHtml = `
        <div class="portal-panel-box">
          <div class="portal-panel-head">
            <div>
              <h3>Suspended Accounts &amp; Appeals</h3>
              <p>Review HOD-signed apology uploads for violation holds and Staff-verified clearances for overdue holds.</p>
            </div>
          </div>
          ${
            !appeals.length && !suspendedStudents.length
              ? renderEmptyState({
                  icon: "shield",
                  title: "No suspended accounts or pending appeals",
                  message: "Suspended students and reactivation appeals appear here.",
                })
              : `
                ${
                  appeals.length
                    ? `<div class="lms-table-wrap br-table-shell" style="margin-bottom:18px;">
                        <table class="lms-table">
                          <thead>
                            <tr>
                              <th>Student</th>
                              <th>Suspension &amp; Appeal Details</th>
                              <th>Gate Status</th>
                              <th style="text-align:right;">Admin Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            ${appeals
                              .map((a) => {
                                const isOverdue = a.appeal_type === "overdue_clearance";
                                const staffOk = Number(a.staff_approved || 0) === 1;
                                const isPending = a.admin_status === "Pending";
                                return `
                                  <tr>
                                    <td>
                                      <div class="lms-book-cell">
                                        <strong>${escapeHtml(a.studentName)}</strong>
                                        <span class="stu-id-badge">${escapeHtml(a.studentCode || a.student_id)}</span>
                                      </div>
                                    </td>
                                    <td style="max-width:300px;">
                                      <span class="status-badge ${isOverdue ? "status-due-soon" : "status-overdue"}">${isOverdue ? "Overdue" : "Violation"}</span>
                                      <span class="kiu-date-cell" style="font-size:0.78rem; color:var(--text-muted); margin-left:6px;">${escapeHtml(formatDisplayDate(a.created_at))}</span>
                                      <div style="font-size:0.8rem; color:var(--text-main); margin-top:4px;">${escapeHtml(a.suspensionReason || "—")}</div>
                                      ${a.student_note ? `<div style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">Note: ${escapeHtml(a.student_note)}</div>` : ""}
                                      ${
                                        !isOverdue && a.hasFile
                                          ? `<div style="margin-top:6px;"><button type="button" class="admin-row-btn" data-sp-download="${escapeHtml(a.id)}" data-sp-fname="${escapeHtml(a.file_name || "apology-file")}">View / Download HOD Apology (${escapeHtml(a.file_name || "file")})</button></div>`
                                          : ""
                                      }
                                    </td>
                                    <td>
                                      ${
                                        !isPending
                                          ? `<span class="status-badge ${a.admin_status === "Approved" ? "status-available" : "status-overdue"}">${escapeHtml(a.admin_status)}</span>`
                                          : isOverdue
                                          ? staffOk
                                            ? `<span class="status-badge status-available">✓ Staff Verified Return &amp; Fees</span>`
                                            : `<span class="status-badge status-pending-approval">Awaiting Staff Clearance</span>`
                                          : `<span class="status-badge status-pending-approval">Pending Admin Review</span>`
                                      }
                                    </td>
                                    <td style="text-align:right; white-space:nowrap;">
                                      ${
                                        !isPending
                                          ? `<span style="font-size:0.8rem; color:var(--text-muted);">Processed</span>`
                                          : `<div class="admin-action-cluster">
                                              ${
                                                isOverdue && !staffOk
                                                  ? `<button type="button" class="admin-row-btn" disabled title="Staff must confirm book return and fee payment first">Restore Portal Access (Locked)</button>`
                                                  : `<button type="button" class="admin-row-btn is-teal" data-sp-approve="${escapeHtml(a.id)}">${isOverdue ? "Restore Portal Access" : "Approve &amp; Restore Access"}</button>`
                                              }
                                              <button type="button" class="admin-row-btn is-danger" data-sp-reject="${escapeHtml(a.id)}">Reject Appeal</button>
                                            </div>`
                                      }
                                    </td>
                                  </tr>
                                `;
                              })
                              .join("")}
                          </tbody>
                        </table>
                      </div>`
                    : ""
                }
                ${
                  suspendedStudents.length
                    ? `<h4 style="margin:8px 0 10px; font-size:0.95rem;">Currently Suspended Student Accounts (${suspendedStudents.length})</h4>
                       <div class="lms-table-wrap br-table-shell">
                        <table class="lms-table">
                          <thead>
                            <tr>
                              <th>Student</th>
                              <th>Type &amp; Date</th>
                              <th>Reason</th>
                              <th style="text-align:right;">Direct Control</th>
                            </tr>
                          </thead>
                          <tbody>
                            ${suspendedStudents
                              .map(
                                (stu) => `
                                <tr>
                                  <td>
                                    <div class="lms-book-cell">
                                      <strong>${escapeHtml(stu.fullName)}</strong>
                                      <span class="stu-id-badge">${escapeHtml(stu.studentId || stu.id)}</span>
                                    </div>
                                  </td>
                                  <td>
                                    <span class="status-badge ${stu.suspension_type === "overdue" ? "status-due-soon" : "status-overdue"}">${escapeHtml(stu.suspension_type === "overdue" ? "Suspended · Overdue" : "Suspended · Violation")}</span>
                                    <div class="kiu-date-cell" style="font-size:0.78rem; color:var(--text-muted); margin-top:3px;">${escapeHtml(formatDisplayDate(stu.suspended_at))}</div>
                                  </td>
                                  <td style="max-width:300px; font-size:0.82rem;">${escapeHtml(stu.suspension_reason || "—")}</td>
                                  <td style="text-align:right;">
                                    <button type="button" class="admin-row-btn is-teal" data-sp-restore="${escapeHtml(stu.id)}">Restore Portal Access</button>
                                  </td>
                                </tr>
                              `
                              )
                              .join("")}
                          </tbody>
                        </table>
                      </div>`
                    : ""
                }
              `
          }
        </div>
      `;

      const violationsTabHtml = `
        <div class="portal-panel-box">
          <div class="portal-panel-head">
            <div>
              <h3>Staff Violation Reports</h3>
              <p>Review conduct and rule violation reports submitted by Library Staff.</p>
            </div>
          </div>
          ${
            !violationReports.length
              ? renderEmptyState({
                  icon: "shield",
                  title: "No staff violation reports",
                  message: "Reports escalated from the Staff Portal will appear here.",
                })
              : `<div class="lms-table-wrap br-table-shell">
                  <table class="lms-table">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Violation Details &amp; Reporter</th>
                        <th>Date</th>
                        <th>Status</th>
                        <th style="text-align:right;">Admin Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${violationReports
                        .map(
                          (vr) => `
                          <tr>
                            <td>
                              <div class="lms-book-cell">
                                <strong>${escapeHtml(vr.studentName || vr.student_id)}</strong>
                                <span class="stu-id-badge">${escapeHtml(vr.studentCode || vr.student_id)}</span>
                              </div>
                            </td>
                            <td style="max-width:300px;">
                              <strong>${escapeHtml(vr.reason)}</strong>
                              <div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(vr.details || "—")} · By ${escapeHtml(vr.reported_by_name || "Staff")}</div>
                            </td>
                            <td class="kiu-date-cell">${escapeHtml(formatDisplayDate(vr.created_at))}</td>
                            <td><span class="status-badge ${vr.status === "Pending Review" ? "status-pending-approval" : vr.status === "Suspended" ? "status-overdue" : "status-inactive"}">${escapeHtml(vr.status)}</span></td>
                            <td style="text-align:right; white-space:nowrap;">
                              ${
                                vr.status === "Pending Review"
                                  ? `<div class="admin-action-cluster">
                                      <button type="button" class="admin-row-btn is-danger" data-sp-vr-suspend="${escapeHtml(vr.id)}">Suspend Student</button>
                                      <button type="button" class="admin-row-btn" data-sp-vr-dismiss="${escapeHtml(vr.id)}">Dismiss Report</button>
                                    </div>`
                                  : `<span style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(vr.status)}</span>`
                              }
                            </td>
                          </tr>
                        `
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
          }
        </div>
      `;

      const eligibleTabHtml = `
        <div class="portal-panel-box">
          <div class="portal-panel-head">
            <div>
              <h3>Overdue Eligible (&gt; 5 Days) &amp; Direct Suspension</h3>
              <p>Suspend accounts with overdue books exceeding 5 days or select any student directly with a valid reason.</p>
            </div>
          </div>
          ${
            !overdueHoldCandidates.length
              ? renderEmptyState({
                  icon: "shield",
                  title: "No students exceeding 5 overdue days",
                  message: "Students whose active overdue books exceed 5 days appear here automatically.",
                })
              : `<div class="lms-table-wrap br-table-shell" style="margin-bottom:20px;">
                  <table class="lms-table">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Overdue Summary</th>
                        <th style="text-align:right;">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${overdueHoldCandidates
                        .map(
                          (stu) => `
                          <tr>
                            <td>
                              <div class="lms-book-cell">
                                <strong>${escapeHtml(stu.fullName)}</strong>
                                <span class="stu-id-badge">${escapeHtml(stu.studentId || stu.id)}</span>
                              </div>
                            </td>
                            <td>${Number(stu.maxOverdueDays || 0)} days overdue · Fine Rs. ${Number(stu.overdueFineTotal || 0).toLocaleString("en-US")}${Number(stu.extraFeeTotal || 0) > 0 ? ` + Extra Rs. ${Number(stu.extraFeeTotal).toLocaleString("en-US")}` : ""}</td>
                            <td style="text-align:right;">
                              <button type="button" class="admin-row-btn is-danger" data-sp-ov-suspend="${escapeHtml(stu.id)}">Suspend Portal</button>
                            </td>
                          </tr>
                        `
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
          }

          <div class="portal-panel-box" style="margin-top:16px; border:1px solid var(--border-color);">
            <h4 style="margin:0 0 10px;">Suspend Any Registered Student Directly</h4>
            <form id="adm-direct-susp-form" class="mgmt-cat-filters" style="grid-template-columns:1.2fr 1fr 1.6fr auto; align-items:end;">
              <div>
                <label class="form-label" for="ads-student">Student</label>
                <select id="ads-student" name="studentId" class="form-select" required>
                  <option value="">Select student...</option>
                  ${nonSuspendedStudents
                    .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.fullName)} (${escapeHtml(s.studentId || s.id)})</option>`)
                    .join("")}
                </select>
              </div>
              <div>
                <label class="form-label" for="ads-type">Suspension Type</label>
                <select id="ads-type" name="suspensionType" class="form-select">
                  <option value="overdue">Overdue Account Hold</option>
                  <option value="violation">Policy Violation</option>
                </select>
              </div>
              <div>
                <label class="form-label" for="ads-reason">Official Reason *</label>
                <input id="ads-reason" name="reason" type="text" class="form-input" placeholder="Enter mandatory reason..." required />
              </div>
              <button type="submit" class="btn btn-primary btn-sm">Suspend Student</button>
            </form>
          </div>
        </div>
      `;

      const totalRegisteredStudents = Number(studentsRes.total || allStudents.length);
      const stuAllMap = new Map(allStudents.map((s) => [s.id, s]));

      const filterAllSuspensionStudents = (qText = "", mode = "all") => {
        const q = String(qText || "").trim().toLowerCase();
        return allStudents.filter((s) => {
          const isSusp = s.suspension_status === "Suspended";
          if (mode === "active" && isSusp) return false;
          if (mode === "suspended" && !isSusp) return false;
          if (!q) return true;
          return `${s.fullName || ""} ${s.studentId || ""} ${s.department || ""} ${s.program || ""} ${s.email || ""}`
            .toLowerCase()
            .includes(q);
        });
      };

      const renderAllStudentsSuspensionRows = (rows) => {
        if (!rows.length) {
          return renderTableEmptyState(5, {
            icon: "users",
            title: "No registered students matched",
            message: "Adjust your search or status filter to locate a student record.",
          });
        }
        return rows
          .map((s) => {
            const stuInitials = String(s.fullName || "ST")
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((p) => p[0] || "")
              .join("")
              .toUpperCase() || "ST";
            const isSusp = s.suspension_status === "Suspended";
            return `
              <tr class="stu-directory-row ${isSusp ? "is-suspended-row" : ""}">
                <td><span class="stu-id-badge">${escapeHtml(s.studentId || s.id)}</span></td>
                <td>
                  <div class="stu-person-cell">
                    <span class="stu-row-avatar" aria-hidden="true">${escapeHtml(stuInitials)}</span>
                    <div class="lms-book-cell">
                      <strong>${escapeHtml(s.fullName)}</strong>
                      <span>${escapeHtml(s.email || "—")}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <div class="stu-track-cell">
                    <strong>${escapeHtml(s.program || "—")}</strong>
                    <span>${escapeHtml(s.department || "KIU")}</span>
                  </div>
                </td>
                <td>
                  <div class="stu-status-stack">
                    ${
                      isSusp
                        ? `<span class="status-badge status-overdue">${escapeHtml(s.suspension_type === "overdue" ? "Suspended · Overdue" : "Suspended · Violation")}</span>`
                        : `<span class="status-badge ${s.status === "Active" ? "status-available" : "status-inactive"}">${escapeHtml(s.status || "Active")}</span>`
                    }
                    ${Number(s.maxOverdueDays || 0) > 5 && !isSusp ? `<div class="stu-overdue-note">${Number(s.maxOverdueDays)}d overdue</div>` : ""}
                  </div>
                </td>
                <td style="text-align:right; white-space:nowrap;">
                  ${
                    isSusp
                      ? `<button type="button" class="admin-row-btn is-teal" data-sp-restore="${escapeHtml(s.id)}">Restore Access</button>`
                      : `<button type="button" class="admin-row-btn is-danger" data-sp-all-suspend="${escapeHtml(s.id)}">Suspend Student</button>`
                  }
                </td>
              </tr>
            `;
          })
          .join("");
      };

      const renderDirectOptions = (qText = "") => {
        const q = String(qText || "").trim().toLowerCase();
        const filtered = !q
          ? nonSuspendedStudents
          : nonSuspendedStudents.filter((s) =>
              `${s.fullName || ""} ${s.studentId || ""} ${s.department || ""} ${s.email || ""}`.toLowerCase().includes(q)
            );
        return `
          <option value="">Select active registered student (${filtered.length} shown of ${nonSuspendedStudents.length})...</option>
          ${filtered
            .map(
              (s) =>
                `<option value="${escapeHtml(s.id)}">${escapeHtml(s.fullName)} · ${escapeHtml(s.studentId || s.id)} · ${escapeHtml(s.department || "KIU")}</option>`
            )
            .join("")}
        `;
      };

      bodyEl.innerHTML = `
        <div class="portal-overview-stack">
          <div class="portal-panel-box" id="adm-direct-suspend-card">
            <div class="portal-panel-head">
              <div>
                <h3>Direct Suspend Any Student</h3>
                <p>Select any active registered student (${Number(studentsRes.total || allStudents.length).toLocaleString("en-US")} total registered) to immediately lock their portal with an official reason.</p>
              </div>
              <span class="status-badge status-active">${nonSuspendedStudents.length} Active · ${suspendedStudents.length} Suspended</span>
            </div>
            <form id="adm-direct-susp-form" novalidate>
              <div id="adm-ds-err" class="alert alert-error auth-compact-alert" hidden></div>
              <div class="auth-grid-2">
                <div class="form-group">
                  <label class="form-label" for="ads-search">Search Active Registered Student *</label>
                  <input id="ads-search" type="search" class="form-input" placeholder="Search name, 2025-KIU-BSxxxx, or department..." style="margin-bottom:8px;" />
                  <select id="ads-student" name="studentId" class="form-select" required>
                    ${renderDirectOptions("")}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="ads-type">Suspension Type *</label>
                  <select id="ads-type" name="suspensionType" class="form-select">
                    <option value="violation">Rule / Policy Violation</option>
                    <option value="overdue">Overdue Books &amp; Fees</option>
                  </select>
                </div>
              </div>
              <div class="auth-grid-2" id="adm-ds-fee-row" hidden>
                <div class="form-group">
                  <label class="form-label" for="ads-fine">Overdue Fine (Rs.)</label>
                  <input id="ads-fine" name="overdueFine" type="number" min="0" step="50" class="form-input" placeholder="0" value="0" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="ads-extra">Extra Fee (Rs.)</label>
                  <input id="ads-extra" name="extraFee" type="number" min="0" step="50" class="form-input" placeholder="0" value="0" />
                </div>
              </div>
              <div class="form-group">
                <label class="form-label" for="ads-reason">Mandatory Official Reason *</label>
                <textarea id="ads-reason" name="reason" class="form-input" rows="2" required placeholder="Enter official suspension reason displayed to student..."></textarea>
              </div>
              <div style="display:flex; justify-content:flex-end;">
                <button type="submit" class="btn btn-primary btn-sm" id="ads-submit">Suspend Student Portal</button>
              </div>
            </form>
          </div>

          <div class="portal-panel-box" id="adm-all-students-suspend-card">
            <div class="portal-panel-head">
              <div>
                <div class="sp-all-stu-title-row">
                  <h3>All Registered Students Directory</h3>
                  <span class="sp-total-students-pill" id="adm-sp-total-badge">Total Students: ${totalRegisteredStudents.toLocaleString("en-US")}</span>
                </div>
                <p>Complete roster of registered students. Suspend any account directly or restore portal access.</p>
              </div>
              <span class="status-badge status-active">${nonSuspendedStudents.length} Active · ${suspendedStudents.length} Suspended</span>
            </div>

            <div class="sp-all-stu-toolbar">
              <input
                type="search"
                id="adm-sp-all-search"
                class="form-input"
                placeholder="Search student name, 2025-KIU-BSxxxx, department, or email..."
                aria-label="Filter all registered students"
              />
              <select id="adm-sp-all-filter" class="form-select" aria-label="Filter by portal status">
                <option value="all">All Registered (${allStudents.length})</option>
                <option value="active">Active Portals (${nonSuspendedStudents.length})</option>
                <option value="suspended">Suspended Portals (${suspendedStudents.length})</option>
              </select>
              <span class="sp-all-stu-count" id="adm-sp-all-shown">Showing ${allStudents.length} of ${totalRegisteredStudents}</span>
            </div>

            <div class="lms-table-wrap br-table-shell stu-directory-shell">
              <table class="lms-table stu-directory-table">
                <thead>
                  <tr>
                    <th>Student ID</th>
                    <th>Student</th>
                    <th>Program &amp; Department</th>
                    <th>Portal Status</th>
                    <th style="text-align:right;">Direct Action</th>
                  </tr>
                </thead>
                <tbody id="adm-sp-all-tbody">
                  ${renderAllStudentsSuspensionRows(allStudents)}
                </tbody>
              </table>
            </div>
          </div>

          <div class="portal-panel-box" id="adm-incoming-violations-card">
            <div class="portal-panel-head">
              <div>
                <h3>Incoming Staff Violation Reports (${pendingViolationsCount} Pending)</h3>
                <p>Reports escalated by Circulation, Technical &amp; Cataloging, and Reference Staff.</p>
              </div>
            </div>
            ${
              !violationReports.length
                ? renderEmptyState({
                    icon: "shield",
                    title: "No staff violation reports",
                    message: "Reports escalated from any Staff Portal appear here.",
                  })
                : `<div class="lms-table-wrap br-table-shell">
                    <table class="lms-table">
                      <thead>
                        <tr>
                          <th>Reporter &amp; Duty</th>
                          <th>Student</th>
                          <th>Category &amp; Incident Details</th>
                          <th>Date</th>
                          <th>Status</th>
                          <th style="text-align:right;">Admin Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${violationReports
                          .map(
                            (vr) => `
                            <tr>
                              <td>
                                <div class="lms-book-cell">
                                  <strong>${escapeHtml(vr.reported_by_name || "Library Staff")}</strong>
                                  <span>${escapeHtml(vr.reporterDuty || "Library Staff")}</span>
                                </div>
                              </td>
                              <td>
                                <div class="lms-book-cell">
                                  <strong>${escapeHtml(vr.studentName || vr.student_id)}</strong>
                                  <span class="stu-id-badge">${escapeHtml(vr.studentCode || vr.student_id)}</span>
                                </div>
                              </td>
                              <td style="max-width:300px;">
                                <strong>${escapeHtml(vr.reason)}</strong>
                                <div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(vr.details || "—")}</div>
                              </td>
                              <td class="kiu-date-cell">${escapeHtml(formatDisplayDate(vr.created_at))}</td>
                              <td><span class="status-badge ${vr.status === "Pending Review" ? "status-pending-approval" : vr.status === "Suspended" ? "status-overdue" : "status-inactive"}">${escapeHtml(vr.status)}</span></td>
                              <td style="text-align:right; white-space:nowrap;">
                                ${
                                  vr.status === "Pending Review"
                                    ? `<div class="admin-action-cluster">
                                        <button type="button" class="admin-row-btn is-danger" data-sp-vr-suspend="${escapeHtml(vr.id)}">Suspend Student</button>
                                        <button type="button" class="admin-row-btn" data-sp-vr-dismiss="${escapeHtml(vr.id)}">Dismiss</button>
                                      </div>`
                                    : `<span style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(vr.status)}</span>`
                                }
                              </td>
                            </tr>
                          `
                          )
                          .join("")}
                      </tbody>
                    </table>
                  </div>`
            }
          </div>

          <div class="portal-panel-box" id="adm-suspended-appeals-card">
            <div class="portal-panel-head">
              <div>
                <h3>Currently Suspended Students &amp; Reactivation Appeals (${pendingAppealsCount} Pending Appeals)</h3>
                <p>Review Staff return verification for overdue holds and HOD-signed apology uploads for violation suspensions.</p>
              </div>
            </div>
            ${
              !appeals.length && !suspendedStudents.length
                ? renderEmptyState({
                    icon: "shield",
                    title: "No suspended students or appeals",
                    message: "All registered student portals are currently active.",
                  })
                : `
                  ${
                    appeals.length
                      ? `<div class="lms-table-wrap br-table-shell" style="margin-bottom:18px;">
                          <table class="lms-table">
                            <thead>
                              <tr>
                                <th>Student</th>
                                <th>Type, Reason &amp; Appeal</th>
                                <th>Reactivation Gate</th>
                                <th style="text-align:right;">Admin Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              ${appeals
                                .map((a) => {
                                  const isOverdue = a.appeal_type === "overdue_clearance";
                                  const staffOk = Number(a.staff_approved || 0) === 1;
                                  const isPending = a.admin_status === "Pending";
                                  return `
                                    <tr>
                                      <td>
                                        <div class="lms-book-cell">
                                          <strong>${escapeHtml(a.studentName)}</strong>
                                          <span class="stu-id-badge">${escapeHtml(a.studentCode || a.student_id)}</span>
                                        </div>
                                      </td>
                                      <td style="max-width:300px;">
                                        <span class="status-badge ${isOverdue ? "status-due-soon" : "status-overdue"}">${isOverdue ? "Overdue" : "Violation"}</span>
                                        <span class="kiu-date-cell" style="font-size:0.78rem; color:var(--text-muted); margin-left:6px;">${escapeHtml(formatDisplayDate(a.created_at))}</span>
                                        <div style="font-size:0.8rem; color:var(--text-main); margin-top:4px;">${escapeHtml(a.suspensionReason || "—")}</div>
                                        ${a.student_note ? `<div style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">Note: ${escapeHtml(a.student_note)}</div>` : ""}
                                        ${
                                          !isOverdue && a.hasFile
                                            ? `<div style="margin-top:6px;"><button type="button" class="admin-row-btn" data-sp-download="${escapeHtml(a.id)}" data-sp-fname="${escapeHtml(a.file_name || "apology-file")}">Download / View HOD Apology (${escapeHtml(a.file_name || "file")})</button></div>`
                                            : ""
                                        }
                                      </td>
                                      <td>
                                        ${
                                          !isPending
                                            ? `<span class="status-badge ${a.admin_status === "Approved" ? "status-available" : "status-overdue"}">${escapeHtml(a.admin_status)}</span>`
                                            : isOverdue
                                            ? staffOk
                                              ? `<span class="status-badge status-available">✓ Staff Confirmed Book &amp; Fee Return</span>`
                                              : `<span class="status-badge status-pending-approval">Awaiting Staff Return Verification</span>`
                                            : `<span class="status-badge status-pending-approval">Pending Admin Review</span>`
                                        }
                                      </td>
                                      <td style="text-align:right; white-space:nowrap;">
                                        ${
                                          !isPending
                                            ? `<span style="font-size:0.8rem; color:var(--text-muted);">Processed</span>`
                                            : `<div class="admin-action-cluster">
                                                ${
                                                  isOverdue && !staffOk
                                                    ? `<button type="button" class="admin-row-btn" disabled title="Staff must confirm book & fee return first">Restore Access (Locked)</button>`
                                                    : `<button type="button" class="admin-row-btn is-teal" data-sp-approve="${escapeHtml(a.id)}">${isOverdue ? "Restore Portal Access" : "Approve &amp; Restore Access"}</button>`
                                                }
                                                <button type="button" class="admin-row-btn is-danger" data-sp-reject="${escapeHtml(a.id)}">Reject Appeal</button>
                                              </div>`
                                        }
                                      </td>
                                    </tr>
                                  `;
                                })
                                .join("")}
                            </tbody>
                          </table>
                        </div>`
                      : ""
                  }
                  ${
                    suspendedStudents.length
                      ? `<h4 style="margin:8px 0 10px; font-size:0.95rem;">Currently Suspended Accounts (${suspendedStudents.length})</h4>
                         <div class="lms-table-wrap br-table-shell">
                          <table class="lms-table">
                            <thead>
                              <tr>
                                <th>Student</th>
                                <th>Type &amp; Date Suspended</th>
                                <th>Admin Reason</th>
                                <th style="text-align:right;">Direct Control</th>
                              </tr>
                            </thead>
                            <tbody>
                              ${suspendedStudents
                                .map(
                                  (stu) => `
                                  <tr>
                                    <td>
                                      <div class="lms-book-cell">
                                        <strong>${escapeHtml(stu.fullName)}</strong>
                                        <span class="stu-id-badge">${escapeHtml(stu.studentId || stu.id)}</span>
                                      </div>
                                    </td>
                                    <td>
                                      <span class="status-badge ${stu.suspension_type === "overdue" ? "status-due-soon" : "status-overdue"}">${escapeHtml(stu.suspension_type === "overdue" ? "Overdue" : "Violation")}</span>
                                      <div class="kiu-date-cell" style="font-size:0.78rem; color:var(--text-muted); margin-top:3px;">${escapeHtml(formatDisplayDate(stu.suspended_at))}</div>
                                    </td>
                                    <td style="max-width:300px; font-size:0.82rem;">${escapeHtml(stu.suspension_reason || "—")}</td>
                                    <td style="text-align:right;">
                                      <button type="button" class="admin-row-btn is-teal" data-sp-restore="${escapeHtml(stu.id)}">Restore Portal Access</button>
                                    </td>
                                  </tr>
                                `
                                )
                                .join("")}
                            </tbody>
                          </table>
                        </div>`
                      : ""
                  }
                `
            }
          </div>

          ${
            overdueHoldCandidates.length
              ? `
                <div class="portal-panel-box">
                  <div class="portal-panel-head">
                    <div>
                      <h3>Overdue &gt; 5 Days Alert Queue (${overdueHoldCandidates.length})</h3>
                      <p>Students with active overdue books exceeding 5 days.</p>
                    </div>
                  </div>
                  <div class="lms-table-wrap br-table-shell">
                    <table class="lms-table">
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Overdue Summary</th>
                          <th style="text-align:right;">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${overdueHoldCandidates
                          .map(
                            (stu) => `
                            <tr>
                              <td>
                                <div class="lms-book-cell">
                                  <strong>${escapeHtml(stu.fullName)}</strong>
                                  <span class="stu-id-badge">${escapeHtml(stu.studentId || stu.id)}</span>
                                </div>
                              </td>
                              <td>${Number(stu.maxOverdueDays || 0)} days overdue · Fine Rs. ${Number(stu.overdueFineTotal || 0).toLocaleString("en-US")}${Number(stu.extraFeeTotal || 0) > 0 ? ` + Extra Rs. ${Number(stu.extraFeeTotal).toLocaleString("en-US")}` : ""}</td>
                              <td style="text-align:right;">
                                <button type="button" class="admin-row-btn is-danger" data-sp-ov-suspend="${escapeHtml(stu.id)}">Suspend Portal</button>
                              </td>
                            </tr>
                          `
                          )
                          .join("")}
                      </tbody>
                    </table>
                  </div>
                </div>
              `
              : ""
          }
        </div>
      `;

      const dsSelect = bodyEl.querySelector("#ads-student");
      const dsSearch = bodyEl.querySelector("#ads-search");
      const dsType = bodyEl.querySelector("#ads-type");
      const dsFeeRow = bodyEl.querySelector("#adm-ds-fee-row");
      const syncDirectFeeVisibility = () => {
        if (!dsFeeRow || !dsType) return;
        dsFeeRow.hidden = dsType.value !== "overdue";
      };
      dsType?.addEventListener("change", syncDirectFeeVisibility);
      syncDirectFeeVisibility();
      dsSearch?.addEventListener("input", () => {
        if (dsSelect) dsSelect.innerHTML = renderDirectOptions(dsSearch.value);
      });

      const wireAllStudentsActions = (scopeEl) => {
        scopeEl?.querySelectorAll("[data-sp-all-suspend]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const stu = stuAllMap.get(btn.getAttribute("data-sp-all-suspend"));
            if (!stu) return;
            const isOverdue = Number(stu.maxOverdueDays || 0) > 5;
            openSuspendModal({
              studentId: stu.id,
              studentName: stu.fullName,
              studentCode: stu.studentId,
              defaultType: isOverdue ? "overdue" : "violation",
              defaultReason: isOverdue
                ? `Overdue book and fees exceeding 5 days (${Number(stu.maxOverdueDays || 0)} days overdue).`
                : "",
            });
          });
        });

        scopeEl?.querySelectorAll("[data-sp-restore]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            btn.disabled = true;
            try {
              await store.reactivateStudentAdmin(btn.getAttribute("data-sp-restore"), "");
              showToast("Student portal access restored.");
              await Promise.all([loadAndRender(), shell?.refreshCounts?.()]);
            } catch (err) {
              btn.disabled = false;
              showToast(err.message || "Cannot restore student portal.");
            }
          });
        });
      };

      const allStuSearchEl = bodyEl.querySelector("#adm-sp-all-search");
      const allStuFilterEl = bodyEl.querySelector("#adm-sp-all-filter");
      const allStuTbodyEl = bodyEl.querySelector("#adm-sp-all-tbody");
      const allStuShownEl = bodyEl.querySelector("#adm-sp-all-shown");

      const refreshAllStuDirectory = () => {
        if (!allStuTbodyEl) return;
        const filtered = filterAllSuspensionStudents(allStuSearchEl?.value || "", allStuFilterEl?.value || "all");
        allStuTbodyEl.innerHTML = renderAllStudentsSuspensionRows(filtered);
        if (allStuShownEl) {
          allStuShownEl.textContent = `Showing ${filtered.length} of ${totalRegisteredStudents}`;
        }
        wireAllStudentsActions(allStuTbodyEl);
      };

      allStuSearchEl?.addEventListener("input", refreshAllStuDirectory);
      allStuFilterEl?.addEventListener("change", refreshAllStuDirectory);
      wireAllStudentsActions(allStuTbodyEl);

      bodyEl.querySelectorAll("[data-sp-nav]").forEach((el) => {
        el.addEventListener("click", (e) => {
          e.preventDefault();
          navigate(el.getAttribute("data-sp-nav"));
        });
      });

      bodyEl.querySelectorAll("[data-sp-download]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          try {
            await store.downloadAppealFile(btn.getAttribute("data-sp-download"), btn.getAttribute("data-sp-fname") || "apology-file");
          } catch (err) {
            showToast(err.message || "Could not download apology file.");
          }
        });
      });

      const appealMap = new Map(appeals.map((a) => [a.id, a]));
      bodyEl.querySelectorAll("[data-sp-approve]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          btn.textContent = "Restoring...";
          try {
            await store.resolveAppealAdmin(btn.getAttribute("data-sp-approve"), "approve", "");
            showToast("Portal access restored and student notified.");
            await Promise.all([loadAndRender(), shell?.refreshCounts?.()]);
          } catch (err) {
            btn.disabled = false;
            showToast(err.message || "Could not approve appeal.");
          }
        });
      });

      bodyEl.querySelectorAll("[data-sp-reject]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const apl = appealMap.get(btn.getAttribute("data-sp-reject"));
          if (apl) openRejectModal(apl);
        });
      });

      bodyEl.querySelectorAll("#adm-suspended-appeals-card [data-sp-restore]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          try {
            await store.reactivateStudentAdmin(btn.getAttribute("data-sp-restore"), "");
            showToast("Student portal access restored.");
            await Promise.all([loadAndRender(), shell?.refreshCounts?.()]);
          } catch (err) {
            btn.disabled = false;
            showToast(err.message || "Cannot restore student portal.");
          }
        });
      });

      const vrMap = new Map(violationReports.map((r) => [r.id, r]));
      bodyEl.querySelectorAll("[data-sp-vr-suspend]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const vr = vrMap.get(btn.getAttribute("data-sp-vr-suspend"));
          if (!vr) return;
          openSuspendModal({
            studentId: vr.student_id,
            studentName: vr.studentName || vr.studentCode || vr.student_id,
            studentCode: vr.studentCode,
            defaultType: "violation",
            defaultReason: `${vr.reason}${vr.details ? `: ${vr.details}` : ""}`,
            reportId: vr.id,
          });
        });
      });

      bodyEl.querySelectorAll("[data-sp-vr-dismiss]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          try {
            await store.dismissViolationReport(btn.getAttribute("data-sp-vr-dismiss"));
            showToast("Violation report dismissed.");
            await Promise.all([loadAndRender(), shell?.refreshCounts?.()]);
          } catch (err) {
            btn.disabled = false;
            showToast(err.message || "Could not dismiss report.");
          }
        });
      });

      const ovMap = new Map(overdueHoldCandidates.map((s) => [s.id, s]));
      bodyEl.querySelectorAll("[data-sp-ov-suspend]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const stu = ovMap.get(btn.getAttribute("data-sp-ov-suspend"));
          if (!stu) return;
          openSuspendModal({
            studentId: stu.id,
            studentName: stu.fullName,
            studentCode: stu.studentId,
            defaultType: "overdue",
            defaultReason: `Overdue book and fees exceeding 5 days (${Number(stu.maxOverdueDays || 0)} days overdue).`,
          });
        });
      });

      bodyEl.querySelector("#adm-direct-susp-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const form = e.target;
        const errEl = bodyEl.querySelector("#adm-ds-err");
        const submitBtn = bodyEl.querySelector("#ads-submit");
        if (errEl) errEl.hidden = true;
        const sid = form.studentId.value;
        const reason = form.reason.value.trim();
        if (!sid || !reason) {
          if (errEl) {
            errEl.textContent = "Select a registered student and enter a mandatory suspension reason.";
            errEl.hidden = false;
          }
          return;
        }
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Suspending...";
        }
        try {
          await store.suspendStudentAdmin(sid, {
            suspensionType: form.suspensionType.value,
            reason,
            overdueFine: Number(form.overdueFine?.value || 0),
            extraFee: Number(form.extraFee?.value || 0),
          });
          showToast("Student portal suspended.");
          await Promise.all([loadAndRender(), shell?.refreshCounts?.()]);
        } catch (err) {
          if (errEl) {
            errEl.textContent = err.message || "Could not suspend student.";
            errEl.hidden = false;
          }
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Suspend Student Portal";
          }
        }
      });
    } catch (err) {
      bodyEl.innerHTML = `<div class="portal-panel-box"><div class="alert alert-error">${escapeHtml(err.message || "Could not load suspensions workspace.")}</div></div>`;
    }
  }

  await loadAndRender();
}
