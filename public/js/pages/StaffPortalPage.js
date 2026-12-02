import { CATEGORIES, RESOURCE_TYPES, store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";
import { TRASH_ICON, openBulkMessageModal, openConfirmDeleteModal, openSendMessageModal, renderAdminSidebarShell } from "../components/AdminSidebar.js";
import { openAddEditResourceModal } from "../components/ResourceModal.js";
import { renderInteractiveMessageCard, wireInteractiveMessageCards } from "../components/MessageCards.js";
import { renderStudentVerificationsView } from "../components/VerificationQueue.js";
import { renderEmptyState, renderSkeletonCards, renderSkeletonTableRows, renderSkeletonWorkspace, renderTableEmptyState } from "../components/PortalUI.js";
import { renderBookRequestsQueueView, renderMessagesCenterView } from "./AdminPortalPages.js";
import { renderBorrowingWorkbench } from "./BorrowingAdminPage.js";
import { formatDisplayDate } from "../../demo-data.js";
import { animateKpiCountUp, applyStaggeredCardEntrances } from "../utils/motion.js";

const KPI_SVGS = {
  book: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  alert: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  mail: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`,
  users: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>`,
  layers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
};

const DUTY_META = {
  "Circulation Desk": {
    badge: "CIRCULATION DESK SECTION",
    officerTitle: "Circulation Desk Officer",
    summary: "Manage online book borrow approvals, campus shelf issue/returns, Rs. 50/day overdue alerts, and student pickup notices.",
    primaryCtaLabel: "Review Online Borrow Approvals →",
    primaryCtaHref: "/staff-portal?section=borrowings&tab=pending",
    allowedSections: new Set(["overview", "borrowings", "clearances", "directory", "messages", "notices"]),
    responsibilities: [
      { title: "Online Borrow Approvals", desc: "Approve or decline student reservation requests and dispatch Ready-for-Pickup notices.", href: "/staff-portal?section=borrowings&tab=pending" },
      { title: "Issue & Return Desk", desc: "Check out physical volumes to students and process shelf returns cleanly.", href: "/staff-portal?section=borrowings&tab=current" },
      { title: "Overdue Fine Alerts (Rs. 50/day)", desc: "Track overdue books, compute accrued fines, and send direct Inbox alerts.", href: "/staff-portal?section=borrowings&tab=overdue" },
      { title: "Pickup & Fine Notices", desc: "Send official circulation messages directly to verified student LMS inboxes.", href: "/staff-portal?section=messages" },
      { title: "Overdue Clearances", desc: "Confirm returned books and paid fees for suspended students or report violations.", href: "/staff-portal?section=clearances" },
    ],
    restrictedNote: "Catalog CRUD, Student Verifications, and Admin Staff Settings are restricted to their respective sections and Super Admin.",
  },
  "Technical & Cataloging": {
    badge: "TECHNICAL & CATALOGING SECTION",
    officerTitle: "Technical & Cataloging Officer",
    summary: "Maintain KIU physical & digital catalog entries, ISBN/classification metadata, and fulfill missing student book acquisition requests.",
    primaryCtaLabel: "Open Catalog Manager →",
    primaryCtaHref: "/staff-portal?section=catalog",
    allowedSections: new Set(["overview", "catalog", "requests", "clearances", "directory", "notices"]),
    responsibilities: [
      { title: "Catalog Manager (Add & Edit)", desc: "Add physical textbooks, faculty notes (DOCX), past papers, research briefs, and e-books (PDF).", href: "/staff-portal?section=catalog" },
      { title: "Classification & ISBN Maintenance", desc: "Update academic categories, author metadata, ISBN codes, and shelf availability.", href: "/staff-portal?section=catalog" },
      { title: "Missing Book Requests Queue", desc: "Process student acquisition submissions (Received → Under Processing → Done) with instant notifications.", href: "/staff-portal?section=requests" },
      { title: "Clearances & Violations", desc: "Submit policy violation reports to Library Administration for review.", href: "/staff-portal?section=clearances" },
    ],
    restrictedNote: "Circulation Borrowing Approvals, Student Verifications, and User Account deletions remain restricted.",
  },
  "Reference & Student Support": {
    badge: "REFERENCE & STUDENT SUPPORT SECTION",
    officerTitle: "Reference & Student Support Officer",
    summary: "Verify new KIU student registrations, resolve Reference & Contact Inquiries from /about, and assist scholars via OPAC support messaging.",
    primaryCtaLabel: "Review Student Verifications →",
    primaryCtaHref: "/staff-portal?section=verifications",
    allowedSections: new Set(["overview", "verifications", "inquiries", "directory", "clearances", "messages", "notices"]),
    responsibilities: [
      { title: "New Student Verification Queue", desc: "Review pending 2025-KIU-BSxxxx registrations, approve portal access, and dispatch Welcome Inbox notices.", href: "/staff-portal?section=verifications" },
      { title: "Reference & Contact Inquiries", desc: "Respond to reference questions and /about campus desk inquiries submitted by students and guests.", href: "/staff-portal?section=inquiries" },
      { title: "Student Directory & OPAC Support", desc: "Look up student profiles and send OPAC orientation or scholarly reference messages.", href: "/staff-portal?section=directory" },
      { title: "Overdue Clearances", desc: "Verify overdue book returns & fees for suspended students or report violations to Admin.", href: "/staff-portal?section=clearances" },
    ],
    restrictedNote: "Circulation Borrowing Issue/Returns, Catalog deletions, and Super Admin controls remain restricted.",
  },
};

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

export async function renderStaffPortalPage(mount, navigate) {
  const user = store.user || {};
  const duty = user.role === "admin" ? "Circulation Desk" : store.getStaffDuty();
  const cfg = DUTY_META[duty] || DUTY_META["Circulation Desk"];

  const params = new URLSearchParams(window.location.search);
  const rawSection = (params.get("section") || "overview").trim().toLowerCase();
  const tabParam = (params.get("tab") || "").trim().toLowerCase();

  let activeKey = "overview";
  if (rawSection === "borrowings") {
    activeKey = tabParam === "pending" ? "borrowings_pending" : "borrowings_desk";
  } else if (["catalog", "requests", "verifications", "inquiries", "directory", "clearances", "messages", "notices"].includes(rawSection)) {
    activeKey = rawSection;
  }

  let topbarTitle = "My Assigned Duty & Tasks";
  let actionsHtml = `
    <a href="/staff-portal?section=clearances" class="btn btn-outline btn-sm" data-staff-nav="/staff-portal?section=clearances">⚠ Report Student Violation</a>
    <a href="${cfg.primaryCtaHref}" class="btn btn-gold-gloss btn-sm" data-staff-nav="${cfg.primaryCtaHref}">${escapeHtml(cfg.primaryCtaLabel)}</a>
  `;
  if (rawSection === "borrowings") {
    topbarTitle = tabParam === "pending" ? "Online Borrow Approvals" : "Circulation & Overdue Desk";
    actionsHtml = `
      <button type="button" class="btn btn-gold-gloss btn-sm" id="br-issue-btn">+ Issue Book</button>
      <button type="button" class="btn btn-outline btn-sm" id="br-return-btn">↩ Return Book</button>
      <button type="button" class="btn br-overdue-btn btn-sm" id="br-view-overdue-btn">
        <span>⚠ Overdue Alerts</span>
        <span class="br-hero-count-pill" id="br-hero-overdue-pill" hidden>0</span>
      </button>
    `;
  } else if (rawSection === "catalog") {
    topbarTitle = "Technical & Cataloging — Catalog Manager";
    actionsHtml = `<button type="button" class="btn btn-gold-gloss btn-sm" id="stf-cat-add-top">+ Add Book / Resource</button>`;
  } else if (rawSection === "requests") {
    topbarTitle = "Missing Book Requests Queue";
    actionsHtml = `<button type="button" class="btn btn-outline btn-sm" id="adm-refresh-req-btn">Refresh Queue</button>`;
  } else if (rawSection === "verifications") {
    topbarTitle = "Student Verifications Queue";
    actionsHtml = `<a href="/staff-portal?section=directory" class="btn btn-outline btn-sm" data-staff-nav="/staff-portal?section=directory">Student Directory →</a>`;
  } else if (rawSection === "inquiries") {
    topbarTitle = "Reference & Contact Inquiries Inbox";
    actionsHtml = `<button type="button" class="btn btn-outline btn-sm" id="stf-inq-refresh-btn">Refresh Inquiries</button>`;
  } else if (rawSection === "directory") {
    topbarTitle = "Registered Students Directory";
    actionsHtml = `<a href="/staff-portal?section=clearances" class="btn btn-gold-gloss btn-sm" data-staff-nav="/staff-portal?section=clearances">⚠ Report Student Violation</a>`;
  } else if (rawSection === "clearances") {
    topbarTitle = "Violation Reports & Clearances";
    actionsHtml = `<a href="/staff-portal?section=directory" class="btn btn-outline btn-sm" data-staff-nav="/staff-portal?section=directory">Registered Students →</a>`;
  } else if (rawSection === "messages") {
    topbarTitle = duty === "Circulation Desk" ? "Pickup & Fine Notices" : "OPAC Support Messaging";
    actionsHtml = `<a href="/staff-portal" class="btn btn-outline btn-sm" data-staff-nav="/staff-portal">← Assigned Duty Overview</a>`;
  } else if (rawSection === "notices") {
    topbarTitle = "Library Notices & Announcements";
    actionsHtml = `<a href="/staff-portal" class="btn btn-outline btn-sm" data-staff-nav="/staff-portal">← Assigned Duty Overview</a>`;
  }

  const shell = renderAdminSidebarShell(
    mount,
    {
      activeKey,
      kicker: `KIU Library Staff · ${duty}`,
      title: topbarTitle,
      actionsHtml,
    },
    navigate
  );

  const bodyEl = shell.workspaceBodyEl;
  if (!bodyEl) return;

  mount.querySelectorAll("[data-staff-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(el.getAttribute("data-staff-nav"));
    });
  });

  if (user.role === "staff" && !cfg.allowedSections.has(rawSection)) {
    bodyEl.innerHTML = `
      <div class="portal-panel-box">
        <div class="staff-restricted-box">
          <span class="role-badge staff">Duty Boundary Enforced</span>
          <h3>Section Not Assigned to ${escapeHtml(duty)}</h3>
          <p>
            Your account is assigned to <strong>${escapeHtml(duty)}</strong>. Access to <code>${escapeHtml(rawSection)}</code> is restricted to its designated library section or Super Admin.
          </p>
          <a href="/staff-portal" class="btn btn-primary btn-sm" data-staff-nav="/staff-portal">← Return to My Assigned Duty Overview</a>
        </div>
      </div>
    `;
    bodyEl.querySelectorAll("[data-staff-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(el.getAttribute("data-staff-nav"));
      });
    });
    return;
  }

  if (rawSection === "borrowings") {
    await renderBorrowingWorkbench(mount, bodyEl, shell, tabParam);
    return;
  }
  if (rawSection === "requests") {
    await renderBookRequestsQueueView(mount, bodyEl, shell);
    return;
  }
  if (rawSection === "verifications") {
    await renderStudentVerificationsView(bodyEl, shell);
    return;
  }
  if (rawSection === "messages") {
    await renderMessagesCenterView(bodyEl, shell);
    return;
  }
  if (rawSection === "catalog") {
    await renderStaffCatalogManager(mount, bodyEl, shell);
    return;
  }
  if (rawSection === "inquiries") {
    await renderReferenceInquiriesView(mount, bodyEl, shell);
    return;
  }
  if (rawSection === "directory") {
    await renderReferenceDirectoryView(bodyEl, shell);
    return;
  }
  if (rawSection === "clearances") {
    await renderStaffClearancesView(bodyEl, shell, duty);
    return;
  }
  if (rawSection === "notices") {
    await renderStaffNoticesView(bodyEl);
    return;
  }

  await renderStaffOverview(bodyEl, user, duty, cfg, shell, navigate);
}

