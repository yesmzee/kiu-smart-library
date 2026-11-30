import { store, showToast } from "../store.js";
import { escapeHtml } from "./Navbar.js";

const ADMIN_SIDEBAR_COLLAPSE_KEY = "kiu_admin_sidebar_collapsed";

const ADMIN_ICONS = {
  borrowing: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  students: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  requests: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>`,
  messages: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`,
  overview: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>`,
  verifications: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`,
  inquiries: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  catalog: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
  staff: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="18" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7 18c1.5-2 3.2-3 5-3s3.5 1 5 3"/></svg>`,
  notices: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  collapse: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>`,
  menu: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
};

export const TRASH_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`;

export function openConfirmDeleteModal({
  title = "Confirm Deletion",
  message = "Are you sure you want to delete this item? This action cannot be undone.",
  confirmLabel = "Delete",
  onConfirm,
} = {}) {
  const modalMount = document.getElementById("modal-mount");
  if (!modalMount) return;

  modalMount.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="confirm-del-title">
      <div class="modal-dialog gate-modal-dialog" style="max-width:460px;">
        <div class="modal-header" style="margin-bottom:10px;">
          <h2 id="confirm-del-title" style="font-size:1.22rem;">${escapeHtml(title)}</h2>
          <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close">×</button>
        </div>
        <div id="confirm-del-err" class="alert alert-error auth-compact-alert" hidden></div>
        <p style="color:var(--text-muted); font-size:0.9rem; line-height:1.6; margin:0 0 18px;">${message}</p>
        <div style="display:flex; justify-content:flex-end; gap:10px;">
          <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
          <button type="button" class="btn admin-btn-danger" id="confirm-del-action-btn">${TRASH_ICON}<span>${escapeHtml(confirmLabel)}</span></button>
        </div>
      </div>
    </div>
  `;

  const onKey = (e) => {
    if (e.key === "Escape") close();
  };
  const close = () => {
    document.removeEventListener("keydown", onKey);
    modalMount.innerHTML = "";
  };
  document.addEventListener("keydown", onKey);
  modalMount.querySelector("#modal-close-btn")?.addEventListener("click", close);
  modalMount.querySelector("#modal-dismiss-btn")?.addEventListener("click", close);
  modalMount.querySelector("#modal-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") close();
  });

  const actionBtn = modalMount.querySelector("#confirm-del-action-btn");
  const errEl = modalMount.querySelector("#confirm-del-err");
  actionBtn?.addEventListener("click", async () => {
    if (errEl) errEl.hidden = true;
    actionBtn.disabled = true;
    actionBtn.textContent = "Deleting...";
    try {
      await onConfirm?.();
      close();
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message || "Could not complete deletion.";
        errEl.hidden = false;
      }
      actionBtn.disabled = false;
      actionBtn.innerHTML = `${TRASH_ICON}<span>${escapeHtml(confirmLabel)}</span>`;
    }
  });
}

function getInitials(fullName) {
  const parts = String(fullName || "KIU")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return (parts[0] || "AD").slice(0, 2).toUpperCase();
}

export const MESSAGE_CATEGORIES = [
  "Borrowing",
  "Due Date",
  "Overdue Fine",
  "Book Request",
  "General",
];

export const SMART_MESSAGE_TEMPLATES = [
  {
    id: "pickup-ready",
    label: "Pickup Ready",
    category: "Borrowing",
    subject: "Book Ready for Campus Pickup",
    body: "Assalam-o-Alaikum, your online borrowing request has been confirmed by library staff. Please collect your book from the KIU Central Circulation Desk within 48 hours.",
    fineAmount: 0,
  },
  {
    id: "due-soon",
    label: "Due Date Reminder",
    category: "Due Date",
    subject: "Upcoming Book Return Due Date",
    body: "Friendly reminder: your borrowed textbook is approaching its return due date. Please return or renew the volume on time at the KIU Library Circulation Desk.",
    fineAmount: 0,
  },
  {
    id: "overdue-fine",
    label: "Overdue Fine (Rs. 50/day)",
    category: "Overdue Fine",
    subject: "Overdue Notice & Daily Fine Assessment",
    body: "Your borrowed library book is overdue. In accordance with KIU Library circulation rules, a late fee of Rs. 50 per day applies until the copy is returned.",
    fineAmount: 100,
  },
  {
    id: "req-arrived",
    label: "Requested Book Status",
    category: "Book Request",
    subject: "Update on Your Book Acquisition Request",
    body: "Your requested title has been reviewed by KIU Central Library Acquisitions staff. Check the My Book Requests tab for the latest processing status.",
    fineAmount: 0,
  },
  {
    id: "clearance",
    label: "Clearance Notice",
    category: "General",
    subject: "Library Clearance & Circulation Update",
    body: "Please visit the KIU Central Library Help Desk or verify your Student Portal circulation records to ensure your semester library clearance stays up to date.",
    fineAmount: 0,
  },
];

export function renderAdminSidebarShell(
  mount,
  { activeKey = "overview", kicker = "KIU Library Administration", title = "Admin Portal", actionsHtml = "" },
  navigate
) {
  const user = store.user || {};
  const isAdmin = user.role === "admin";
  const duty = store.getStaffDuty();
  const roleLabel = isAdmin ? "SUPER ADMIN" : "LIBRARY STAFF";
  const dutyLabel = isAdmin ? "Full System Administration" : duty || "Library Section";
  const initials = getInitials(user.fullName);
  let isCollapsed = localStorage.getItem(ADMIN_SIDEBAR_COLLAPSE_KEY) === "1";

  let navGroups = [];
  if (isAdmin) {
    navGroups = [
      {
        label: "WORKSPACE",
        items: [
          { key: "overview", label: "Overview", path: "/management", icon: ADMIN_ICONS.overview },
          { key: "borrowings_pending", label: "Online Borrows", path: "/borrowing?tab=pending", icon: ADMIN_ICONS.borrowing },
          { key: "verifications", label: "Student Verifications", path: "/management?view=verifications", icon: ADMIN_ICONS.verifications },
          { key: "borrowings_desk", label: "Issue/Return", path: "/borrowing?tab=current", icon: ADMIN_ICONS.borrowing },
        ],
      },
      {
        label: "CATALOG & REQUESTS",
        items: [
          { key: "catalog", label: "Catalog Manager", path: "/management?view=catalog", icon: ADMIN_ICONS.catalog },
          { key: "requests", label: "Missing Book Requests", path: "/management?view=requests", icon: ADMIN_ICONS.requests },
          { key: "messages", label: "Messages & Inquiries", path: "/management?view=messages", icon: ADMIN_ICONS.messages },
        ],
      },
      {
        label: "GOVERNANCE",
        items: [
          { key: "students", label: "Student Management", path: "/students", icon: ADMIN_ICONS.students },
          { key: "suspensions", label: "Suspensions & Appeals", path: "/management?view=suspensions", icon: ADMIN_ICONS.verifications },
          { key: "reports", label: "Reports & Exports", path: "/management?view=reports", icon: ADMIN_ICONS.inquiries },
          { key: "staff", label: "Staff Duties / Announcements", path: "/management?view=staff", icon: ADMIN_ICONS.staff },
        ],
      },
    ];
  } else {
    const workspaceItems = [{ key: "overview", label: "Overview", path: "/staff-portal", icon: ADMIN_ICONS.overview }];
    const catalogReqItems = [];
    const governanceItems = [];

    if (duty === "Circulation Desk") {
      workspaceItems.push(
        { key: "borrowings_pending", label: "Online Borrows", path: "/staff-portal?section=borrowings&tab=pending", icon: ADMIN_ICONS.borrowing },
        { key: "borrowings_desk", label: "Issue/Return", path: "/staff-portal?section=borrowings&tab=current", icon: ADMIN_ICONS.borrowing },
        { key: "clearances", label: "Clearances & Violations", path: "/staff-portal?section=clearances", icon: ADMIN_ICONS.verifications }
      );
      catalogReqItems.push(
        { key: "messages", label: "Messages & Inquiries", path: "/staff-portal?section=messages", icon: ADMIN_ICONS.messages }
      );
      governanceItems.push(
        { key: "directory", label: "Student Directory", path: "/staff-portal?section=directory", icon: ADMIN_ICONS.students }
      );
    } else if (duty === "Technical & Cataloging") {
      catalogReqItems.push(
        { key: "catalog", label: "Catalog Manager", path: "/staff-portal?section=catalog", icon: ADMIN_ICONS.catalog },
        { key: "requests", label: "Missing Book Requests", path: "/staff-portal?section=requests", icon: ADMIN_ICONS.requests }
      );
      governanceItems.push(
        { key: "clearances", label: "Clearances & Violations", path: "/staff-portal?section=clearances", icon: ADMIN_ICONS.verifications },
        { key: "directory", label: "Student Directory", path: "/staff-portal?section=directory", icon: ADMIN_ICONS.students }
      );
    } else if (duty === "Reference & Student Support") {
      workspaceItems.push(
        { key: "verifications", label: "Student Verifications", path: "/staff-portal?section=verifications", icon: ADMIN_ICONS.verifications },
        { key: "clearances", label: "Clearances & Violations", path: "/staff-portal?section=clearances", icon: ADMIN_ICONS.borrowing }
      );
      catalogReqItems.push(
        { key: "inquiries", label: "Messages & Inquiries", path: "/staff-portal?section=inquiries", icon: ADMIN_ICONS.inquiries },
        { key: "messages", label: "OPAC Messaging", path: "/staff-portal?section=messages", icon: ADMIN_ICONS.messages }
      );
      governanceItems.push(
        { key: "directory", label: "Student Management", path: "/staff-portal?section=directory", icon: ADMIN_ICONS.students }
      );
    }

    governanceItems.push({ key: "notices", label: "Announcements", path: "/staff-portal?section=notices", icon: ADMIN_ICONS.notices });

    navGroups = [
      { label: "WORKSPACE", items: workspaceItems },
      { label: "CATALOG & REQUESTS", items: catalogReqItems },
      { label: "GOVERNANCE", items: governanceItems },
    ].filter((g) => g.items.length > 0);
  }

  const existingShell = mount.querySelector("#admin-portal-shell");
  const existingBody = mount.querySelector("#admin-workspace-body");
  const canReuseShell =
    Boolean(existingShell && existingBody) &&
    existingShell.getAttribute("data-shell-user") === String(user.id || "") &&
    existingShell.getAttribute("data-shell-role") === String(user.role || "") &&
    existingShell.getAttribute("data-shell-duty") === String(duty || "");

  async function refreshCounts() {
    if (!document.body.contains(mount)) return null;
    try {
      const counts = await store.getAdminSummaryCounts();
      if (!document.body.contains(mount)) return counts;

      const actionBadgeValues = {
        verifications: Number(counts.pendingVerifications || 0),
        borrowing: Number(counts.pendingBorrowings || 0) + Number(counts.overdueBorrowings || 0),
        borrowings_pending: Number(counts.pendingBorrowings || 0),
        borrowings_desk: Number(counts.overdueBorrowings || 0),
        requests: Number(counts.pendingBookRequests || 0),
        inquiries: Number(counts.openInquiries || 0),
        suspensions: Number(counts.suspensionsAttentionCount || 0),
        clearances: Number(counts.staffClearanceQueue || 0),
      };

      mount.querySelectorAll("[data-admin-count]").forEach((badge) => {
        const key = badge.getAttribute("data-admin-count") || "";
        const val = Object.prototype.hasOwnProperty.call(actionBadgeValues, key) ? actionBadgeValues[key] : 0;
        badge.textContent = String(val);
        badge.hidden = val <= 0;
        badge.classList.remove("is-unread", "is-gold-pulse");
        if (val > 0) {
          badge.classList.add("is-unread");
        }
      });
      return counts;
    } catch {
      return null;
    }
  }

  if (canReuseShell) {
    existingShell.classList.remove("is-mobile-drawer-open");
    existingShell.querySelectorAll("[data-admin-key]").forEach((el) => {
      el.classList.toggle("is-active", el.getAttribute("data-admin-key") === activeKey);
    });
    const kickerEl = existingShell.querySelector("#admin-portal-kicker");
    const headingEl = existingShell.querySelector("#admin-portal-heading");
    const actionsSlot = existingShell.querySelector("#admin-topbar-actions-slot");
    if (kickerEl) kickerEl.textContent = kicker;
    if (headingEl) headingEl.textContent = title;
    if (actionsSlot) actionsSlot.innerHTML = actionsHtml;

    existingBody.scrollTop = 0;
    existingBody.classList.remove("portal-view-enter");
    void existingBody.offsetWidth;
    existingBody.classList.add("portal-view-enter");

    refreshCounts();
    return {
      workspaceBodyEl: existingBody,
      topbarActionsEl: existingShell.querySelector("#admin-topbar-actions"),
      refreshCounts,
    };
  }

  mount.innerHTML = `
    <section
      class="portal-shell-page portal-shell-page--admin ${isCollapsed ? "is-sidebar-collapsed" : ""}"
      id="admin-portal-shell"
      data-shell-user="${escapeHtml(user.id || "")}"
      data-shell-role="${escapeHtml(user.role || "")}"
      data-shell-duty="${escapeHtml(duty || "")}"
    >
      <div class="portal-mobile-backdrop" id="admin-mobile-backdrop"></div>

      <aside class="portal-sidebar portal-sidebar--admin" aria-label="Admin & Staff Navigation">
        <div class="portal-sidebar-top">
          <div class="portal-identity-box">
            <div class="portal-avatar portal-avatar--gold">${escapeHtml(initials)}</div>
            <div class="portal-identity-copy">
              <div class="portal-identity-name">${escapeHtml(user.fullName || "Library Staff")}</div>
              <div class="portal-id-row">
                <span class="portal-role-gold-pill">${escapeHtml(roleLabel)}</span>
              </div>
              <div class="portal-program-line">
                <span class="portal-active-dot" aria-hidden="true"></span>
                <span>${escapeHtml(dutyLabel)}</span>
              </div>
            </div>
          </div>
          <button type="button" class="portal-collapse-btn" id="admin-collapse-btn" title="${isCollapsed ? "Expand sidebar" : "Collapse sidebar"}" aria-label="Toggle admin sidebar">
            ${ADMIN_ICONS.collapse}
          </button>
        </div>

        <nav class="portal-nav-list">
          ${navGroups
            .map(
              (group) => `
              <div class="portal-nav-group">
                <div class="portal-nav-group-label">${escapeHtml(group.label)}</div>
                ${group.items
                  .map(
                    (item) => `
                    <a
                      href="${item.path}"
                      class="portal-nav-item ${activeKey === item.key ? "is-active" : ""}"
                      data-admin-nav="${item.path}"
                      data-admin-key="${item.key}"
                      title="${escapeHtml(item.label)}"
                    >
                      <span class="portal-nav-icon">${item.icon}</span>
                      <span class="portal-nav-label">${escapeHtml(item.label)}</span>
                      <span class="portal-nav-badge" data-admin-count="${item.key}" hidden>0</span>
                    </a>
                  `
                  )
                  .join("")}
              </div>
            `
            )
            .join("")}
        </nav>

        <div class="portal-sidebar-footer">
          <a href="/books" class="portal-footer-catalog" data-admin-nav="/books">
            <span>Browse Public Catalog</span>
            <span>→</span>
          </a>
          <button type="button" class="portal-footer-logout" id="admin-sidebar-logout">Logout</button>
        </div>
      </aside>

      <main class="portal-main-workspace">
        <header class="portal-workspace-topbar">
          <div class="portal-topbar-left">
            <button type="button" class="portal-mobile-toggle" id="admin-mobile-toggle" aria-label="Open admin menu">
              ${ADMIN_ICONS.menu}
              <span>Menu</span>
            </button>
            <div>
              <span class="portal-kicker" id="admin-portal-kicker">${escapeHtml(kicker)}</span>
              <h1 class="portal-page-heading" id="admin-portal-heading">${escapeHtml(title)}</h1>
            </div>
          </div>
          <div class="portal-topbar-right" id="admin-topbar-actions">
            <span class="demo-data-badge">Demo data</span>
            <span id="admin-topbar-actions-slot">${actionsHtml}</span>
          </div>
        </header>

        <div class="portal-workspace-body portal-view-enter" id="admin-workspace-body"></div>
      </main>
    </section>
  `;

  const shellEl = mount.querySelector("#admin-portal-shell");
  mount.querySelector("#admin-collapse-btn")?.addEventListener("click", () => {
    isCollapsed = !isCollapsed;
    localStorage.setItem(ADMIN_SIDEBAR_COLLAPSE_KEY, isCollapsed ? "1" : "0");
    shellEl?.classList.toggle("is-sidebar-collapsed", isCollapsed);
  });

  mount.querySelector("#admin-mobile-toggle")?.addEventListener("click", () => {
    shellEl?.classList.toggle("is-mobile-drawer-open");
  });

  mount.querySelector("#admin-mobile-backdrop")?.addEventListener("click", () => {
    shellEl?.classList.remove("is-mobile-drawer-open");
  });

  mount.querySelectorAll("[data-admin-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      shellEl?.classList.remove("is-mobile-drawer-open");
      navigate(el.getAttribute("data-admin-nav"));
    });
  });

  mount.querySelector("#admin-sidebar-logout")?.addEventListener("click", async () => {
    await store.logout();
    showToast("Signed out of Admin Portal.");
    navigate("/");
  });

  refreshCounts();

  return {
    workspaceBodyEl: mount.querySelector("#admin-workspace-body"),
    topbarActionsEl: mount.querySelector("#admin-topbar-actions"),
    refreshCounts,
  };
}

export function openSendMessageModal({
  studentId = "",
  studentUserId = "",
  studentName = "",
  defaultCategory = "General",
  defaultSubject = "",
  defaultBody = "",
  defaultFine = 0,
  title = "Send Official Library Message",
  onSent = null,
} = {}) {
  const modalMount = document.getElementById("modal-mount");
  if (!modalMount) return;

  const recipientLabel = studentName
    ? `${studentName}${studentId ? ` (${studentId})` : ""}`
    : studentId || "Selected Student";

  modalMount.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="send-msg-title">
      <div class="modal-dialog br-modal-dialog" style="max-width:600px;">
        <div class="br-modal-gold-strip" aria-hidden="true"></div>
        <div class="br-modal-navy-head">
          <div>
            <span class="br-modal-kicker">KIU Library Direct Inbox</span>
            <h2 id="send-msg-title">${escapeHtml(title)}</h2>
          </div>
          <button type="button" class="modal-close modal-close--light" id="modal-close-btn" aria-label="Close">×</button>
        </div>

        <form id="admin-send-msg-form" style="padding:22px 24px;" novalidate>
          <div id="admin-msg-error" class="alert alert-error auth-compact-alert" hidden></div>

          <div class="online-borrow-book-summary" style="margin-bottom:14px;">
            <span style="font-size:0.78rem; text-transform:uppercase; letter-spacing:0.05em; color:var(--text-muted); font-weight:700;">Recipient Student</span>
            <div style="font-weight:700; color:var(--text-main); margin-top:2px;">${escapeHtml(recipientLabel)}</div>
          </div>

          <div class="auth-grid-2">
            <div class="form-group">
              <label class="form-label" for="sm-category">Message Category</label>
              <select id="sm-category" name="category" class="form-select">
                ${MESSAGE_CATEGORIES.map(
                  (c) => `<option value="${escapeHtml(c)}" ${defaultCategory === c ? "selected" : ""}>${escapeHtml(c)}</option>`
                ).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="sm-fine">Overdue Fine (PKR) <span style="font-weight:500; color:var(--text-muted);">(Rs. 50/day)</span></label>
              <input id="sm-fine" name="fineAmount" type="number" min="0" step="10" class="form-input" value="${Number(defaultFine || 0)}" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="sm-subject">Subject *</label>
            <input id="sm-subject" name="subject" type="text" class="form-input" value="${escapeHtml(defaultSubject)}" placeholder="Enter message subject" required />
          </div>

          <div class="form-group">
            <label class="form-label" for="sm-body">Message Body *</label>
            <textarea id="sm-body" name="body" rows="4" class="form-input" style="resize:vertical;" placeholder="Write clear library instructions for the student..." required>${escapeHtml(defaultBody)}</textarea>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
            <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
            <button type="submit" class="btn btn-primary" id="sm-submit-btn">Send to Student Inbox</button>
          </div>
        </form>
      </div>
    </div>
  `;

  const onKey = (e) => {
    if (e.key === "Escape") close();
  };
  const close = () => {
    document.removeEventListener("keydown", onKey);
    modalMount.innerHTML = "";
  };
  document.addEventListener("keydown", onKey);
  modalMount.querySelector("#modal-close-btn")?.addEventListener("click", close);
  modalMount.querySelector("#modal-dismiss-btn")?.addEventListener("click", close);
  modalMount.querySelector("#modal-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") close();
  });

  const form = modalMount.querySelector("#admin-send-msg-form");
  const errEl = modalMount.querySelector("#admin-msg-error");
  const submitBtn = modalMount.querySelector("#sm-submit-btn");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    errEl.hidden = true;
    const category = form.category.value;
    const fineAmount = Math.max(0, Number(form.fineAmount.value || 0));
    const subject = form.subject.value.trim();
    const body = form.body.value.trim();

    if (!subject || !body) {
      errEl.textContent = "Subject and message body are required.";
      errEl.hidden = false;
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Sending...";
    try {
      const res = await store.sendStudentMessage({
        studentUserId,
        studentId,
        category,
        subject,
        body,
        fineAmount,
      });
      close();
      showToast(`Message sent to ${recipientLabel}.`);
      await onSent?.(res);
    } catch (err) {
      errEl.textContent = err.message || "Could not send message.";
      errEl.hidden = false;
      submitBtn.disabled = false;
      submitBtn.textContent = "Send to Student Inbox";
    }
  });
}

