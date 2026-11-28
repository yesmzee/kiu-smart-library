import { store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";
import { openSendMessageModal, renderAdminSidebarShell } from "../components/AdminSidebar.js";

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
  };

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
      <div class="br-kpi-card br-kpi--navy">
        <div class="br-kpi-top"><span class="br-kpi-label">Total Students</span></div>
        <div class="br-kpi-value" id="stu-stat-total">—</div>
        <div class="br-kpi-sub">Registered student accounts</div>
      </div>
      <div class="br-kpi-card br-kpi--teal">
        <div class="br-kpi-top"><span class="br-kpi-label">Active Students</span></div>
        <div class="br-kpi-value" id="stu-stat-active">—</div>
        <div class="br-kpi-sub">Eligible for circulation</div>
      </div>
      <div class="br-kpi-card br-kpi--emerald">
        <div class="br-kpi-top"><span class="br-kpi-label">Currently Borrowing</span></div>
        <div class="br-kpi-value" id="stu-stat-borrowing">—</div>
        <div class="br-kpi-sub">Students with active loans</div>
      </div>
      <div class="br-kpi-card br-kpi--crimson">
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
            placeholder="Search by student name, 2025-KIU-BS0000, or email..."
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
          <div id="stu-count-label" class="br-count-text">Loading students...</div>
        </div>

        <div class="lms-table-wrap br-table-shell">
          <table class="lms-table admin-data-table">
            <thead>
              <tr>
                <th>Student ID</th>
                <th>Full Name</th>
                <th>Program</th>
                <th>Department</th>
                <th>Books Borrowed</th>
                <th>Status</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody id="stu-table-body">
              <tr><td colspan="7" style="text-align:center; padding:28px; color:var(--text-muted);">Loading student directory...</td></tr>
            </tbody>
          </table>
        </div>

        <nav id="stu-pagination" class="catalog-pagination" aria-label="Student directory pagination"></nav>
      </div>
    </div>
  `;

  const searchInput = mount.querySelector("#stu-search-input");
  const deptSelect = mount.querySelector("#stu-dept-select");
  const progSelect = mount.querySelector("#stu-prog-select");
  const semSelect = mount.querySelector("#stu-sem-select");
  const statusSelect = mount.querySelector("#stu-status-select");
  const clearBtn = mount.querySelector("#stu-clear-btn");
  const countLabel = mount.querySelector("#stu-count-label");
  const tbody = mount.querySelector("#stu-table-body");
  const paginationEl = mount.querySelector("#stu-pagination");

  let openMenuClickCloser = null;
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
            <h2>Loading Student Record...</h2>
            <button type="button" class="modal-close" id="modal-close-btn">×</button>
          </div>
          <p style="color:var(--text-muted);">Fetching profile and circulation history from SQLite...</p>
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
              <div>${escapeHtml(u.createdAt || "—")}</div>
            </div>

            <div class="admin-view-section">
              <h4 class="admin-view-heading">Currently Borrowed (${activeList.length})</h4>
              ${
                activeList.length
                  ? `<ul class="admin-mini-list">${activeList
                      .map(
                        (b) => `<li><strong>${escapeHtml(b.bookTitle || b.bookId)}</strong> <span>Due ${escapeHtml(b.dueDate)} · ${escapeHtml(b.status)}</span></li>`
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
                        (b) => `<li><strong>${escapeHtml(b.bookTitle || b.bookId)}</strong> <span>Returned ${escapeHtml(b.returnDate || b.dueDate)}</span></li>`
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
            <button type="button" class="btn admin-btn-danger" id="confirm-del-stu-btn">Delete Student</button>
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

  async function loadStudents() {
    if (!document.body.contains(mount)) return;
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
      mount.querySelector("#stu-stat-total").textContent = String(stats.totalStudents ?? 0);
      mount.querySelector("#stu-stat-active").textContent = String(stats.activeStudents ?? 0);
      mount.querySelector("#stu-stat-borrowing").textContent = String(stats.currentlyBorrowing ?? 0);
      mount.querySelector("#stu-stat-overdue").textContent = String(stats.overdue ?? 0);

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

      if (!students.length) {
        tbody.innerHTML = `
          <tr>
            <td colspan="7" style="text-align:center; padding:34px 16px;">
              <div style="font-weight:700; margin-bottom:6px;">No students matched your filters</div>
              <div style="font-size:0.86rem; color:var(--text-muted); margin-bottom:14px;">Try clearing your search or filter selections.</div>
              <button type="button" class="btn btn-outline btn-sm" id="stu-empty-clear">Reset Filters</button>
            </td>
          </tr>
        `;
        tbody.querySelector("#stu-empty-clear")?.addEventListener("click", resetFilters);
        renderPagination(1, 1);
        return;
      }

      tbody.innerHTML = students
        .map(
          (s) => `
          <tr>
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
            <td>${renderStudentStatusBadge(s.displayStatus)}</td>
            <td style="text-align:right; white-space:nowrap;">
              <div class="admin-action-cluster">
                <button type="button" class="admin-row-btn is-gold" data-stu-msg="${escapeHtml(s.id)}">✉ Message</button>
                <button type="button" class="admin-row-btn" data-stu-view="${escapeHtml(s.id)}">View</button>
                <button type="button" class="admin-row-btn" data-stu-edit="${escapeHtml(s.id)}">Edit</button>
                <div class="admin-more-wrap" data-stu-more-wrap="${escapeHtml(s.id)}">
                  <button type="button" class="admin-row-btn admin-row-btn--more" data-stu-more-btn="${escapeHtml(s.id)}">More ▾</button>
                  <div class="admin-more-menu" hidden>
                    <button type="button" class="admin-more-item" data-stu-toggle="${escapeHtml(s.id)}">
                      ${s.status === "Active" ? "Mark Inactive" : "Activate Account"}
                    </button>
                    <button type="button" class="admin-more-item is-danger" data-stu-delete="${escapeHtml(s.id)}">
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

      tbody.querySelectorAll("[data-stu-msg]").forEach((btn) => {
        btn.addEventListener("click", () => {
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
          const s = stuMap.get(btn.getAttribute("data-stu-view"));
          if (s) openViewStudentModal(s);
        });
      });

      tbody.querySelectorAll("[data-stu-edit]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const s = stuMap.get(btn.getAttribute("data-stu-edit"));
          if (s) openAddOrEditStudentModal(s);
        });
      });

      const closeAllMenus = () => {
        tbody.querySelectorAll(".admin-more-menu").forEach((m) => {
          m.hidden = true;
        });
      };

      if (openMenuClickCloser) {
        document.removeEventListener("click", openMenuClickCloser);
      }
      openMenuClickCloser = (e) => {
        if (!document.body.contains(mount)) {
          document.removeEventListener("click", openMenuClickCloser);
          openMenuClickCloser = null;
          return;
        }
        if (!e.target.closest(".admin-more-wrap")) {
          closeAllMenus();
        }
      };
      document.addEventListener("click", openMenuClickCloser);

      tbody.querySelectorAll("[data-stu-more-btn]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const wrap = btn.closest(".admin-more-wrap");
          const menu = wrap?.querySelector(".admin-more-menu");
          const wasHidden = menu ? menu.hidden : true;
          closeAllMenus();
          if (menu) menu.hidden = !wasHidden;
        });
      });

      tbody.querySelectorAll("[data-stu-toggle]").forEach((btn) => {
        btn.addEventListener("click", async () => {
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

      tbody.querySelectorAll("[data-stu-delete]").forEach((btn) => {
        btn.addEventListener("click", () => {
          closeAllMenus();
          const s = stuMap.get(btn.getAttribute("data-stu-delete"));
          if (s) openDeleteConfirmModal(s);
        });
      });

      renderPagination(page, totalPages);
    } catch (err) {
      countLabel.textContent = "Unable to load students";
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:24px; color:var(--badge-overdue-text);">${escapeHtml(err.message || "Failed to load student directory.")}</td></tr>`;
    }
  }

  function resetFilters() {
    state.q = "";
    state.department = "";
    state.program = "";
    state.semester = "";
    state.status = "";
    state.page = 1;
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