async function renderStaffOverview(bodyEl, user, duty, cfg, shell, navigate) {
  bodyEl.innerHTML = renderSkeletonWorkspace();

  let analytics = null;
  try {
    analytics = await store.getManagementAnalytics();
  } catch (err) {
    bodyEl.innerHTML = `<div class="portal-panel-box"><div class="alert alert-error">${escapeHtml(err.message || "Could not load Staff Portal metrics.")}</div></div>`;
    return;
  }
  if (!document.body.contains(bodyEl)) return;

  const s = store.getSharedMetrics(analytics.summary || {});
  const todayStr = new Date().toISOString().slice(0, 10);

  let openTaskCount = 0;
  let kpiCards = [];
  let dutyCounts = [];
  if (duty === "Circulation Desk") {
    openTaskCount = Number(s.pendingOnlineBookings || 0) + Number(s.overdueBorrowings || 0);
    const hasOverdue = Number(s.overdueBorrowings || 0) > 0 || Number(s.totalOverdueFines || 0) > 0;
    kpiCards = [
      { tone: "navy", quiet: Number(s.pendingOnlineBookings || 0) === 0, label: "Online Borrow Requests", value: s.pendingOnlineBookings || 0, sub: "Awaiting pickup confirmation", svg: KPI_SVGS.clock },
      { tone: "slate", quiet: Number(s.activeBorrowings || 0) === 0, label: "Active Circulation", value: s.activeBorrowings || 0, sub: "Checked out across campus", svg: KPI_SVGS.book },
      { tone: hasOverdue ? "danger" : "slate", quiet: !hasOverdue, label: `Due Alerts & Fines <button type="button" class="kpi-info-tip" title="Fine policy: Rs. 50 per day overdue after the due date." aria-label="Fine policy: Rs. 50 per day overdue">ⓘ</button>`, value: `${s.overdueBorrowings || 0} overdue · Rs. ${Number(s.totalOverdueFines || 0).toLocaleString("en-US")}`, sub: Number(s.overdueBorrowings || 0) > 0 ? "Overdue notice follow-up needed" : "All active borrowings within due date", svg: KPI_SVGS.alert, isHtmlLabel: true, duo: true },
      { tone: "navy", quiet: Number(s.totalStudents || 0) === 0, label: "Total Registered Students", value: Number(s.totalStudents || 0).toLocaleString("en-US"), sub: "Enrolled KIU library members", svg: KPI_SVGS.users },
    ];
    dutyCounts = [
      Number(s.pendingOnlineBookings || 0),
      Number(s.activeBorrowings || 0),
      Number(s.overdueBorrowings || 0),
      Number(s.unreadMessages || 0),
      Number(s.staffClearanceQueue || 0),
    ];
  } else if (duty === "Technical & Cataloging") {
    openTaskCount = Number(s.pendingBookRequests || 0);
    kpiCards = [
      { tone: "navy", quiet: Number(s.totalCatalog || 0) === 0, label: "Total Books & Inventory", value: Number(s.totalCatalog || 0).toLocaleString("en-US"), sub: "Physical & digital resources", svg: KPI_SVGS.layers },
      { tone: "slate", quiet: Number(s.physicalBooks || 0) === 0, label: "Physical Shelf Volumes", value: s.physicalBooks || 0, sub: `${s.availablePhysical || 0} currently on shelf`, svg: KPI_SVGS.book },
      { tone: "navy", quiet: Number(s.totalStudents || 0) === 0, label: "Total Registered Students", value: Number(s.totalStudents || 0).toLocaleString("en-US"), sub: "Enrolled KIU library members", svg: KPI_SVGS.users },
      { tone: "slate", quiet: Number(s.pendingBookRequests || 0) === 0, label: "Missing Book Requests", value: s.pendingBookRequests || 0, sub: "Student submissions queued", svg: KPI_SVGS.clock },
    ];
    dutyCounts = [
      Number(s.totalCatalog || 0),
      Number(s.physicalBooks || 0),
      Number(s.pendingBookRequests || 0),
      Number(s.pendingViolations || 0),
    ];
  } else {
    openTaskCount = Number(s.pendingVerifications || 0) + Number(s.inquiriesCount || 0) + Number(s.staffClearanceQueue || 0);
    const verifiedCount = Math.max(0, Number(s.totalStudents || 0) - Number(s.pendingVerifications || 0));
    kpiCards = [
      { tone: "navy", quiet: Number(s.pendingVerifications || 0) === 0, label: "Pending Verifications", value: s.pendingVerifications || 0, sub: "New student accounts awaiting approval", svg: KPI_SVGS.shield },
      { tone: "slate", quiet: Number(s.totalStudents || 0) === 0, label: "Total Registered Students", value: Number(s.totalStudents || 0).toLocaleString("en-US"), sub: `${verifiedCount} verified · ${s.pendingVerifications || 0} pending`, svg: KPI_SVGS.users },
      { tone: "navy", quiet: Number(s.inquiriesCount || 0) === 0, label: "Contact Inquiries (/about)", value: s.inquiriesCount || 0, sub: "Campus & reference inquiries", svg: KPI_SVGS.mail },
      { tone: "slate", quiet: Number(s.sentMessages || 0) === 0, label: "OPAC Support Notices", value: s.sentMessages || 0, sub: "Delivered to Student Inbox", svg: KPI_SVGS.mail },
    ];
    dutyCounts = [
      Number(s.pendingVerifications || 0),
      Number(s.openInquiries || s.inquiriesCount || 0),
      Number(s.totalStudents || 0),
      Number(s.staffClearanceQueue || 0),
    ];
  }

  bodyEl.innerHTML = `
    <div class="staff-overview-stack">
      <section class="staff-duty-banner">
        <div class="staff-duty-banner-copy">
          <div class="staff-duty-badge-row">
            <span class="staff-duty-pill">${escapeHtml(cfg.badge)}</span>
            <span class="staff-shift-pill kiu-date-cell">Shift Date: ${escapeHtml(formatDisplayDate(todayStr))}</span>
            <span class="demo-data-badge">Demo data</span>
          </div>
          <h2>${escapeHtml(user.fullName || cfg.officerTitle)}</h2>
          <p class="staff-duty-role-line">${escapeHtml(cfg.officerTitle)} · ${escapeHtml(cfg.summary)}</p>
        </div>
        <div class="staff-duty-banner-actions">
          <div class="staff-queue-pill">
            <span>Duty Queue</span>
            <strong>${openTaskCount} item${openTaskCount === 1 ? "" : "s"}</strong>
          </div>
          <a href="${cfg.primaryCtaHref}" class="btn btn-gold-gloss btn-sm" data-stf-jump="${cfg.primaryCtaHref}">${escapeHtml(cfg.primaryCtaLabel)}</a>
        </div>
      </section>

      <div class="portal-kpi-grid portal-kpi-grid--calm">
        ${kpiCards
          .map(
            (card) => `
            <div class="portal-kpi-card portal-kpi-card--${card.tone} portal-kpi--exec ${card.quiet ? "is-kpi-quiet" : ""}">
              <div class="portal-kpi-watermark" aria-hidden="true">${card.svg}</div>
              <div class="portal-kpi-label">${card.isHtmlLabel ? card.label : escapeHtml(card.label)}</div>
              <div class="portal-kpi-value ${card.duo ? "portal-kpi-value--duo" : ""}">${escapeHtml(String(card.value))}</div>
              <div class="portal-kpi-sub">${escapeHtml(card.sub)}</div>
            </div>
          `
          )
          .join("")}
      </div>

      <div class="portal-panel-box">
        <div class="portal-panel-head">
          <div>
            <h3>My Assigned Library Section &amp; Quick Modules</h3>
            <p>Click any module below to jump straight into your active queue.</p>
          </div>
        </div>

        <div class="staff-modules-grid">
          ${cfg.responsibilities
            .map(
              (item, idx) => `
              <a href="${item.href}" class="staff-module-card" role="button" tabindex="0" data-stf-jump="${item.href}">
                <div class="staff-module-top">
                  <strong>${escapeHtml(item.title)}</strong>
                  <span>${dutyCounts[idx] != null ? `${Number(dutyCounts[idx]).toLocaleString("en-US")} · ` : ""}Open →</span>
                </div>
                <p>${escapeHtml(item.desc)}</p>
              </a>
            `
            )
            .join("")}
        </div>

        <div class="staff-boundary-note">
          <strong>Role Boundary Policy:</strong> ${escapeHtml(cfg.restrictedNote)}
        </div>
      </div>
    </div>
  `;

  applyStaggeredCardEntrances(bodyEl);
  animateKpiCountUp(bodyEl, ".portal-kpi-value");

  bodyEl.querySelectorAll("[data-stf-jump]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(el.getAttribute("data-stf-jump"));
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        navigate(el.getAttribute("data-stf-jump"));
      }
    });
  });
}

