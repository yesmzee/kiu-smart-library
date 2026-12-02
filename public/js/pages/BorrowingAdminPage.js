import { store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";
import { openBulkMessageModal, openSendMessageModal, renderAdminSidebarShell } from "../components/AdminSidebar.js";
import { renderSkeletonList, renderSkeletonTableRows, renderTableEmptyState } from "../components/PortalUI.js";
import { formatDisplayDate } from "../../demo-data.js";
import { animateKpiCountUp, applyStaggeredCardEntrances } from "../utils/motion.js";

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

function renderBorrowStatusBadge(status, item = null) {
  const s = String(status || "Active").trim();
  if (s === "Pending Approval") {
    return `<span class="status-badge status-pending-approval kiu-date-cell">Pending Approval</span>`;
  }
  if (s === "Rejected") {
    return `<span class="status-badge status-overdue kiu-date-cell">Declined</span>`;
  }
  if (s === "Returned") {
    return `<span class="status-badge status-available kiu-date-cell">Returned</span>`;
  }
  const calc = store.calculateFine(item?.dueDate, s, item?.returnDate);
  if (calc.isOverdue || s === "Overdue") {
    const fine = Number(item?.calculatedFine ?? calc.fine ?? 0);
    return `<span class="status-badge status-overdue kiu-date-cell">Overdue · Rs. ${fine.toLocaleString("en-US")}</span>`;
  }
  const daysRem = item?.daysRemaining ?? calc.daysRemaining;
  if (daysRem === 0) {
    return `<span class="status-badge status-due-soon kiu-date-cell">Due Today</span>`;
  }
  if (s === "Due Soon" || (daysRem !== null && daysRem <= 3)) {
    const d = daysRem ?? 1;
    return `<span class="status-badge status-due-soon kiu-date-cell">Due Soon · ${d} ${d === 1 ? "day" : "days"} left</span>`;
  }
  const suffix = daysRem !== null ? ` · ${daysRem} ${daysRem === 1 ? "day" : "days"} left` : "";
  return `<span class="status-badge status-active kiu-date-cell">Active${suffix}</span>`;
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
  const urlTab = (new URLSearchParams(window.location.search).get("tab") || "").trim().toLowerCase();
  const activeKey = urlTab === "pending" ? "borrowings_pending" : "borrowings_desk";
  const shell = renderAdminSidebarShell(
    mount,
    {
      activeKey,
      kicker: "KIU Central Library · Circulation",
      title: urlTab === "pending" ? "Online Borrow Approvals" : "Borrowing & Circulation Desk",
      actionsHtml: `
        <button type="button" class="btn btn-gold-gloss btn-sm" id="br-issue-btn">+ Issue Book</button>
        <button type="button" class="btn btn-outline btn-sm" id="br-return-btn">↩ Return Book</button>
        <button type="button" class="btn br-overdue-btn btn-sm" id="br-view-overdue-btn">
          <span>⚠ Overdue Alerts</span>
          <span class="br-hero-count-pill" id="br-hero-overdue-pill" hidden>0</span>
        </button>
      `,
    },
    navigate
  );

  await renderBorrowingWorkbench(mount, shell.workspaceBodyEl, shell);
}

export async function renderBorrowingWorkbench(mount, workspaceBodyEl, shell, forcedTab = "") {
  const PAGE_SIZE = 10;
  const urlTab = (forcedTab || new URLSearchParams(window.location.search).get("tab") || "").trim().toLowerCase();
  const initialTab = ["pending", "current", "overdue", "history"].includes(urlTab) ? urlTab : "current";
  const state = {
    tab: initialTab,
    q: "",
    status: "",
    date: "",
    studentId: "",
    page: 1,
    selectedIds: new Set(),
  };
  let initialKpiAnimated = false;

  if (!workspaceBodyEl) return;

  workspaceBodyEl.innerHTML = `
    <div class="br-kpi-grid" id="br-stats-grid">
      <div class="br-kpi-card br-kpi--navy" id="br-card-active">
        <div class="br-kpi-top">
          <span class="br-kpi-label">Active Borrowings</span>
          <span class="br-kpi-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
          </span>
        </div>
        <div class="br-kpi-value" id="br-stat-active">—</div>
        <div class="br-kpi-sub">Checked out in circulation</div>
      </div>

      <div class="br-kpi-card br-kpi--slate" id="br-card-pending">
        <div class="br-kpi-top">
          <span class="br-kpi-label">Pending Online Requests</span>
          <span class="br-kpi-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </span>
        </div>
        <div class="br-kpi-value" id="br-stat-pending">—</div>
        <div class="br-kpi-sub">Online bookings to confirm (<span id="br-stat-duetoday">0</span> due today)</div>
      </div>

      <div class="br-kpi-card br-kpi--slate" id="br-card-overdue">
        <div class="br-kpi-top">
          <span class="br-kpi-label">
            Due Alerts &amp; Fines
            <button type="button" class="kpi-info-tip" title="Fine policy: Rs. 50 per day overdue after the due date." aria-label="Fine policy: Rs. 50 per day overdue">ⓘ</button>
          </span>
          <span class="br-kpi-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          </span>
        </div>
        <div class="br-kpi-value portal-kpi-value--duo" id="br-stat-overdue">—</div>
        <div class="br-kpi-sub">Follow-up alerts &amp; desk returns</div>
      </div>

      <div class="br-kpi-card br-kpi--navy" id="br-card-returned">
        <div class="br-kpi-top">
          <span class="br-kpi-label">Returned This Month</span>
          <span class="br-kpi-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </span>
        </div>
        <div class="br-kpi-value" id="br-stat-returned">—</div>
        <div class="br-kpi-sub">Cleared returns this month</div>
      </div>
    </div>

    <div class="br-workspace-panel" id="br-workspace">
      <div class="br-navy-header-bar">
        <div class="br-tabs-row" role="tablist" aria-label="Borrowing Management Tabs">
          <button type="button" class="br-tab-pill ${state.tab === "pending" ? "active" : ""}" data-br-tab="pending" role="tab">
            Online Borrow Requests <span class="br-tab-badge" id="br-pending-tab-count" hidden>0</span>
          </button>
          <button type="button" class="br-tab-pill ${state.tab === "current" ? "active" : ""}" data-br-tab="current" role="tab">
            Current Borrowings
          </button>
          <button type="button" class="br-tab-pill ${state.tab === "overdue" ? "active" : ""}" data-br-tab="overdue" role="tab">
            Overdue Alerts <span class="br-tab-badge" id="br-overdue-tab-count" hidden>0</span>
          </button>
          <button type="button" class="br-tab-pill ${state.tab === "history" ? "active" : ""}" data-br-tab="history" role="tab">
            Borrowing History
          </button>
        </div>

        <div class="br-filters-cluster">
          <input
            type="search"
            id="br-search-input"
            class="form-input br-bar-search"
            placeholder="Search ID, student, or book..."
            aria-label="Search borrowings"
          />
          <select id="br-status-select" class="form-select br-bar-select" aria-label="Filter by Status">
            <option value="">All Active</option>
            <option value="Active">Active</option>
            <option value="Due Soon">Due Soon</option>
            <option value="Overdue">Overdue</option>
          </select>
          <input
            type="month"
            id="br-date-input"
            class="form-input br-bar-date"
            aria-label="Filter by month"
            title="Filter by issue, due, or return month"
            hidden
          />
          <button type="button" id="br-clear-btn" class="btn br-bar-clear-btn">Clear</button>
        </div>
      </div>

      <div class="br-workspace-body">
        <div id="br-overdue-banner" class="br-overdue-callout" hidden>
          <div>
            <h3>Overdue Circulation Alerts (Rs. 50 / day Policy)</h3>
            <p>Students below have passed their return due date. Send a pre-calculated Overdue + Fine Notice or process book return.</p>
          </div>
        </div>

        <div class="br-meta-strip">
          <div id="br-count-label" class="br-count-text"><span class="kiu-skeleton kiu-skeleton-line" style="width:190px; height:14px;"></span></div>
        </div>

        <div id="br-bulk-bar" class="kiu-bulk-bar" hidden></div>

        <div class="lms-table-wrap br-table-shell">
          <table class="lms-table br-data-table" id="br-table">
            <thead id="br-table-head"></thead>
            <tbody id="br-table-body">
              ${renderSkeletonTableRows(6, 5)}
            </tbody>
          </table>
        </div>

        <nav id="br-pagination" class="catalog-pagination" aria-label="Borrowings pagination"></nav>
      </div>
    </div>
  `;

  applyStaggeredCardEntrances(workspaceBodyEl);

  const workspaceEl = mount.querySelector("#br-workspace");
  const tabBtns = Array.from(mount.querySelectorAll("[data-br-tab]"));
  const searchInput = mount.querySelector("#br-search-input");
  const statusSelect = mount.querySelector("#br-status-select");
  const dateInput = mount.querySelector("#br-date-input");
  const clearBtn = mount.querySelector("#br-clear-btn");
  const overdueBanner = mount.querySelector("#br-overdue-banner");
  const countLabel = mount.querySelector("#br-count-label");
  const bulkBar = mount.querySelector("#br-bulk-bar");
  const thead = mount.querySelector("#br-table-head");
  const tbody = mount.querySelector("#br-table-body");
  const paginationEl = mount.querySelector("#br-pagination");

  function syncTabUi() {
    tabBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-br-tab") === state.tab);
    });
    const nextSideKey = state.tab === "pending" ? "borrowings_pending" : "borrowings_desk";
    mount.querySelectorAll("[data-admin-key]").forEach((el) => {
      const k = el.getAttribute("data-admin-key");
      if (k === "borrowings_pending" || k === "borrowings_desk") {
        el.classList.toggle("is-active", k === nextSideKey);
      }
    });
    if (overdueBanner) overdueBanner.hidden = state.tab !== "overdue";
    if (dateInput) dateInput.hidden = state.tab !== "history";
    if (statusSelect) {
      if (state.tab === "overdue" || state.tab === "pending") {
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
          <option value="Rejected" ${state.status === "Rejected" ? "selected" : ""}>Declined</option>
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
        <div class="modal-dialog br-modal-dialog" style="max-width:620px;">
          <div class="br-modal-gold-strip" aria-hidden="true"></div>
          <div class="br-modal-navy-head">
            <div>
              <span class="br-modal-kicker">Physical Shelf Circulation</span>
              <h2>Issue Book to Student</h2>
            </div>
            <button type="button" class="modal-close br-modal-close" id="modal-close-btn">×</button>
          </div>
          <div class="br-modal-body">
            ${renderSkeletonList(2)}
          </div>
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
    const studentMap = new Map(students.map((s) => [s.studentId, s]));

    modalMount.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="issue-modal-title">
        <div class="modal-dialog br-modal-dialog" style="max-width:640px;">
          <div class="br-modal-gold-strip" aria-hidden="true"></div>
          <div class="br-modal-navy-head">
            <div>
              <span class="br-modal-kicker">Physical Shelf Circulation</span>
              <h2 id="issue-modal-title">Issue Book to Student</h2>
            </div>
            <button type="button" class="modal-close br-modal-close" id="modal-close-btn" aria-label="Close">×</button>
          </div>

          <div class="br-modal-body">
            <div id="issue-modal-error" class="alert alert-error auth-compact-alert" hidden></div>

            <form id="issue-book-form" novalidate>
              <div class="form-group">
                <label class="form-label" for="issue-stu-filter">Find &amp; Select Active Student *</label>
                <input id="issue-stu-filter" type="search" class="form-input" placeholder="Search by name or 2025-KIU-BS0000..." style="margin-bottom:8px;" />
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

              <div class="br-modal-preview-box" id="issue-book-preview" hidden>
                <div class="admin-preview-kicker">Issue Verification Preview</div>
                <div class="admin-preview-grid">
                  <div><strong>Student ID:</strong> <code class="stu-id-badge" id="prev-stu-id">—</code></div>
                  <div><strong>Category:</strong> <span id="prev-book-cat">—</span></div>
                  <div><strong>Title:</strong> <span id="prev-book-title">—</span></div>
                  <div><strong>Author:</strong> <span id="prev-book-author">—</span></div>
                  <div style="grid-column: 1 / -1;"><strong>ISBN:</strong> <code id="prev-book-isbn">—</code></div>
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

              <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
                <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
                <button type="submit" class="btn btn-gold-gloss" id="issue-submit-btn">Confirm Issue →</button>
              </div>
            </form>
          </div>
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

    const syncPreview = () => {
      const bk = bookMap.get(bookSelect?.value);
      const st = studentMap.get(stuSelect?.value);
      if ((!bk && !st) || !previewBox) {
        if (previewBox) previewBox.hidden = true;
        return;
      }
      previewBox.hidden = false;
      modalMount.querySelector("#prev-stu-id").textContent = st ? st.studentId : "Select student";
      modalMount.querySelector("#prev-book-title").textContent = bk ? bk.title : "Select book";
      modalMount.querySelector("#prev-book-author").textContent = bk ? bk.author : "—";
      modalMount.querySelector("#prev-book-isbn").textContent = bk ? bk.isbn : "—";
      modalMount.querySelector("#prev-book-cat").textContent = bk ? bk.category : "—";
    };

    stuFilter?.addEventListener("input", () => {
      const q = stuFilter.value.trim().toLowerCase();
      const matched = students.filter(
        (s) => !q || `${s.fullName} ${s.studentId} ${s.email} ${s.department}`.toLowerCase().includes(q)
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
      syncPreview();
    });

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

    stuSelect?.addEventListener("change", syncPreview);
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
        <div class="modal-dialog br-modal-dialog" style="max-width:600px;">
          <div class="br-modal-gold-strip" aria-hidden="true"></div>
          <div class="br-modal-navy-head">
            <div>
              <span class="br-modal-kicker">Circulation Desk Check-In</span>
              <h2>Process Book Return</h2>
            </div>
            <button type="button" class="modal-close br-modal-close" id="modal-close-btn">×</button>
          </div>
          <div class="br-modal-body">
            ${renderSkeletonList(3)}
          </div>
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
        <div class="modal-dialog br-modal-dialog" style="max-width:600px;">
          <div class="br-modal-gold-strip" aria-hidden="true"></div>
          <div class="br-modal-navy-head">
            <div>
              <span class="br-modal-kicker">Circulation Desk Check-In</span>
              <h2 id="ret-modal-title">Return Borrowed Book</h2>
            </div>
            <button type="button" class="modal-close br-modal-close" id="modal-close-btn" aria-label="Close">×</button>
          </div>

          <div class="br-modal-body">
            <div id="ret-modal-error" class="alert alert-error auth-compact-alert" hidden></div>

            ${
              !activeRecords.length
                ? `
                <p style="color:var(--text-muted); margin:0 0 20px;">There are currently no active or overdue books checked out.</p>
                <div style="display:flex; justify-content:flex-end;">
                  <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Close</button>
                </div>
              `
                : `
                <form id="ret-book-form" novalidate>
                  <div class="form-group">
                    <label class="form-label" for="ret-filter">Search by Borrowing ID, Student, 2025-KIU-BS0000, or Book *</label>
                    <input id="ret-filter" type="search" class="form-input" placeholder="e.g., BR-1022, 2025-KIU-BS0002, Algorithms..." style="margin-bottom:8px;" />
                    <select id="ret-select" name="borrowingId" class="form-select" required>
                      <option value="">Select borrowing record (${activeRecords.length} active)...</option>
                      ${activeRecords
                        .map(
                          (r) =>
                            `<option value="${escapeHtml(r.id)}" ${preselectBorrowing?.id === r.id ? "selected" : ""}>${escapeHtml(r.id)} — ${escapeHtml(r.studentName || r.studentId)} (${escapeHtml(r.studentId)}) · ${escapeHtml(r.bookTitle || r.bookId)} [${escapeHtml(r.effectiveStatus)}]</option>`
                        )
                        .join("")}
                    </select>
                  </div>

                  <div class="br-modal-preview-box" id="ret-preview" hidden>
                    <div class="admin-preview-kicker">Borrowing Verification Summary</div>
                    <div class="admin-preview-grid">
                      <div><strong>Student:</strong> <span id="ret-prev-stu">—</span></div>
                      <div><strong>Student ID:</strong> <code class="stu-id-badge" id="ret-prev-sid">—</code></div>
                      <div><strong>Book Title:</strong> <span id="ret-prev-book">—</span></div>
                      <div><strong>ISBN:</strong> <code id="ret-prev-isbn">—</code></div>
                      <div><strong>Issued:</strong> <span id="ret-prev-issue">—</span></div>
                      <div><strong>Due Date:</strong> <span id="ret-prev-due">—</span></div>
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
      modalMount.querySelector("#ret-prev-stu").textContent = rec.studentName || "KIU Student";
      modalMount.querySelector("#ret-prev-sid").textContent = rec.studentId;
      modalMount.querySelector("#ret-prev-book").textContent = rec.bookTitle || rec.bookId;
      modalMount.querySelector("#ret-prev-isbn").textContent = rec.bookIsbn || rec.bookId;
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
              `<option value="${escapeHtml(r.id)}">${escapeHtml(r.id)} — ${escapeHtml(r.studentName || r.studentId)} (${escapeHtml(r.studentId)}) · ${escapeHtml(r.bookTitle || r.bookId)} [${escapeHtml(r.effectiveStatus)}]</option>`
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

  function openRejectBookingModal(rec) {
    const modalMount = document.getElementById("modal-mount");
    if (!modalMount) return;
    modalMount.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="reject-booking-title">
        <div class="modal-dialog br-modal-dialog" style="max-width:500px;">
          <div class="br-modal-gold-strip" aria-hidden="true"></div>
          <div class="br-modal-navy-head">
            <div>
              <span class="br-modal-kicker">Online Borrowing Request · ${escapeHtml(rec.id)}</span>
              <h2 id="reject-booking-title">Decline &amp; Notify Student</h2>
            </div>
            <button type="button" class="modal-close modal-close--light" id="modal-close-btn">×</button>
          </div>
          <form id="reject-booking-form" style="padding:20px 24px;" novalidate>
            <p style="margin:0 0 12px; color:var(--text-muted); font-size:0.9rem;">
              Declining request for <strong>${escapeHtml(rec.bookTitle || rec.bookId)}</strong> by <strong>${escapeHtml(rec.studentName || rec.studentId)}</strong>.
            </p>
            <div class="form-group">
              <label class="form-label" for="reject-reason-input">Reason sent to Student's Inbox *</label>
              <textarea id="reject-reason-input" name="reason" rows="3" class="form-input" style="resize:vertical;" required>Book copy is currently unavailable on the shelf or reserved for course reference.</textarea>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
              <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
              <button type="submit" class="btn admin-btn-danger" id="reject-confirm-btn">Decline &amp; Send Notice</button>
            </div>
          </form>
        </div>
      </div>
    `;
    const close = bindModalClose(modalMount);
    const form = modalMount.querySelector("#reject-booking-form");
    const submitBtn = modalMount.querySelector("#reject-confirm-btn");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const reason = form.reason.value.trim() || "Book is currently unavailable.";
      submitBtn.disabled = true;
      submitBtn.textContent = "Declining...";
      try {
        await store.rejectBorrowing(rec.id, reason);
        close();
        showToast(`Declined ${rec.id} and sent notification to ${rec.studentName || rec.studentId}.`);
        await loadBorrowings();
      } catch (err) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Decline & Send Notice";
        showToast(err.message || "Could not decline request.");
      }
    });
  }

  function resetFilters() {
    state.q = "";
    state.status = "";
    state.date = "";
    state.studentId = "";
    state.page = 1;
    state.selectedIds.clear();
    if (searchInput) searchInput.value = "";
    if (statusSelect) statusSelect.value = "";
    if (dateInput) dateInput.value = "";
    loadBorrowings();
  }

  function syncBulkSelectionUi(records = []) {
    if (!bulkBar) return;
    const isSelectableTab = state.tab === "pending" || state.tab === "overdue";
    const visibleIds = new Set(records.map((r) => r.id));
    for (const id of Array.from(state.selectedIds)) {
      if (!visibleIds.has(id)) state.selectedIds.delete(id);
    }

    const selectAllEl = thead?.querySelector("#br-select-all");
    if (selectAllEl) {
      const checkedCount = records.filter((r) => state.selectedIds.has(r.id)).length;
      selectAllEl.checked = records.length > 0 && checkedCount === records.length;
      selectAllEl.indeterminate = checkedCount > 0 && checkedCount < records.length;
    }

    if (!isSelectableTab || state.selectedIds.size === 0) {
      bulkBar.hidden = true;
      bulkBar.innerHTML = "";
      return;
    }

    const count = state.selectedIds.size;
    bulkBar.hidden = false;
    bulkBar.innerHTML = `
      <div class="kiu-bulk-bar-left">
        <span class="kiu-bulk-count">${count} selected</span>
      </div>
      <div class="kiu-bulk-bar-actions">
        ${
          state.tab === "pending"
            ? `<button type="button" class="btn btn-primary btn-sm" id="br-bulk-approve-btn">✓ Approve Selected</button>`
            : ""
        }
        <button type="button" class="btn btn-gold-gloss btn-sm" id="br-bulk-msg-btn">✉ Message Selected</button>
        <button type="button" class="btn btn-outline btn-sm" id="br-bulk-clear-btn">Clear selection</button>
      </div>
    `;

    const selectedRecords = records.filter((r) => state.selectedIds.has(r.id));

    bulkBar.querySelector("#br-bulk-clear-btn")?.addEventListener("click", () => {
      state.selectedIds.clear();
      tbody.querySelectorAll("[data-br-select]").forEach((cb) => {
        cb.checked = false;
      });
      syncBulkSelectionUi(records);
    });

    bulkBar.querySelector("#br-bulk-approve-btn")?.addEventListener("click", async () => {
      const approveBtn = bulkBar.querySelector("#br-bulk-approve-btn");
      if (approveBtn) {
        approveBtn.disabled = true;
        approveBtn.textContent = "Approving...";
      }
      let approved = 0;
      let skipped = 0;
      for (const rec of selectedRecords) {
        try {
          await store.approveBorrowing(rec.id);
          approved += 1;
        } catch {
          skipped += 1;
        }
      }
      state.selectedIds.clear();
      showToast(
        skipped > 0
          ? `Approved ${approved} online request(s); ${skipped} could not be approved.`
          : `Approved ${approved} online borrow request${approved === 1 ? "" : "s"} & notified students.`
      );
      await loadBorrowings();
    });

    bulkBar.querySelector("#br-bulk-msg-btn")?.addEventListener("click", () => {
      const isOverdueTab = state.tab === "overdue";
      openBulkMessageModal({
        recipients: selectedRecords.map((r) => {
          const calc = store.calculateFine(r.dueDate, r.status, r.returnDate);
          const fineVal = Number(r.calculatedFine ?? calc.fine ?? 0);
          return {
            studentId: r.studentId,
            studentName: r.studentName || r.studentId,
            fineAmount: isOverdueTab ? fineVal : 0,
          };
        }),
        defaultCategory: isOverdueTab ? "Overdue Fine" : "Borrowing",
        defaultSubject: isOverdueTab
          ? "Overdue Library Book Notice & Fine Reminder"
          : "Update on Your Online Library Borrow Request",
        defaultBody: isOverdueTab
          ? "Your borrowed KIU Library textbook is overdue. In accordance with KIU Library rules, a fine of Rs. 50 per day applies until the copy is returned to the Circulation Desk."
          : "Assalam-o-Alaikum, please check your KIU Student Portal for the latest status of your online book pickup reservation.",
        useRecipientFines: isOverdueTab,
        title: isOverdueTab ? "Send Overdue Notice to Selected" : "Message Selected Borrow Requests",
        onSent: () => {
          state.selectedIds.clear();
          syncBulkSelectionUi(records);
          shell.refreshCounts();
        },
      });
    });
  }

  async function loadBorrowings() {
    if (!document.body.contains(workspaceBodyEl)) return;
    state.selectedIds.clear();
    syncBulkSelectionUi([]);
    tbody.innerHTML = renderSkeletonTableRows(state.tab === "history" ? 6 : 7, 5);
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
      const pendingOnlineTotal = Number(stats.pendingOnlineCount ?? stats.pendingOnline ?? 0);
      const activeTotal = Number(stats.activeBorrowings ?? 0);
      const overdueTotal = Number(stats.overdue ?? 0);
      const totalFines = Number(stats.totalOverdueFines ?? 0);
      const returnedTotal = Number(stats.returnedThisMonth ?? 0);

      mount.querySelector("#br-stat-active").textContent = String(activeTotal);
      mount.querySelector("#br-stat-duetoday").textContent = String(stats.dueToday ?? 0);
      mount.querySelector("#br-stat-pending").textContent = String(pendingOnlineTotal);
      mount.querySelector("#br-stat-overdue").textContent = `${overdueTotal} overdue · Rs. ${totalFines.toLocaleString("en-US")}`;
      mount.querySelector("#br-stat-returned").textContent = String(returnedTotal);

      mount.querySelector("#br-card-active")?.classList.toggle("is-kpi-quiet", activeTotal === 0);
      mount.querySelector("#br-card-pending")?.classList.toggle("is-kpi-quiet", pendingOnlineTotal === 0);
      mount.querySelector("#br-card-returned")?.classList.toggle("is-kpi-quiet", returnedTotal === 0);
      const overdueCard = mount.querySelector("#br-card-overdue");
      const hasOverdueAlert = overdueTotal > 0 || totalFines > 0;
      if (overdueCard) {
        overdueCard.classList.toggle("br-kpi--crimson", hasOverdueAlert);
        overdueCard.classList.toggle("br-kpi--slate", !hasOverdueAlert);
        overdueCard.classList.toggle("is-kpi-quiet", !hasOverdueAlert);
      }

      if (!initialKpiAnimated) {
        initialKpiAnimated = true;
        animateKpiCountUp(workspaceBodyEl, ".br-kpi-value");
      }

      const overdueTabBadge = mount.querySelector("#br-overdue-tab-count");
      if (overdueTabBadge) {
        overdueTabBadge.textContent = String(overdueTotal);
        overdueTabBadge.hidden = overdueTotal <= 0;
      }
      const pendingTabBadge = mount.querySelector("#br-pending-tab-count");
      if (pendingTabBadge) {
        pendingTabBadge.textContent = String(pendingOnlineTotal);
        pendingTabBadge.hidden = pendingOnlineTotal <= 0;
      }
      const heroPill = mount.querySelector("#br-hero-overdue-pill");
      if (heroPill) {
        heroPill.textContent = String(overdueTotal);
        heroPill.hidden = overdueTotal <= 0;
      }
      shell.refreshCounts();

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

      if (state.tab === "pending") {
        thead.innerHTML = `
          <tr>
            <th class="kiu-check-col"><input type="checkbox" class="kiu-table-check" id="br-select-all" aria-label="Select all requests" /></th>
            <th>Request ID</th>
            <th>Student</th>
            <th>Book</th>
            <th>Pickup Date &amp; Note</th>
            <th>Status</th>
            <th style="text-align:right;">Actions</th>
          </tr>
        `;
      } else if (state.tab === "overdue") {
        thead.innerHTML = `
          <tr>
            <th class="kiu-check-col"><input type="checkbox" class="kiu-table-check" id="br-select-all" aria-label="Select all overdue borrowings" /></th>
            <th>Borrowing ID</th>
            <th>Student</th>
            <th>Book</th>
            <th>Due Date</th>
            <th>Status</th>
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

      const hasActiveFilters = Boolean(state.q || state.status || state.date || state.studentId);
      const colSpan = state.tab === "history" ? 6 : 7;
      if (!records.length) {
        tbody.innerHTML = renderTableEmptyState(colSpan, {
          icon: state.tab === "overdue" ? "shield" : "book",
          title:
            state.tab === "pending"
              ? "No pending online borrow requests"
              : state.tab === "overdue"
              ? "No overdue books right now"
              : "No matching circulation records found",
          message:
            hasActiveFilters
              ? "Clear your search query or filter selections to see all circulation records."
              : state.tab === "pending"
              ? "New online student bookings from /books will appear here for staff confirmation."
              : state.tab === "overdue"
              ? "All borrowed textbooks are currently within their return window."
              : "Active borrowings, returns, and online bookings will appear here.",
          showClear: hasActiveFilters,
        });
        tbody.querySelector("[data-clear-filters]")?.addEventListener("click", resetFilters);
        syncBulkSelectionUi([]);
        renderPagination(1, 1);
        return;
      }

      if (state.tab === "pending") {
        tbody.innerHTML = records
          .map(
            (r) => `
            <tr>
              <td class="kiu-check-col"><input type="checkbox" class="kiu-table-check" data-br-select="${escapeHtml(r.id)}" aria-label="Select ${escapeHtml(r.id)}" /></td>
              <td><code class="br-id-pill">${escapeHtml(r.id)}</code></td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(r.studentName || r.studentId)}</strong>
                  <span class="stu-id-badge">${escapeHtml(r.studentId)}</span>
                </div>
              </td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(r.bookTitle || r.bookId)}</strong>
                  <span>${escapeHtml(r.bookAuthor || r.bookId)}</span>
                </div>
              </td>
              <td style="max-width:260px;">
                <div class="kiu-date-cell" style="font-weight:600; font-size:0.86rem;">Pickup: ${escapeHtml(formatDisplayDate(r.issueDate))}</div>
                <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:4px;">
                  <span class="status-badge ${Number(r.requested_days || 7) > 7 ? "status-due-soon" : "status-active"}">${Number(r.requested_days || 7)} days</span>
                  ${Number(r.extra_fee || 0) > 0 ? `<span class="status-badge status-pending-approval">Extra Fee: Rs. ${Number(r.extra_fee).toLocaleString("en-US")}</span>` : ""}
                </div>
                ${r.extended_reason ? `<div style="font-size:0.79rem; color:var(--text-main); margin-top:4px;"><strong>Extended Reason:</strong> ${escapeHtml(r.extended_reason)}</div>` : ""}
                <div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(r.pickup_note || "Standard desk pickup")}</div>
              </td>
              <td>${renderBorrowStatusBadge(r.effectiveStatus || r.status, r)}</td>
              <td style="text-align:right;">
                <div class="admin-action-cluster">
                  <button type="button" class="admin-row-btn is-teal" data-br-approve="${escapeHtml(r.id)}">✓ Confirm &amp; Message</button>
                  <button type="button" class="admin-row-btn is-danger" data-br-reject="${escapeHtml(r.id)}">✕ Decline &amp; Message</button>
                </div>
              </td>
            </tr>
          `
          )
          .join("");
      } else if (state.tab === "overdue") {
        tbody.innerHTML = records
          .map((r) => {
            const calc = store.calculateFine(r.dueDate, r.status, r.returnDate);
            const overDays = Number(r.overdueDays ?? calc.overdueDays ?? 0);
            const estFine = Number(r.calculatedFine ?? calc.fine ?? 0);
            return `
            <tr class="br-row-overdue">
              <td class="kiu-check-col"><input type="checkbox" class="kiu-table-check" data-br-select="${escapeHtml(r.id)}" aria-label="Select ${escapeHtml(r.id)}" /></td>
              <td><code class="br-id-pill">${escapeHtml(r.id)}</code></td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(r.studentName || r.studentId)}</strong>
                  <span class="stu-id-badge">${escapeHtml(r.studentId)}</span>
                </div>
              </td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(r.bookTitle || r.bookId)}</strong>
                  <span>${escapeHtml(r.bookAuthor || r.bookIsbn || r.bookId)}</span>
                </div>
              </td>
              <td class="kiu-date-cell">${escapeHtml(formatDisplayDate(r.dueDate))}</td>
              <td>
                <span class="status-badge status-overdue kiu-date-cell">Overdue · ${overDays}d · Rs. ${estFine.toLocaleString("en-US")}</span>
                ${overDays > 5 ? `<div style="font-size:0.74rem; color:#b91c1c; font-weight:700; margin-top:3px;">Exceeds 5-day hold limit</div>` : ""}
              </td>
              <td style="text-align:right;">
                <div class="admin-action-cluster">
                  ${
                    store.user?.role === "admin"
                      ? r.studentSuspensionStatus === "Suspended"
                        ? `<span class="status-badge status-overdue">Suspended</span>`
                        : `<button type="button" class="admin-row-btn is-danger" data-br-suspend="${escapeHtml(r.id)}">Suspend Portal</button>`
                      : store.user?.role === "staff" && overDays > 5
                      ? `<button type="button" class="admin-row-btn is-danger" data-br-report-admin="${escapeHtml(r.id)}">⚠ Report to Admin</button>`
                      : ""
                  }
                  <button type="button" class="admin-row-btn is-danger" data-br-fine-msg="${escapeHtml(r.id)}">⚠ Fine Notice</button>
                  <button type="button" class="admin-row-btn is-gold" data-br-due-msg="${escapeHtml(r.id)}">✉ Due Reminder</button>
                  <button type="button" class="admin-row-btn is-teal" data-br-return="${escapeHtml(r.id)}">Return</button>
                </div>
              </td>
            </tr>
          `;
          })
          .join("");
      } else if (state.tab === "history") {
        tbody.innerHTML = records
          .map(
            (r) => `
            <tr>
              <td class="kiu-date-cell">${escapeHtml(formatDisplayDate(r.returnDate || r.issueDate))}</td>
              <td><code class="br-id-pill">${escapeHtml(r.id)}</code></td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(r.studentName || r.studentId)}</strong>
                  <span class="stu-id-badge">${escapeHtml(r.studentId)}</span>
                </div>
              </td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(r.bookTitle || r.bookId)}</strong>
                  <span>${escapeHtml(r.bookAuthor || r.bookIsbn || r.bookId)}</span>
                </div>
              </td>
              <td class="kiu-date-cell">${escapeHtml(r.status === "Pending Approval" ? "—" : formatDisplayDate(r.dueDate))}</td>
              <td>${renderBorrowStatusBadge(r.effectiveStatus || r.status, r)}</td>
            </tr>
          `
          )
          .join("");
      } else {
        tbody.innerHTML = records
          .map(
            (r) => `
            <tr>
              <td><code class="br-id-pill">${escapeHtml(r.id)}</code></td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(r.studentName || r.studentId)}</strong>
                  <span class="stu-id-badge">${escapeHtml(r.studentId)}</span>
                </div>
              </td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(r.bookTitle || r.bookId)}</strong>
                  <span>${escapeHtml(r.bookAuthor || r.bookIsbn || r.bookId)}</span>
                </div>
              </td>
              <td class="kiu-date-cell">${escapeHtml(formatDisplayDate(r.issueDate))}</td>
              <td class="kiu-date-cell">${escapeHtml(r.status === "Pending Approval" ? "—" : formatDisplayDate(r.dueDate))}</td>
              <td>${renderBorrowStatusBadge(r.effectiveStatus || r.status, r)}</td>
              <td style="text-align:right;">
                <div class="admin-action-cluster">
                  <button type="button" class="admin-row-btn is-teal" data-br-return="${escapeHtml(r.id)}">Return</button>
                  <button type="button" class="admin-row-btn" data-br-extend="${escapeHtml(r.id)}">+7d</button>
                  <button type="button" class="admin-row-btn is-gold" data-br-due-msg="${escapeHtml(r.id)}">✉ Due Date</button>
                  <button type="button" class="admin-row-btn is-danger" data-br-fine-msg="${escapeHtml(r.id)}">⚠ Fine</button>
                </div>
              </td>
            </tr>
          `
          )
          .join("");
      }

      const recMap = new Map(records.map((r) => [r.id, r]));

      const selectAllCheckbox = thead?.querySelector("#br-select-all");
      selectAllCheckbox?.addEventListener("change", () => {
        if (selectAllCheckbox.checked) {
          records.forEach((r) => state.selectedIds.add(r.id));
        } else {
          records.forEach((r) => state.selectedIds.delete(r.id));
        }
        tbody.querySelectorAll("[data-br-select]").forEach((cb) => {
          cb.checked = selectAllCheckbox.checked;
        });
        syncBulkSelectionUi(records);
      });

      tbody.querySelectorAll("[data-br-select]").forEach((cb) => {
        cb.addEventListener("change", () => {
          const id = cb.getAttribute("data-br-select");
          if (!id) return;
          if (cb.checked) state.selectedIds.add(id);
          else state.selectedIds.delete(id);
          syncBulkSelectionUi(records);
        });
      });

      syncBulkSelectionUi(records);

      tbody.querySelectorAll("[data-br-approve]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const rec = recMap.get(btn.getAttribute("data-br-approve"));
          if (!rec) return;
          btn.disabled = true;
          btn.textContent = "Confirming...";
          try {
            await store.approveBorrowing(rec.id);
            showToast(`Approved ${rec.id} & sent confirmation to ${rec.studentName || rec.studentId}.`);
            await loadBorrowings();
          } catch (err) {
            btn.disabled = false;
            btn.textContent = "✓ Confirm & Message";
            showToast(err.message || "Could not confirm online request.");
          }
        });
      });

      tbody.querySelectorAll("[data-br-reject]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const rec = recMap.get(btn.getAttribute("data-br-reject"));
          if (rec) openRejectBookingModal(rec);
        });
      });

      tbody.querySelectorAll("[data-br-due-msg]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const rec = recMap.get(btn.getAttribute("data-br-due-msg"));
          if (!rec) return;
          openSendMessageModal({
            studentId: rec.studentId,
            studentName: rec.studentName || rec.studentId,
            defaultCategory: "Due Date",
            defaultSubject: `Due Date Reminder: ${rec.bookTitle || rec.bookId}`,
            defaultBody: `Dear ${rec.studentName || "Student"}, please remember to return "${rec.bookTitle || rec.bookId}" (${rec.id}) by ${rec.dueDate} at the KIU Central Circulation Desk.`,
            defaultFine: 0,
            title: "Send Due Date Reminder",
          });
        });
      });

      tbody.querySelectorAll("[data-br-fine-msg]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const rec = recMap.get(btn.getAttribute("data-br-fine-msg"));
          if (!rec) return;
          const overDays = Math.max(1, Number(rec.daysOverdue || 1));
          const fineVal = overDays * 50;
          openSendMessageModal({
            studentId: rec.studentId,
            studentName: rec.studentName || rec.studentId,
            defaultCategory: "Overdue Fine",
            defaultSubject: `Overdue Notice & Fine Assessment: ${rec.bookTitle || rec.bookId}`,
            defaultBody: `Your borrowed book "${rec.bookTitle || rec.bookId}" (Due: ${rec.dueDate}) is ${overDays} ${overDays === 1 ? "day" : "days"} overdue. A fine of Rs. ${fineVal} (Rs. 50/day) applies until returned.`,
            defaultFine: fineVal,
            title: "Send Overdue + Fine Notice",
          });
        });
      });

      tbody.querySelectorAll("[data-br-suspend]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const rec = recMap.get(btn.getAttribute("data-br-suspend"));
          if (!rec) return;
          const modalMount = document.getElementById("modal-mount");
          if (!modalMount) return;
          const overDays = Math.max(1, Number(rec.daysOverdue || 1));
          const fineVal = overDays * 50;
          const defaultReason = `Overdue borrowing (${overDays} days overdue, Rs. ${fineVal} fine) for "${rec.bookTitle || rec.bookId}".`;
          modalMount.innerHTML = `
            <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="br-susp-title">
              <div class="modal-dialog br-modal-dialog" style="max-width:500px;">
                <div class="br-modal-gold-strip" aria-hidden="true"></div>
                <div class="br-modal-navy-head">
                  <div>
                    <span class="br-modal-kicker">Admin Overdue Account Hold</span>
                    <h2 id="br-susp-title">Suspend Student Portal</h2>
                  </div>
                  <button type="button" class="modal-close modal-close--light" id="modal-close-btn">×</button>
                </div>
                <form id="br-susp-form" style="padding:20px 24px;" novalidate>
                  <div id="br-susp-err" class="alert alert-error auth-compact-alert" hidden></div>
                  <p style="margin:0 0 12px; font-size:0.88rem; color:var(--text-muted);">
                    Suspend <strong>${escapeHtml(rec.studentName || rec.studentId)}</strong> (<code>${escapeHtml(rec.studentId)}</code>) until book return &amp; fee clearance.
                  </p>
                  <div class="form-group">
                    <label class="form-label" for="br-susp-reason">Official Suspension Reason *</label>
                    <textarea id="br-susp-reason" name="reason" class="form-input" rows="3" required>${escapeHtml(defaultReason)}</textarea>
                  </div>
                  <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
                    <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
                    <button type="submit" class="btn btn-primary" id="br-susp-submit">Confirm Overdue Suspension</button>
                  </div>
                </form>
              </div>
            </div>
          `;
          const close = () => { modalMount.innerHTML = ""; };
          modalMount.querySelector("#modal-close-btn")?.addEventListener("click", close);
          modalMount.querySelector("#modal-dismiss-btn")?.addEventListener("click", close);
          modalMount.querySelector("#modal-backdrop")?.addEventListener("click", (e) => { if (e.target.id === "modal-backdrop") close(); });
          modalMount.querySelector("#br-susp-form")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const errEl = modalMount.querySelector("#br-susp-err");
            const submitBtn = modalMount.querySelector("#br-susp-submit");
            const reason = e.target.reason.value.trim();
            if (!reason) {
              if (errEl) { errEl.textContent = "Suspension reason is required."; errEl.hidden = false; }
              return;
            }
            if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Suspending..."; }
            try {
              await store.suspendStudentAdmin(rec.studentUserId || rec.studentId, {
                suspensionType: "overdue",
                reason,
              });
              close();
              showToast(`Suspended ${rec.studentName || rec.studentId}'s portal.`);
              await Promise.all([loadBorrowings(), shell?.refreshCounts?.()]);
            } catch (err) {
              if (errEl) { errEl.textContent = err.message || "Could not suspend student."; errEl.hidden = false; }
              if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Confirm Overdue Suspension"; }
            }
          });
        });
      });

      tbody.querySelectorAll("[data-br-report-admin]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const rec = recMap.get(btn.getAttribute("data-br-report-admin"));
          if (!rec) return;
          const modalMount = document.getElementById("modal-mount");
          if (!modalMount) return;
          const calc = store.calculateFine(rec.dueDate, rec.status, rec.returnDate);
          const overDays = Math.max(1, Number(rec.overdueDays ?? calc.overdueDays ?? 1));
          const fineVal = Number(rec.calculatedFine ?? calc.fine ?? overDays * 50);
          const extraFee = Number(rec.extra_fee || 0);
          const totalFee = fineVal + extraFee;
          const defaultDetails = `Borrowing ${rec.id} for "${rec.bookTitle || rec.bookId}" is ${overDays} days overdue (Due: ${formatDisplayDate(rec.dueDate)}). Overdue fine: Rs. ${fineVal.toLocaleString("en-US")}${extraFee > 0 ? `, Extra fee: Rs. ${extraFee.toLocaleString("en-US")}, Total due: Rs. ${totalFee.toLocaleString("en-US")}` : ""}. Recommended for Admin account suspension (exceeds 5-day hold limit).`;
          modalMount.innerHTML = `
            <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="br-rep-title">
              <div class="modal-dialog br-modal-dialog" style="max-width:520px;">
                <div class="br-modal-gold-strip" aria-hidden="true"></div>
                <div class="br-modal-navy-head">
                  <div>
                    <span class="br-modal-kicker">Overdue Account Escalation</span>
                    <h2 id="br-rep-title">Report Overdue Account to Admin</h2>
                  </div>
                  <button type="button" class="modal-close modal-close--light" id="modal-close-btn">×</button>
                </div>
                <form id="br-rep-form" style="padding:20px 24px;" novalidate>
                  <div id="br-rep-err" class="alert alert-error auth-compact-alert" hidden></div>
                  <p style="margin:0 0 12px; font-size:0.88rem; color:var(--text-muted);">
                    Escalate <strong>${escapeHtml(rec.studentName || rec.studentId)}</strong> (<code>${escapeHtml(rec.studentId)}</code>) to Library Administration for portal suspension due to <strong>${overDays} days overdue</strong>.
                  </p>
                  <div class="form-group">
                    <label class="form-label" for="br-rep-reason">Report Category *</label>
                    <input id="br-rep-reason" name="reason" type="text" class="form-input" value="Overdue Borrowing Beyond 5 Days — Suspension Request" required />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="br-rep-details">Overdue &amp; Fee Summary for Admin *</label>
                    <textarea id="br-rep-details" name="details" class="form-input" rows="4" required>${escapeHtml(defaultDetails)}</textarea>
                  </div>
                  <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
                    <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
                    <button type="submit" class="btn btn-primary" id="br-rep-submit">Send Report to Admin</button>
                  </div>
                </form>
              </div>
            </div>
          `;
          const close = () => { modalMount.innerHTML = ""; };
          modalMount.querySelector("#modal-close-btn")?.addEventListener("click", close);
          modalMount.querySelector("#modal-dismiss-btn")?.addEventListener("click", close);
          modalMount.querySelector("#modal-backdrop")?.addEventListener("click", (e) => { if (e.target.id === "modal-backdrop") close(); });
          modalMount.querySelector("#br-rep-form")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const errEl = modalMount.querySelector("#br-rep-err");
            const submitBtn = modalMount.querySelector("#br-rep-submit");
            const reason = e.target.reason.value.trim();
            const details = e.target.details.value.trim();
            if (!reason || !details) {
              if (errEl) { errEl.textContent = "Category and details are required."; errEl.hidden = false; }
              return;
            }
            if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Sending..."; }
            try {
              await store.createViolationReport({
                studentId: rec.studentId,
                category: reason,
                reason,
                details,
              });
              close();
              btn.textContent = "✓ Reported";
              btn.classList.remove("is-danger");
              btn.classList.add("is-gold");
              showToast(`Suspension report for ${rec.studentName || rec.studentId} sent to Admin.`);
              await shell?.refreshCounts?.();
            } catch (err) {
              if (errEl) { errEl.textContent = err.message || "Could not send report to Admin."; errEl.hidden = false; }
              if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Send Report to Admin"; }
            }
          });
        });
      });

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
            showToast(`Reminder sent for ${rec.studentName || rec.studentId} (saved to Library Notifications).`);
            btn.textContent = "Sent ✓";
          } catch (err) {
            btn.disabled = false;
            showToast(err.message || "Could not send reminder.");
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
  clearBtn?.addEventListener("click", resetFilters);

  syncTabUi();
  await loadBorrowings();
}
