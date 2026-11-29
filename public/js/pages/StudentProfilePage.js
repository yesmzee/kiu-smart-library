import { store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";
import { openBookModal, openBookRequestModal } from "../components/BookModal.js";
import {
  getDownloadFormat,
  getResourceDownloadUrl,
  isPhysicalBook,
  renderResourceVectorCover,
} from "../utils/covers.js";

const PROGRAMS = [
  "BS Artificial Intelligence",
  "BS Computer Science",
  "BS Information Technology",
  "BS Software Engineering",
  "BS Data Science",
  "BE Civil Engineering",
  "BS Mathematics",
  "BS Physics",
  "MA Literature",
  "BBA",
  "Other",
];

const DEPARTMENTS = [
  "Computer Science & AI",
  "Information Technology",
  "Engineering",
  "Natural Sciences",
  "Mathematics",
  "Literature & Humanities",
  "Management Sciences",
];

const SEMESTERS = Array.from({ length: 8 }, (_, i) => `Semester ${i + 1}`);
const SIDEBAR_COLLAPSE_KEY = "kiu_student_sidebar_collapsed";

function getInitials(fullName) {
  const parts = String(fullName || "KIU")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return (parts[0] || "KS").slice(0, 2).toUpperCase();
}

function getDaysBadge(item) {
  const st = String(item.status || "").trim();
  if (st === "Pending Approval") {
    return `<span class="lms-countdown lms-countdown--warn">Awaiting Staff Approval</span>`;
  }
  const daysRemaining = item.daysRemaining;
  if (st === "Overdue" || (daysRemaining !== null && daysRemaining < 0)) {
    const overdueDays = item.daysOverdue || (daysRemaining !== null ? Math.abs(daysRemaining) : 1);
    const fine = Number(item.calculatedFine || overdueDays * 50);
    return `<span class="lms-countdown lms-countdown--danger">Overdue ${overdueDays}d · Rs. ${fine.toLocaleString("en-US")}</span>`;
  }
  if (daysRemaining === 0) {
    return `<span class="lms-countdown lms-countdown--warn">Due today</span>`;
  }
  if (st === "Due Soon" || (daysRemaining !== null && daysRemaining <= 3)) {
    return `<span class="lms-countdown lms-countdown--warn">${daysRemaining ?? 2} ${(daysRemaining ?? 2) === 1 ? "day" : "days"} left</span>`;
  }
  if (daysRemaining !== null) {
    return `<span class="lms-countdown lms-countdown--ok">${daysRemaining} days left</span>`;
  }
  return `<span class="lms-countdown lms-countdown--ok">Ready / Active</span>`;
}

function renderStatusBadge(status, item = null) {
  const s = String(status || "Active").trim();
  if (s === "Pending Approval") {
    return `<span class="status-badge status-pending-approval">Pending Approval</span>`;
  }
  if (s === "Rejected") {
    return `<span class="status-badge status-overdue">Declined</span>`;
  }
  const label = s === "Active" && item?.pickup_status === "Online Request" ? "Ready for Pickup / Active" : s;
  const variant =
    s === "Overdue"
      ? "status-overdue"
      : s === "Due Soon"
      ? "status-due-soon"
      : s === "Returned"
      ? "status-available"
      : "status-active";
  return `<span class="status-badge ${variant}">${escapeHtml(label)}</span>`;
}

function renderRequestProgress(status) {
  const st = String(status || "Received").trim();
  if (st === "Declined") {
    return `<span class="status-badge status-overdue">Declined</span>`;
  }
  const normalized = st === "Fulfilled" ? "Done" : st === "Pending" ? "Received" : st;
  const steps = ["Received", "Under Processing", "Done"];
  const activeIdx = Math.max(0, steps.indexOf(normalized));
  return `
    <div class="req-progress-track" aria-label="Status: ${escapeHtml(normalized)}">
      ${steps
        .map((step, idx) => {
          const cls = idx < activeIdx ? "is-done" : idx === activeIdx ? "is-current" : "";
          return `<span class="req-step-pill ${cls}">${escapeHtml(step)}</span>`;
        })
        .join(`<span class="req-step-arrow" aria-hidden="true">→</span>`)}
    </div>
  `;
}

function getMessageCategoryClass(category) {
  const c = String(category || "General").toLowerCase();
  if (c.includes("overdue") || c.includes("fine")) return "msg-cat--danger";
  if (c.includes("due")) return "msg-cat--warn";
  if (c.includes("borrow")) return "msg-cat--navy";
  if (c.includes("request")) return "msg-cat--teal";
  return "msg-cat--neutral";
}

function getInitialTabFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const t = (params.get("tab") || "").trim().toLowerCase();
  const valid = new Set(["overview", "borrowings", "messages", "requests", "bookmarks", "history", "settings"]);
  return valid.has(t) ? t : "overview";
}