async function renderStaffCatalogManager(mount, bodyEl, shell) {
  const state = { q: "", category: "", type: "", status: "", sort: "recent", page: 1 };

  const openCatalogModal = (existingBook = null) => {
    openAddEditResourceModal({
      existingBook,
      kicker: "Technical & Cataloging Section",
      onSaved: async () => {
        await Promise.all([loadCatalogRows(), shell.refreshCounts()]);
      },
    });
  };

  bodyEl.innerHTML = `
    <div class="portal-panel-box">
      <div class="portal-panel-head">
        <div>
          <h3>Technical &amp; Cataloging — Inventory Manager</h3>
          <p>Add physical textbooks or digital resources (PDF/DOCX), update ISBN classifications, and maintain subject categories.</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="stf-cat-add-btn">+ Add Book / Resource</button>
      </div>

      <div class="mgmt-cat-filters">
        <input type="search" id="stf-cat-q" class="form-input" placeholder="Search title, author, or ISBN..." />
        <select id="stf-cat-sel" class="form-select">
          <option value="">All Categories</option>
          ${CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("")}
        </select>
        <select id="stf-type-sel" class="form-select">
          <option value="">All Types</option>
          ${RESOURCE_TYPES.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("")}
        </select>
        <select id="stf-status-sel" class="form-select" aria-label="Filter by Status">
          <option value="">All Statuses</option>
          <option value="Available">Available</option>
          <option value="Borrowed">Borrowed</option>
          <option value="Digital">Digital</option>
        </select>
        <select id="stf-sort-sel" class="form-select" aria-label="Sort Catalog">
          <option value="recent">Newest</option>
          <option value="title_asc">Title A–Z</option>
          <option value="title_desc">Title Z–A</option>
          <option value="category">Category</option>
          <option value="status">Status</option>
        </select>
        <div class="mgmt-cat-actions-end">
          <button type="button" class="btn btn-outline btn-sm" id="stf-cat-reset">Clear filters</button>
        </div>
      </div>

      <div id="stf-cat-count" class="br-count-text" style="margin:10px 0;"><span class="kiu-skeleton kiu-skeleton-line" style="width:210px; height:14px;"></span></div>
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
          <tbody id="stf-cat-tbody">${renderSkeletonTableRows(7, 6)}</tbody>
        </table>
      </div>
      <nav id="stf-cat-pagination" class="catalog-pagination" aria-label="Catalog pagination"></nav>
    </div>
  `;

  applyStaggeredCardEntrances(bodyEl);

  const tbody = bodyEl.querySelector("#stf-cat-tbody");
  const countEl = bodyEl.querySelector("#stf-cat-count");
  const pagEl = bodyEl.querySelector("#stf-cat-pagination");

  const resetCatalogFilters = () => {
    state.q = "";
    state.category = "";
    state.type = "";
    state.status = "";
    state.sort = "recent";
    state.page = 1;
    bodyEl.querySelector("#stf-cat-q").value = "";
    bodyEl.querySelector("#stf-cat-sel").value = "";
    bodyEl.querySelector("#stf-type-sel").value = "";
    bodyEl.querySelector("#stf-status-sel").value = "";
    bodyEl.querySelector("#stf-sort-sel").value = "recent";
    loadCatalogRows();
  };

  async function loadCatalogRows() {
    tbody.innerHTML = renderSkeletonTableRows(7, 6);
    const res = await store.listBooksPaginated({
      q: state.q,
      category: state.category,
      type: state.type,
      status: state.status,
      sort: state.sort,
      page: state.page,
      limit: 10,
    });
    if (!document.body.contains(bodyEl)) return;
    const books = res.books || [];
    const hasFilters = Boolean(state.q || state.category || state.type || state.status || state.sort !== "recent");
    countEl.textContent = `Showing ${books.length} of ${Number(res.total || 0).toLocaleString("en-US")} catalog items (Page ${res.page} of ${res.totalPages})`;

    if (!books.length) {
      tbody.innerHTML = renderTableEmptyState(7, {
        icon: "book",
        title: hasFilters ? "No matching catalog items found" : "No catalog resources found",
        message: hasFilters
          ? "Clear your search term or category filters to inspect all catalog items."
          : "Click + Add Book / Resource to add physical books or digital resources.",
        showClear: hasFilters,
      });
      tbody.querySelector("[data-clear-filters]")?.addEventListener("click", resetCatalogFilters);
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
                <button type="button" class="admin-row-btn" data-stf-edit="${escapeHtml(b.id)}">Edit</button>
                <button type="button" class="admin-row-btn is-danger" data-stf-del="${escapeHtml(b.id)}" aria-label="Delete ${escapeHtml(b.title)}" title="Delete Resource">${TRASH_ICON}</button>
              </div>
            </td>
          </tr>
        `;
        })
        .join("");

      tbody.querySelectorAll("[data-stf-edit]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const found = books.find((x) => x.id === btn.getAttribute("data-stf-edit"));
          if (found) openCatalogModal(found);
        });
      });

      tbody.querySelectorAll("[data-stf-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const found = books.find((x) => x.id === btn.getAttribute("data-stf-del"));
          if (!found) return;
          openConfirmDeleteModal({
            title: "Delete Catalog Resource?",
            message: `Remove <strong>${escapeHtml(found.title)}</strong> (<code>${escapeHtml(found.id)}</code>) from catalog?`,
            confirmLabel: "Delete Resource",
            onConfirm: async () => {
              await store.deleteBookAdmin(found.id);
              showToast(`Removed "${found.title}" from catalog.`);
              await Promise.all([loadCatalogRows(), shell.refreshCounts()]);
            },
          });
        });
      });
    }

    pagEl.innerHTML =
      res.totalPages <= 1
        ? ""
        : `
          <button type="button" class="btn btn-outline btn-sm" ${res.page <= 1 ? "disabled" : ""} data-stf-page="${res.page - 1}">← Prev</button>
          <span class="br-page-pill">Page ${res.page} / ${res.totalPages}</span>
          <button type="button" class="btn btn-outline btn-sm" ${res.page >= res.totalPages ? "disabled" : ""} data-stf-page="${res.page + 1}">Next →</button>
        `;
    pagEl.querySelectorAll("[data-stf-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.page = Number(btn.getAttribute("data-stf-page") || 1);
        loadCatalogRows();
      });
    });
  }

  let deb = null;
  bodyEl.querySelector("#stf-cat-q")?.addEventListener("input", (e) => {
    state.q = e.target.value;
    state.page = 1;
    clearTimeout(deb);
    deb = setTimeout(loadCatalogRows, 180);
  });
  bodyEl.querySelector("#stf-cat-sel")?.addEventListener("change", (e) => {
    state.category = e.target.value;
    state.page = 1;
    loadCatalogRows();
  });
  bodyEl.querySelector("#stf-type-sel")?.addEventListener("change", (e) => {
    state.type = e.target.value;
    state.page = 1;
    loadCatalogRows();
  });
  bodyEl.querySelector("#stf-status-sel")?.addEventListener("change", (e) => {
    state.status = e.target.value;
    state.page = 1;
    loadCatalogRows();
  });
  bodyEl.querySelector("#stf-sort-sel")?.addEventListener("change", (e) => {
    state.sort = e.target.value || "recent";
    state.page = 1;
    loadCatalogRows();
  });
  bodyEl.querySelector("#stf-cat-reset")?.addEventListener("click", resetCatalogFilters);

  bodyEl.querySelector("#stf-cat-add-btn")?.addEventListener("click", () => openCatalogModal(null));
  mount.querySelector("#stf-cat-add-top")?.addEventListener("click", () => openCatalogModal(null));

  await loadCatalogRows();
}

async function renderReferenceInquiriesView(mount, bodyEl, shell) {
  const filterState = { status: "", q: "" };

  bodyEl.innerHTML = `
    <div class="portal-panel-box">
      <div class="portal-panel-head">
        <div>
          <h3>Reference &amp; Contact Inquiries Inbox</h3>
          <p>Questions and campus desk requests submitted via <code>/about#contact</code>. Mark inquiries Reviewed or Resolved cleanly.</p>
        </div>
      </div>

      <div class="br-navy-header-bar" style="border-radius:12px; margin-bottom:16px;">
        <div class="br-filters-cluster" style="width:100%; justify-content:space-between;">
          <input type="search" id="stf-inq-search" class="form-input br-bar-search" style="flex:1; min-width:220px;" placeholder="Search sender name, email, Student ID, or subject..." />
          <select id="stf-inq-status" class="form-select br-bar-select">
            <option value="">All Statuses</option>
            <option value="Open">Open</option>
            <option value="Reviewed">Reviewed</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>
      </div>

      <div id="stf-inq-list-mount">
        ${renderSkeletonCards(3)}
      </div>
    </div>
  `;

  const listMount = bodyEl.querySelector("#stf-inq-list-mount");

  const resetInqFilters = () => {
    filterState.q = "";
    filterState.status = "";
    const qEl = bodyEl.querySelector("#stf-inq-search");
    const sEl = bodyEl.querySelector("#stf-inq-status");
    if (qEl) qEl.value = "";
    if (sEl) sEl.value = "";
    loadInquiries();
  };

  async function loadInquiries() {
    if (!document.body.contains(bodyEl)) return;
    listMount.innerHTML = renderSkeletonCards(3);
    try {
      const data = await store.listContactInquiries(filterState);
      const list = data.inquiries || [];
      if (!document.body.contains(bodyEl)) return;

      const hasFilters = Boolean(filterState.q || filterState.status);
      if (!list.length) {
        listMount.innerHTML = renderEmptyState({
          icon: "mail",
          title: hasFilters ? "No reference inquiries matched your filter" : "No reference inquiries right now",
          message: hasFilters
            ? "Clear your search query or status filter to view all campus inquiries."
            : "Public & student inquiries submitted via the Contact form on <code>/about#contact</code> appear here.",
          showClear: hasFilters,
        });
        listMount.querySelector("[data-clear-filters]")?.addEventListener("click", resetInqFilters);
        return;
      }

      const pinnedInqIds = new Set();
      const inqMap = new Map(list.map((inq) => [inq.id, inq]));
      listMount.innerHTML = `
        <div class="kiu-msg-list">
          ${list
            .map((inq) => {
              const st = inq.status || "Open";
              const tone = st === "Resolved" ? "resolved" : st === "Reviewed" ? "reviewed" : "open";
              const details = [
                { label: "Email", value: inq.email || "" },
                inq.student_id ? { label: "Student ID", value: inq.student_id } : null,
                inq.resolved_by ? { label: "Handled By", value: inq.resolved_by } : null,
                inq.staff_note ? { label: "Staff Note", value: inq.staff_note } : null,
              ].filter(Boolean);
              return renderInteractiveMessageCard({
                id: inq.id,
                category: "Inquiry",
                subject: inq.subject,
                body: inq.message,
                createdAt: inq.created_at,
                senderName: inq.name || "KIU Visitor",
                senderRole: inq.student_id ? "Student Inquiry" : "Campus Inquiry",
                isUnread: st === "Open" ? true : null,
                statusLabel: st,
                statusTone: tone,
                extraDetails: details,
                pinned: pinnedInqIds.has(inq.id),
                extraBodyHtml: `
                  <div class="kiu-msg-inq-controls">
                    <select class="form-select form-select--sm" style="max-width:150px;" data-inq-sel="${escapeHtml(inq.id)}">
                      ${["Open", "Reviewed", "Resolved"].map((opt) => `<option value="${opt}" ${st === opt ? "selected" : ""}>${opt}</option>`).join("")}
                    </select>
                    <input type="text" class="form-input form-input--sm" data-inq-note="${escapeHtml(inq.id)}" value="${escapeHtml(inq.staff_note || "")}" placeholder="Staff resolution note..." />
                    <button type="button" class="btn btn-primary btn-sm" data-inq-save="${escapeHtml(inq.id)}">Save Status</button>
                  </div>
                `,
                actionsHtml: `<button type="button" class="btn btn-outline btn-sm" data-inq-reply="${escapeHtml(inq.id)}">Reply</button>`,
              });
            })
            .join("")}
        </div>
      `;

      wireInteractiveMessageCards(listMount, {
        onPinOpen: (id) => pinnedInqIds.add(id),
        onCollapse: (id) => pinnedInqIds.delete(id),
      });

      listMount.querySelectorAll("[data-inq-reply]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const inq = inqMap.get(btn.getAttribute("data-inq-reply"));
          if (!inq) return;
          if (inq.student_id) {
            openSendMessageModal({
              studentId: inq.student_id,
              studentName: inq.name || inq.student_id,
              defaultCategory: "General",
              defaultSubject: `Re: ${inq.subject || "Your Library Inquiry"}`,
              title: `Reply to ${inq.name || inq.student_id}`,
            });
          } else {
            const noteEl = listMount.querySelector(`[data-inq-note="${CSS.escape(inq.id)}"]`);
            noteEl?.focus();
            showToast(`Prepared reply note for ${inq.email || inq.name}.`);
          }
        });
      });

      listMount.querySelectorAll("[data-inq-save]").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          const inqId = btn.getAttribute("data-inq-save");
          const statusVal = listMount.querySelector(`[data-inq-sel="${CSS.escape(inqId)}"]`)?.value || "Reviewed";
          const noteVal = listMount.querySelector(`[data-inq-note="${CSS.escape(inqId)}"]`)?.value.trim() || "";
          btn.disabled = true;
          btn.textContent = "Saving...";
          try {
            await store.updateContactInquiryStatus(inqId, statusVal, noteVal);
            showToast(`Inquiry ${inqId} updated to "${statusVal}".`);
            await Promise.all([loadInquiries(), shell.refreshCounts()]);
          } catch (err) {
            btn.disabled = false;
            btn.textContent = "Save Status";
            showToast(err.message || "Could not update inquiry.");
          }
        });
      });
    } catch (err) {
      listMount.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message || "Could not load inquiries.")}</div>`;
    }
  }

  let deb = null;
  bodyEl.querySelector("#stf-inq-search")?.addEventListener("input", (e) => {
    filterState.q = e.target.value;
    clearTimeout(deb);
    deb = setTimeout(loadInquiries, 180);
  });
  bodyEl.querySelector("#stf-inq-status")?.addEventListener("change", (e) => {
    filterState.status = e.target.value;
    loadInquiries();
  });
  mount.querySelector("#stf-inq-refresh-btn")?.addEventListener("click", loadInquiries);

  await loadInquiries();
}

