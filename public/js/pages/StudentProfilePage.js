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

const COVER_BY_TYPE = {
  Book: "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=900&q=80",
  Notes: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
  Papers: "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=80",
  Research: "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=900&q=80",
  "E-Book": "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80",
};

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

function getDaysBadge(daysRemaining, status) {
  if (status === "Overdue" || (daysRemaining !== null && daysRemaining < 0)) {
    const overdueDays = daysRemaining !== null ? Math.abs(daysRemaining) : 1;
    return `<span class="lms-countdown lms-countdown--danger">Overdue by ${overdueDays} ${overdueDays === 1 ? "day" : "days"}</span>`;
  }
  if (daysRemaining === 0) {
    return `<span class="lms-countdown lms-countdown--warn">Due today</span>`;
  }
  if (status === "Due Soon" || (daysRemaining !== null && daysRemaining <= 3)) {
    return `<span class="lms-countdown lms-countdown--warn">${daysRemaining ?? 2} ${(daysRemaining ?? 2) === 1 ? "day" : "days"} left</span>`;
  }
  if (daysRemaining !== null) {
    return `<span class="lms-countdown lms-countdown--ok">${daysRemaining} days left</span>`;
  }
  return `<span class="lms-countdown lms-countdown--ok">On track</span>`;
}

function renderStatusBadge(status) {
  const s = String(status || "Active").trim();
  const variant =
    s === "Overdue"
      ? "status-overdue"
      : s === "Due Soon"
      ? "status-due-soon"
      : s === "Returned"
      ? "status-available"
      : "status-active";
  return `<span class="status-badge ${variant}">${escapeHtml(s)}</span>`;
}

