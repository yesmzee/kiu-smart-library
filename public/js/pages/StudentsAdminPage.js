import { store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";
import { TRASH_ICON, openBulkMessageModal, openSendMessageModal, renderAdminSidebarShell } from "../components/AdminSidebar.js";
import { renderEmptyState, renderSkeletonList, renderSkeletonTableRows, renderTableEmptyState } from "../components/PortalUI.js";
import { formatDisplayDate } from "../../demo-data.js";
import { animateKpiCountUp, applyStaggeredCardEntrances } from "../utils/motion.js";

const DEFAULT_PROGRAMS = [
  "BS Artificial Intelligence",
  "BS Computer Science",
  "BS Information Technology",
  "BS Software Engineering",
  "BS Electrical Engineering",
  "BE Civil Engineering",
  "BS Mathematics",
  "BS Physics",
  "BS English Literature",
  "BS International Relations",
  "BBA",
];

const DEFAULT_DEPARTMENTS = [
  "Computer Science",
  "Computer Science & AI",
  "Information Technology",
  "Engineering",
  "Mathematics",
  "Science",
  "Literature",
  "Social Sciences",
  "Management Sciences",
];

const DEFAULT_SEMESTERS = [
  "1st",
  "2nd",
  "3rd",
  "4th",
  "5th",
  "6th",
  "7th",
  "8th",
  "Semester 1",
  "Semester 2",
  "Semester 3",
  "Semester 4",
  "Semester 5",
  "Semester 6",
  "Semester 7",
  "Semester 8",
];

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

function renderStudentStatusBadge(displayStatus) {
  const s = String(displayStatus || "Active").trim();
  const cls =
    s === "Overdue"
      ? "status-overdue"
      : s === "Inactive"
      ? "status-inactive"
      : s === "Pending"
      ? "status-due-soon"
      : "status-available";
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

export async function renderStudentsAdminPage(mount, navigate) {
  const PAGE_SIZE = 10;
  const state = {
    q: "",
    department: "",
    program: "",
    semester: "",
    status: "",
    page: 1,
    selectedIds: new Set(),
  };
  let initialKpiAnimated = false;

  const shell = renderAdminSidebarShell(
    mount,
    {
      activeKey: "students",
      kicker: "Administration · Directory",
      title: "Student Management",
      actionsHtml: `
        <button type="button" class="btn btn-gold-gloss btn-sm" id="stu-open-add-btn">
          <span>+ Add Student</span>
        </button>
      `,
    },
    navigate
  );

  const workspaceBodyEl = shell.workspaceBodyEl;
  if (!workspaceBodyEl) return;

  workspaceBodyEl.innerHTML = `
    <div class="br-kpi-grid" id="stu-stats-grid">
      <div class="br-kpi-card br-kpi--navy" id="stu-card-total">
        <div class="br-kpi-top"><span class="br-kpi-label">Total Students</span></div>
        <div class="br-kpi-value" id="stu-stat-total">—</div>
        <div class="br-kpi-sub">Registered student accounts</div>
      </div>
      <div class="br-kpi-card br-kpi--slate" id="stu-card-active">
        <div class="br-kpi-top"><span class="br-kpi-label">Active Students</span></div>
        <div class="br-kpi-value" id="stu-stat-active">—</div>
        <div class="br-kpi-sub">Eligible for circulation</div>
      </div>
      <div class="br-kpi-card br-kpi--navy" id="stu-card-borrowing">
        <div class="br-kpi-top"><span class="br-kpi-label">Currently Borrowing</span></div>
        <div class="br-kpi-value" id="stu-stat-borrowing">—</div>
        <div class="br-kpi-sub">Students with active loans</div>
      </div>
      <div class="br-kpi-card br-kpi--slate" id="stu-card-overdue">
        <div class="br-kpi-top"><span class="br-kpi-label">Overdue</span></div>
        <div class="br-kpi-value" id="stu-stat-overdue">—</div>
        <div class="br-kpi-sub">Accounts with overdue books</div>
      </div>
    </div>

    <div class="br-workspace-panel">
      <div class="br-navy-header-bar">
        <div class="admin-stu-controls-row" style="width:100%;">
          <input
            type="search"
            id="stu-search-input"
            class="form-input br-bar-search"
            placeholder="Search name, student ID, or email..."
            aria-label="Search students"
          />
          <select id="stu-dept-select" class="form-select br-bar-select" aria-label="Filter by Department">
            <option value="">All Departments</option>
          </select>
          <select id="stu-prog-select" class="form-select br-bar-select" aria-label="Filter by Program">
            <option value="">All Programs</option>
          </select>
          <select id="stu-sem-select" class="form-select br-bar-select" aria-label="Filter by Semester">
            <option value="">All Semesters</option>
          </select>
          <select id="stu-status-select" class="form-select br-bar-select" aria-label="Filter by Status">
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Overdue">Overdue</option>
          </select>
          <button type="button" id="stu-clear-btn" class="btn br-bar-clear-btn">Clear Filters</button>
        </div>
      </div>

      <div class="br-workspace-body">
        <div class="br-meta-strip">
          <div id="stu-count-label" class="br-count-text"><span class="kiu-skeleton kiu-skeleton-line" style="width:180px; height:14px;"></span></div>
        </div>

        <div id="stu-bulk-bar" class="kiu-bulk-bar" hidden></div>

        <div class="lms-table-wrap br-table-shell">
          <table class="lms-table admin-data-table">
            <thead>
              <tr>
                <th class="kiu-check-col"><input type="checkbox" class="kiu-table-check" id="stu-select-all" aria-label="Select all students" /></th>
                <th>Student ID</th>
                <th>Full Name</th>
                <th>Program</th>
                <th>Department</th>
                <th>Books Borrowed</th>
                <th>Status</th>
                <th style="text-align:right; width:112px;">Actions</th>
              </tr>
            </thead>
            <tbody id="stu-table-body">
              ${renderSkeletonTableRows(8, 6)}
            </tbody>
          </table>
        </div>

        <nav id="stu-pagination" class="catalog-pagination" aria-label="Student directory pagination"></nav>
      </div>
    </div>
  `;

  applyStaggeredCardEntrances(workspaceBodyEl);

  const searchInput = mount.querySelector("#stu-search-input");
  const deptSelect = mount.querySelector("#stu-dept-select");
  const progSelect = mount.querySelector("#stu-prog-select");
  const semSelect = mount.querySelector("#stu-sem-select");
  const statusSelect = mount.querySelector("#stu-status-select");
  const clearBtn = mount.querySelector("#stu-clear-btn");
  const countLabel = mount.querySelector("#stu-count-label");
  const bulkBar = mount.querySelector("#stu-bulk-bar");
  const selectAllEl = mount.querySelector("#stu-select-all");
  const tbody = mount.querySelector("#stu-table-body");
  const paginationEl = mount.querySelector("#stu-pagination");

  let openMenuClickCloser = null;
  let openMenuKeyCloser = null;
  let openMenuScrollCloser = null;
  let lastFilterOptions = {
    departments: DEFAULT_DEPARTMENTS,
    programs: DEFAULT_PROGRAMS,
    semesters: DEFAULT_SEMESTERS,
  };

  function populateFilterDropdowns(opts) {
    if (!opts) return;
    const syncSelect = (sel, allLabel, items, currentVal) => {
      if (!sel) return;
      const merged = Array.from(new Set(items.filter(Boolean)));
      sel.innerHTML = `<option value="">${allLabel}</option>` +
        merged.map((v) => `<option value="${escapeHtml(v)}" ${v === currentVal ? "selected" : ""}>${escapeHtml(v)}</option>`).join("");
    };
    syncSelect(deptSelect, "All Departments", opts.departments || [], state.department);
    syncSelect(progSelect, "All Programs", opts.programs || [], state.program);
    syncSelect(semSelect, "All Semesters", opts.semesters || [], state.semester);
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
        loadStudents();
      });
    });
  }

  function openAddOrEditStudentModal(existing = null) {
    const modalMount = document.getElementById("modal-mount");
    if (!modalMount) return;
    const isEdit = Boolean(existing);
    const progList = Array.from(new Set([...DEFAULT_PROGRAMS, ...(lastFilterOptions.programs || []), existing?.program].filter(Boolean)));
    const deptList = Array.from(new Set([...DEFAULT_DEPARTMENTS, ...(lastFilterOptions.departments || []), existing?.department].filter(Boolean)));
    const semList = Array.from(new Set([...DEFAULT_SEMESTERS, ...(lastFilterOptions.semesters || []), existing?.semester].filter(Boolean)));

    modalMount.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="stu-modal-title">
        <div class="modal-dialog request-modal-dialog" style="max-width: 620px;">
          <div class="request-modal-gold-bar" aria-hidden="true"></div>
          <div class="modal-header" style="margin-bottom: 12px;">
            <div>
              <span class="section-kicker" style="margin-bottom: 4px;">KIU Student Directory</span>
              <h2 id="stu-modal-title" style="font-size: 1.3rem;">${isEdit ? "Edit Student Record" : "Add New Student"}</h2>
            </div>
            <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close">×</button>
          </div>

          <div id="stu-modal-error" class="alert alert-error auth-compact-alert" hidden></div>

          <form id="stu-modal-form" novalidate>
            <div class="auth-grid-2">
              <div class="form-group">
                <label class="form-label" for="ms-sid">Student ID *</label>
                <input id="ms-sid" name="studentId" type="text" class="form-input" value="${escapeHtml(existing?.studentId || "")}" placeholder="e.g., 2025-KIU-BS0042" required />
                <div class="field-hint-muted">Format: <code>YYYY-KIU-XX0000</code></div>
              </div>
              <div class="form-group">
                <label class="form-label" for="ms-name">Full Name *</label>
                <input id="ms-name" name="fullName" type="text" class="form-input" value="${escapeHtml(existing?.fullName || "")}" placeholder="e.g., Ayesha Noor" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="ms-email">University Email *</label>
                <input id="ms-email" name="email" type="email" class="form-input" value="${escapeHtml(existing?.email || "")}" placeholder="name@kiu.edu.pk" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="ms-prog">Program</label>
                <select id="ms-prog" name="program" class="form-select">
                  <option value="">Select program</option>
                  ${progList.map((p) => `<option value="${escapeHtml(p)}" ${existing?.program === p ? "selected" : ""}>${escapeHtml(p)}</option>`).join("")}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="ms-dept">Department</label>
                <select id="ms-dept" name="department" class="form-select">
                  <option value="">Select department</option>
                  ${deptList.map((d) => `<option value="${escapeHtml(d)}" ${existing?.department === d ? "selected" : ""}>${escapeHtml(d)}</option>`).join("")}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="ms-sem">Semester / Year</label>
                <select id="ms-sem" name="semester" class="form-select">
                  <option value="">Select semester</option>
                  ${semList.map((s) => `<option value="${escapeHtml(s)}" ${existing?.semester === s ? "selected" : ""}>${escapeHtml(s)}</option>`).join("")}
                </select>
              </div>
              ${
                isEdit
                  ? `
                  <div class="form-group">
                    <label class="form-label" for="ms-status">Account Status</label>
                    <select id="ms-status" name="status" class="form-select">
                      <option value="Active" ${existing?.status === "Active" ? "selected" : ""}>Active</option>
                      <option value="Inactive" ${existing?.status === "Inactive" ? "selected" : ""}>Inactive</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="ms-pw">Reset Password <span style="font-weight:500; color:var(--text-muted);">(Optional)</span></label>
                    <input id="ms-pw" name="password" type="password" class="form-input" placeholder="Leave blank to keep current" />
                  </div>
                `
                  : `
                  <div class="form-group" style="grid-column: 1 / -1;">
                    <label class="form-label" for="ms-pw">Temporary Password <span style="font-weight:500; color:var(--text-muted);">(Defaults to Student@123 if blank)</span></label>
                    <input id="ms-pw" name="password" type="text" class="form-input" placeholder="Student@123" />
                  </div>
                `
              }
            </div>

            <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:14px;">
              <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
              <button type="submit" class="btn btn-auth-primary" id="ms-submit-btn">
                <span>${isEdit ? "Save Changes" : "+ Add Student"}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const close = bindModalClose(modalMount);
    const form = modalMount.querySelector("#stu-modal-form");
    const errBox = modalMount.querySelector("#stu-modal-error");
    const submitBtn = modalMount.querySelector("#ms-submit-btn");

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (errBox) errBox.hidden = true;
      const fd = new FormData(form);
      const payload = {
        studentId: String(fd.get("studentId") || "").trim().toUpperCase(),
        fullName: String(fd.get("fullName") || "").trim(),
        email: String(fd.get("email") || "").trim(),
        program: String(fd.get("program") || "").trim(),
        department: String(fd.get("department") || "").trim(),
        semester: String(fd.get("semester") || "").trim(),
      };
      const pw = String(fd.get("password") || "").trim();
      if (pw) payload.password = pw;
      if (isEdit) {
        payload.status = String(fd.get("status") || "Active").trim();
      }

      if (!payload.studentId || !payload.fullName || !payload.email) {
        if (errBox) {
          errBox.textContent = "Student ID, Full Name, and University Email are required.";
          errBox.hidden = false;
        }
        return;
      }
      if (!/^\d{4}-KIU-[A-Z]{2}\d{4}$/.test(payload.studentId)) {
        if (errBox) {
          errBox.textContent = "Student ID must follow YYYY-KIU-XX0000 (e.g., 2025-KIU-BS0042).";
          errBox.hidden = false;
        }
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = isEdit ? "Saving..." : "Adding Student...";
      try {
        if (isEdit) {
          await store.updateUser(existing.id, payload);
          showToast(`Updated ${payload.fullName}.`);
        } else {
          await store.createStudentAdmin(payload);
          showToast(`Added student ${payload.fullName} (${payload.studentId}).`);
        }
        close();
        await loadStudents();
      } catch (err) {
        if (errBox) {
          errBox.textContent = err.message || "Could not save student record.";
          errBox.hidden = false;
        }
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? "Save Changes" : "+ Add Student";
      }
    });
  }

  async function openViewStudentModal(student) {
    const modalMount = document.getElementById("modal-mount");
    if (!modalMount) return;

    modalMount.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true">
        <div class="modal-dialog" style="max-width:640px;">
          <div class="modal-header">
            <h2>Student Circulation Record</h2>
            <button type="button" class="modal-close" id="modal-close-btn">×</button>
          </div>
          ${renderSkeletonList(3)}
        </div>
      </div>
    `;
    const close = bindModalClose(modalMount);

    try {
      const data = await store.getStudentAdminDetail(student.id);
      const u = data.user || student;
      const activeList = data.activeBorrowings || [];
      const historyList = data.historyBorrowings || [];

      modalMount.innerHTML = `
        <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="view-stu-title">
          <div class="modal-dialog request-modal-dialog" style="max-width:680px;">
            <div class="request-modal-gold-bar" aria-hidden="true"></div>
            <div class="modal-header" style="margin-bottom:14px;">
              <div>
                <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:6px;">
                  <span class="category-tag">${escapeHtml(u.studentId || u.id)}</span>
                  ${renderStudentStatusBadge(student.displayStatus || u.status)}
                </div>
                <h2 id="view-stu-title" style="font-size:1.34rem;">${escapeHtml(u.fullName)}</h2>
              </div>
              <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close">×</button>
            </div>

            <div class="detail-list" style="margin-bottom:18px;">
              <div class="detail-label">University Email</div>
              <div>${escapeHtml(u.email)}</div>
              <div class="detail-label">Program</div>
              <div>${escapeHtml(u.program || "—")}</div>
              <div class="detail-label">Department</div>
              <div>${escapeHtml(u.department || "—")}</div>
              <div class="detail-label">Semester</div>
              <div>${escapeHtml(u.semester || "—")}</div>
              <div class="detail-label">Member Since</div>
              <div class="kiu-date-cell">${escapeHtml(formatDisplayDate(u.createdAt))}</div>
            </div>

            <div class="admin-view-section">
              <h4 class="admin-view-heading">Currently Borrowed (${activeList.length})</h4>
              ${
                activeList.length
                  ? `<ul class="admin-mini-list">${activeList
                      .map(
                        (b) => `<li><strong>${escapeHtml(b.bookTitle || b.bookId)}</strong> <span class="kiu-date-cell">${b.status === "Pending Approval" ? `Pickup by ${escapeHtml(formatDisplayDate(b.issueDate))}` : `Due ${escapeHtml(formatDisplayDate(b.dueDate))}`} · ${escapeHtml(b.status)}</span></li>`
                      )
                      .join("")}</ul>`
                  : `<p class="admin-mini-empty">No active borrowed books.</p>`
              }
            </div>

            <div class="admin-view-section">
              <h4 class="admin-view-heading">Borrowing History (${historyList.length})</h4>
              ${
                historyList.length
                  ? `<ul class="admin-mini-list">${historyList
                      .map(
                        (b) => `<li><strong>${escapeHtml(b.bookTitle || b.bookId)}</strong> <span class="kiu-date-cell">Returned ${escapeHtml(formatDisplayDate(b.returnDate || b.dueDate))}</span></li>`
                      )
                      .join("")}</ul>`
                  : `<p class="admin-mini-empty">No returned book history yet.</p>`
              }
            </div>

            <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
              <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Close</button>
              <button type="button" class="btn btn-primary" id="view-to-edit-btn">Edit Student</button>
            </div>
          </div>
        </div>
      `;
      bindModalClose(modalMount);
      modalMount.querySelector("#view-to-edit-btn")?.addEventListener("click", () => {
        openAddOrEditStudentModal(u);
      });
    } catch (err) {
      close();
      showToast(err.message || "Could not load student record.");
    }
  }

  function openDeleteConfirmModal(student) {
    const modalMount = document.getElementById("modal-mount");
    if (!modalMount) return;
    modalMount.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true">
        <div class="modal-dialog gate-modal-dialog" style="max-width:460px;">
          <div class="modal-header" style="margin-bottom:10px;">
            <h2 style="font-size:1.25rem;">Delete Student Account?</h2>
            <button type="button" class="modal-close" id="modal-close-btn">×</button>
          </div>
          <p style="color:var(--text-muted); font-size:0.92rem; line-height:1.6; margin:0 0 20px;">
            Are you sure you want to delete <strong>${escapeHtml(student.fullName)}</strong> (<code>${escapeHtml(student.studentId || student.id)}</code>)? This action removes their student record and bookmarks.
          </p>
          <div style="display:flex; justify-content:flex-end; gap:10px;">
            <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
            <button type="button" class="btn admin-btn-danger" id="confirm-del-stu-btn">${TRASH_ICON}<span>Delete Student</span></button>
          </div>
        </div>
      </div>
    `;
    const close = bindModalClose(modalMount);
    const delBtn = modalMount.querySelector("#confirm-del-stu-btn");
    delBtn?.addEventListener("click", async () => {
      delBtn.disabled = true;
      delBtn.textContent = "Deleting...";
      try {
        await store.deleteUser(student.id);
        close();
        showToast(`Deleted student record for ${student.fullName}.`);
        await loadStudents();
      } catch (err) {
        delBtn.disabled = false;
        delBtn.textContent = "Delete Student";
        showToast(err.message || "Could not delete student.");
      }
    });
  }

  function syncBulkBar(students = []) {
    if (!bulkBar) return;
    const visibleIds = new Set(students.map((s) => s.id));
    for (const id of Array.from(state.selectedIds)) {
      if (!visibleIds.has(id)) state.selectedIds.delete(id);
    }

    if (selectAllEl) {
      const checkedCount = students.filter((s) => state.selectedIds.has(s.id)).length;
      selectAllEl.checked = students.length > 0 && checkedCount === students.length;
      selectAllEl.indeterminate = checkedCount > 0 && checkedCount < students.length;
    }

    if (state.selectedIds.size === 0) {
      bulkBar.hidden = true;
      bulkBar.innerHTML = "";
      return;
    }

    const selectedStudents = students.filter((s) => state.selectedIds.has(s.id));
    bulkBar.hidden = false;
    bulkBar.innerHTML = `
      <div class="kiu-bulk-bar-left">
        <span class="kiu-bulk-count">${selectedStudents.length} selected</span>
      </div>
      <div class="kiu-bulk-bar-actions">
        <button type="button" class="btn btn-gold-gloss btn-sm" id="stu-bulk-msg-btn">✉ Message Selected</button>
        <button type="button" class="btn btn-outline btn-sm" id="stu-bulk-clear-btn">Clear selection</button>
      </div>
    `;

    bulkBar.querySelector("#stu-bulk-clear-btn")?.addEventListener("click", () => {
      state.selectedIds.clear();
      tbody.querySelectorAll("[data-stu-select]").forEach((cb) => {
        cb.checked = false;
      });
      syncBulkBar(students);
    });

    bulkBar.querySelector("#stu-bulk-msg-btn")?.addEventListener("click", () => {
      openBulkMessageModal({
        recipients: selectedStudents.map((s) => ({
          studentUserId: s.id,
          studentId: s.studentId || s.id,
          studentName: s.fullName,
        })),
        defaultCategory: "General",
        defaultSubject: "KIU Central Library Official Notice",
        defaultBody: "Assalam-o-Alaikum, please review your KIU Student Library Portal for an important update regarding your account and circulation records.",
        title: "Message Selected Students",
        onSent: () => {
          state.selectedIds.clear();
          syncBulkBar(students);
          shell.refreshCounts();
        },
      });
    });
  }

  async function loadStudents() {
    if (!document.body.contains(workspaceBodyEl)) return;
    document.querySelectorAll(".admin-more-menu--floating[data-stu-floating-owner]").forEach((m) => m.remove());
    state.selectedIds.clear();
    syncBulkBar([]);
    tbody.innerHTML = renderSkeletonTableRows(8, 6);
    try {
      const data = await store.listStudentsAdmin({
        q: state.q,
        department: state.department,
        program: state.program,
        semester: state.semester,
        status: state.status,
        page: state.page,
        limit: PAGE_SIZE,
      });
      if (!document.body.contains(mount)) return;

      const stats = data.stats || {};
      const totalStu = Number(stats.totalStudents ?? 0);
      const activeStu = Number(stats.activeStudents ?? 0);
      const borrowingStu = Number(stats.currentlyBorrowing ?? 0);
      const overdueStu = Number(stats.overdue ?? 0);

      mount.querySelector("#stu-stat-total").textContent = String(totalStu);
      mount.querySelector("#stu-stat-active").textContent = String(activeStu);
      mount.querySelector("#stu-stat-borrowing").textContent = String(borrowingStu);
      mount.querySelector("#stu-stat-overdue").textContent = String(overdueStu);

      mount.querySelector("#stu-card-total")?.classList.toggle("is-kpi-quiet", totalStu === 0);
      mount.querySelector("#stu-card-active")?.classList.toggle("is-kpi-quiet", activeStu === 0);
      mount.querySelector("#stu-card-borrowing")?.classList.toggle("is-kpi-quiet", borrowingStu === 0);
      const overdueCard = mount.querySelector("#stu-card-overdue");
      if (overdueCard) {
        overdueCard.classList.toggle("br-kpi--crimson", overdueStu > 0);
        overdueCard.classList.toggle("br-kpi--slate", overdueStu === 0);
        overdueCard.classList.toggle("is-kpi-quiet", overdueStu === 0);
      }

      if (!initialKpiAnimated) {
        initialKpiAnimated = true;
        animateKpiCountUp(workspaceBodyEl, ".br-kpi-value");
      }

      if (data.filterOptions) {
        lastFilterOptions = data.filterOptions;
        populateFilterDropdowns(data.filterOptions);
      }

      const students = data.students || [];
      const total = Number(data.total || 0);
      const page = Number(data.page || 1);
      const totalPages = Number(data.totalPages || 1);
      state.page = page;

      if (total === 0) {
        countLabel.textContent = "Showing 0 students";
      } else {
        const startIdx = (page - 1) * PAGE_SIZE + 1;
        const endIdx = Math.min(total, startIdx + students.length - 1);
        countLabel.textContent = `Showing ${startIdx}–${endIdx} of ${total} registered students`;
      }

      const hasActiveFilters = Boolean(
        state.q || state.department || state.program || state.semester || state.status
      );

      if (!students.length) {
        tbody.innerHTML = renderTableEmptyState(8, {
          icon: "users",
          title: hasActiveFilters ? "No students matched your filters" : "No student records yet",
          message: hasActiveFilters
            ? "Try adjusting or clearing your search query and academic filters."
            : "Add a KIU student account to start managing circulation and enrollments.",
          showClear: hasActiveFilters,
        });
        tbody.querySelector("[data-clear-filters]")?.addEventListener("click", resetFilters);
        syncBulkBar([]);
        renderPagination(1, 1);
        return;
      }

      tbody.innerHTML = students
        .map(
          (s) => `
          <tr>
            <td class="kiu-check-col"><input type="checkbox" class="kiu-table-check" data-stu-select="${escapeHtml(s.id)}" aria-label="Select ${escapeHtml(s.fullName)}" /></td>
            <td><code class="stu-id-badge">${escapeHtml(s.studentId || s.id)}</code></td>
            <td>
              <div class="lms-book-cell">
                <strong>${escapeHtml(s.fullName)}</strong>
                <span>${escapeHtml(s.email)}</span>
              </div>
            </td>
            <td>${escapeHtml(s.program || "—")}</td>
            <td>${escapeHtml(s.department || "—")}</td>
            <td>
              <span class="admin-borrow-count ${s.booksBorrowed > 0 ? "has-active" : ""}">${s.booksBorrowed || 0}</span>
            </td>
            <td>
              ${renderStudentStatusBadge(s.displayStatus)}
              ${
                s.suspension_status === "Suspended"
                  ? `<span class="status-badge status-overdue" style="margin-left:4px;">${escapeHtml(s.suspension_type === "overdue" ? "Suspended · Overdue" : "Suspended · Violation")}</span>`
                  : ""
              }
              ${Number(s.maxOverdueDays || 0) > 5 && s.suspension_status !== "Suspended" ? `<div style="font-size:0.74rem; color:#b91c1c; font-weight:700; margin-top:3px;">Overdue &gt;5d (${Number(s.maxOverdueDays)}d)</div>` : ""}
            </td>
            <td style="text-align:right; white-space:nowrap;">
              <div class="admin-action-cluster">
                <button type="button" class="admin-row-btn" data-stu-view="${escapeHtml(s.id)}">View</button>
                ${
                  s.suspension_status === "Suspended"
                    ? `<button type="button" class="admin-row-btn is-gold" data-stu-manage-susp="${escapeHtml(s.id)}">Manage</button>`
                    : `<button type="button" class="admin-row-btn is-danger" data-stu-suspend="${escapeHtml(s.id)}" data-susp-type="${Number(s.maxOverdueDays || 0) > 5 ? "overdue" : "violation"}">Suspend</button>`
                }
                <div class="admin-more-wrap" data-stu-more-wrap="${escapeHtml(s.id)}">
                  <button
                    type="button"
                    class="admin-row-btn admin-row-btn--kebab"
                    data-stu-more-btn="${escapeHtml(s.id)}"
                    aria-label="More actions for ${escapeHtml(s.fullName)}"
                    aria-haspopup="menu"
                    aria-expanded="false"
                  >⋯</button>
                  <div class="admin-more-menu admin-more-menu--floating" role="menu" hidden>
                    <button type="button" class="admin-more-item" role="menuitem" data-stu-msg="${escapeHtml(s.id)}">✉ Message</button>
                    <button type="button" class="admin-more-item" role="menuitem" data-stu-edit="${escapeHtml(s.id)}">✎ Edit</button>
                    <button type="button" class="admin-more-item" role="menuitem" data-stu-toggle="${escapeHtml(s.id)}">
                      ${s.status === "Active" ? "Deactivate" : "Activate"}
                    </button>
                    ${
                      s.suspension_status !== "Suspended"
                        ? `<button type="button" class="admin-more-item is-danger" role="menuitem" data-stu-suspend="${escapeHtml(s.id)}" data-susp-type="violation">Suspend Portal</button>`
                        : ""
                    }
                    <div class="admin-more-divider"></div>
                    <button type="button" class="admin-more-item is-danger" role="menuitem" data-stu-delete="${escapeHtml(s.id)}">
                      Delete Student
                    </button>
                  </div>
                </div>
              </div>
            </td>
          </tr>
        `
        )
        .join("");

      const stuMap = new Map(students.map((s) => [s.id, s]));

      if (selectAllEl) {
        selectAllEl.onchange = () => {
          if (selectAllEl.checked) {
            students.forEach((s) => state.selectedIds.add(s.id));
          } else {
            state.selectedIds.clear();
          }
          tbody.querySelectorAll("[data-stu-select]").forEach((cb) => {
            cb.checked = selectAllEl.checked;
          });
          syncBulkBar(students);
        };
      }

      tbody.querySelectorAll("[data-stu-select]").forEach((cb) => {
        cb.addEventListener("change", () => {
          const id = cb.getAttribute("data-stu-select");
          if (!id) return;
          if (cb.checked) state.selectedIds.add(id);
          else state.selectedIds.delete(id);
          syncBulkBar(students);
        });
      });

      syncBulkBar(students);

      const closeAllMenus = () => {
        document.querySelectorAll(".admin-more-menu--floating[data-stu-floating-owner]").forEach((m) => {
          m.hidden = true;
          if (m._homeWrap && document.body.contains(m._homeWrap)) {
            m._homeWrap.appendChild(m);
          } else {
            m.remove();
          }
        });
        tbody.querySelectorAll(".admin-more-menu").forEach((m) => {
          m.hidden = true;
        });
        tbody.querySelectorAll("[data-stu-more-btn]").forEach((b) => {
          b.setAttribute("aria-expanded", "false");
        });
      };

      const collectMenuButtons = (selector) => [
        ...Array.from(tbody.querySelectorAll(selector)),
        ...Array.from(document.querySelectorAll(`.admin-more-menu--floating[data-stu-floating-owner] ${selector}`)),
      ];

      collectMenuButtons("[data-stu-msg]").forEach((btn) => {
        btn.addEventListener("click", () => {
          closeAllMenus();
          const s = stuMap.get(btn.getAttribute("data-stu-msg"));
          if (!s) return;
          openSendMessageModal({
            studentId: s.studentId || s.id,
            studentUserId: s.id,
            studentName: s.fullName,
            defaultCategory: "General",
            title: `Message ${s.fullName}`,
            onSent: () => shell.refreshCounts(),
          });
        });
      });

      tbody.querySelectorAll("[data-stu-view]").forEach((btn) => {
        btn.addEventListener("click", () => {
          closeAllMenus();
          const s = stuMap.get(btn.getAttribute("data-stu-view"));
          if (s) openViewStudentModal(s);
        });
      });

      collectMenuButtons("[data-stu-edit]").forEach((btn) => {
        btn.addEventListener("click", () => {
          closeAllMenus();
          const s = stuMap.get(btn.getAttribute("data-stu-edit"));
          if (s) openAddOrEditStudentModal(s);
        });
      });

      if (openMenuClickCloser) {
        document.removeEventListener("click", openMenuClickCloser);
      }
      if (openMenuKeyCloser) {
        document.removeEventListener("keydown", openMenuKeyCloser);
      }
      if (openMenuScrollCloser) {
        workspaceBodyEl.removeEventListener("scroll", openMenuScrollCloser);
      }
      openMenuClickCloser = (e) => {
        if (!document.body.contains(tbody)) {
          closeAllMenus();
          document.removeEventListener("click", openMenuClickCloser);
          openMenuClickCloser = null;
          return;
        }
        if (!e.target.closest(".admin-more-wrap") && !e.target.closest(".admin-more-menu--floating")) {
          closeAllMenus();
        }
      };
      openMenuKeyCloser = (e) => {
        if (!document.body.contains(tbody)) {
          closeAllMenus();
          document.removeEventListener("keydown", openMenuKeyCloser);
          openMenuKeyCloser = null;
          return;
        }
        if (e.key === "Escape") {
          closeAllMenus();
        }
      };
      openMenuScrollCloser = () => {
        closeAllMenus();
        if (!document.body.contains(tbody) && openMenuScrollCloser) {
          workspaceBodyEl.removeEventListener("scroll", openMenuScrollCloser);
          openMenuScrollCloser = null;
        }
      };
      document.addEventListener("click", openMenuClickCloser);
      document.addEventListener("keydown", openMenuKeyCloser);
      workspaceBodyEl.addEventListener("scroll", openMenuScrollCloser, { passive: true });

      tbody.querySelectorAll("[data-stu-more-btn]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const sid = btn.getAttribute("data-stu-more-btn") || "";
          const wrap = btn.closest(".admin-more-wrap");
          const menu =
            wrap?.querySelector(".admin-more-menu") ||
            document.querySelector(`.admin-more-menu--floating[data-stu-floating-owner="${CSS.escape(sid)}"]`);
          const wasHidden = menu ? menu.hidden : true;
          closeAllMenus();
          if (menu && wasHidden) {
            if (wrap) menu._homeWrap = wrap;
            menu.setAttribute("data-stu-floating-owner", sid);
            document.body.appendChild(menu);
            menu.hidden = false;
            btn.setAttribute("aria-expanded", "true");
            const rect = btn.getBoundingClientRect();
            const menuW = Math.max(menu.offsetWidth || 0, 196);
            const menuH = Math.max(menu.offsetHeight || 0, 168);
            const leftPos = Math.max(10, Math.min(window.innerWidth - menuW - 10, rect.right - menuW));
            const openAbove = rect.bottom + menuH + 10 > window.innerHeight && rect.top - menuH - 6 > 10;
            const topPos = openAbove ? rect.top - menuH - 6 : rect.bottom + 6;
            menu.style.left = `${leftPos}px`;
            menu.style.top = `${topPos}px`;
          }
        });
      });

      collectMenuButtons("[data-stu-toggle]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          closeAllMenus();
          const s = stuMap.get(btn.getAttribute("data-stu-toggle"));
          if (!s) return;
          const nextStatus = s.status === "Active" ? "Inactive" : "Active";
          try {
            await store.updateUser(s.id, { status: nextStatus });
            showToast(`${s.fullName} marked as ${nextStatus}.`);
            await loadStudents();
          } catch (err) {
            showToast(err.message || "Could not update status.");
          }
        });
      });

      collectMenuButtons("[data-stu-delete]").forEach((btn) => {
        btn.addEventListener("click", () => {
          closeAllMenus();
          const s = stuMap.get(btn.getAttribute("data-stu-delete"));
          if (s) openDeleteConfirmModal(s);
        });
      });

      const openSuspendStudentModal = (student, defaultType = "violation") => {
        const modalMount = document.getElementById("modal-mount");
        if (!modalMount || !student) return;
        const defaultReason =
          defaultType === "overdue"
            ? `Overdue loan and fees exceeding 5 days (${Number(student.maxOverdueDays || 0)} days overdue).`
            : "";
        modalMount.innerHTML = `
          <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="adm-susp-title">
            <div class="modal-dialog br-modal-dialog" style="max-width:520px;">
              <div class="br-modal-gold-strip" aria-hidden="true"></div>
              <div class="br-modal-navy-head">
                <div>
                  <span class="br-modal-kicker">Admin Portal Control</span>
                  <h2 id="adm-susp-title">Suspend Student Portal</h2>
                </div>
                <button type="button" class="modal-close modal-close--light" id="modal-close-btn">×</button>
              </div>
              <form id="adm-susp-form" style="padding:20px 24px;" novalidate>
                <div id="adm-susp-err" class="alert alert-error auth-compact-alert" hidden></div>
                <p style="margin:0 0 12px; font-size:0.88rem; color:var(--text-muted);">
                  Suspending <strong>${escapeHtml(student.fullName)}</strong> (<code>${escapeHtml(student.studentId || student.id)}</code>) blocks catalog borrowing and displays this reason on their portal.
                </p>
                <div class="form-group">
                  <label class="form-label" for="adm-susp-type">Suspension Type *</label>
                  <select id="adm-susp-type" name="suspensionType" class="form-select">
                    <option value="overdue" ${defaultType === "overdue" ? "selected" : ""}>Overdue Account Hold (&gt;5 days overdue)</option>
                    <option value="violation" ${defaultType === "violation" ? "selected" : ""}>Policy Violation Suspension</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="adm-susp-reason">Official Suspension Reason *</label>
                  <textarea id="adm-susp-reason" name="reason" class="form-input" rows="3" required placeholder="Enter official reason shown to student...">${escapeHtml(defaultReason)}</textarea>
                </div>
                <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
                  <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
                  <button type="submit" class="btn btn-primary" id="adm-susp-submit">Confirm Suspension</button>
                </div>
              </form>
            </div>
          </div>
        `;
        const close = bindModalClose(modalMount);
        modalMount.querySelector("#adm-susp-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const form = e.target;
          const errEl = modalMount.querySelector("#adm-susp-err");
          const btn = modalMount.querySelector("#adm-susp-submit");
          const reason = form.reason.value.trim();
          const suspensionType = form.suspensionType.value;
          if (!reason) {
            if (errEl) {
              errEl.textContent = "Please enter a valid suspension reason.";
              errEl.hidden = false;
            }
            return;
          }
          if (btn) {
            btn.disabled = true;
            btn.textContent = "Suspending...";
          }
          try {
            await store.suspendStudentAdmin(student.id, { suspensionType, reason });
            close();
            showToast(`Suspended ${student.fullName}'s Student Portal.`);
            await Promise.all([loadStudents(), shell?.refreshCounts?.()]);
          } catch (err) {
            if (errEl) {
              errEl.textContent = err.message || "Could not suspend student.";
              errEl.hidden = false;
            }
            if (btn) {
              btn.disabled = false;
              btn.textContent = "Confirm Suspension";
            }
          }
        });
      };

      [...tbody.querySelectorAll("[data-stu-suspend]"), ...collectMenuButtons("[data-stu-suspend]")].forEach((btn) => {
        btn.addEventListener("click", () => {
          closeAllMenus();
          const s = stuMap.get(btn.getAttribute("data-stu-suspend"));
          const dType = btn.getAttribute("data-susp-type") || "violation";
          if (s) openSuspendStudentModal(s, dType);
        });
      });

      tbody.querySelectorAll("[data-stu-manage-susp]").forEach((btn) => {
        btn.addEventListener("click", () => {
          navigate("/management?view=suspensions");
        });
      });

      renderPagination(page, totalPages);
    } catch (err) {
      countLabel.textContent = "Unable to load students";
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:24px; color:var(--badge-overdue-text);">${escapeHtml(err.message || "Failed to load student directory.")}</td></tr>`;
    }
  }

  function resetFilters() {
    state.q = "";
    state.department = "";
    state.program = "";
    state.semester = "";
    state.status = "";
    state.page = 1;
    state.selectedIds.clear();
    searchInput.value = "";
    deptSelect.value = "";
    progSelect.value = "";
    semSelect.value = "";
    statusSelect.value = "";
    loadStudents();
  }

  mount.querySelector("#stu-open-add-btn")?.addEventListener("click", () => openAddOrEditStudentModal(null));

  let debounce = null;
  searchInput?.addEventListener("input", () => {
    state.q = searchInput.value;
    state.page = 1;
    clearTimeout(debounce);
    debounce = setTimeout(loadStudents, 180);
  });
  deptSelect?.addEventListener("change", () => {
    state.department = deptSelect.value;
    state.page = 1;
    loadStudents();
  });
  progSelect?.addEventListener("change", () => {
    state.program = progSelect.value;
    state.page = 1;
    loadStudents();
  });
  semSelect?.addEventListener("change", () => {
    state.semester = semSelect.value;
    state.page = 1;
    loadStudents();
  });
  statusSelect?.addEventListener("change", () => {
    state.status = statusSelect.value;
    state.page = 1;
    loadStudents();
  });
  clearBtn?.addEventListener("click", resetFilters);

  await loadStudents();
}
