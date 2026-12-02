import { store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";
import { openBookModal, openBookRequestModal, openOnlineBorrowModal } from "../components/BookModal.js";
import { renderInteractiveMessageCard, wireInteractiveMessageCards } from "../components/MessageCards.js";
import { renderEmptyState, renderSkeletonWorkspace } from "../components/PortalUI.js";
import { calculateOverdueFine, formatDisplayDate } from "../../demo-data.js";
import { animateKpiCountUp, applyStaggeredCardEntrances } from "../utils/motion.js";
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
const QUICK_START_DISMISSED_KEY = "kiu_stu_quickstart_dismissed";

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

function renderMergedBorrowStatusBadge(item) {
  const s = String(item.effectiveStatus || item.status || "Active").trim();
  if (s === "Pending Approval") {
    return `<span class="status-badge status-pending-approval kiu-date-cell">Pending Approval</span>`;
  }
  if (s === "Rejected") {
    return `<span class="status-badge status-overdue kiu-date-cell">Declined</span>`;
  }
  if (s === "Returned") {
    return `<span class="status-badge status-available kiu-date-cell">Returned</span>`;
  }
  const calc = calculateOverdueFine(item.dueDate, item.status, item.returnDate);
  if (calc.isOverdue) {
    return `<span class="status-badge status-overdue kiu-date-cell">Overdue · Rs. ${calc.fine.toLocaleString("en-US")}</span>`;
  }
  const daysRemaining = calc.daysRemaining;
  if (daysRemaining === 0) {
    return `<span class="status-badge status-due-soon kiu-date-cell">Due Today</span>`;
  }
  if (s === "Due Soon" || (daysRemaining !== null && daysRemaining <= 3)) {
    const d = daysRemaining ?? 1;
    return `<span class="status-badge status-due-soon kiu-date-cell">Due Soon · ${d} ${d === 1 ? "day" : "days"} left</span>`;
  }
  const suffix = daysRemaining !== null ? ` · ${daysRemaining} ${daysRemaining === 1 ? "day" : "days"} left` : "";
  return `<span class="status-badge status-active kiu-date-cell">Active${suffix}</span>`;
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
  let isCollapsed = localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "1";
  const shellUser = store.user || {};
  const shellInitials = getInitials(shellUser.fullName);

  mount.innerHTML = `
    <section class="portal-shell-page ${isCollapsed ? "is-sidebar-collapsed" : ""}" id="student-portal-shell">
      <div class="portal-mobile-backdrop" id="portal-mobile-backdrop"></div>
      <aside class="portal-sidebar" aria-label="Student Portal Navigation">
        <div class="portal-sidebar-top">
          <div class="portal-identity-box">
            <div class="portal-avatar">${escapeHtml(shellInitials)}</div>
            <div class="portal-identity-copy">
              <div class="portal-identity-name">${escapeHtml(shellUser.fullName || "KIU Student")}</div>
            </div>
          </div>
        </div>
        <div style="padding:16px; display:flex; flex-direction:column; gap:10px;" aria-hidden="true">
          ${Array.from({ length: 6 })
            .map(() => `<span class="kiu-skeleton" style="height:36px; border-radius:9px; opacity:0.22;"></span>`)
            .join("")}
        </div>
      </aside>
      <main class="portal-main-workspace">
        <header class="portal-workspace-topbar">
          <div class="portal-topbar-left">
            <div>
              <span class="portal-kicker">KIU Smart Library · Student Portal</span>
              <h1 class="portal-page-heading">Overview</h1>
            </div>
          </div>
          <div class="portal-topbar-right">
            <span class="demo-data-badge">Demo data</span>
            <a href="/books" class="btn btn-primary btn-sm" data-portal-nav="/books">Browse Catalog →</a>
          </div>
        </header>
        <div class="portal-workspace-body">
          ${renderSkeletonWorkspace()}
        </div>
      </main>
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

  if (String(profileData?.user?.suspension_status || store.user?.suspension_status || "Active").trim() === "Suspended") {
    const renderSuspendedScreen = async () => {
      let ctx;
      try {
        ctx = await store.getStudentSuspension();
      } catch (err) {
        ctx = { user: profileData?.user || store.user, overdueLoans: [], latestAppeal: null };
      }
      if (!document.body.contains(mount)) return;
      const u = ctx.user || profileData?.user || store.user || {};
      const stype = String(u.suspension_type || "overdue").trim().toLowerCase();
      const isViolation = stype === "violation";
      const overdueLoans = ctx.overdueLoans || [];
      const appeal = ctx.latestAppeal || null;
      const isPending = appeal && appeal.admin_status === "Pending";
      const isRejected = appeal && appeal.admin_status === "Rejected";

      const actionSectionHtml = isViolation
        ? `
          <div class="susp-action-box">
            <h3>Required Action: Submit HOD-Signed Written Apology</h3>
            <p class="susp-action-desc">
              Upload a written apology signed by your Department HOD. Any file format is accepted (up to 5 MB) and is sent exclusively to Library Administration.
            </p>
            ${
              isRejected && appeal.admin_note
                ? `<div class="alert alert-error auth-compact-alert" style="margin-bottom:12px;">Previous appeal feedback: ${escapeHtml(appeal.admin_note)}</div>`
                : ""
            }
            ${
              isPending
                ? `
                  <div class="susp-status-banner is-waiting" id="susp-apology-status">
                    <strong>Apology Submitted — Awaiting Admin Review</strong>
                    <div>Attached File: <code>${escapeHtml(appeal.file_name || "apology-file")}</code> · Submitted ${escapeHtml(formatDisplayDate(appeal.created_at))}</div>
                  </div>
                `
                : `
                  <form id="susp-apology-form" novalidate>
                    <div id="susp-appeal-err" class="alert alert-error auth-compact-alert" hidden></div>
                    <div class="form-group">
                      <label class="form-label" for="susp-apology-file">HOD-Signed Apology File (Any format, max 5 MB) *</label>
                      <input id="susp-apology-file" name="file" type="file" accept="*/*" class="form-input" required />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="susp-apology-note">Brief Explanation / Note <span style="font-weight:500; color:var(--text-muted);">(Optional)</span></label>
                      <textarea id="susp-apology-note" name="studentNote" class="form-input" rows="2" maxlength="300" placeholder="Add a short note for Library Administration..."></textarea>
                    </div>
                    <button type="submit" class="btn btn-primary" id="susp-apology-submit">Submit HOD-Signed Apology to Admin</button>
                  </form>
                `
            }
          </div>
        `
        : `
          <div class="susp-action-box">
            <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:10px;">
              <h3 style="margin:0;">Required Action: Book Return &amp; Fee Clearance</h3>
              <button type="button" class="btn btn-gold-gloss btn-sm" id="susp-download-receipt-btn">⬇ Download Overdue Receipt (PDF)</button>
            </div>
            <div class="susp-tracker">
              <span class="req-step-pill ${appeal?.staff_approved ? "is-done" : "is-current"}">Step 1: Return book &amp; pay fees to Staff → Staff Clearance</span>
              <span class="req-step-arrow" aria-hidden="true">→</span>
              <span class="req-step-pill ${appeal?.staff_approved ? "is-current" : ""}">Step 2: Admin Portal Reactivation</span>
            </div>
            ${
              overdueLoans.length
                ? `
                  <div class="lms-table-wrap" style="margin:12px 0;">
                    <table class="lms-table">
                      <thead>
                        <tr>
                          <th>Book</th>
                          <th>Due Date</th>
                          <th>Overdue</th>
                          <th>Fine (Rs. 50/d)</th>
                          <th>Extra Fee</th>
                          <th>Total Due</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${overdueLoans
                          .map(
                            (l) => `
                            <tr>
                              <td><strong>${escapeHtml(l.bookTitle || l.bookId)}</strong></td>
                              <td class="kiu-date-cell">${escapeHtml(formatDisplayDate(l.dueDate))}</td>
                              <td>${Number(l.daysOverdue || 0)} day(s)</td>
                              <td>Rs. ${Number(l.overdueFine || 0).toLocaleString("en-US")}</td>
                              <td>Rs. ${Number(l.extraFee || 0).toLocaleString("en-US")}</td>
                              <td><strong>Rs. ${Number(l.totalDue || 0).toLocaleString("en-US")}</strong></td>
                            </tr>
                          `
                          )
                          .join("")}
                      </tbody>
                    </table>
                  </div>
                `
                : ""
            }
            ${
              isRejected && appeal.admin_note
                ? `<div class="alert alert-error auth-compact-alert" style="margin-bottom:12px;">Previous clearance feedback: ${escapeHtml(appeal.admin_note)}</div>`
                : ""
            }
            ${
              isPending
                ? `
                  <div class="susp-status-banner is-waiting" id="susp-overdue-status">
                    <strong>${
                      Number(appeal.staff_approved || 0) === 1
                        ? "Staff Return Verified ✓ — Awaiting Final Admin Portal Reactivation"
                        : "Submitted — Awaiting Staff Return Verification, then Admin Reactivation"
                    }</strong>
                    <div>Submitted ${escapeHtml(formatDisplayDate(appeal.created_at))}${appeal.student_note ? ` · Note: ${escapeHtml(appeal.student_note)}` : ""}</div>
                  </div>
                `
                : `
                  <form id="susp-overdue-form" novalidate>
                    <div id="susp-appeal-err" class="alert alert-error auth-compact-alert" hidden></div>
                    <div class="form-group">
                      <label class="form-label" for="susp-overdue-note">Return / Payment Receipt Note <span style="font-weight:500; color:var(--text-muted);">(Optional)</span></label>
                      <input id="susp-overdue-note" name="studentNote" type="text" class="form-input" maxlength="250" placeholder="e.g., Returned book and paid fine at Circulation Desk" />
                    </div>
                    <button type="submit" class="btn btn-primary" id="susp-overdue-submit">Submit Book Return &amp; Fee Clearance Notice</button>
                  </form>
                `
            }
          </div>
        `;

      mount.innerHTML = `
        <section class="band-white">
          <div class="container susp-portal-wrap">
            <div class="card susp-portal-card" id="student-suspended-screen">
              <div class="susp-portal-head">
                <div>
                  <span class="status-badge status-overdue">${isViolation ? "Policy Violation Suspension" : "Overdue Account Hold"}</span>
                  <h1 style="margin:10px 0 4px; font-size:1.5rem;">Student Portal Suspended</h1>
                  <p class="susp-meta-line">${escapeHtml(u.fullName || "KIU Student")} · <code>${escapeHtml(u.studentId || "—")}</code> · ${escapeHtml(u.department || "KIU")} · ${escapeHtml(u.program || "Degree Program")} · ${escapeHtml(u.semester || "Current Semester")} · Suspended ${escapeHtml(formatDisplayDate(u.suspended_at))}</p>
                </div>
                <button type="button" class="btn btn-outline btn-sm" id="susp-logout-btn">Logout</button>
              </div>
              <div class="susp-reason-box">
                <strong>Reason for Suspension</strong>
                <p id="susp-reason-text">${escapeHtml(u.suspension_reason || "No reason specified.")}</p>
              </div>
              ${actionSectionHtml}
            </div>
          </div>
        </section>
      `;

      mount.querySelector("#susp-logout-btn")?.addEventListener("click", async () => {
        await store.logout();
        navigate("/");
      });

      mount.querySelector("#susp-download-receipt-btn")?.addEventListener("click", async (e) => {
        const dlBtn = e.currentTarget;
        const origText = dlBtn.textContent;
        dlBtn.disabled = true;
        dlBtn.textContent = "Preparing PDF Receipt...";
        try {
          await store.downloadOverdueReceiptPdf(u.studentId || u.id || "");
          showToast("Official KIU Smart Library Overdue Receipt downloaded.");
        } catch (err) {
          showToast(err.message || "Could not download PDF receipt.", "error");
        } finally {
          dlBtn.disabled = false;
          dlBtn.textContent = origText;
        }
      });

      const errEl = mount.querySelector("#susp-appeal-err");
      mount.querySelector("#susp-overdue-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (errEl) errEl.hidden = true;
        const btn = mount.querySelector("#susp-overdue-submit");
        const note = String(mount.querySelector("#susp-overdue-note")?.value || "").trim();
        if (btn) {
          btn.disabled = true;
          btn.textContent = "Submitting...";
        }
        try {
          await store.submitStudentAppeal({ studentNote: note });
          showToast("Clearance notice submitted for Staff return verification.");
          await renderSuspendedScreen();
        } catch (err) {
          if (errEl) {
            errEl.textContent = err.message || "Could not submit clearance notice.";
            errEl.hidden = false;
          }
          if (btn) {
            btn.disabled = false;
            btn.textContent = "Submit Book Return & Fee Clearance Notice";
          }
        }
      });

      mount.querySelector("#susp-apology-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (errEl) errEl.hidden = true;
        const fileInput = mount.querySelector("#susp-apology-file");
        const file = fileInput?.files?.[0];
        if (!file) {
          if (errEl) {
            errEl.textContent = "Please choose your HOD-signed apology file first.";
            errEl.hidden = false;
          }
          return;
        }
        if (file.size > 5 * 1024 * 1024) {
          if (errEl) {
            errEl.textContent = "File exceeds the 5 MB limit.";
            errEl.hidden = false;
          }
          return;
        }
        const btn = mount.querySelector("#susp-apology-submit");
        if (btn) {
          btn.disabled = true;
          btn.textContent = "Uploading Apology...";
        }
        try {
          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.onerror = () => reject(new Error("Could not read selected file."));
            reader.readAsDataURL(file);
          });
          const note = String(mount.querySelector("#susp-apology-note")?.value || "").trim();
          await store.submitStudentAppeal({
            fileName: file.name,
            fileMime: file.type || "application/octet-stream",
            fileDataBase64: dataUrl,
            studentNote: note,
          });
          showToast("HOD-signed apology submitted exclusively to Admin.");
          await renderSuspendedScreen();
        } catch (err) {
          if (errEl) {
            errEl.textContent = err.message || "Could not upload apology file.";
            errEl.hidden = false;
          }
          if (btn) {
            btn.disabled = false;
            btn.textContent = "Submit HOD-Signed Apology to Admin";
          }
        }
      });
    };

    await renderSuspendedScreen();
    return;
  }

  let activeTab = getInitialTabFromUrl();
  let activeOverviewTab = "loans";
  let quickStartCollapsed = localStorage.getItem(QUICK_START_DISMISSED_KEY) === "1";
  let mobileDrawerOpen = false;
  let initialMotionDone = false;
  const pinnedMsgIds = new Set();

  const syncStoreBadge = () => {
    const unread = Number(profileData?.stats?.unreadMessagesCount || 0);
    if (store.unreadMessagesCount !== unread) {
      store.unreadMessagesCount = unread;
      store.notify();
    }
    const pendingIds = Array.isArray(profileData?.pendingBookIds) ? profileData.pendingBookIds : [];
    store.pendingBorrowBookIds = new Set(pendingIds.filter(Boolean));
    if (Array.isArray(profileData?.bookmarks)) {
      store.bookmarkIds = new Set(profileData.bookmarks.map((b) => String(b.id || "")).filter(Boolean));
    }
  };
  syncStoreBadge();

  function renderLoanProgressBar(item) {
    const calc = calculateOverdueFine(item.dueDate, item.status, item.returnDate);
    if (calc.isOverdue) {
      return `
        <div class="loan-progress-wrap">
          <div class="loan-progress-meta">
            <span class="loan-progress-text is-red">${calc.overdueDays} ${calc.overdueDays === 1 ? "day" : "days"} overdue</span>
          </div>
          <div class="loan-progress-track" role="progressbar" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100">
            <div class="loan-progress-fill loan-progress-fill--red" style="width:100%;"></div>
          </div>
        </div>
      `;
    }
    const daysLeft = Math.max(0, Number(calc.daysRemaining ?? 14));
    const pct = Math.min(100, Math.max(8, Math.round((daysLeft / 14) * 100)));
    const tone = daysLeft > 3 ? "green" : "orange";
    const label = daysLeft === 0 ? "Due today" : `${daysLeft} of 14 days left`;
    return `
      <div class="loan-progress-wrap">
        <div class="loan-progress-meta">
          <span class="loan-progress-text is-${tone}">${escapeHtml(label)}</span>
        </div>
        <div class="loan-progress-track" role="progressbar" aria-valuenow="${Math.min(14, daysLeft)}" aria-valuemin="0" aria-valuemax="14">
          <div class="loan-progress-fill loan-progress-fill--${tone}" style="width:${pct}%;"></div>
        </div>
      </div>
    `;
  }

  function openConfirmReturnModal(item) {
    const modalMount = document.getElementById("modal-mount");
    if (!modalMount) return;
    modalMount.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="stu-return-title">
        <div class="modal-dialog br-modal-dialog" style="max-width:460px;">
          <div class="br-modal-gold-strip" aria-hidden="true"></div>
          <div class="br-modal-navy-head">
            <div>
              <span class="br-modal-kicker">Student Circulation Return</span>
              <h2 id="stu-return-title">Confirm Book Return</h2>
            </div>
            <button type="button" class="modal-close modal-close--light" id="modal-close-btn" aria-label="Close">×</button>
          </div>
          <div class="br-modal-body" style="padding:20px 24px;">
            <div id="stu-ret-err" class="alert alert-error auth-compact-alert" hidden></div>
            <p style="margin:0 0 16px; color:var(--text-muted); font-size:0.9rem; line-height:1.6;">
              Return <strong>${escapeHtml(item.bookTitle || item.bookId)}</strong> (<code>${escapeHtml(item.bookId)}</code>) to KIU Central Library? Shelf availability will immediately reset to <strong>Available</strong> and this record will move to your Borrowing History.
            </p>
            <div style="display:flex; justify-content:flex-end; gap:10px;">
              <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
              <button type="button" class="btn btn-primary" id="stu-ret-confirm-btn">Confirm Return ✓</button>
            </div>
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

    const confirmBtn = modalMount.querySelector("#stu-ret-confirm-btn");
    const errEl = modalMount.querySelector("#stu-ret-err");
    confirmBtn?.addEventListener("click", async () => {
      if (errEl) errEl.hidden = true;
      confirmBtn.disabled = true;
      confirmBtn.textContent = "Returning...";
      try {
        await store.returnStudentBorrowing(item.id);
        profileData = await store.getStudentProfile();
        syncStoreBadge();
        close();
        showToast(`Returned "${item.bookTitle || item.bookId}" — book is now Available on shelf.`);
        renderPortal();
      } catch (err) {
        if (errEl) {
          errEl.textContent = err.message || "Could not complete return.";
          errEl.hidden = false;
        }
        confirmBtn.disabled = false;
        confirmBtn.textContent = "Confirm Return ✓";
      }
    });
  }

  function renderBorrowingsTable(items) {
    if (!items.length) {
      return `
        <div class="lms-empty-state">
          <div class="lms-empty-icon" aria-hidden="true">${ICONS.borrowings}</div>
          <h3>No active borrowed books or online bookings</h3>
          <p>Use <strong>Browse Catalog</strong> in the header to borrow physical books or view digital resources.</p>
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
              <th>Due Date &amp; Return Window</th>
              <th>Status</th>
              <th style="text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map((item) => {
                const isPending = item.status === "Pending Approval";
                const pickupCol = isPending
                  ? item.issueDate
                    ? `Pickup by ${formatDisplayDate(item.issueDate)}`
                    : "—"
                  : formatDisplayDate(item.issueDate);
                const dueCol = isPending ? "—" : formatDisplayDate(item.dueDate);
                const calc = calculateOverdueFine(item.dueDate, item.status, item.returnDate);
                const isOverdue = Boolean(calc.isOverdue || item.isOverdue);
                const renewedOnce = Number(item.renew_count || 0) >= 1;
                const renewDisabled = isOverdue || renewedOnce;
                const renewTitle = isOverdue
                  ? "Overdue books cannot be renewed"
                  : renewedOnce
                  ? "Maximum 1 renewal per borrowing reached"
                  : "Renew borrowing (+7 days)";
                return `
                <tr>
                  <td>
                    <div class="lms-book-cell">
                      <strong>${escapeHtml(item.bookTitle || item.bookId)}</strong>
                      <span>${escapeHtml(item.bookAuthor || "KIU Library Collection")} · <code>${escapeHtml(item.bookId)}</code></span>
                      ${item.pickup_note ? `<small style="color:var(--text-muted); font-size:0.78rem;">Note: ${escapeHtml(item.pickup_note)}</small>` : ""}
                    </div>
                  </td>
                  <td class="kiu-date-cell">${escapeHtml(pickupCol)}</td>
                  <td>
                    <div class="kiu-date-cell" style="font-weight:600;">${escapeHtml(dueCol)}</div>
                    ${!isPending ? renderLoanProgressBar(item) : ""}
                  </td>
                  <td>${renderMergedBorrowStatusBadge(item)}</td>
                  <td style="text-align:right; white-space:nowrap;">
                    ${
                      isPending
                        ? `<span style="color:var(--text-muted); font-size:0.78rem;">Awaiting pickup</span>`
                        : `<div class="admin-action-cluster" style="justify-content:flex-end;">
                            <button
                              type="button"
                              class="admin-row-btn"
                              data-stu-renew="${escapeHtml(item.id)}"
                              title="${escapeHtml(renewTitle)}"
                              ${renewDisabled ? "disabled" : ""}
                            >${renewedOnce ? "Renewed" : "Renew +7d"}</button>
                            <button
                              type="button"
                              class="admin-row-btn is-teal"
                              data-stu-return="${escapeHtml(item.id)}"
                            >Return</button>
                          </div>`
                    }
                  </td>
                </tr>
              `;
              })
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
    const overdueCount = Number(stats.overdueCount ?? activeBorrowings.filter((b) => b.isOverdue).length);
    const totalFineDue = activeBorrowings.reduce((acc, b) => acc + Number(b.calculatedFine || 0), 0);
    const pendingCountVal = Number(stats.pendingOnlineCount || pendingOnlineList.length);
    const activeCountVal = Number(stats.currentlyBorrowed || 0);
    const msgCountVal = messages.length;
    const hasOverdueAlert = overdueCount > 0 || totalFineDue > 0;

    const renderSavedActionButton = (book) => {
      const physical = isPhysicalBook(book);
      const dlFormat = getDownloadFormat(book);
      const isAvailable = String(book.status || "").trim() === "Available";
      const isPendingBorrow = physical && store.hasPendingBorrow(book.id);
      if (!physical && dlFormat) {
        return `<a href="${getResourceDownloadUrl(book.id)}" download class="catalog-dl-btn ${dlFormat === "PDF" ? "is-pdf" : "is-docx"}">${dlFormat} ↓</a>`;
      }
      if (physical) {
        if (isPendingBorrow) {
          return `<span class="status-badge status-pending-approval">Requested ✓</span>`;
        }
        if (isAvailable) {
          return `<button type="button" class="btn btn-primary btn-sm" data-bm-borrow="${escapeHtml(book.id)}">Borrow</button>`;
        }
        return `<span class="status-badge status-borrowed">Borrowed</span>`;
      }
      return "";
    };

    const quickStartHtml = quickStartCollapsed
      ? `
        <div class="stu-qs-restore-bar">
          <button type="button" class="stu-qs-restore-btn" id="stu-quickstart-restore">New to KIU Library? Show Quick Start</button>
        </div>
      `
      : `
        <div class="stu-quick-start" id="stu-quick-start">
          <div class="stu-quick-start-head">
            <div class="stu-quick-start-title-wrap">
              <strong>New to KIU Library? Quick Start</strong>
              <span>Browse physical textbooks, track circulation approvals, and keep course files handy.</span>
            </div>
            <button type="button" class="stu-quick-start-close" id="stu-quickstart-dismiss" aria-label="Dismiss Quick Start" title="Dismiss Quick Start">×</button>
          </div>
          <div class="stu-quick-start-steps">
            <a href="/books" class="stu-qs-step" data-portal-nav="/books">
              <span class="stu-qs-num">1</span>
              <span>Browse &amp; Request Books</span>
            </a>
            <button type="button" class="stu-qs-step" data-switch-tab="borrowings">
              <span class="stu-qs-num">2</span>
              <span>Track Pickups &amp; Due Dates</span>
            </button>
            <button type="button" class="stu-qs-step" data-switch-tab="bookmarks">
              <span class="stu-qs-num">3</span>
              <span>Save Notes &amp; Papers</span>
            </button>
          </div>
        </div>
      `;

    const overviewTabsConfig = {
      loans: {
        label: "Active Borrowings",
        count: activeBorrowings.length,
        viewAllTab: "borrowings",
        viewAllLabel: "View All Borrowings →",
        content: renderBorrowingsTable(activeBorrowings.slice(0, 4)),
      },
      messages: {
        label: "Recent Messages",
        count: messages.length,
        viewAllTab: "messages",
        viewAllLabel: "Open Full Inbox →",
        content: !messages.length
          ? renderEmptyState({
              icon: "mail",
              title: "No library messages yet",
              message: "Official booking confirmations, due reminders, and staff notices will appear here.",
            })
          : `<div class="kiu-msg-list">
              ${messages
                .slice(0, 4)
                .map((m) => {
                  const unread = Number(m.is_read || 0) === 0;
                  const fine = Number(m.fine_amount || 0);
                  return renderInteractiveMessageCard({
                    id: m.id,
                    category: m.category || "General",
                    subject: m.subject,
                    body: m.body,
                    createdAt: m.created_at,
                    senderName: m.sender_name || "KIU Central Library",
                    senderRole: m.sender_role || "Staff",
                    isUnread: unread,
                    fineAmount: fine,
                    pinned: pinnedMsgIds.has(m.id),
                    actionsHtml: `${
                      unread
                        ? `<button type="button" class="portal-mark-read-btn" data-mark-read="${escapeHtml(m.id)}">Mark as Read ✓</button>`
                        : ""
                    }<button type="button" class="btn btn-outline btn-sm" data-open-msg-tab="1">View in Inbox</button>`,
                  });
                })
                .join("")}
            </div>`,
      },
      saved: {
        label: "Saved Resources",
        count: bookmarks.length,
        viewAllTab: "bookmarks",
        viewAllLabel: "View All Saved →",
        content: !bookmarks.length
          ? renderEmptyState({
              icon: "bookmark",
              title: "No saved resources yet",
              message: "Bookmark textbooks, notes, past papers, research, or e-books from Browse Catalog to keep them here.",
            })
          : `<div class="stu-saved-compact-list">
              ${bookmarks
                .slice(0, 4)
                .map((book) => {
                  const physical = isPhysicalBook(book);
                  const dlFormat = getDownloadFormat(book);
                  const isAvailable = String(book.status || "").trim() === "Available";
                  const rType = book.resourceType || "Book";
                  const statusBadge = physical
                    ? `<span class="status-badge ${isAvailable ? "status-available" : "status-borrowed"}">${isAvailable ? "Available" : "Borrowed"}</span>`
                    : `<span class="status-badge status-download-${dlFormat === "PDF" ? "pdf" : "docx"}">${dlFormat || "Digital"}</span>`;
                  return `
                    <div class="stu-saved-compact-row">
                      <div class="stu-saved-compact-main">
                        <div class="stu-saved-compact-pills">
                          <span class="stu-format-pill">${escapeHtml(rType)}</span>
                          <span class="category-tag">${escapeHtml(book.category)}</span>
                          ${statusBadge}
                        </div>
                        <strong class="stu-saved-compact-title">${escapeHtml(book.title)}</strong>
                        <span class="stu-saved-compact-author">${escapeHtml(book.author)}</span>
                      </div>
                      <div class="stu-saved-compact-actions">
                        ${renderSavedActionButton(book)}
                        <button type="button" class="btn btn-outline btn-sm" data-bm-details="${escapeHtml(book.id)}">Details</button>
                        <button type="button" class="btn btn-outline btn-sm" data-remove-bm="${escapeHtml(book.id)}">Remove</button>
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>`,
      },
    };
    const currentOverviewPanel = overviewTabsConfig[activeOverviewTab] || overviewTabsConfig.loans;

    const overviewHtml = `
      ${quickStartHtml}

      <div class="portal-kpi-grid portal-kpi-grid--calm">
        <div class="portal-kpi-card portal-kpi-card--navy portal-kpi--exec ${activeCountVal === 0 ? "is-kpi-quiet" : ""}">
          <div class="portal-kpi-watermark" aria-hidden="true">${ICONS.borrowings}</div>
          <div class="portal-kpi-label">Active Borrowed Books</div>
          <div class="portal-kpi-value">${activeCountVal}</div>
          <div class="portal-kpi-sub">${pendingOnlineList.length} pending online approval</div>
        </div>
        <div class="portal-kpi-card portal-kpi-card--slate portal-kpi--exec ${pendingCountVal > 0 ? "is-kpi-gold" : "is-kpi-quiet"}">
          <div class="portal-kpi-watermark" aria-hidden="true">${ICONS.requests}</div>
          <div class="portal-kpi-label">Pending Online Bookings</div>
          <div class="portal-kpi-value">${pendingCountVal}</div>
          <div class="portal-kpi-sub">Awaiting staff confirmation</div>
        </div>
        <div class="portal-kpi-card portal-kpi-card--navy portal-kpi--exec ${msgCountVal === 0 ? "is-kpi-quiet" : ""}">
          <div class="portal-kpi-watermark" aria-hidden="true">${ICONS.messages}</div>
          <div class="portal-kpi-label">Library Messages Inbox</div>
          <div class="portal-kpi-value">${msgCountVal}</div>
          <div class="portal-kpi-sub">${stats.unreadMessagesCount} unread notice${stats.unreadMessagesCount === 1 ? "" : "s"}</div>
        </div>
        <div class="portal-kpi-card ${hasOverdueAlert ? "portal-kpi-card--danger" : "portal-kpi-card--slate is-kpi-quiet"} portal-kpi--exec">
          <div class="portal-kpi-watermark" aria-hidden="true">${ICONS.history}</div>
          <div class="portal-kpi-label">
            Due Alerts &amp; Fines
            <button type="button" class="kpi-info-tip" title="Fine policy: Rs. 50 per day overdue after the due date." aria-label="Fine policy: Rs. 50 per day overdue">ⓘ</button>
          </div>
          <div class="portal-kpi-value portal-kpi-value--duo">${overdueCount} overdue · Rs. ${totalFineDue.toLocaleString("en-US")}</div>
          <div class="portal-kpi-sub">${overdueCount > 0 ? `${stats.dueSoonOrOverdue} borrowing(s) require attention` : `${stats.dueSoonOrOverdue} due soon · All returns on time`}</div>
        </div>
      </div>

      <div class="portal-panel-box portal-panel-box--full stu-overview-workspace">
        <div class="stu-overview-workspace-head">
          <div class="stu-overview-tabs" role="tablist" aria-label="Student Overview Workspace">
            ${Object.entries(overviewTabsConfig)
              .map(
                ([key, tab]) => `
                <button
                  type="button"
                  role="tab"
                  aria-selected="${activeOverviewTab === key ? "true" : "false"}"
                  class="stu-overview-tab ${activeOverviewTab === key ? "is-active" : ""}"
                  data-overview-tab="${key}"
                >
                  <span>${escapeHtml(tab.label)}</span>
                  <span class="stu-overview-tab-count">${tab.count}</span>
                </button>
              `
              )
              .join("")}
          </div>
          <button type="button" class="btn btn-outline btn-sm" data-switch-tab="${currentOverviewPanel.viewAllTab}">${escapeHtml(currentOverviewPanel.viewAllLabel)}</button>
        </div>
        <div class="stu-overview-tab-panel" role="tabpanel">
          ${currentOverviewPanel.content}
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
              <div class="kiu-msg-list">
                ${messages
                  .map((m) => {
                    const unread = Number(m.is_read || 0) === 0;
                    const fine = Number(m.fine_amount || 0);
                    return renderInteractiveMessageCard({
                      id: m.id,
                      category: m.category || "General",
                      subject: m.subject,
                      body: m.body,
                      createdAt: m.created_at,
                      senderName: m.sender_name || "KIU Central Library",
                      senderRole: m.sender_role || "Staff",
                      isUnread: unread,
                      fineAmount: fine,
                      pinned: pinnedMsgIds.has(m.id),
                      actionsHtml: unread
                        ? `<button type="button" class="portal-mark-read-btn" data-mark-read="${escapeHtml(m.id)}">Mark as Read ✓</button>`
                        : "",
                    });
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
                          <td class="kiu-date-cell">${escapeHtml(formatDisplayDate(req.createdAt))}</td>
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
            <h3>Saved Resources</h3>
            <p>Synced across Browse Catalog, Notes, Papers, Research, and E-Books (${bookmarks.length} saved).</p>
          </div>
          <a href="/books" class="btn btn-outline btn-sm" data-portal-nav="/books">Browse Catalog →</a>
        </div>
        ${
          !bookmarks.length
            ? `
              <div class="lms-empty-state">
                <div class="lms-empty-icon" aria-hidden="true">${ICONS.bookmarks}</div>
                <h3>No saved resources yet</h3>
                <p>Bookmark textbooks, notes, past papers, research, or e-books while browsing the catalog to keep them here.</p>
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
                          <span class="catalog-format-pill">${escapeHtml(rType)}</span>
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
                            ${renderSavedActionButton(book)}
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
                          <td class="kiu-date-cell">${escapeHtml(formatDisplayDate(item.issueDate))}</td>
                          <td class="kiu-date-cell">${escapeHtml(item.status === "Pending Approval" ? "—" : formatDisplayDate(item.returnDate || item.dueDate))}</td>
                          <td>${renderMergedBorrowStatusBadge(item)}</td>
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

    const accountStatusLabel = `${user.status || "Active"} · ${user.verification_status || "Verified"}`;
    const settingsHtml = `
      <div class="portal-panel-box">
        <div class="portal-panel-head">
          <div>
            <h3>Account &amp; Academic Profile Settings</h3>
            <p>Your official KIU library identity, academic details, and password settings.</p>
          </div>
          <span class="status-badge ${user.status === "Active" ? "status-available" : "status-inactive"}">${escapeHtml(accountStatusLabel)}</span>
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
              <label class="form-label">Account Status</label>
              <input type="text" class="form-input" value="${escapeHtml(accountStatusLabel)}" disabled />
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

    const pendingRequestsCount = bookRequests.filter((r) => !["Done", "Fulfilled", "Declined"].includes(r.status)).length;
    const actionBorrowCount = pendingOnlineList.length + overdueCount;
    const navGroups = [
      {
        label: "DASHBOARD",
        items: [
          { id: "overview", label: "Overview", icon: ICONS.overview, count: 0 },
          { id: "borrowings", label: "My Borrowings & Bookings", icon: ICONS.borrowings, count: actionBorrowCount, highlight: actionBorrowCount > 0 },
          { id: "messages", label: "Library Messages", icon: ICONS.messages, count: stats.unreadMessagesCount, highlight: stats.unreadMessagesCount > 0 },
        ],
      },
      {
        label: "MY LIBRARY",
        items: [
          { id: "bookmarks", label: "Saved Resources", icon: ICONS.bookmarks, count: bookmarks.length },
          { id: "requests", label: "My Book Requests", icon: ICONS.requests, count: pendingRequestsCount, highlight: pendingRequestsCount > 0 },
          { id: "history", label: "Borrowing History", icon: ICONS.history, count: 0 },
        ],
      },
      {
        label: "ACCOUNT",
        items: [
          { id: "settings", label: "Account & Settings", icon: ICONS.settings, count: 0 },
        ],
      },
    ];
    const navItems = navGroups.flatMap((g) => g.items);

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
    const bodyHtml = tabContentMap[activeTab] || overviewHtml;

    const existingShell = mount.querySelector("#student-portal-shell[data-student-shell-ready='1']");
    if (!existingShell) {
      mount.innerHTML = `
        <section class="portal-shell-page ${isCollapsed ? "is-sidebar-collapsed" : ""} ${mobileDrawerOpen ? "is-mobile-drawer-open" : ""}" id="student-portal-shell" data-student-shell-ready="1">
          <div class="portal-mobile-backdrop" id="portal-mobile-backdrop"></div>

          <aside class="portal-sidebar" aria-label="Student Portal Navigation">
            <div class="portal-sidebar-top">
              <div class="portal-identity-box portal-identity-box--compact">
                <div class="portal-avatar" id="stu-shell-avatar">${escapeHtml(initials)}</div>
                <div class="portal-identity-copy">
                  <div class="portal-identity-name" id="stu-shell-name">${escapeHtml(user.fullName || "KIU Student")}</div>
                </div>
              </div>
              <button type="button" class="portal-collapse-btn" id="portal-collapse-btn" title="${isCollapsed ? "Expand sidebar" : "Collapse sidebar"}" aria-label="Toggle sidebar">
                ${ICONS.collapse}
              </button>
            </div>

            <nav class="portal-nav-list" id="student-sidebar-nav">
              ${navGroups
                .map(
                  (group) => `
                  <div class="portal-nav-group">
                    <div class="portal-nav-group-label">${escapeHtml(group.label)}</div>
                    ${group.items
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
                          <span class="portal-nav-badge ${item.highlight ? "is-unread" : ""}" data-stu-badge="${item.id}" ${item.count > 0 ? "" : "hidden"}>${item.count}</span>
                        </button>
                      `
                      )
                      .join("")}
                  </div>
                `
                )
                .join("")}
            </nav>

            <div class="portal-sidebar-footer">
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
                  <h1 class="portal-page-heading" id="student-portal-heading">${escapeHtml(currentItem.label)}</h1>
                </div>
              </div>
              <div class="portal-topbar-right">
                <span class="demo-data-badge">Demo data</span>
                <a href="/books" class="btn btn-primary btn-sm" data-portal-nav="/books">Browse Catalog →</a>
              </div>
            </header>

            <div class="portal-workspace-body portal-view-enter" id="student-workspace-body">
              ${bodyHtml}
            </div>
          </main>
        </section>
      `;

      const shellEl = mount.querySelector("#student-portal-shell");

      mount.querySelector("#portal-collapse-btn")?.addEventListener("click", () => {
        isCollapsed = !isCollapsed;
        localStorage.setItem(SIDEBAR_COLLAPSE_KEY, isCollapsed ? "1" : "0");
        shellEl?.classList.toggle("is-sidebar-collapsed", isCollapsed);
      });

      mount.querySelector("#portal-mobile-toggle")?.addEventListener("click", () => {
        mobileDrawerOpen = !mobileDrawerOpen;
        shellEl?.classList.toggle("is-mobile-drawer-open", mobileDrawerOpen);
      });

      mount.querySelector("#portal-mobile-backdrop")?.addEventListener("click", () => {
        mobileDrawerOpen = false;
        shellEl?.classList.remove("is-mobile-drawer-open");
      });

      mount.querySelectorAll(".portal-sidebar [data-portal-nav], .portal-workspace-topbar [data-portal-nav]").forEach((el) => {
        el.addEventListener("click", (e) => {
          e.preventDefault();
          navigate(el.getAttribute("data-portal-nav"));
        });
      });

      mount.querySelectorAll("[data-lms-tab]").forEach((btn) => {
        btn.addEventListener("click", () => switchTab(btn.getAttribute("data-lms-tab")));
      });

      mount.querySelector("#lms-logout-btn")?.addEventListener("click", async () => {
        await store.logout();
        showToast("Signed out of your student account.");
        navigate("/");
      });
    } else {
      existingShell.classList.toggle("is-sidebar-collapsed", isCollapsed);
      existingShell.classList.toggle("is-mobile-drawer-open", mobileDrawerOpen);

      const nameEl = existingShell.querySelector("#stu-shell-name");
      if (nameEl) nameEl.textContent = user.fullName || "KIU Student";

      const headingEl = existingShell.querySelector("#student-portal-heading");
      if (headingEl) headingEl.textContent = currentItem.label;

      navItems.forEach((item) => {
        const navBtn = existingShell.querySelector(`[data-lms-tab="${item.id}"]`);
        navBtn?.classList.toggle("is-active", activeTab === item.id);
        const badge = existingShell.querySelector(`[data-stu-badge="${item.id}"]`);
        if (badge) {
          badge.textContent = String(item.count || 0);
          badge.hidden = Number(item.count || 0) <= 0;
          badge.classList.toggle("is-unread", Boolean(item.highlight && item.count > 0));
        }
      });

      const bodyEl = existingShell.querySelector("#student-workspace-body");
      if (bodyEl) {
        bodyEl.innerHTML = bodyHtml;
        bodyEl.scrollTop = 0;
        bodyEl.classList.remove("portal-view-enter");
        void bodyEl.offsetWidth;
        bodyEl.classList.add("portal-view-enter");
      }
    }

    const bodyEl = mount.querySelector("#student-workspace-body") || mount;

    function switchTab(nextTab) {
      activeTab = nextTab || "overview";
      mobileDrawerOpen = false;
      const url = new URL(window.location.href);
      url.searchParams.set("tab", activeTab);
      window.history.replaceState({}, "", `${url.pathname}${url.search}`);
      renderPortal();
    }

    bodyEl.querySelectorAll("[data-portal-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(el.getAttribute("data-portal-nav"));
      });
    });

    bodyEl.querySelectorAll("[data-switch-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.getAttribute("data-switch-tab")));
    });

    bodyEl.querySelectorAll("[data-open-msg-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab("messages"));
    });

    bodyEl.querySelector("#portal-mark-all-read-btn")?.addEventListener("click", async () => {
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
      msg.is_read = 1;
      profileData.stats.unreadMessagesCount = messages.filter((m) => Number(m.is_read) === 0).length;
      syncStoreBadge();

      bodyEl.querySelectorAll(`[data-kiu-msg-card="${CSS.escape(msgId)}"]`).forEach((cardEl) => {
        cardEl.classList.remove("is-unread");
        const pill = cardEl.querySelector(".kiu-msg-status-pill");
        if (pill) {
          pill.className = "kiu-msg-status-pill is-read";
          pill.textContent = "Read";
        }
        cardEl.querySelector(`[data-mark-read="${CSS.escape(msgId)}"]`)?.remove();
      });

      const remainingUnread = profileData.stats.unreadMessagesCount;
      const markAllBtn = bodyEl.querySelector("#portal-mark-all-read-btn");
      if (markAllBtn) {
        if (remainingUnread > 0) {
          markAllBtn.textContent = `Mark All as Read (${remainingUnread})`;
        } else {
          markAllBtn.outerHTML = `<span class="status-badge status-available">All Read</span>`;
        }
      }
      const msgNavBadge = mount.querySelector('[data-stu-badge="messages"]');
      if (msgNavBadge) {
        if (remainingUnread > 0) {
          msgNavBadge.textContent = String(remainingUnread);
          msgNavBadge.hidden = false;
        } else {
          msgNavBadge.hidden = true;
        }
      }

      try {
        await store.markMessageRead(msgId);
      } catch {
      }
    };

    bodyEl.querySelectorAll("[data-mark-read]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        markSingleRead(btn.getAttribute("data-mark-read"));
      });
    });

    wireInteractiveMessageCards(bodyEl, {
      onPinOpen: (msgId) => {
        if (msgId) {
          pinnedMsgIds.add(msgId);
          markSingleRead(msgId);
        }
      },
      onCollapse: (msgId) => {
        if (msgId) {
          pinnedMsgIds.delete(msgId);
        }
      },
    });

    bodyEl.querySelector("#lms-new-request-btn")?.addEventListener("click", () => {
      openBookRequestModal({
        onSubmitted: async () => {
          profileData = await store.getStudentProfile();
          syncStoreBadge();
          switchTab("requests");
        },
      });
    });

    bodyEl.querySelectorAll("[data-overview-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextOv = btn.getAttribute("data-overview-tab");
        if (!nextOv || nextOv === activeOverviewTab) return;
        activeOverviewTab = nextOv;
        renderPortal();
      });
    });

    bodyEl.querySelector("#stu-quickstart-dismiss")?.addEventListener("click", () => {
      quickStartCollapsed = true;
      localStorage.setItem(QUICK_START_DISMISSED_KEY, "1");
      renderPortal();
    });

    bodyEl.querySelector("#stu-quickstart-restore")?.addEventListener("click", () => {
      quickStartCollapsed = false;
      localStorage.setItem(QUICK_START_DISMISSED_KEY, "0");
      renderPortal();
    });

    const bmMap = new Map(bookmarks.map((b) => [b.id, b]));
    bodyEl.querySelectorAll("[data-bm-borrow]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const book = bmMap.get(btn.getAttribute("data-bm-borrow"));
        if (!book) return;
        openOnlineBorrowModal(book, navigate, {
          onSuccess: async () => {
            profileData = await store.getStudentProfile();
            syncStoreBadge();
            renderPortal();
          },
        });
      });
    });

    bodyEl.querySelectorAll("[data-bm-details]").forEach((btn) => {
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

    bodyEl.querySelectorAll("[data-remove-bm]").forEach((btn) => {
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

    const activeBorrowMap = new Map(activeBorrowings.map((b) => [b.id, b]));
    bodyEl.querySelectorAll("[data-stu-renew]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const rec = activeBorrowMap.get(btn.getAttribute("data-stu-renew"));
        if (!rec || btn.disabled) return;
        btn.disabled = true;
        btn.textContent = "Renewing...";
        try {
          const res = await store.renewStudentBorrowing(rec.id);
          profileData = await store.getStudentProfile();
          syncStoreBadge();
          const newDue = formatDisplayDate(res.borrowing?.dueDate || rec.dueDate);
          showToast(`Renewed "${rec.bookTitle || rec.bookId}" (+7 days) — due ${newDue}.`);
          renderPortal();
        } catch (err) {
          btn.disabled = false;
          btn.textContent = "Renew +7d";
          showToast(err.message || "Could not renew borrowing.");
        }
      });
    });

    bodyEl.querySelectorAll("[data-stu-return]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rec = activeBorrowMap.get(btn.getAttribute("data-stu-return"));
        if (rec) openConfirmReturnModal(rec);
      });
    });

    if (!initialMotionDone) {
      initialMotionDone = true;
      applyStaggeredCardEntrances(mount);
      animateKpiCountUp(mount, ".portal-kpi-value");
    }

    const settingsForm = bodyEl.querySelector("#lms-settings-form");
    settingsForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const errBox = bodyEl.querySelector("#lms-settings-error");
      const okBox = bodyEl.querySelector("#lms-settings-success");
      const saveBtn = bodyEl.querySelector("#lms-save-profile-btn");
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