export async function renderStudentProfilePage(mount, navigate) {
  mount.innerHTML = `
    <section class="lms-portal-shell">
      <div class="container" style="padding: 36px 24px 64px;">
        <div class="card scaffold-card" style="text-align:center;">
          <h2 style="margin-bottom:8px;">Loading Student Portal...</h2>
          <p style="color:var(--text-muted); margin:0;">Fetching your academic library profile, borrowings, and bookmarks.</p>
        </div>
      </div>
    </section>
  `;

  let profileData;
  try {
    profileData = await store.getStudentProfile();
  } catch (err) {
    mount.innerHTML = `
      <section class="lms-portal-shell">
        <div class="container" style="padding: 36px 24px 64px;">
          <div class="card scaffold-card" style="text-align:center;">
            <h2 style="margin-bottom:8px;">Unable to load profile</h2>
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

  let activeTab = "borrowed";

  function renderPortal() {
    const user = profileData.user || store.user || {};
    const stats = profileData.stats || {
      currentlyBorrowed: 0,
      dueSoonOrOverdue: 0,
      totalReturned: 0,
      savedCount: 0,
    };
    const activeBorrowings = profileData.activeBorrowings || [];
    const historyBorrowings = profileData.historyBorrowings || [];
    const bookmarks = profileData.bookmarks || [];
    const bookRequests = profileData.bookRequests || [];
    const initials = getInitials(user.fullName);

    const borrowedTabHtml = !activeBorrowings.length
      ? `
        <div class="lms-empty-state">
          <div class="lms-empty-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
          </div>
          <h3>No active borrowed books</h3>
          <p>You currently have no checked-out resources. Browse our catalog to discover textbooks, lecture notes, and research papers.</p>
          <a href="/books" class="btn btn-primary" data-portal-nav="/books">Browse Books & Resources →</a>
        </div>
      `
      : `
        <div class="lms-table-wrap">
          <table class="lms-table">
            <thead>
              <tr>
                <th>Resource</th>
                <th>ISBN</th>
                <th>Issued Date</th>
                <th>Due Date</th>
                <th>Time Remaining</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${activeBorrowings
                .map(
                  (item) => `
                  <tr>
                    <td>
                      <div class="lms-book-cell">
                        <strong>${escapeHtml(item.bookTitle || item.bookId)}</strong>
                        <span>${escapeHtml(item.bookAuthor || "KIU Library Collection")}</span>
                      </div>
                    </td>
                    <td><code>${escapeHtml(item.bookIsbn || item.bookId)}</code></td>
                    <td>${escapeHtml(item.issueDate)}</td>
                    <td>${escapeHtml(item.dueDate)}</td>
                    <td>${getDaysBadge(item.daysRemaining, item.status)}</td>
                    <td>${renderStatusBadge(item.status)}</td>
                  </tr>
                `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `;

    const bookmarksTabHtml = !bookmarks.length
      ? `
        <div class="lms-empty-state">
          <div class="lms-empty-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
          </div>
          <h3>No saved bookmarks yet</h3>
          <p>Bookmark textbooks, notes, and e-books while browsing the catalog so you can find them quickly here.</p>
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
                ? `<span class="status-badge ${isAvailable ? "status-available" : "status-borrowed"}">${isAvailable ? "Available (In Library)" : "Borrowed"}</span>`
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
      `;

    const historyTabHtml = !historyBorrowings.length
      ? `
        <div class="lms-empty-state">
          <div class="lms-empty-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </div>
          <h3>No returned book history yet</h3>
          <p>Completed library returns will appear here for your semester clearance and reference records.</p>
        </div>
      `
      : `
        <div class="lms-table-wrap">
          <table class="lms-table">
            <thead>
              <tr>
                <th>Resource</th>
                <th>ISBN</th>
                <th>Issued Date</th>
                <th>Returned Date</th>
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
                    <td><code>${escapeHtml(item.bookIsbn || item.bookId)}</code></td>
                    <td>${escapeHtml(item.issueDate)}</td>
                    <td>${escapeHtml(item.returnDate || item.dueDate)}</td>
                    <td>${renderStatusBadge(item.status)}</td>
                  </tr>
                `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `;

    const requestsTabHtml = `
      <div class="lms-requests-header">
        <div>
          <h3 style="margin:0 0 4px;">Submitted Book &amp; Resource Requests</h3>
          <p style="margin:0; font-size:0.86rem; color:var(--text-muted);">Track textbooks and reference materials you requested for the KIU Central Library collection.</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="lms-new-request-btn">+ Request a Book</button>
      </div>
      ${
        !bookRequests.length
          ? `
            <div class="lms-empty-state" style="padding:28px 16px;">
              <div class="lms-empty-icon" aria-hidden="true">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg>
              </div>
              <h3>No book requests submitted yet</h3>
              <p>If a textbook or research edition is missing from the catalog, click <strong>+ Request a Book</strong> to notify library staff.</p>
            </div>
          `
          : `
            <div class="lms-table-wrap">
              <table class="lms-table">
                <thead>
                  <tr>
                    <th>Book Title</th>
                    <th>Author</th>
                    <th>ISBN / Edition</th>
                    <th>Notes</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${bookRequests
                    .map(
                      (req) => `
                      <tr>
                        <td><strong>${escapeHtml(req.bookTitle)}</strong></td>
                        <td>${escapeHtml(req.author)}</td>
                        <td>${req.isbnEdition ? `<code>${escapeHtml(req.isbnEdition)}</code>` : `<span style="color:var(--text-muted);">—</span>`}</td>
                        <td style="max-width:260px; color:var(--text-muted); font-size:0.84rem;">${escapeHtml(req.notes || "—")}</td>
                        <td>${escapeHtml(req.createdAt)}</td>
                        <td><span class="status-badge ${req.status === "Fulfilled" ? "status-available" : req.status === "Approved" ? "status-active" : "status-due-soon"}">${escapeHtml(req.status || "Pending")}</span></td>
                      </tr>
                    `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          `
      }
    `;

    const settingsTabHtml = `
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
    `;

    mount.innerHTML = `
      <section class="lms-portal-shell">
        <div class="lms-hero-banner">
          <div class="container lms-hero-inner">
            <div class="lms-identity-left">
              <div class="lms-avatar-circle" aria-hidden="true">${escapeHtml(initials)}</div>
              <div class="lms-identity-meta">
                <div class="lms-badge-row">
                  <span class="lms-id-pill">${escapeHtml(user.studentId || "KIU Student")}</span>
                  <span class="lms-status-pill">${escapeHtml(user.status || "Active")} Member</span>
                </div>
                <h1 class="lms-student-name">${escapeHtml(user.fullName || "Student Portal")}</h1>
                <p class="lms-academic-line">
                  ${escapeHtml(user.program || "KIU Academic Program")}
                  ${user.department ? ` · ${escapeHtml(user.department)}` : ""}
                  ${user.semester ? ` · ${escapeHtml(user.semester)}` : ""}
                </p>
                <p class="lms-email-line">${escapeHtml(user.email || "")}</p>
              </div>
            </div>

            <div class="lms-identity-actions">
              <a href="/books" class="btn btn-gold-solid" data-portal-nav="/books">
                <span>Browse Books & Resources</span>
                <span class="arrow-shift">→</span>
              </a>
              <button type="button" class="btn lms-ghost-btn" id="lms-edit-jump-btn">Edit Profile</button>
              <button type="button" class="btn lms-ghost-btn" id="lms-logout-btn">Logout</button>
            </div>
          </div>
        </div>

        <div class="container lms-portal-content">
          <div class="lms-summary-grid">
            <div class="card lms-stat-card lms-stat-card--navy">
              <div class="lms-stat-label">Currently Borrowed</div>
              <div class="lms-stat-value">${stats.currentlyBorrowed}</div>
              <div class="lms-stat-sub">Active campus loans</div>
            </div>
            <div class="card lms-stat-card ${stats.dueSoonOrOverdue > 0 ? "lms-stat-card--alert" : "lms-stat-card--teal"}">
              <div class="lms-stat-label">Due Soon / Overdue</div>
              <div class="lms-stat-value">${stats.dueSoonOrOverdue}</div>
              <div class="lms-stat-sub">${stats.dueSoonOrOverdue > 0 ? "Action required soon" : "All loans on schedule"}</div>
            </div>
            <div class="card lms-stat-card lms-stat-card--gold">
              <div class="lms-stat-label">Total Returned</div>
              <div class="lms-stat-value">${stats.totalReturned}</div>
              <div class="lms-stat-sub">Cleared library returns</div>
            </div>
            <div class="card lms-stat-card lms-stat-card--teal">
              <div class="lms-stat-label">Saved Resources</div>
              <div class="lms-stat-value">${stats.savedCount}</div>
              <div class="lms-stat-sub">Bookmarked catalog items</div>
            </div>
          </div>

          <div class="card lms-workspace-card">
            <div class="lms-tabs-bar" role="tablist" aria-label="Student Library Portal Sections">
              <button type="button" class="lms-tab-btn ${activeTab === "borrowed" ? "active" : ""}" data-lms-tab="borrowed" role="tab">
                My Borrowed Books <span class="lms-tab-count">${activeBorrowings.length}</span>
              </button>
              <button type="button" class="lms-tab-btn ${activeTab === "bookmarks" ? "active" : ""}" data-lms-tab="bookmarks" role="tab">
                Saved / Bookmarked Resources <span class="lms-tab-count">${bookmarks.length}</span>
              </button>
              <button type="button" class="lms-tab-btn ${activeTab === "history" ? "active" : ""}" data-lms-tab="history" role="tab">
                Borrowing History <span class="lms-tab-count">${historyBorrowings.length}</span>
              </button>
              <button type="button" class="lms-tab-btn ${activeTab === "requests" ? "active" : ""}" data-lms-tab="requests" role="tab">
                My Book Requests <span class="lms-tab-count">${bookRequests.length}</span>
              </button>
              <button type="button" class="lms-tab-btn ${activeTab === "settings" ? "active" : ""}" data-lms-tab="settings" role="tab">
                Account & Settings
              </button>
            </div>

            <div class="lms-tab-panel">
              ${
                activeTab === "borrowed"
                  ? borrowedTabHtml
                  : activeTab === "bookmarks"
                  ? bookmarksTabHtml
                  : activeTab === "history"
                  ? historyTabHtml
                  : activeTab === "requests"
                  ? requestsTabHtml
                  : settingsTabHtml
              }
            </div>
          </div>
        </div>
      </section>
    `;

    mount.querySelectorAll("[data-portal-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(el.getAttribute("data-portal-nav"));
      });
    });

    mount.querySelector("#lms-edit-jump-btn")?.addEventListener("click", () => {
      activeTab = "settings";
      renderPortal();
      mount.querySelector("#lms-settings-form")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    mount.querySelector("#lms-logout-btn")?.addEventListener("click", async () => {
      await store.logout();
      showToast("Signed out of your student account.");
      navigate("/");
    });

    mount.querySelectorAll("[data-lms-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.getAttribute("data-lms-tab") || "borrowed";
        renderPortal();
      });
    });

    mount.querySelector("#lms-new-request-btn")?.addEventListener("click", () => {
      openBookRequestModal({
        onSubmitted: async () => {
          profileData = await store.getStudentProfile();
          activeTab = "requests";
          renderPortal();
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
