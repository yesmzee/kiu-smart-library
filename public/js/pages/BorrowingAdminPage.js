import { store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(isoDate, days) {
  const base = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) return todayIso();
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

function buildPageList(currentPage, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) out.push("...");
    out.push(sorted[i]);
  }
  return out;
}

function renderBorrowStatusBadge(status) {
  const s = String(status || "Active").trim();
  const cls =
    s === "Overdue"
      ? "status-overdue"
      : s === "Due Soon"
      ? "status-due-soon"
      : s === "Returned"
      ? "status-available"
      : "status-active";
  return `<span class="status-badge ${cls}">${escapeHtml(s)}</span>`;
}

function bindModalClose(mount) {
  const close = () => {
    document.removeEventListener("keydown", onKey);
    mount.innerHTML = "";
  };
  const onKey = (e) => {
    if (e.key === "Escape") close();
  };
  document.addEventListener("keydown", onKey);
  mount.querySelector("#modal-close-btn")?.addEventListener("click", close);
  mount.querySelector("#modal-dismiss-btn")?.addEventListener("click", close);
  mount.querySelector("#modal-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") close();
  });
  return close;
}

export async function renderBorrowingAdminPage(mount, navigate) {
  const PAGE_SIZE = 10;
  const state = {
    tab: "current",
    q: "",
    status: "",
    date: "",
    studentId: "",
    page: 1,
  };

  mount.innerHTML = `
    <section class="page-banner admin-hero-banner">
      <img
        src="https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1800&q=85"
        alt=""
        class="catalog-hero-bg"
        aria-hidden="true"
        onerror="this.style.display='none'"
      />
      <div class="catalog-hero-overlay" aria-hidden="true"></div>
      <div class="container admin-hero-inner">
        <div>
          <span class="section-kicker catalog-hero-kicker">Administration · Circulation</span>
          <h1 class="catalog-hero-title">Borrowing Management</h1>
          <p class="page-banner-sub catalog-hero-sub">
            Manage issued books, returns, borrowing records, and overdue items.
          </p>
        </div>
        <div class="admin-hero-actions">
          <button type="button" class="btn btn-gold-solid" id="br-issue-btn">+ Issue Book</button>
          <button type="button" class="btn lms-ghost-btn" id="br-return-btn">↩ Return Book</button>
          <button type="button" class="btn admin-overdue-cta" id="br-view-overdue-btn">⚠ View Overdue Books</button>
        </div>
      </div>
    </section>

    <section class="band-white admin-main-section">
      <div class="container">
        <div class="admin-stats-grid" id="br-stats-grid">
          <div class="card lms-stat-card lms-stat-card--navy">
            <div class="lms-stat-label">Active Borrowings</div>
            <div class="lms-stat-value" id="br-stat-active">—</div>
            <div class="lms-stat-sub">Checked out in circulation</div>
          </div>
          <div class="card lms-stat-card lms-stat-card--gold">
            <div class="lms-stat-label">Due Today</div>
            <div class="lms-stat-value" id="br-stat-duetoday">—</div>
            <div class="lms-stat-sub">Scheduled for return today</div>
          </div>
          <div class="card lms-stat-card lms-stat-card--alert">
            <div class="lms-stat-label">Overdue</div>
            <div class="lms-stat-value" id="br-stat-overdue">—</div>
            <div class="lms-stat-sub">Requires follow-up return</div>
          </div>
          <div class="card lms-stat-card lms-stat-card--teal">
            <div class="lms-stat-label">Returned This Month</div>
            <div class="lms-stat-value" id="br-stat-returned">—</div>
            <div class="lms-stat-sub">Cleared returns this month</div>
          </div>
        </div>

        <div class="card lms-workspace-card admin-workspace-card" id="br-workspace">
          <div class="lms-tabs-bar" role="tablist" aria-label="Borrowing Management Tabs">
            <button type="button" class="lms-tab-btn active" data-br-tab="current" role="tab">
              Current Borrowings
            </button>
            <button type="button" class="lms-tab-btn" data-br-tab="overdue" role="tab">
              Overdue Alerts <span class="lms-tab-count" id="br-overdue-tab-count">0</span>
            </button>
            <button type="button" class="lms-tab-btn" data-br-tab="history" role="tab">
              Borrowing History
            </button>
          </div>

          <div class="lms-tab-panel">
            <div class="card catalog-toolbar catalog-toolbar--dark admin-filter-bar" style="margin-bottom: 18px;">
              <div class="admin-br-controls-row" id="br-filters-row">
                <input
                  type="search"
                  id="br-search-input"
                  class="form-input"
                  placeholder="Search by Borrowing ID, Student, or Book title..."
                  aria-label="Search borrowings"
                />
                <select id="br-status-select" class="form-select" aria-label="Filter by Status">
                  <option value="">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Due Soon">Due Soon</option>
                  <option value="Overdue">Overdue</option>
                  <option value="Returned">Returned</option>
                </select>
                <input
                  type="month"
                  id="br-date-input"
                  class="form-input"
                  aria-label="Filter by month"
                  title="Filter by issue, due, or return month"
                  hidden
                />
                <button type="button" id="br-clear-btn" class="btn btn-outline catalog-clear-btn">Clear Filters</button>
              </div>
            </div>

            <div id="br-overdue-banner" class="admin-overdue-panel" hidden>
              <div class="admin-overdue-head">
                <div>
                  <h3>Overdue Circulation Alerts</h3>
                  <p>Students below have passed their library return due date. Process returns or dispatch a notice to their alert feed.</p>
                </div>
              </div>
            </div>

            <div class="admin-table-meta">
              <div id="br-count-label" class="admin-count-text">Loading circulation records...</div>
            </div>

            <div class="lms-table-wrap">
              <table class="lms-table admin-data-table" id="br-table">
                <thead id="br-table-head"></thead>
                <tbody id="br-table-body"></tbody>
              </table>
            </div>

            <nav id="br-pagination" class="catalog-pagination" aria-label="Borrowings pagination"></nav>
          </div>
        </div>
      </div>
    </section>
  `;

  const workspaceEl = mount.querySelector("#br-workspace");
  const tabBtns = Array.from(mount.querySelectorAll("[data-br-tab]"));
  const searchInput = mount.querySelector("#br-search-input");
  const statusSelect = mount.querySelector("#br-status-select");
  const dateInput = mount.querySelector("#br-date-input");
  const clearBtn = mount.querySelector("#br-clear-btn");
  const overdueBanner = mount.querySelector("#br-overdue-banner");
  const countLabel = mount.querySelector("#br-count-label");
  const thead = mount.querySelector("#br-table-head");
  const tbody = mount.querySelector("#br-table-body");
  const paginationEl = mount.querySelector("#br-pagination");

  function syncTabUi() {
    tabBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-br-tab") === state.tab);
    });
    if (overdueBanner) {
      overdueBanner.hidden = state.tab !== "overdue";
    }
    if (dateInput) {
      dateInput.hidden = state.tab !== "history";
    }
    if (statusSelect) {
      if (state.tab === "overdue") {
        statusSelect.hidden = true;
      } else if (state.tab === "current") {
        statusSelect.hidden = false;
        statusSelect.innerHTML = `
          <option value="">All Active</option>
          <option value="Active" ${state.status === "Active" ? "selected" : ""}>Active</option>
          <option value="Due Soon" ${state.status === "Due Soon" ? "selected" : ""}>Due Soon</option>
          <option value="Overdue" ${state.status === "Overdue" ? "selected" : ""}>Overdue</option>
        `;
      } else {
        statusSelect.hidden = false;
        statusSelect.innerHTML = `
          <option value="">All Records</option>
          <option value="Returned" ${state.status === "Returned" ? "selected" : ""}>Returned</option>
          <option value="Active" ${state.status === "Active" ? "selected" : ""}>Active</option>
          <option value="Overdue" ${state.status === "Overdue" ? "selected" : ""}>Overdue</option>
        `;
      }
    }
  }

  function renderPagination(currentPage, totalPages) {
    if (!paginationEl) return;
    if (totalPages <= 1) {
      paginationEl.innerHTML = "";
      return;
    }
    const items = buildPageList(currentPage, totalPages);
    paginationEl.innerHTML = `
      <button type="button" class="page-btn page-btn--nav" data-page="${currentPage - 1}" ${currentPage <= 1 ? "disabled" : ""}>← Previous</button>
      <div class="page-numbers">
        ${items
          .map((item) =>
            item === "..."
              ? `<span class="page-ellipsis" aria-hidden="true">…</span>`
              : `<button type="button" class="page-btn ${item === currentPage ? "active" : ""}" data-page="${item}">${item}</button>`
          )
          .join("")}
      </div>
      <button type="button" class="page-btn page-btn--nav" data-page="${currentPage + 1}" ${currentPage >= totalPages ? "disabled" : ""}>Next →</button>
    `;
    paginationEl.querySelectorAll("[data-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        const p = Number(btn.getAttribute("data-page")) || 1;
        state.page = Math.max(1, Math.min(totalPages, p));
        loadBorrowings();
      });
    });
  }

  async function openIssueBookModal() {
    const modalMount = document.getElementById("modal-mount");
    if (!modalMount) return;

    modalMount.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true">
        <div class="modal-dialog request-modal-dialog" style="max-width:600px;">
          <div class="request-modal-gold-bar" aria-hidden="true"></div>
          <div class="modal-header">
            <h2>Loading Issue Interface...</h2>
            <button type="button" class="modal-close" id="modal-close-btn">×</button>
          </div>
          <p style="color:var(--text-muted);">Loading active students and available physical textbooks...</p>
        </div>
      </div>
    `;
    const close = bindModalClose(modalMount);

    let students = [];
    let availableBooks = [];
    try {
      const [stuRes, booksRes] = await Promise.all([
        store.listStudentsAdmin({ status: "Active", limit: 100 }),
        store.listBooks({ type: "Book", status: "available_physical", limit: 200 }),
      ]);
      students = stuRes.students || [];
      availableBooks = booksRes || [];
    } catch (err) {
      close();
      showToast(err.message || "Could not load students or available books.");
      return;
    }

    const issueDefault = todayIso();
    const dueDefault = addDaysIso(issueDefault, 14);
    const bookMap = new Map(availableBooks.map((b) => [b.id, b]));

    modalMount.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="issue-modal-title">
        <div class="modal-dialog request-modal-dialog" style="max-width:620px;">
          <div class="request-modal-gold-bar" aria-hidden="true"></div>
          <div class="modal-header" style="margin-bottom:12px;">
            <div>
              <span class="section-kicker" style="margin-bottom:4px;">Physical Shelf Circulation</span>
              <h2 id="issue-modal-title" style="font-size:1.3rem;">Issue Book to Student</h2>
            </div>
            <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close">×</button>
          </div>

          <div id="issue-modal-error" class="alert alert-error auth-compact-alert" hidden></div>

          <form id="issue-book-form" novalidate>
            <div class="form-group">
              <label class="form-label" for="issue-stu-filter">Find &amp; Select Active Student *</label>
              <input id="issue-stu-filter" type="search" class="form-input" placeholder="Filter students by name or ID..." style="margin-bottom:8px;" />
              <select id="issue-stu-select" name="studentId" class="form-select" required>
                <option value="">Choose a student...</option>
                ${students
                  .map(
                    (s) =>
                      `<option value="${escapeHtml(s.studentId)}">${escapeHtml(s.fullName)} (${escapeHtml(s.studentId)}) — ${escapeHtml(s.department || "KIU")}</option>`
                  )
                  .join("")}
              </select>
            </div>

            <div class="form-group">
              <label class="form-label" for="issue-book-filter">Find &amp; Select Available Physical Book *</label>
              <input id="issue-book-filter" type="search" class="form-input" placeholder="Filter available books by title, author, or ISBN..." style="margin-bottom:8px;" />
              <select id="issue-book-select" name="bookId" class="form-select" required>
                <option value="">Choose an available physical book (${availableBooks.length} available)...</option>
                ${availableBooks
                  .map(
                    (b) =>
                      `<option value="${escapeHtml(b.id)}">${escapeHtml(b.title)} — ${escapeHtml(b.author)} (${escapeHtml(b.id)})</option>`
                  )
                  .join("")}
              </select>
            </div>

            <div class="admin-issue-preview" id="issue-book-preview" hidden>
              <div class="admin-preview-kicker">Selected Physical Book Details</div>
              <div class="admin-preview-grid">
                <div><strong>Title:</strong> <span id="prev-book-title">—</span></div>
                <div><strong>Author:</strong> <span id="prev-book-author">—</span></div>
                <div><strong>ISBN:</strong> <code id="prev-book-isbn">—</code></div>
                <div><strong>Category:</strong> <span id="prev-book-cat">—</span></div>
              </div>
            </div>

            <div class="auth-grid-2">
              <div class="form-group">
                <label class="form-label" for="issue-date">Issue Date</label>
                <input id="issue-date" name="issueDate" type="date" class="form-input" value="${issueDefault}" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="due-date">Due Date (Default +14 days)</label>
                <input id="due-date" name="dueDate" type="date" class="form-input" value="${dueDefault}" required />
              </div>
            </div>

            <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:14px;">
              <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
              <button type="submit" class="btn btn-auth-primary" id="issue-submit-btn">Confirm Issue →</button>
            </div>
          </form>
        </div>
      </div>
    `;

    bindModalClose(modalMount);
    const stuFilter = modalMount.querySelector("#issue-stu-filter");
    const stuSelect = modalMount.querySelector("#issue-stu-select");
    const bookFilter = modalMount.querySelector("#issue-book-filter");
    const bookSelect = modalMount.querySelector("#issue-book-select");
    const previewBox = modalMount.querySelector("#issue-book-preview");
    const errBox = modalMount.querySelector("#issue-modal-error");
    const submitBtn = modalMount.querySelector("#issue-submit-btn");

    stuFilter?.addEventListener("input", () => {
      const q = stuFilter.value.trim().toLowerCase();
      const matched = students.filter(
        (s) =>
          !q ||
          `${s.fullName} ${s.studentId} ${s.email} ${s.department}`.toLowerCase().includes(q)
      );
      stuSelect.innerHTML =
        `<option value="">${matched.length ? `Choose a student (${matched.length})...` : "No matching students"}</option>` +
        matched
          .map(
            (s) =>
              `<option value="${escapeHtml(s.studentId)}">${escapeHtml(s.fullName)} (${escapeHtml(s.studentId)}) — ${escapeHtml(s.department || "KIU")}</option>`
          )
          .join("");
      if (matched.length === 1) stuSelect.value = matched[0].studentId;
    });

    const syncPreview = () => {
      const bk = bookMap.get(bookSelect?.value);
      if (!bk || !previewBox) {
        if (previewBox) previewBox.hidden = true;
        return;
      }
      previewBox.hidden = false;
      modalMount.querySelector("#prev-book-title").textContent = bk.title;
      modalMount.querySelector("#prev-book-author").textContent = bk.author;
      modalMount.querySelector("#prev-book-isbn").textContent = bk.isbn;
      modalMount.querySelector("#prev-book-cat").textContent = bk.category;
    };

    bookFilter?.addEventListener("input", () => {
      const q = bookFilter.value.trim().toLowerCase();
      const matched = availableBooks.filter(
        (b) => !q || `${b.title} ${b.author} ${b.isbn} ${b.category} ${b.id}`.toLowerCase().includes(q)
      );
      bookSelect.innerHTML =
        `<option value="">${matched.length ? `Choose an available physical book (${matched.length})...` : "No matching available books"}</option>` +
        matched
          .map(
            (b) =>
              `<option value="${escapeHtml(b.id)}">${escapeHtml(b.title)} — ${escapeHtml(b.author)} (${escapeHtml(b.id)})</option>`
          )
          .join("");
      if (matched.length === 1) bookSelect.value = matched[0].id;
      syncPreview();
    });

    bookSelect?.addEventListener("change", syncPreview);

    modalMount.querySelector("#issue-book-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (errBox) errBox.hidden = true;
      const fd = new FormData(e.target);
      const studentId = String(fd.get("studentId") || "").trim();
      const bookId = String(fd.get("bookId") || "").trim();
      const issueDate = String(fd.get("issueDate") || "").trim();
      const dueDate = String(fd.get("dueDate") || "").trim();

      if (!studentId || !bookId) {
        if (errBox) {
          errBox.textContent = "Please select both an active student and an available physical book.";
          errBox.hidden = false;
        }
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "Issuing Book...";
      try {
        const res = await store.issueBook({ studentId, bookId, issueDate, dueDate });
        const created = res.borrowing;
        modalMount.innerHTML = "";
        showToast(`Issued "${created.bookTitle || bookId}" to ${created.studentName || studentId} (${created.id}).`);
        state.tab = "current";
        state.page = 1;
        syncTabUi();
        await loadBorrowings();
      } catch (err) {
        if (errBox) {
          errBox.textContent = err.message || "Could not issue book.";
          errBox.hidden = false;
        }
        submitBtn.disabled = false;
        submitBtn.textContent = "Confirm Issue →";
      }
    });
  }

  async function openReturnBookModal(preselectBorrowing = null) {
    const modalMount = document.getElementById("modal-mount");
    if (!modalMount) return;

    modalMount.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true">
        <div class="modal-dialog request-modal-dialog" style="max-width:580px;">
          <div class="request-modal-gold-bar" aria-hidden="true"></div>
          <div class="modal-header">
            <h2>Loading Return Interface...</h2>
            <button type="button" class="modal-close" id="modal-close-btn">×</button>
          </div>
          <p style="color:var(--text-muted);">Loading active &amp; overdue circulation records...</p>
        </div>
      </div>
    `;
    const close = bindModalClose(modalMount);

    let activeRecords = [];
    try {
      const res = await store.listBorrowingsAdmin({ tab: "current", limit: 100 });
      activeRecords = res.borrowings || [];
    } catch (err) {
      close();
      showToast(err.message || "Could not load active borrowings.");
      return;
    }

    const recMap = new Map(activeRecords.map((r) => [r.id, r]));

    modalMount.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="ret-modal-title">
        <div class="modal-dialog request-modal-dialog" style="max-width:580px;">
          <div class="request-modal-gold-bar" aria-hidden="true"></div>
          <div class="modal-header" style="margin-bottom:12px;">
            <div>
              <span class="section-kicker" style="margin-bottom:4px;">Circulation Desk Check-In</span>
              <h2 id="ret-modal-title" style="font-size:1.3rem;">Return Borrowed Book</h2>
            </div>
            <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close">×</button>
          </div>

          <div id="ret-modal-error" class="alert alert-error auth-compact-alert" hidden></div>

          ${
            !activeRecords.length
              ? `
              <p style="color:var(--text-muted); margin-bottom:20px;">There are currently no active or overdue books checked out.</p>
              <div style="display:flex; justify-content:flex-end;">
                <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Close</button>
              </div>
            `
              : `
              <form id="ret-book-form" novalidate>
                <div class="form-group">
                  <label class="form-label" for="ret-filter">Search by Borrowing ID, Student, or Book *</label>
                  <input id="ret-filter" type="search" class="form-input" placeholder="e.g., BR-1022, Zainab, Algorithms..." style="margin-bottom:8px;" />
                  <select id="ret-select" name="borrowingId" class="form-select" required>
                    <option value="">Select borrowing record (${activeRecords.length} active)...</option>
                    ${activeRecords
                      .map(
                        (r) =>
                          `<option value="${escapeHtml(r.id)}" ${preselectBorrowing?.id === r.id ? "selected" : ""}>${escapeHtml(r.id)} — ${escapeHtml(r.studentName || r.studentId)} · ${escapeHtml(r.bookTitle || r.bookId)} [${escapeHtml(r.effectiveStatus)}]</option>`
                      )
                      .join("")}
                  </select>
                </div>

                <div class="admin-issue-preview" id="ret-preview" hidden>
                  <div class="admin-preview-kicker">Borrowing Verification Summary</div>
                  <div class="admin-preview-grid">
                    <div><strong>Student:</strong> <span id="ret-prev-stu">—</span></div>
                    <div><strong>Book:</strong> <span id="ret-prev-book">—</span></div>
                    <div><strong>Issued:</strong> <span id="ret-prev-issue">—</span></div>
                    <div><strong>Due:</strong> <span id="ret-prev-due">—</span></div>
                    <div style="grid-column: 1 / -1;"><strong>Current Status:</strong> <span id="ret-prev-status">—</span></div>
                  </div>
                </div>

                <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
                  <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
                  <button type="submit" class="btn btn-auth-primary" id="ret-submit-btn">Confirm Return ✓</button>
                </div>
              </form>
            `
          }
        </div>
      </div>
    `;

    bindModalClose(modalMount);
    if (!activeRecords.length) return;

    const filterInput = modalMount.querySelector("#ret-filter");
    const selectEl = modalMount.querySelector("#ret-select");
    const previewBox = modalMount.querySelector("#ret-preview");
    const errBox = modalMount.querySelector("#ret-modal-error");
    const submitBtn = modalMount.querySelector("#ret-submit-btn");

    const syncPreview = () => {
      const rec = recMap.get(selectEl?.value);
      if (!rec || !previewBox) {
        if (previewBox) previewBox.hidden = true;
        return;
      }
      previewBox.hidden = false;
      modalMount.querySelector("#ret-prev-stu").textContent = `${rec.studentName || rec.studentId} (${rec.studentId})`;
      modalMount.querySelector("#ret-prev-book").textContent = rec.bookTitle || rec.bookId;
      modalMount.querySelector("#ret-prev-issue").textContent = rec.issueDate;
      modalMount.querySelector("#ret-prev-due").textContent = rec.dueDate;
      modalMount.querySelector("#ret-prev-status").innerHTML = renderBorrowStatusBadge(rec.effectiveStatus);
    };

    filterInput?.addEventListener("input", () => {
      const q = filterInput.value.trim().toLowerCase();
      const matched = activeRecords.filter(
        (r) =>
          !q ||
          `${r.id} ${r.studentId} ${r.studentName} ${r.bookId} ${r.bookTitle}`.toLowerCase().includes(q)
      );
      selectEl.innerHTML =
        `<option value="">${matched.length ? `Select borrowing record (${matched.length})...` : "No matching active borrowings"}</option>` +
        matched
          .map(
            (r) =>
              `<option value="${escapeHtml(r.id)}">${escapeHtml(r.id)} — ${escapeHtml(r.studentName || r.studentId)} · ${escapeHtml(r.bookTitle || r.bookId)} [${escapeHtml(r.effectiveStatus)}]</option>`
          )
          .join("");
      if (matched.length === 1) selectEl.value = matched[0].id;
      syncPreview();
    });

    selectEl?.addEventListener("change", syncPreview);
    syncPreview();

    modalMount.querySelector("#ret-book-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (errBox) errBox.hidden = true;
      const borrowingId = selectEl?.value || "";
      if (!borrowingId) {
        if (errBox) {
          errBox.textContent = "Please select a borrowing record to return.";
          errBox.hidden = false;
        }
        return;
      }
      submitBtn.disabled = true;
      submitBtn.textContent = "Processing Return...";
      try {
        const res = await store.returnBook(borrowingId);
        const updated = res.borrowing;
        modalMount.innerHTML = "";
        showToast(`Returned "${updated.bookTitle || updated.bookId}" — book is now Available in catalog.`);
        await loadBorrowings();
      } catch (err) {
        if (errBox) {
          errBox.textContent = err.message || "Could not process return.";
          errBox.hidden = false;
        }
        submitBtn.disabled = false;
        submitBtn.textContent = "Confirm Return ✓";
      }
    });
  }

  async function loadBorrowings() {
    if (!document.body.contains(mount)) return;
    try {
      const data = await store.listBorrowingsAdmin({
        tab: state.tab,
        q: state.q,
        status: state.status,
        date: state.date,
        studentId: state.studentId,
        page: state.page,
        limit: PAGE_SIZE,
      });
      if (!document.body.contains(mount)) return;

      const stats = data.stats || {};
      mount.querySelector("#br-stat-active").textContent = String(stats.activeBorrowings ?? 0);
      mount.querySelector("#br-stat-duetoday").textContent = String(stats.dueToday ?? 0);
      mount.querySelector("#br-stat-overdue").textContent = String(stats.overdue ?? 0);
      mount.querySelector("#br-stat-returned").textContent = String(stats.returnedThisMonth ?? 0);
      mount.querySelector("#br-overdue-tab-count").textContent = String(stats.overdue ?? 0);

      const records = data.borrowings || [];
      const total = Number(data.total || 0);
      const page = Number(data.page || 1);
      const totalPages = Number(data.totalPages || 1);
      state.page = page;

      if (total === 0) {
        countLabel.textContent = "Showing 0 records";
      } else {
        const startIdx = (page - 1) * PAGE_SIZE + 1;
        const endIdx = Math.min(total, startIdx + records.length - 1);
        countLabel.textContent = `Showing ${startIdx}–${endIdx} of ${total} ${total === 1 ? "record" : "records"}`;
      }

      if (state.tab === "overdue") {
        thead.innerHTML = `
          <tr>
            <th>Borrowing ID</th>
            <th>Student</th>
            <th>Book</th>
            <th>Due Date</th>
            <th>Days Overdue</th>
            <th style="text-align:right;">Actions</th>
          </tr>
        `;
      } else if (state.tab === "history") {
        thead.innerHTML = `
          <tr>
            <th>Date</th>
            <th>Borrowing ID</th>
            <th>Student</th>
            <th>Book</th>
            <th>Due Date</th>
            <th>Status</th>
          </tr>
        `;
      } else {
        thead.innerHTML = `
          <tr>
            <th>Borrowing ID</th>
            <th>Student</th>
            <th>Book</th>
            <th>Issue Date</th>
            <th>Due Date</th>
            <th>Status</th>
            <th style="text-align:right;">Actions</th>
          </tr>
        `;
      }

      if (!records.length) {
        tbody.innerHTML = `
          <tr>
            <td colspan="7" style="text-align:center; padding:34px 16px;">
              <div style="font-weight:700; margin-bottom:6px;">
                ${state.tab === "overdue" ? "No overdue books right now" : "No matching circulation records found"}
              </div>
              <div style="font-size:0.86rem; color:var(--text-muted);">
                ${state.tab === "overdue" ? "All borrowed textbooks are currently within their return window." : "Try adjusting your search query or status filters."}
              </div>
            </td>
          </tr>
        `;
        renderPagination(1, 1);
        return;
      }

      if (state.tab === "overdue") {
        tbody.innerHTML = records
          .map(
            (r) => `
            <tr class="admin-row-overdue">
              <td><code>${escapeHtml(r.id)}</code></td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(r.studentName || r.studentId)}</strong>
                  <span>${escapeHtml(r.studentId)}</span>
                </div>
              </td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(r.bookTitle || r.bookId)}</strong>
                  <span>${escapeHtml(r.bookAuthor || r.bookIsbn || r.bookId)}</span>
                </div>
              </td>
              <td>${escapeHtml(r.dueDate)}</td>
              <td>
                <span class="lms-countdown lms-countdown--danger">${r.daysOverdue} ${r.daysOverdue === 1 ? "day" : "days"} overdue</span>
              </td>
              <td style="text-align:right; white-space:nowrap;">
                <div class="admin-action-cluster">
                  <button type="button" class="btn btn-primary btn-sm" data-br-return="${escapeHtml(r.id)}">Process Return</button>
                  <button type="button" class="btn btn-outline btn-sm" data-br-remind="${escapeHtml(r.id)}">Send Reminder</button>
                </div>
              </td>
            </tr>
          `
          )
          .join("");
      } else if (state.tab === "history") {
        tbody.innerHTML = records
          .map(
            (r) => `
            <tr>
              <td>${escapeHtml(r.returnDate || r.issueDate)}</td>
              <td><code>${escapeHtml(r.id)}</code></td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(r.studentName || r.studentId)}</strong>
                  <span>${escapeHtml(r.studentId)}</span>
                </div>
              </td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(r.bookTitle || r.bookId)}</strong>
                  <span>${escapeHtml(r.bookAuthor || r.bookIsbn || r.bookId)}</span>
                </div>
              </td>
              <td>${escapeHtml(r.dueDate)}</td>
              <td>${renderBorrowStatusBadge(r.effectiveStatus)}</td>
            </tr>
          `
          )
          .join("");
      } else {
        tbody.innerHTML = records
          .map(
            (r) => `
            <tr>
              <td><code>${escapeHtml(r.id)}</code></td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(r.studentName || r.studentId)}</strong>
                  <span>${escapeHtml(r.studentId)}</span>
                </div>
              </td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(r.bookTitle || r.bookId)}</strong>
                  <span>${escapeHtml(r.bookAuthor || r.bookIsbn || r.bookId)}</span>
                </div>
              </td>
              <td>${escapeHtml(r.issueDate)}</td>
              <td>${escapeHtml(r.dueDate)}</td>
              <td>${renderBorrowStatusBadge(r.effectiveStatus)}</td>
              <td style="text-align:right; white-space:nowrap;">
                <div class="admin-action-cluster">
                  <button type="button" class="admin-row-btn is-teal" data-br-return="${escapeHtml(r.id)}">Return</button>
                  <button type="button" class="admin-row-btn" data-br-extend="${escapeHtml(r.id)}">Extend +7d</button>
                  <button type="button" class="admin-row-btn is-danger" data-br-delete="${escapeHtml(r.id)}">Delete</button>
                </div>
              </td>
            </tr>
          `
          )
          .join("");
      }

      const recMap = new Map(records.map((r) => [r.id, r]));

      tbody.querySelectorAll("[data-br-return]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const rec = recMap.get(btn.getAttribute("data-br-return"));
          if (!rec) return;
          btn.disabled = true;
          try {
            await store.returnBook(rec.id);
            showToast(`Marked ${rec.id} ("${rec.bookTitle || rec.bookId}") as Returned.`);
            await loadBorrowings();
          } catch (err) {
            btn.disabled = false;
            showToast(err.message || "Could not process return.");
          }
        });
      });

      tbody.querySelectorAll("[data-br-extend]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const rec = recMap.get(btn.getAttribute("data-br-extend"));
          if (!rec) return;
          btn.disabled = true;
          try {
            const res = await store.extendBorrowing(rec.id, { days: 7 });
            showToast(`Extended ${rec.id} due date to ${res.borrowing?.dueDate}.`);
            await loadBorrowings();
          } catch (err) {
            btn.disabled = false;
            showToast(err.message || "Could not extend due date.");
          }
        });
      });

      tbody.querySelectorAll("[data-br-remind]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const rec = recMap.get(btn.getAttribute("data-br-remind"));
          if (!rec) return;
          btn.disabled = true;
          try {
            await store.sendOverdueReminder(rec.id);
            showToast(`Overdue reminder sent for ${rec.studentName || rec.studentId} (saved to Library Notifications).`);
            btn.textContent = "Reminder Sent ✓";
          } catch (err) {
            btn.disabled = false;
            showToast(err.message || "Could not send reminder.");
          }
        });
      });

      tbody.querySelectorAll("[data-br-delete]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const rec = recMap.get(btn.getAttribute("data-br-delete"));
          if (!rec) return;
          btn.disabled = true;
          try {
            await store.deleteBorrowing(rec.id);
            showToast(`Deleted borrowing record ${rec.id}.`);
            await loadBorrowings();
          } catch (err) {
            btn.disabled = false;
            showToast(err.message || "Could not delete borrowing.");
          }
        });
      });

      renderPagination(page, totalPages);
    } catch (err) {
      countLabel.textContent = "Unable to load borrowings";
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:24px; color:var(--badge-overdue-text);">${escapeHtml(err.message || "Failed to load circulation records.")}</td></tr>`;
    }
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tab = btn.getAttribute("data-br-tab") || "current";
      state.status = "";
      state.page = 1;
      syncTabUi();
      loadBorrowings();
    });
  });

  mount.querySelector("#br-issue-btn")?.addEventListener("click", () => openIssueBookModal());
  mount.querySelector("#br-return-btn")?.addEventListener("click", () => openReturnBookModal());
  mount.querySelector("#br-view-overdue-btn")?.addEventListener("click", () => {
    state.tab = "overdue";
    state.status = "";
    state.page = 1;
    syncTabUi();
    loadBorrowings();
    workspaceEl?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  let debounce = null;
  searchInput?.addEventListener("input", () => {
    state.q = searchInput.value;
    state.page = 1;
    clearTimeout(debounce);
    debounce = setTimeout(loadBorrowings, 180);
  });
  statusSelect?.addEventListener("change", () => {
    state.status = statusSelect.value;
    state.page = 1;
    loadBorrowings();
  });
  dateInput?.addEventListener("change", () => {
    state.date = dateInput.value;
    state.page = 1;
    loadBorrowings();
  });
  clearBtn?.addEventListener("click", () => {
    state.q = "";
    state.status = "";
    state.date = "";
    state.studentId = "";
    state.page = 1;
    if (searchInput) searchInput.value = "";
    if (statusSelect) statusSelect.value = "";
    if (dateInput) dateInput.value = "";
    loadBorrowings();
  });

  syncTabUi();
  await loadBorrowings();
}