const ICONS = {
  overview: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>`,
  borrowings: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  messages: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`,
  requests: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>`,
  bookmarks: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`,
  history: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  settings: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  collapse: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>`,
  menu: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
};

export async function renderStudentProfilePage(mount, navigate) {
  mount.innerHTML = `
    <section class="portal-loading-shell">
      <div class="container" style="padding: 40px 24px 64px;">
        <div class="card scaffold-card" style="text-align:center;">
          <h2 style="margin-bottom:8px;">Loading Student Portal...</h2>
          <p style="color:var(--text-muted); margin:0;">Fetching your borrowings, messages inbox, book requests, and bookmarks.</p>
        </div>
      </div>
    </section>
  `;

  let profileData;
  try {
    profileData = await store.getStudentProfile();
  } catch (err) {
    mount.innerHTML = `
      <section class="portal-loading-shell">
        <div class="container" style="padding: 40px 24px 64px;">
          <div class="card scaffold-card" style="text-align:center;">
            <h2 style="margin-bottom:8px;">Unable to load Student Portal</h2>
            <p style="color:var(--text-muted); margin:0 0 18px;">${escapeHtml(err.message || "Please try signing in again.")}</p>
            <button type="button" class="btn btn-primary" id="profile-retry-btn">Return Home</button>
          </div>
        </div>
      </section>
    `;
    mount.querySelector("#profile-retry-btn")?.addEventListener("click", () => navigate("/"));
    return;
  }

  if (!document.body.contains(mount)) return;

  let activeTab = getInitialTabFromUrl();
  let isCollapsed = localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "1";
  let mobileDrawerOpen = false;

  const syncStoreBadge = () => {
    const unread = Number(profileData?.stats?.unreadMessagesCount || 0);
    if (store.unreadMessagesCount !== unread) {
      store.unreadMessagesCount = unread;
      store.notify();
    }
    const pendingIds = Array.isArray(profileData?.pendingBookIds) ? profileData.pendingBookIds : [];
    store.pendingBorrowBookIds = new Set(pendingIds.filter(Boolean));
  };
  syncStoreBadge();

  function renderBorrowingsTable(items) {
    if (!items.length) {
      return `
        <div class="lms-empty-state">
          <div class="lms-empty-icon" aria-hidden="true">${ICONS.borrowings}</div>
          <h3>No active borrowed books or online bookings</h3>
          <p>Browse our physical collection to click <strong>Borrow Online</strong> or view digital resources.</p>
          <a href="/books" class="btn btn-primary" data-portal-nav="/books">Browse Books &amp; Resources →</a>
        </div>
      `;
    }
    return `
      <div class="lms-table-wrap">
        <table class="lms-table">
          <thead>
            <tr>
              <th>Resource</th>
              <th>Borrowed / Pickup</th>
              <th>Due Date</th>
              <th>Remaining / Fine</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map(
                (item) => `
                <tr>
                  <td>
                    <div class="lms-book-cell">
                      <strong>${escapeHtml(item.bookTitle || item.bookId)}</strong>
                      <span>${escapeHtml(item.bookAuthor || "KIU Library Collection")} · <code>${escapeHtml(item.bookId)}</code></span>
                      ${item.pickup_note ? `<small style="color:var(--text-muted); font-size:0.78rem;">Note: ${escapeHtml(item.pickup_note)}</small>` : ""}
                    </div>
                  </td>
                  <td>${escapeHtml(item.issueDate || "—")}</td>
                  <td>${escapeHtml(item.dueDate || "—")}</td>
                  <td>${getDaysBadge(item)}</td>
                  <td>${renderStatusBadge(item.status, item)}</td>
                </tr>
              `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderPortal() {
    const user = profileData.user || store.user || {};
    const stats = profileData.stats || {
      currentlyBorrowed: 0,
      pendingOnlineCount: 0,
      dueSoonOrOverdue: 0,
      totalReturned: 0,
      savedCount: 0,
      bookRequestsCount: 0,
      unreadMessagesCount: 0,
    };
    const activeBorrowings = profileData.activeBorrowings || [];
    const historyBorrowings = profileData.historyBorrowings || [];
    const bookmarks = profileData.bookmarks || [];
    const bookRequests = profileData.bookRequests || [];
    const messages = profileData.messages || [];
    const initials = getInitials(user.fullName);

    const pendingOnlineList = activeBorrowings.filter((b) => b.status === "Pending Approval");
    const totalFineDue = activeBorrowings.reduce((acc, b) => acc + Number(b.calculatedFine || 0), 0);

    const overviewHtml = `
      <div class="portal-kpi-grid">
        <div class="portal-kpi-card portal-kpi-card--navy portal-kpi--exec">
          <div class="portal-kpi-watermark" aria-hidden="true">${ICONS.borrowings}</div>
          <div class="portal-kpi-label">Active Borrowed Books</div>
          <div class="portal-kpi-value">${stats.currentlyBorrowed}</div>
          <div class="portal-kpi-sub">${pendingOnlineList.length} pending online approval</div>
        </div>
        <div class="portal-kpi-card portal-kpi-card--gold portal-kpi--exec">
          <div class="portal-kpi-watermark" aria-hidden="true">${ICONS.requests}</div>
          <div class="portal-kpi-label">Pending Online Bookings</div>
          <div class="portal-kpi-value">${stats.pendingOnlineCount || pendingOnlineList.length}</div>
          <div class="portal-kpi-sub">Awaiting staff confirmation</div>
        </div>
        <div class="portal-kpi-card ${stats.unreadMessagesCount > 0 ? "portal-kpi-card--teal" : "portal-kpi-card--navy"} portal-kpi--exec">
          <div class="portal-kpi-watermark" aria-hidden="true">${ICONS.messages}</div>
          <div class="portal-kpi-label">Library Messages Inbox</div>
          <div class="portal-kpi-value">${messages.length}</div>
          <div class="portal-kpi-sub">${stats.unreadMessagesCount} unread notice${stats.unreadMessagesCount === 1 ? "" : "s"}</div>
        </div>
        <div class="portal-kpi-card ${totalFineDue > 0 || stats.dueSoonOrOverdue > 0 ? "portal-kpi-card--danger" : "portal-kpi-card--teal"} portal-kpi--exec">
          <div class="portal-kpi-watermark" aria-hidden="true">${ICONS.history}</div>
          <div class="portal-kpi-label">Due Alerts &amp; Fines</div>
          <div class="portal-kpi-value">${totalFineDue > 0 ? `Rs. ${totalFineDue.toLocaleString("en-US")}` : stats.dueSoonOrOverdue}</div>
          <div class="portal-kpi-sub">${totalFineDue > 0 ? `${stats.dueSoonOrOverdue} item(s) require attention` : "Rs. 50/day overdue policy"}</div>
        </div>
      </div>

      <div class="portal-overview-stack">
        <div class="portal-panel-box portal-panel-box--full">
          <div class="portal-panel-head">
            <div>
              <h3>Recent Borrowings &amp; Online Requests</h3>
              <p>Full-width circulation status: track shelf confirmations, active loans, due dates, and fines cleanly.</p>
            </div>
            <button type="button" class="btn btn-outline btn-sm" data-switch-tab="borrowings">View All Borrowings →</button>
          </div>
          ${renderBorrowingsTable(activeBorrowings.slice(0, 5))}
        </div>

        <div class="portal-panel-box portal-panel-box--full">
          <div class="portal-panel-head">
            <div>
              <h3>Recent Library Messages</h3>
              <p>Official notifications, booking confirmations, and due-date notices from KIU Circulation Staff.</p>
            </div>
            <button type="button" class="btn btn-outline btn-sm" data-switch-tab="messages">Open Full Inbox →</button>
          </div>
          ${
            !messages.length
              ? `<p style="color:var(--text-muted); margin:8px 0 0;">No messages from library staff yet.</p>`
              : `<div class="portal-rich-msg-list">
                  ${messages
                    .slice(0, 4)
                    .map(
                      (m) => `
                      <button type="button" class="portal-rich-msg-row ${Number(m.is_read) === 0 ? "is-unread" : ""}" data-open-msg-tab="1">
                        <span class="portal-rich-msg-icon ${getMessageCategoryClass(m.category)}" aria-hidden="true">${ICONS.messages}</span>
                        <div class="portal-rich-msg-content">
                          <div class="portal-rich-msg-head">
                            <span class="msg-cat-badge ${getMessageCategoryClass(m.category)}">${escapeHtml(m.category || "General")}</span>
                            ${Number(m.is_read) === 0 ? `<span class="portal-rich-unread-dot" title="Unread message">Unread</span>` : ""}
                            <strong>${escapeHtml(m.subject)}</strong>
                          </div>
                          <p class="portal-rich-msg-snippet">${escapeHtml(m.body)}</p>
                        </div>
                        <span class="portal-rich-msg-time">${escapeHtml(m.created_at || "")}</span>
                      </button>
                    `
                    )
                    .join("")}
                </div>`
          }
        </div>
      </div>
    `;

    const borrowingsHtml = `
      <div class="portal-panel-box">
        <div class="portal-panel-head">
          <div>
            <h3>My Borrowings &amp; Online Bookings</h3>
            <p>Online requests show <strong>Pending Approval</strong> until confirmed by KIU library staff.</p>
          </div>
          <a href="/books" class="btn btn-primary btn-sm" data-portal-nav="/books">+ Borrow Online</a>
        </div>
        ${renderBorrowingsTable(activeBorrowings)}
      </div>
    `;

    const messagesHtml = `
      <div class="portal-panel-box">
        <div class="portal-panel-head">
          <div>
            <h3>Library Messages Inbox</h3>
            <p>Official notifications on online book bookings, due dates, overdue fines, and book requests.</p>
          </div>
          ${
            stats.unreadMessagesCount > 0
              ? `<button type="button" class="btn btn-outline btn-sm" id="portal-mark-all-read-btn">Mark All as Read (${stats.unreadMessagesCount})</button>`
              : `<span class="status-badge status-available">All Read</span>`
          }
        </div>
        ${
          !messages.length
            ? `
              <div class="lms-empty-state">
                <div class="lms-empty-icon" aria-hidden="true">${ICONS.messages}</div>
                <h3>Your Library Inbox is empty</h3>
                <p>Staff confirmation messages, due-date reminders, and book request updates will appear here automatically.</p>
              </div>
            `
            : `
              <div class="portal-inbox-list">
                ${messages
                  .map((m) => {
                    const unread = Number(m.is_read || 0) === 0;
                    const fine = Number(m.fine_amount || 0);
                    return `
                      <article class="portal-msg-card ${unread ? "is-unread" : ""}" data-msg-card="${escapeHtml(m.id)}" tabindex="0">
                        <div class="portal-msg-top">
                          <div class="portal-msg-badges">
                            ${unread ? `<span class="msg-unread-dot" title="Unread message">NEW</span>` : ""}
                            <span class="msg-cat-badge ${getMessageCategoryClass(m.category)}">${escapeHtml(m.category || "General")}</span>
                            ${fine > 0 ? `<span class="msg-fine-badge">Fine: Rs. ${fine.toLocaleString("en-US")}</span>` : ""}
                          </div>
                          <span class="portal-msg-time">${escapeHtml(m.created_at || "")}</span>
                        </div>
                        <h4 class="portal-msg-subject">${escapeHtml(m.subject)}</h4>
                        <p class="portal-msg-body">${escapeHtml(m.body)}</p>
                        <div class="portal-msg-footer">
                          <span>From: <strong>${escapeHtml(m.sender_name || "KIU Central Library")}</strong> (${escapeHtml(m.sender_role || "Staff")})</span>
                          ${
                            unread
                              ? `<button type="button" class="portal-mark-read-btn" data-mark-read="${escapeHtml(m.id)}">Mark Read ✓</button>`
                              : `<span style="color:var(--text-muted); font-size:0.78rem;">Read</span>`
                          }
                        </div>
                      </article>
                    `;
                  })
                  .join("")}
              </div>
            `
        }
      </div>
    `;

    const requestsHtml = `
      <div class="portal-panel-box">
        <div class="portal-panel-head">
          <div>
            <h3>My Book &amp; Resource Requests</h3>
            <p>Track acquisition progress from submission to catalog arrival.</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="lms-new-request-btn">+ Request a Book</button>
        </div>
        ${
          !bookRequests.length
            ? `
              <div class="lms-empty-state" style="padding:28px 16px;">
                <div class="lms-empty-icon" aria-hidden="true">${ICONS.requests}</div>
                <h3>No book requests submitted yet</h3>
                <p>Click <strong>+ Request a Book</strong> to request a textbook or research reference for our collection.</p>
              </div>
            `
            : `
              <div class="lms-table-wrap">
                <table class="lms-table">
                  <thead>
                    <tr>
                      <th>Book Title &amp; Author</th>
                      <th>ISBN / Edition</th>
                      <th>Submitted</th>
                      <th>Workflow Progress</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${bookRequests
                      .map(
                        (req) => `
                        <tr>
                          <td>
                            <div class="lms-book-cell">
                              <strong>${escapeHtml(req.bookTitle)}</strong>
                              <span>${escapeHtml(req.author)}</span>
                              ${req.notes ? `<small style="color:var(--text-muted); font-size:0.78rem;">${escapeHtml(req.notes)}</small>` : ""}
                            </div>
                          </td>
                          <td>${req.isbnEdition ? `<code>${escapeHtml(req.isbnEdition)}</code>` : `<span style="color:var(--text-muted);">—</span>`}</td>
                          <td>${escapeHtml(req.createdAt || "—")}</td>
                          <td>${renderRequestProgress(req.status)}</td>
                        </tr>
                      `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
            `
        }
      </div>
    `;

    const bookmarksHtml = `
      <div class="portal-panel-box">
        <div class="portal-panel-head">
          <div>
            <h3>Saved / Bookmarked Resources</h3>
            <p>Quick access to textbooks, e-books, notes, and research papers you saved.</p>
          </div>
          <a href="/books" class="btn btn-outline btn-sm" data-portal-nav="/books">Explore Catalog →</a>
        </div>
        ${
          !bookmarks.length
            ? `
              <div class="lms-empty-state">
                <div class="lms-empty-icon" aria-hidden="true">${ICONS.bookmarks}</div>
                <h3>No saved bookmarks yet</h3>
                <p>Bookmark textbooks and digital notes while browsing the catalog to save them here.</p>
                <a href="/books" class="btn btn-primary" data-portal-nav="/books">Explore Catalog →</a>
              </div>
            `
            : `
              <div class="lms-bookmarks-grid">
                ${bookmarks
                  .map((book) => {
                    const physical = isPhysicalBook(book);
                    const dlFormat = getDownloadFormat(book);
                    const isAvailable = String(book.status || "").trim() === "Available";
                    const rType = book.resourceType || "Book";
                    const statusBadge = physical
                      ? `<span class="status-badge ${isAvailable ? "status-available" : "status-borrowed"}">${isAvailable ? "Available" : "Borrowed"}</span>`
                      : `<span class="status-badge status-download-${dlFormat === "PDF" ? "pdf" : "docx"}">Download · ${dlFormat}</span>`;
                    return `
                      <article class="card lms-bookmark-card">
                        <div class="catalog-cover-wrap" style="height:140px;">
                          ${renderResourceVectorCover(book)}
                          <span class="catalog-format-pill">${escapeHtml(physical ? "Book" : `${rType} · ${dlFormat}`)}</span>
                        </div>
                        <div class="book-card-body">
                          <div class="book-meta-top">
                            <span class="category-tag">${escapeHtml(book.category)}</span>
                            ${statusBadge}
                          </div>
                          <h3 class="book-title">${escapeHtml(book.title)}</h3>
                          <p class="book-author"><strong>Author:</strong> ${escapeHtml(book.author)}</p>
                        </div>
                        <div class="book-card-footer">
                          <button type="button" class="btn btn-outline btn-sm lms-remove-bm-btn" data-remove-bm="${escapeHtml(book.id)}">Remove</button>
                          <div style="display:flex; gap:10px; align-items:center;">
                            ${
                              !physical && dlFormat
                                ? `<a href="${getResourceDownloadUrl(book.id)}" download class="catalog-dl-btn ${dlFormat === "PDF" ? "is-pdf" : "is-docx"}">${dlFormat} ↓</a>`
                                : ""
                            }
                            <button type="button" class="cta-link" style="background:none; border:none; cursor:pointer; padding:0;" data-bm-details="${escapeHtml(book.id)}">
                              <span>Details</span>
                              <span class="arrow-shift">→</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    `;
                  })
                  .join("")}
              </div>
            `
        }
      </div>
    `;

    const historyHtml = `
      <div class="portal-panel-box">
        <div class="portal-panel-head">
          <div>
            <h3>Borrowing History</h3>
            <p>Completed returns and past online circulation records.</p>
          </div>
        </div>
        ${
          !historyBorrowings.length
            ? `
              <div class="lms-empty-state">
                <div class="lms-empty-icon" aria-hidden="true">${ICONS.history}</div>
                <h3>No returned history yet</h3>
                <p>Returned library books will appear here for semester clearance.</p>
              </div>
            `
            : `
              <div class="lms-table-wrap">
                <table class="lms-table">
                  <thead>
                    <tr>
                      <th>Resource</th>
                      <th>Resource ID</th>
                      <th>Issued Date</th>
                      <th>Returned / Closed</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${historyBorrowings
                      .map(
                        (item) => `
                        <tr>
                          <td>
                            <div class="lms-book-cell">
                              <strong>${escapeHtml(item.bookTitle || item.bookId)}</strong>
                              <span>${escapeHtml(item.bookAuthor || "KIU Library Collection")}</span>
                            </div>
                          </td>
                          <td><code>${escapeHtml(item.bookId)}</code></td>
                          <td>${escapeHtml(item.issueDate || "—")}</td>
                          <td>${escapeHtml(item.returnDate || item.dueDate || "—")}</td>
                          <td>${renderStatusBadge(item.status)}</td>
                        </tr>
                      `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
            `
        }
      </div>
    `;

    const settingsHtml = `
      <div class="portal-panel-box">
        <div class="portal-panel-head">
          <div>
            <h3>Account &amp; Academic Profile Settings</h3>
            <p>Update your program details or change your account password.</p>
          </div>
        </div>
        <form id="lms-settings-form" class="lms-settings-form" novalidate>
          <div id="lms-settings-success" class="alert alert-success" hidden></div>
          <div id="lms-settings-error" class="alert alert-error" hidden></div>

          <div class="auth-grid-2">
            <div class="form-group">
              <label class="form-label">Full Name</label>
              <input type="text" class="form-input" value="${escapeHtml(user.fullName || "")}" disabled />
            </div>
            <div class="form-group">
              <label class="form-label">Student ID</label>
              <input type="text" class="form-input" value="${escapeHtml(user.studentId || "—")}" disabled />
            </div>
            <div class="form-group">
              <label class="form-label">University Email</label>
              <input type="email" class="form-input" value="${escapeHtml(user.email || "")}" disabled />
            </div>
            <div class="form-group">
              <label class="form-label" for="prof-program">Academic Program</label>
              <select id="prof-program" name="program" class="form-select">
                <option value="">Select program</option>
                ${PROGRAMS.map(
                  (p) => `<option value="${escapeHtml(p)}" ${user.program === p ? "selected" : ""}>${escapeHtml(p)}</option>`
                ).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="prof-dept">Department</label>
              <select id="prof-dept" name="department" class="form-select">
                <option value="">Select department</option>
                ${DEPARTMENTS.map(
                  (d) => `<option value="${escapeHtml(d)}" ${user.department === d ? "selected" : ""}>${escapeHtml(d)}</option>`
                ).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="prof-sem">Current Semester</label>
              <select id="prof-sem" name="semester" class="form-select">
                <option value="">Select semester</option>
                ${SEMESTERS.map(
                  (s) => `<option value="${escapeHtml(s)}" ${user.semester === s ? "selected" : ""}>${escapeHtml(s)}</option>`
                ).join("")}
              </select>
            </div>
          </div>

          <div class="lms-settings-divider">
            <span>Security (Optional Password Update)</span>
          </div>

          <div class="auth-grid-2">
            <div class="form-group">
              <label class="form-label" for="prof-pw">New Password</label>
              <input id="prof-pw" name="password" type="password" class="form-input" placeholder="Leave blank to keep current password" autocomplete="new-password" />
            </div>
            <div class="form-group">
              <label class="form-label" for="prof-pw2">Confirm New Password</label>
              <input id="prof-pw2" name="confirmPassword" type="password" class="form-input" placeholder="Confirm new password" autocomplete="new-password" />
            </div>
          </div>

          <div class="lms-settings-actions">
            <button type="submit" class="btn btn-primary" id="lms-save-profile-btn">Save Profile Changes</button>
          </div>
        </form>
      </div>
    `;

    const navItems = [
      { id: "overview", label: "Overview", icon: ICONS.overview, count: 0 },
      { id: "borrowings", label: "My Borrowings & Bookings", icon: ICONS.borrowings, count: activeBorrowings.length },
      { id: "messages", label: "Library Messages", icon: ICONS.messages, count: stats.unreadMessagesCount, highlight: true },
      { id: "requests", label: "My Book Requests", icon: ICONS.requests, count: bookRequests.length },
      { id: "bookmarks", label: "Saved Resources", icon: ICONS.bookmarks, count: bookmarks.length },
      { id: "history", label: "Borrowing History", icon: ICONS.history, count: historyBorrowings.length },
      { id: "settings", label: "Account & Settings", icon: ICONS.settings, count: 0 },
    ];

    const tabContentMap = {
      overview: overviewHtml,
      borrowings: borrowingsHtml,
      messages: messagesHtml,
      requests: requestsHtml,
      bookmarks: bookmarksHtml,
      history: historyHtml,
      settings: settingsHtml,
    };

    const currentItem = navItems.find((n) => n.id === activeTab) || navItems[0];

    mount.innerHTML = `
      <section class="portal-shell-page ${isCollapsed ? "is-sidebar-collapsed" : ""} ${mobileDrawerOpen ? "is-mobile-drawer-open" : ""}">
        <div class="portal-mobile-backdrop" id="portal-mobile-backdrop"></div>

        <aside class="portal-sidebar" aria-label="Student Portal Navigation">
          <div class="portal-sidebar-top">
            <div class="portal-identity-box">
              <div class="portal-avatar">${escapeHtml(initials)}</div>
              <div class="portal-identity-copy">
                <div class="portal-identity-name">${escapeHtml(user.fullName || "KIU Student")}</div>
                <div class="portal-id-row">
                  <code class="portal-id-code">${escapeHtml(user.studentId || "2025-KIU-BS0000")}</code>
                </div>
                <div class="portal-program-line">
                  <span class="portal-active-dot" aria-hidden="true"></span>
                  <span>${escapeHtml(user.program || user.department || "Active Student")}</span>
                </div>
                ${user.email ? `<div class="portal-program-line" style="font-size:0.72rem; opacity:0.8; word-break:break-all;">${escapeHtml(user.email)}</div>` : ""}
              </div>
            </div>
            <button type="button" class="portal-collapse-btn" id="portal-collapse-btn" title="${isCollapsed ? "Expand sidebar" : "Collapse sidebar"}" aria-label="Toggle sidebar">
              ${ICONS.collapse}
            </button>
          </div>

          <nav class="portal-nav-list">
            ${navItems
              .map(
                (item) => `
                <button
                  type="button"
                  class="portal-nav-item ${activeTab === item.id ? "is-active" : ""}"
                  data-lms-tab="${item.id}"
                  title="${escapeHtml(item.label)}"
                >
                  <span class="portal-nav-icon">${item.icon}</span>
                  <span class="portal-nav-label">${escapeHtml(item.label)}</span>
                  ${
                    item.count > 0
                      ? `<span class="portal-nav-badge ${item.highlight ? "is-unread" : ""}">${item.count}</span>`
                      : ""
                  }
                </button>
              `
              )
              .join("")}
          </nav>

          <div class="portal-sidebar-footer">
            <a href="/books" class="portal-footer-catalog" data-portal-nav="/books">
              <span>Browse Books Catalog</span>
              <span>→</span>
            </a>
            <button type="button" class="portal-footer-logout" id="lms-logout-btn">Logout</button>
          </div>
        </aside>

        <main class="portal-main-workspace">
          <header class="portal-workspace-topbar">
            <div class="portal-topbar-left">
              <button type="button" class="portal-mobile-toggle" id="portal-mobile-toggle" aria-label="Open menu">
                ${ICONS.menu}
                <span>Menu</span>
              </button>
              <div>
                <span class="portal-kicker">KIU Smart Library · Student Portal</span>
                <h1 class="portal-page-heading">${escapeHtml(currentItem.label)}</h1>
              </div>
            </div>
            <div class="portal-topbar-right">
              ${user.email ? `<span style="font-size:0.84rem; color:var(--text-muted);">${escapeHtml(user.email)}</span>` : ""}
              <span class="portal-topbar-id">${escapeHtml(user.studentId || "2025-KIU-BS0000")}</span>
              <a href="/books" class="btn btn-primary btn-sm" data-portal-nav="/books">Browse Catalog →</a>
            </div>
          </header>

          <div class="portal-workspace-body">
            ${tabContentMap[activeTab] || overviewHtml}
          </div>
        </main>
      </section>
    `;

    mount.querySelector("#portal-collapse-btn")?.addEventListener("click", () => {
      isCollapsed = !isCollapsed;
      localStorage.setItem(SIDEBAR_COLLAPSE_KEY, isCollapsed ? "1" : "0");
      renderPortal();
    });

    mount.querySelector("#portal-mobile-toggle")?.addEventListener("click", () => {
      mobileDrawerOpen = !mobileDrawerOpen;
      renderPortal();
    });

    mount.querySelector("#portal-mobile-backdrop")?.addEventListener("click", () => {
      mobileDrawerOpen = false;
      renderPortal();
    });

    mount.querySelectorAll("[data-portal-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(el.getAttribute("data-portal-nav"));
      });
    });

    const switchTab = (nextTab) => {
      activeTab = nextTab || "overview";
      mobileDrawerOpen = false;
      const url = new URL(window.location.href);
      url.searchParams.set("tab", activeTab);
      window.history.replaceState({}, "", `${url.pathname}${url.search}`);
      renderPortal();
    };

    mount.querySelectorAll("[data-lms-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.getAttribute("data-lms-tab")));
    });

    mount.querySelectorAll("[data-switch-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.getAttribute("data-switch-tab")));
    });

    mount.querySelectorAll("[data-open-msg-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab("messages"));
    });

    mount.querySelector("#lms-logout-btn")?.addEventListener("click", async () => {
      await store.logout();
      showToast("Signed out of your student account.");
      navigate("/");
    });

    mount.querySelector("#portal-mark-all-read-btn")?.addEventListener("click", async () => {
      try {
        await store.markMessageRead("all");
        profileData = await store.getStudentProfile();
        syncStoreBadge();
        showToast("All messages marked as read.");
        renderPortal();
      } catch (err) {
        showToast(err.message || "Could not update messages.");
      }
    });

    const markSingleRead = async (msgId) => {
      const msg = messages.find((m) => m.id === msgId);
      if (!msg || Number(msg.is_read) === 1) return;
      try {
        await store.markMessageRead(msgId);
        msg.is_read = 1;
        profileData.stats.unreadMessagesCount = messages.filter((m) => Number(m.is_read) === 0).length;
        syncStoreBadge();
        renderPortal();
      } catch {
        // ignore transient read toggle failure
      }
    };

    mount.querySelectorAll("[data-mark-read]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        markSingleRead(btn.getAttribute("data-mark-read"));
      });
    });

    mount.querySelectorAll("[data-msg-card]").forEach((card) => {
      card.addEventListener("click", () => {
        markSingleRead(card.getAttribute("data-msg-card"));
      });
    });

    mount.querySelector("#lms-new-request-btn")?.addEventListener("click", () => {
      openBookRequestModal({
        onSubmitted: async () => {
          profileData = await store.getStudentProfile();
          syncStoreBadge();
          switchTab("requests");
        },
      });
    });

    const bmMap = new Map(bookmarks.map((b) => [b.id, b]));
    mount.querySelectorAll("[data-bm-details]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const book = bmMap.get(btn.getAttribute("data-bm-details"));
        if (!book) return;
        openBookModal(book, navigate, {
          onBookmarkChange: async () => {
            profileData = await store.getStudentProfile();
            syncStoreBadge();
            renderPortal();
          },
          onBorrowSuccess: async () => {
            profileData = await store.getStudentProfile();
            syncStoreBadge();
            renderPortal();
          },
        });
      });
    });

    mount.querySelectorAll("[data-remove-bm]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const bookId = btn.getAttribute("data-remove-bm");
        btn.disabled = true;
        try {
          await store.removeBookmark(bookId);
          profileData = await store.getStudentProfile();
          syncStoreBadge();
          showToast("Removed from saved bookmarks.");
          renderPortal();
        } catch (err) {
          btn.disabled = false;
          showToast(err.message || "Could not remove bookmark.");
        }
      });
    });

    const settingsForm = mount.querySelector("#lms-settings-form");
    settingsForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const errBox = mount.querySelector("#lms-settings-error");
      const okBox = mount.querySelector("#lms-settings-success");
      const saveBtn = mount.querySelector("#lms-save-profile-btn");
      if (errBox) errBox.hidden = true;
      if (okBox) okBox.hidden = true;

      const fd = new FormData(settingsForm);
      const program = String(fd.get("program") || "").trim();
      const department = String(fd.get("department") || "").trim();
      const semester = String(fd.get("semester") || "").trim();
      const password = String(fd.get("password") || "");
      const confirmPassword = String(fd.get("confirmPassword") || "");

      if (password && password !== confirmPassword) {
        if (errBox) {
          errBox.textContent = "New passwords do not match.";
          errBox.hidden = false;
        }
        return;
      }

      const payload = { program, department, semester };
      if (password) payload.password = password;

      saveBtn.disabled = true;
      saveBtn.textContent = "Saving...";
      try {
        await store.updateStudentProfile(payload);
        profileData = await store.getStudentProfile();
        syncStoreBadge();
        showToast("Student profile updated successfully.");
        renderPortal();
        const refreshedOk = mount.querySelector("#lms-settings-success");
        if (refreshedOk) {
          refreshedOk.textContent = "Your profile details have been saved.";
          refreshedOk.hidden = false;
        }
      } catch (err) {
        if (errBox) {
          errBox.textContent = err.message || "Could not update profile.";
          errBox.hidden = false;
        }
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Profile Changes";
      }
    });
  }

  renderPortal();
}