async function renderReferenceDirectoryView(bodyEl, shell) {
  const filterState = { q: "", status: "", page: 1, selectedIds: new Set() };

  bodyEl.innerHTML = `
    <div class="portal-panel-box">
      <div class="portal-panel-head">
        <div>
          <h3>Registered Students Directory</h3>
          <p>All registered KIU students (<strong id="stf-dir-total">...</strong> total registered). Look up members, send support messages, or report rule violations to Admin.</p>
        </div>
      </div>

      <div class="br-navy-header-bar" style="border-radius:12px; margin-bottom:16px;">
        <div class="br-filters-cluster" style="width:100%; justify-content:space-between;">
          <input type="search" id="stf-dir-q" class="form-input br-bar-search" style="flex:1 1 340px; min-width:260px; max-width:none;" placeholder="Search student name, 2025-KIU-BS0000, email, or program..." />
          <select id="stf-dir-status" class="form-select br-bar-select">
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Pending">Pending Verification</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      <div id="stf-dir-bulk-bar" class="kiu-bulk-bar" hidden></div>

      <div class="lms-table-wrap br-table-shell">
        <table class="lms-table">
          <thead>
            <tr>
              <th class="kiu-check-col"><input type="checkbox" class="kiu-table-check" id="stf-dir-select-all" aria-label="Select all students" /></th>
              <th>Student ID &amp; Name</th>
              <th>Program &amp; Department</th>
              <th>Verification</th>
              <th>Active Borrowings</th>
              <th style="text-align:right;">OPAC Support</th>
            </tr>
          </thead>
          <tbody id="stf-dir-tbody">
            ${renderSkeletonTableRows(6, 5)}
          </tbody>
        </table>
      </div>
    </div>
  `;

  applyStaggeredCardEntrances(bodyEl);

  const tbody = bodyEl.querySelector("#stf-dir-tbody");
  const bulkBar = bodyEl.querySelector("#stf-dir-bulk-bar");
  const selectAllEl = bodyEl.querySelector("#stf-dir-select-all");

  function syncDirBulkBar(students = []) {
    if (!bulkBar) return;
    const visibleIds = new Set(students.map((s) => s.id));
    for (const id of Array.from(filterState.selectedIds)) {
      if (!visibleIds.has(id)) filterState.selectedIds.delete(id);
    }

    if (selectAllEl) {
      const checkedCount = students.filter((s) => filterState.selectedIds.has(s.id)).length;
      selectAllEl.checked = students.length > 0 && checkedCount === students.length;
      selectAllEl.indeterminate = checkedCount > 0 && checkedCount < students.length;
    }

    if (filterState.selectedIds.size === 0) {
      bulkBar.hidden = true;
      bulkBar.innerHTML = "";
      return;
    }

    const selectedStudents = students.filter((s) => filterState.selectedIds.has(s.id));
    bulkBar.hidden = false;
    bulkBar.innerHTML = `
      <div class="kiu-bulk-bar-left">
        <span class="kiu-bulk-count">${selectedStudents.length} selected</span>
      </div>
      <div class="kiu-bulk-bar-actions">
        <button type="button" class="btn btn-gold-gloss btn-sm" id="stf-dir-bulk-msg-btn">✉ Message Selected</button>
        <button type="button" class="btn btn-outline btn-sm" id="stf-dir-bulk-clear-btn">Clear selection</button>
      </div>
    `;

    bulkBar.querySelector("#stf-dir-bulk-clear-btn")?.addEventListener("click", () => {
      filterState.selectedIds.clear();
      tbody.querySelectorAll("[data-stf-dir-select]").forEach((cb) => {
        cb.checked = false;
      });
      syncDirBulkBar(students);
    });

    bulkBar.querySelector("#stf-dir-bulk-msg-btn")?.addEventListener("click", () => {
      openBulkMessageModal({
        recipients: selectedStudents.map((s) => ({
          studentUserId: s.id,
          studentId: s.studentId || "",
          studentName: s.fullName,
        })),
        defaultCategory: "General",
        defaultSubject: "KIU OPAC & Reference Support Update",
        defaultBody: "Assalam-o-Alaikum, Reference & Student Support staff are available at the Circulation Front Desk or via your LMS portal to help you locate open-shelf materials and OPAC citations.",
        title: "Message Selected Students",
        onSent: () => {
          filterState.selectedIds.clear();
          syncDirBulkBar(students);
          shell.refreshCounts();
        },
      });
    });
  }

  const resetDirFilters = () => {
    filterState.q = "";
    filterState.status = "";
    filterState.selectedIds.clear();
    const qEl = bodyEl.querySelector("#stf-dir-q");
    const sEl = bodyEl.querySelector("#stf-dir-status");
    if (qEl) qEl.value = "";
    if (sEl) sEl.value = "";
    loadDir();
  };

  async function loadDir() {
    filterState.selectedIds.clear();
    syncDirBulkBar([]);
    tbody.innerHTML = renderSkeletonTableRows(6, 5);
    try {
      const data = await store.listStudentsAdmin({ q: filterState.q, status: filterState.status, page: 1, limit: 150 });
      const students = data.students || [];
      if (!document.body.contains(bodyEl)) return;
      const totalEl = bodyEl.querySelector("#stf-dir-total");
      if (totalEl) totalEl.textContent = Number(data.total || students.length).toLocaleString("en-US");
      const hasFilters = Boolean(filterState.q || filterState.status);
      if (!students.length) {
        tbody.innerHTML = renderTableEmptyState(6, {
          icon: "users",
          title: hasFilters ? "No matching students found" : "No student records available",
          message: hasFilters
            ? "Clear your search term or status filter to list students."
            : "Student records will appear here once accounts are registered.",
          showClear: hasFilters,
        });
        tbody.querySelector("[data-clear-filters]")?.addEventListener("click", resetDirFilters);
        syncDirBulkBar([]);
        return;
      }

      tbody.innerHTML = students
        .map((s) => {
          const vs = s.verification_status || "Verified";
          const vCls = vs === "Verified" ? "status-available" : vs === "Rejected" ? "status-overdue" : "status-pending-approval";
          return `
            <tr>
              <td class="kiu-check-col"><input type="checkbox" class="kiu-table-check" data-stf-dir-select="${escapeHtml(s.id)}" aria-label="Select ${escapeHtml(s.fullName)}" /></td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(s.fullName)}</strong>
                  <span><code class="stu-id-badge">${escapeHtml(s.studentId || "—")}</code> · ${escapeHtml(s.email)}</span>
                </div>
              </td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(s.program || "—")}</strong>
                  <span>${escapeHtml(s.department || "—")} · ${escapeHtml(s.semester || "—")}</span>
                </div>
              </td>
              <td><span class="status-badge ${vCls}">${escapeHtml(vs)}</span></td>
              <td><strong>${Number(s.booksBorrowed || 0)}</strong> active</td>
              <td style="text-align:right; white-space:nowrap;">
                <div class="admin-action-cluster">
                  <button type="button" class="btn btn-outline btn-sm" data-opac-msg="${escapeHtml(s.id)}">Send OPAC Message</button>
                  <button type="button" class="admin-row-btn is-danger" data-stf-report="${escapeHtml(s.id)}">Report Violation</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join("");

      if (selectAllEl) {
        selectAllEl.onchange = () => {
          if (selectAllEl.checked) {
            students.forEach((s) => filterState.selectedIds.add(s.id));
          } else {
            filterState.selectedIds.clear();
          }
          tbody.querySelectorAll("[data-stf-dir-select]").forEach((cb) => {
            cb.checked = selectAllEl.checked;
          });
          syncDirBulkBar(students);
        };
      }

      tbody.querySelectorAll("[data-stf-dir-select]").forEach((cb) => {
        cb.addEventListener("change", () => {
          const id = cb.getAttribute("data-stf-dir-select");
          if (!id) return;
          if (cb.checked) filterState.selectedIds.add(id);
          else filterState.selectedIds.delete(id);
          syncDirBulkBar(students);
        });
      });

      syncDirBulkBar(students);

      tbody.querySelectorAll("[data-opac-msg]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const found = students.find((x) => x.id === btn.getAttribute("data-opac-msg"));
          if (!found) return;
          openSendMessageModal({
            studentId: found.studentId || "",
            studentUserId: found.id,
            studentName: found.fullName,
            defaultCategory: "General",
            defaultSubject: "KIU OPAC & Reference Support Update",
            defaultBody: `Assalam-o-Alaikum ${found.fullName}, Reference & Student Support staff are available at the Circulation Front Desk or via your LMS portal to help you locate open-shelf materials and OPAC citations.`,
            title: "Send OPAC Support Message",
            onSent: () => shell.refreshCounts(),
          });
        });
      });

      tbody.querySelectorAll("[data-stf-report]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const found = students.find((x) => x.id === btn.getAttribute("data-stf-report"));
          if (found) openReportViolationModal(found, shell);
        });
      });
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:24px; color:var(--badge-overdue-text);">${escapeHtml(err.message || "Could not load directory.")}</td></tr>`;
    }
  }

  let deb = null;
  bodyEl.querySelector("#stf-dir-q")?.addEventListener("input", (e) => {
    filterState.q = e.target.value;
    clearTimeout(deb);
    deb = setTimeout(loadDir, 180);
  });
  bodyEl.querySelector("#stf-dir-status")?.addEventListener("change", (e) => {
    filterState.status = e.target.value;
    loadDir();
  });

  await loadDir();
}

async function renderStaffNoticesView(bodyEl) {
  bodyEl.innerHTML = `<div class="portal-panel-box">${renderSkeletonCards(3)}</div>`;
  try {
    const items = await store.listNotifications(25);
    if (!document.body.contains(bodyEl)) return;
    bodyEl.innerHTML = `
      <div class="portal-panel-box">
        <div class="portal-panel-head">
          <div>
            <h3>Official KIU Library Notices</h3>
            <p>Current announcements published by KIU Library Administration across campus portals.</p>
          </div>
        </div>
        ${
          !items.length
            ? renderEmptyState({
                icon: "bell",
                title: "No library notices posted",
                message: "Official announcements published by KIU Administration will display here.",
              })
            : `<div class="ver-cards-grid">
                ${items
                  .map(
                    (n) => `
                    <article class="ver-card is-verified">
                      <div class="ver-card-head">
                        <div class="ver-card-name-row">
                          <strong>${escapeHtml(n.title)}</strong>
                          <span class="status-badge status-active">${escapeHtml(n.tag || "Notice")}</span>
                        </div>
                        <span class="ver-date-chip kiu-date-cell">${escapeHtml(formatDisplayDate(n.createdAt))}</span>
                      </div>
                      <p style="margin:8px 0 0; font-size:0.88rem; color:var(--text-muted); line-height:1.55;">${escapeHtml(n.message)}</p>
                    </article>
                  `
                  )
                  .join("")}
              </div>`
        }
      </div>
    `;
  } catch (err) {
    bodyEl.innerHTML = `<div class="portal-panel-box"><div class="alert alert-error">${escapeHtml(err.message || "Could not load notices.")}</div></div>`;
  }
}

function openReportViolationModal(student, shell) {
  const modalMount = document.getElementById("modal-mount");
  if (!modalMount || !student) return;
  modalMount.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="stf-vr-title">
      <div class="modal-dialog br-modal-dialog" style="max-width:520px;">
        <div class="br-modal-gold-strip" aria-hidden="true"></div>
        <div class="br-modal-navy-head">
          <div>
            <span class="br-modal-kicker">Library Rules &amp; Conduct Escalation</span>
            <h2 id="stf-vr-title">Report Violation to Admin</h2>
          </div>
          <button type="button" class="modal-close modal-close--light" id="modal-close-btn">×</button>
        </div>
        <form id="stf-vr-form" style="padding:20px 24px;" novalidate>
          <div id="stf-vr-err" class="alert alert-error auth-compact-alert" hidden></div>
          <p style="margin:0 0 12px; font-size:0.88rem; color:var(--text-muted);">
            Reporting <strong>${escapeHtml(student.fullName)}</strong> (<code>${escapeHtml(student.studentId || student.id)}</code>) to Library Administration. Only Admin can suspend student portals.
          </p>
          <div class="form-group">
            <label class="form-label" for="stf-vr-reason">Violation Category *</label>
            <select id="stf-vr-reason" name="reason" class="form-select">
              <option value="Book Damage or Defacement">Book Damage or Defacement</option>
              <option value="Reading Room Misconduct">Reading Room Misconduct</option>
              <option value="Unauthorized Book Removal">Unauthorized Book Removal</option>
              <option value="Repeated Policy Non-Compliance">Repeated Policy Non-Compliance</option>
              <option value="Other Library Rule Violation">Other Library Rule Violation</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="stf-vr-details">Detailed Incident Report *</label>
            <textarea id="stf-vr-details" name="details" class="form-input" rows="3" required placeholder="Describe what happened, date/time, and any relevant resource IDs..."></textarea>
          </div>
          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
            <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
            <button type="submit" class="btn btn-primary" id="stf-vr-submit">Submit Report to Admin</button>
          </div>
        </form>
      </div>
    </div>
  `;
  const close = bindModalClose(modalMount);
  modalMount.querySelector("#stf-vr-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    const errEl = modalMount.querySelector("#stf-vr-err");
    const btn = modalMount.querySelector("#stf-vr-submit");
    const reason = form.reason.value.trim();
    const details = form.details.value.trim();
    if (!details) {
      if (errEl) {
        errEl.textContent = "Please provide incident details for Admin review.";
        errEl.hidden = false;
      }
      return;
    }
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Submitting...";
    }
    try {
      await store.createViolationReport({ studentId: student.id, reason, details });
      close();
      showToast(`Violation report for ${student.fullName} submitted to Admin.`);
      await shell?.refreshCounts?.();
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message || "Could not submit report.";
        errEl.hidden = false;
      }
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Submit Report to Admin";
      }
    }
  });
}

async function renderStaffClearancesView(bodyEl, shell, duty = "Circulation Desk") {
  const prefillStudentId = (new URLSearchParams(window.location.search).get("student") || "").trim();

  async function loadAndRender() {
    bodyEl.innerHTML = `<div class="portal-panel-box">${renderSkeletonCards(3)}</div>`;
    try {
      const [clearancesRes, studentsRes, reportsRes] = await Promise.all([
        store.listStaffOverdueClearances(),
        store.listStudentsAdmin({ page: 1, limit: 200 }),
        store.listStaffViolationReports(),
      ]);
      if (!document.body.contains(bodyEl)) return;

      const appeals = clearancesRes.appeals || [];
      const students = studentsRes.students || [];
      const reports = reportsRes.reports || [];
      let selectedStudentId = prefillStudentId || "";

      const renderStudentOptions = (qText = "") => {
        const q = String(qText || "").trim().toLowerCase();
        const filtered = !q
          ? students
          : students.filter((s) =>
              `${s.fullName || ""} ${s.studentId || ""} ${s.department || ""} ${s.email || ""}`.toLowerCase().includes(q)
            );
        return `
          <option value="">Select registered student (${filtered.length} shown of ${students.length})...</option>
          ${filtered
            .map(
              (s) =>
                `<option value="${escapeHtml(s.id)}" ${selectedStudentId === s.id || selectedStudentId === s.studentId ? "selected" : ""}>${escapeHtml(s.fullName)} · ${escapeHtml(s.studentId || s.id)} · ${escapeHtml(s.department || "KIU")}</option>`
            )
            .join("")}
        `;
      };

      bodyEl.innerHTML = `
        <div class="portal-overview-stack">
          <div class="portal-panel-box">
            <div class="portal-panel-head">
              <div>
                <h3>Panel A — Report Any Registered Student</h3>
                <p>Reports are sent directly to the Head Librarian (Admin). Only Admin can suspend a student portal.</p>
              </div>
              <span class="status-badge status-active">${Number(studentsRes.total || students.length).toLocaleString("en-US")} Registered Students</span>
            </div>
            <form id="stf-inline-vr-form" novalidate>
              <div id="stf-inline-vr-err" class="alert alert-error auth-compact-alert" hidden></div>
              <div class="auth-grid-2">
                <div class="form-group">
                  <label class="form-label" for="sivr-search">Search Registered Student *</label>
                  <input id="sivr-search" type="search" class="form-input" placeholder="Filter by name, 2025-KIU-BSxxxx, or department..." style="margin-bottom:8px;" />
                  <select id="sivr-student" name="studentId" class="form-select" required>
                    ${renderStudentOptions("")}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="sivr-reason">Violation Category *</label>
                  <select id="sivr-reason" name="reason" class="form-select">
                    <option value="Library Rule Violation">Library Rule Violation</option>
                    <option value="Book Damage / Misuse">Book Damage / Misuse</option>
                    <option value="Misconduct / Disturbance">Misconduct / Disturbance</option>
                    <option value="Unauthorized Access">Unauthorized Access</option>
                    <option value="Other Policy Breach">Other Policy Breach</option>
                  </select>
                </div>
              </div>
              <div class="form-group">
                <label class="form-label" for="sivr-details">Detailed Reason *</label>
                <textarea id="sivr-details" name="details" class="form-input" rows="3" required placeholder="Describe what occurred, date/time, and any affected library resources..."></textarea>
              </div>
              <div style="display:flex; justify-content:flex-end;">
                <button type="submit" class="btn btn-primary btn-sm" id="sivr-submit">Submit Report to Admin</button>
              </div>
            </form>
          </div>

          <div class="portal-panel-box">
            <div class="portal-panel-head">
              <div>
                <h3>Panel B — Submitted Reports &amp; Overdue Return Clearances</h3>
                <p>Track Admin review status on submitted violation reports and confirm overdue book &amp; fee returns at the desk.</p>
              </div>
            </div>

            <h4 style="margin:0 0 10px; font-size:0.94rem;">Submitted Violation Reports (${reports.length})</h4>
            ${
              !reports.length
                ? renderEmptyState({
                    icon: "shield",
                    title: "No violation reports submitted yet",
                    message: "Reports submitted above appear here with live Admin review statuses.",
                  })
                : `<div class="lms-table-wrap br-table-shell" style="margin-bottom:20px;">
                    <table class="lms-table">
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Violation Category &amp; Details</th>
                          <th>Reported By</th>
                          <th>Date</th>
                          <th>Admin Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${reports
                          .map((r) => {
                            const stLabel =
                              r.status === "Suspended"
                                ? "Suspended by Admin"
                                : r.status === "Dismissed"
                                ? "Dismissed"
                                : "Pending Admin Review";
                            const stCls =
                              r.status === "Suspended"
                                ? "status-overdue"
                                : r.status === "Dismissed"
                                ? "status-inactive"
                                : "status-pending-approval";
                            return `
                              <tr>
                                <td>
                                  <div class="lms-book-cell">
                                    <strong>${escapeHtml(r.studentName || r.student_id)}</strong>
                                    <span class="stu-id-badge">${escapeHtml(r.studentCode || r.student_id)}</span>
                                  </div>
                                </td>
                                <td style="max-width:300px;">
                                  <strong>${escapeHtml(r.reason)}</strong>
                                  <div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(r.details || "—")}</div>
                                </td>
                                <td>${escapeHtml(r.reported_by_name || "Library Staff")}</td>
                                <td class="kiu-date-cell">${escapeHtml(formatDisplayDate(r.created_at))}</td>
                                <td><span class="status-badge ${stCls}">${escapeHtml(stLabel)}</span></td>
                              </tr>
                            `;
                          })
                          .join("")}
                      </tbody>
                    </table>
                  </div>`
            }

            <h4 style="margin:8px 0 10px; font-size:0.94rem;">Overdue Return Clearances (${appeals.length})</h4>
            ${
              !appeals.length
                ? renderEmptyState({
                    icon: "shield",
                    title: "No pending overdue clearance requests",
                    message: "Suspended overdue students who submit return and fee clearance notices will appear here.",
                  })
                : `<div class="lms-table-wrap br-table-shell">
                    <table class="lms-table">
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Overdue Books &amp; Payable</th>
                          <th>Student Note</th>
                          <th>Staff Verification</th>
                          <th style="text-align:right;">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${appeals
                          .map((a) => {
                            const verified = Number(a.staff_approved || 0) === 1;
                            const loans = a.overdueLoans || [];
                            const loansSummary = loans.length
                              ? loans
                                  .map(
                                    (l) =>
                                      `<div><strong>${escapeHtml(l.bookTitle || l.bookId)}</strong> (${Number(l.daysOverdue || 0)}d · Rs. ${Number(l.overdueFine || 0) + Number(l.extraFee || 0)})</div>`
                                  )
                                  .join("")
                              : `<span style="color:var(--text-muted);">No active overdue items left</span>`;
                            return `
                              <tr>
                                <td>
                                  <div class="lms-book-cell">
                                    <strong>${escapeHtml(a.studentName)}</strong>
                                    <span class="stu-id-badge">${escapeHtml(a.studentCode || a.student_id)}</span>
                                  </div>
                                </td>
                                <td style="font-size:0.82rem;">${loansSummary}</td>
                                <td style="max-width:220px; font-size:0.82rem;">${escapeHtml(a.student_note || "—")}</td>
                                <td>
                                  ${
                                    verified
                                      ? `<span class="status-badge status-available">Confirmed by ${escapeHtml(a.staff_approved_by || "Staff")} ✓</span>`
                                      : `<span class="status-badge status-pending-approval">Awaiting Desk Confirmation</span>`
                                  }
                                </td>
                                <td style="text-align:right; white-space:nowrap;">
                                  ${
                                    verified
                                      ? `<span style="font-size:0.8rem; color:var(--text-muted);">Forwarded to Admin</span>`
                                      : `<button type="button" class="admin-row-btn is-teal" data-stf-confirm-clr="${escapeHtml(a.id)}">✓ Confirm Book &amp; Fees Received</button>`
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
        </div>
      `;

      const studentSelectEl = bodyEl.querySelector("#sivr-student");
      const studentSearchEl = bodyEl.querySelector("#sivr-search");
      studentSearchEl?.addEventListener("input", () => {
        if (studentSelectEl) {
          selectedStudentId = studentSelectEl.value || selectedStudentId;
          studentSelectEl.innerHTML = renderStudentOptions(studentSearchEl.value);
        }
      });

      bodyEl.querySelectorAll("[data-stf-confirm-clr]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const aid = btn.getAttribute("data-stf-confirm-clr");
          btn.disabled = true;
          btn.textContent = "Confirming...";
          try {
            await store.confirmStaffOverdueClearance(aid);
            showToast("Book return and fee payment confirmed. Admin can now restore portal access.");
            await Promise.all([loadAndRender(), shell?.refreshCounts?.()]);
          } catch (err) {
            btn.disabled = false;
            btn.textContent = "✓ Confirm Book & Fees Received";
            showToast(err.message || "Could not confirm clearance.");
          }
        });
      });

      bodyEl.querySelector("#stf-inline-vr-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const form = e.target;
        const errEl = bodyEl.querySelector("#stf-inline-vr-err");
        const btn = bodyEl.querySelector("#sivr-submit");
        if (errEl) errEl.hidden = true;
        const studentId = form.studentId.value;
        const reason = form.reason.value.trim();
        const details = form.details.value.trim();
        if (!studentId || !details) {
          if (errEl) {
            errEl.textContent = "Please select a student and describe the violation.";
            errEl.hidden = false;
          }
          return;
        }
        if (btn) {
          btn.disabled = true;
          btn.textContent = "Submitting...";
        }
        try {
          await store.createViolationReport({ studentId, category: reason, reason, details });
          showToast("Violation report submitted to Admin.");
          await Promise.all([loadAndRender(), shell?.refreshCounts?.()]);
        } catch (err) {
          if (errEl) {
            errEl.textContent = err.message || "Could not submit report.";
            errEl.hidden = false;
          }
          if (btn) {
            btn.disabled = false;
            btn.textContent = "Submit Report to Admin";
          }
        }
      });
    } catch (err) {
      bodyEl.innerHTML = `<div class="portal-panel-box"><div class="alert alert-error">${escapeHtml(err.message || "Could not load violation reports & clearances.")}</div></div>`;
    }
  }

  await loadAndRender();
}