export function openBulkMessageModal({
  recipients = [],
  defaultCategory = "General",
  defaultSubject = "",
  defaultBody = "",
  defaultFine = 0,
  useRecipientFines = false,
  title = "Send Message to Selected Students",
  onSent = null,
} = {}) {
  const modalMount = document.getElementById("modal-mount");
  if (!modalMount || !recipients.length) return;

  const uniqueMap = new Map();
  recipients.forEach((r) => {
    const key = String(r.studentUserId || r.studentId || "").trim();
    if (!key) return;
    const prev = uniqueMap.get(key);
    if (!prev) {
      uniqueMap.set(key, {
        studentUserId: r.studentUserId || "",
        studentId: r.studentId || "",
        studentName: r.studentName || r.studentId || "Student",
        fineAmount: Number(r.fineAmount || 0),
      });
    } else {
      prev.fineAmount += Number(r.fineAmount || 0);
    }
  });
  const uniqueList = Array.from(uniqueMap.values());
  if (!uniqueList.length) return;

  const previewChips = uniqueList
    .slice(0, 6)
    .map((u) => `<span class="stu-id-badge">${escapeHtml(u.studentName)}</span>`)
    .join(" ");
  const extraCount = uniqueList.length > 6 ? ` <span style="font-size:0.78rem; color:var(--text-muted);">+${uniqueList.length - 6} more</span>` : "";

  modalMount.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="bulk-msg-title">
      <div class="modal-dialog br-modal-dialog" style="max-width:620px;">
        <div class="br-modal-gold-strip" aria-hidden="true"></div>
        <div class="br-modal-navy-head">
          <div>
            <span class="br-modal-kicker">KIU Library Bulk Inbox Dispatch</span>
            <h2 id="bulk-msg-title">${escapeHtml(title)} (${uniqueList.length})</h2>
          </div>
          <button type="button" class="modal-close modal-close--light" id="modal-close-btn" aria-label="Close">×</button>
        </div>

        <form id="admin-bulk-msg-form" style="padding:22px 24px;" novalidate>
          <div id="admin-bulk-msg-error" class="alert alert-error auth-compact-alert" hidden></div>

          <div class="online-borrow-book-summary" style="margin-bottom:14px;">
            <span style="font-size:0.76rem; text-transform:uppercase; letter-spacing:0.05em; color:var(--text-muted); font-weight:700;">Selected Recipients (${uniqueList.length})</span>
            <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:6px;">${previewChips}${extraCount}</div>
          </div>

          <div class="msg-template-bar" style="margin-bottom:14px;">
            <span class="msg-template-label">Templates:</span>
            ${SMART_MESSAGE_TEMPLATES.map(
              (tpl) => `<button type="button" class="msg-tpl-chip" data-bulk-tpl="${escapeHtml(tpl.id)}">${escapeHtml(tpl.label)}</button>`
            ).join("")}
          </div>

          <div class="auth-grid-2">
            <div class="form-group">
              <label class="form-label" for="bm-category">Message Category</label>
              <select id="bm-category" name="category" class="form-select">
                ${MESSAGE_CATEGORIES.map(
                  (c) => `<option value="${escapeHtml(c)}" ${defaultCategory === c ? "selected" : ""}>${escapeHtml(c)}</option>`
                ).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="bm-fine">Fine Amount (PKR)</label>
              <input id="bm-fine" name="fineAmount" type="number" min="0" step="10" class="form-input" value="${Number(defaultFine || 0)}" ${useRecipientFines ? "disabled" : ""} />
            </div>
          </div>

          ${
            useRecipientFines
              ? `<label class="kiu-bulk-check-line">
                  <input type="checkbox" id="bm-use-accrued" checked />
                  <span>Attach each student's calculated overdue fine (Rs. 50/day)</span>
                </label>`
              : ""
          }

          <div class="form-group">
            <label class="form-label" for="bm-subject">Subject *</label>
            <input id="bm-subject" name="subject" type="text" class="form-input" value="${escapeHtml(defaultSubject)}" placeholder="Enter message subject" required />
          </div>

          <div class="form-group">
            <label class="form-label" for="bm-body">Message Body *</label>
            <textarea id="bm-body" name="body" rows="4" class="form-input" style="resize:vertical;" placeholder="Write clear library instructions for selected students..." required>${escapeHtml(defaultBody)}</textarea>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
            <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
            <button type="submit" class="btn btn-primary" id="bm-submit-btn">Send to ${uniqueList.length} Student${uniqueList.length === 1 ? "" : "s"}</button>
          </div>
        </form>
      </div>
    </div>
  `;

  const onKey = (e) => {
    if (e.key === "Escape") close();
  };
  const close = () => {
    document.removeEventListener("keydown", onKey);
    modalMount.innerHTML = "";
  };
  document.addEventListener("keydown", onKey);
  modalMount.querySelector("#modal-close-btn")?.addEventListener("click", close);
  modalMount.querySelector("#modal-dismiss-btn")?.addEventListener("click", close);
  modalMount.querySelector("#modal-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") close();
  });

  const form = modalMount.querySelector("#admin-bulk-msg-form");
  const errEl = modalMount.querySelector("#admin-bulk-msg-error");
  const submitBtn = modalMount.querySelector("#bm-submit-btn");
  const accruedToggle = modalMount.querySelector("#bm-use-accrued");
  const fineInput = modalMount.querySelector("#bm-fine");

  accruedToggle?.addEventListener("change", () => {
    if (fineInput) fineInput.disabled = accruedToggle.checked;
  });

  modalMount.querySelectorAll("[data-bulk-tpl]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tpl = SMART_MESSAGE_TEMPLATES.find((t) => t.id === btn.getAttribute("data-bulk-tpl"));
      if (!tpl || !form) return;
      form.category.value = tpl.category;
      form.subject.value = tpl.subject;
      form.body.value = tpl.body;
      if (!accruedToggle?.checked) {
        form.fineAmount.value = String(tpl.fineAmount || 0);
      }
    });
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    errEl.hidden = true;
    const category = form.category.value;
    const flatFine = Math.max(0, Number(form.fineAmount.value || 0));
    const perRecipient = Boolean(accruedToggle?.checked);
    const subject = form.subject.value.trim();
    const body = form.body.value.trim();

    if (!subject || !body) {
      errEl.textContent = "Subject and message body are required.";
      errEl.hidden = false;
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Sending...";
    let sentCount = 0;
    let failCount = 0;

    for (const u of uniqueList) {
      try {
        await store.sendStudentMessage({
          studentUserId: u.studentUserId,
          studentId: u.studentId,
          category,
          subject,
          body,
          fineAmount: perRecipient ? Math.max(0, u.fineAmount) : flatFine,
        });
        sentCount += 1;
      } catch {
        failCount += 1;
      }
    }

    if (sentCount === 0) {
      errEl.textContent = "Could not deliver messages to selected students.";
      errEl.hidden = false;
      submitBtn.disabled = false;
      submitBtn.textContent = `Send to ${uniqueList.length} Student${uniqueList.length === 1 ? "" : "s"}`;
      return;
    }

    close();
    showToast(
      failCount > 0
        ? `Sent message to ${sentCount} student(s); ${failCount} skipped.`
        : `Sent message to ${sentCount} selected student${sentCount === 1 ? "" : "s"}.`
    );
    await onSent?.({ sentCount, failCount });
  });
}
