import { store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";
import {
  MESSAGE_CATEGORIES,
  SMART_MESSAGE_TEMPLATES,
  renderAdminSidebarShell,
} from "../components/AdminSidebar.js";

function renderRequestBadge(status) {
  const s = String(status || "Received").trim();
  const cls =
    s === "Done" || s === "Fulfilled"
      ? "status-available"
      : s === "Declined"
      ? "status-overdue"
      : s === "Under Processing"
      ? "status-active"
      : "status-pending-approval";
  return `<span class="status-badge ${cls}">${escapeHtml(s)}</span>`;
}

export async function renderAdminManagementPage(mount, navigate) {
  const params = new URLSearchParams(window.location.search);
  const rawView = (params.get("view") || "").trim().toLowerCase();
  const view = rawView === "requests" || rawView === "messages" ? rawView : "overview";

  const metaByView = {
    overview: {
      activeKey: "overview",
      kicker: "KIU Library Administration",
      title: "Management Overview",
      actionsHtml: `<a href="/borrowing?tab=pending" class="btn btn-primary btn-sm" data-view-nav="/borrowing?tab=pending">Review Online Borrowings →</a>`,
    },
    requests: {
      activeKey: "requests",
      kicker: "KIU Acquisitions Desk",
      title: "Book Requests Queue",
      actionsHtml: `<button type="button" class="btn btn-outline btn-sm" id="adm-refresh-req-btn">Refresh Queue</button>`,
    },
    messages: {
      activeKey: "messages",
      kicker: "Student Communication Center",
      title: "Messages & Alerts Center",
      actionsHtml: `<a href="/students" class="btn btn-outline btn-sm" data-view-nav="/students">Student Directory →</a>`,
    },
  };

  const shell = renderAdminSidebarShell(mount, metaByView[view], navigate);
  const bodyEl = shell.workspaceBodyEl;
  if (!bodyEl) return;

  mount.querySelectorAll("[data-view-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(el.getAttribute("data-view-nav"));
    });
  });

  if (view === "overview") {
    await renderOverviewView(bodyEl, shell, navigate);
  } else if (view === "requests") {
    await renderBookRequestsQueueView(mount, bodyEl, shell);
  } else {
    await renderMessagesCenterView(bodyEl, shell);
  }
}

async function renderOverviewView(bodyEl, shell, navigate) {
  bodyEl.innerHTML = `<div class="portal-panel-box"><p style="color:var(--text-muted); margin:0;">Loading administration metrics...</p></div>`;

  try {
    const [counts, pendingData, reqData] = await Promise.all([
      store.getAdminSummaryCounts(),
      store.listBorrowingsAdmin({ tab: "pending", page: 1, limit: 5 }),
      store.listAdminBookRequests({ status: "" }),
    ]);
    if (!document.body.contains(bodyEl)) return;

    const pendingRows = pendingData.borrowings || [];
    const recentReqs = (reqData.requests || []).slice(0, 5);

    bodyEl.innerHTML = `
      <div class="portal-kpi-grid">
        <div class="portal-kpi-card portal-kpi-card--gold">
          <div class="portal-kpi-label">Pending Online Borrowings</div>
          <div class="portal-kpi-value">${counts.pendingBorrowings ?? 0}</div>
          <div class="portal-kpi-sub">Awaiting staff shelf approval</div>
        </div>
        <div class="portal-kpi-card portal-kpi-card--navy">
          <div class="portal-kpi-label">Active / Overdue Loans</div>
          <div class="portal-kpi-value">${counts.activeBorrowings ?? 0}</div>
          <div class="portal-kpi-sub">${counts.overdueBorrowings ?? 0} overdue (Rs. 50/day rule)</div>
        </div>
        <div class="portal-kpi-card portal-kpi-card--teal">
          <div class="portal-kpi-label">Open Book Requests</div>
          <div class="portal-kpi-value">${counts.pendingBookRequests ?? 0}</div>
          <div class="portal-kpi-sub">Received or under processing</div>
        </div>
        <div class="portal-kpi-card portal-kpi-card--navy">
          <div class="portal-kpi-label">Registered Students &amp; Notices</div>
          <div class="portal-kpi-value">${counts.totalStudents ?? 0}</div>
          <div class="portal-kpi-sub">${counts.sentMessages ?? 0} inbox messages dispatched</div>
        </div>
      </div>

      <div class="portal-quick-grid">
        <button type="button" class="portal-quick-card" data-ov-nav="/borrowing?tab=pending">
          <strong>Approve Online Borrow Requests</strong>
          <span>Confirm or decline student book reservations and send automatic pickup notifications.</span>
        </button>
        <button type="button" class="portal-quick-card" data-ov-nav="/students">
          <strong>Manage Students &amp; Send Notice</strong>
          <span>Inspect 2025-KIU-BS0000 student profiles and message students directly.</span>
        </button>
        <button type="button" class="portal-quick-card" data-ov-nav="/management?view=requests">
          <strong>Process Book Requests Queue</strong>
          <span>Update Received → Under Processing → Done statuses with student inbox alerts.</span>
        </button>
        <button type="button" class="portal-quick-card" data-ov-nav="/management?view=messages">
          <strong>Broadcast &amp; Fine Alerts</strong>
          <span>Use one-click smart templates for overdue fines, due reminders, and clearances.</span>
        </button>
      </div>

      <div class="portal-overview-split">
        <div class="portal-panel-box">
          <div class="portal-panel-head">
            <div>
              <h3>Latest Online Borrow Requests</h3>
              <p>Confirm shelf availability to notify students immediately.</p>
            </div>
            <button type="button" class="btn btn-outline btn-sm" data-ov-nav="/borrowing?tab=pending">Open Desk →</button>
          </div>
          ${
            !pendingRows.length
              ? `<p style="color:var(--text-muted); margin:10px 0 0;">No pending online borrow requests right now.</p>`
              : `<div class="lms-table-wrap">
                  <table class="lms-table">
                    <thead><tr><th>Student</th><th>Book</th><th>Pickup</th></tr></thead>
                    <tbody>
                      ${pendingRows
                        .map(
                          (r) => `
                          <tr>
                            <td><strong>${escapeHtml(r.studentName || r.studentId)}</strong><br><code class="stu-id-badge">${escapeHtml(r.studentId)}</code></td>
                            <td>${escapeHtml(r.bookTitle || r.bookId)}</td>
                            <td>${escapeHtml(r.issueDate || "—")}</td>
                          </tr>
                        `
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
          }
        </div>

        <div class="portal-panel-box">
          <div class="portal-panel-head">
            <div>
              <h3>Recent Student Book Requests</h3>
              <p>Latest missing-book submissions from students.</p>
            </div>
            <button type="button" class="btn btn-outline btn-sm" data-ov-nav="/management?view=requests">Manage Queue →</button>
          </div>
          ${
            !recentReqs.length
              ? `<p style="color:var(--text-muted); margin:10px 0 0;">No book requests submitted yet.</p>`
              : `<div class="lms-table-wrap">
                  <table class="lms-table">
                    <thead><tr><th>Title</th><th>Student</th><th>Status</th></tr></thead>
                    <tbody>
                      ${recentReqs
                        .map(
                          (req) => `
                          <tr>
                            <td><strong>${escapeHtml(req.bookTitle)}</strong><br><span style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(req.author)}</span></td>
                            <td>${escapeHtml(req.studentName || "KIU Student")}<br><code class="stu-id-badge">${escapeHtml(req.studentId || "—")}</code></td>
                            <td>${renderRequestBadge(req.status)}</td>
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

    bodyEl.querySelectorAll("[data-ov-nav]").forEach((btn) => {
      btn.addEventListener("click", () => navigate(btn.getAttribute("data-ov-nav")));
    });
    shell.refreshCounts();
  } catch (err) {
    bodyEl.innerHTML = `<div class="portal-panel-box"><div class="alert alert-error">${escapeHtml(err.message || "Could not load overview.")}</div></div>`;
  }
}

async function renderBookRequestsQueueView(mount, bodyEl, shell) {
  const filterState = { status: "", q: "" };

  bodyEl.innerHTML = `
    <div class="portal-panel-box">
      <div class="portal-panel-head">
        <div>
          <h3>Student Book Acquisition Requests</h3>
          <p>Update workflow statuses (<strong>Received → Under Processing → Done</strong>) and automatically notify the student's Inbox.</p>
        </div>
      </div>

      <div class="br-navy-header-bar" style="border-radius:12px; margin-bottom:16px;">
        <div class="br-filters-cluster" style="width:100%; justify-content:space-between;">
          <input type="search" id="adm-req-search" class="form-input br-bar-search" style="flex:1; min-width:220px;" placeholder="Search book title, author, student name, or 2025-KIU-BS0000..." />
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <select id="adm-req-status" class="form-select br-bar-select">
              <option value="">All Statuses</option>
              <option value="Received">Received</option>
              <option value="Under Processing">Under Processing</option>
              <option value="Done">Done</option>
              <option value="Declined">Declined</option>
            </select>
            <button type="button" id="adm-req-clear" class="btn br-bar-clear-btn">Reset</button>
          </div>
        </div>
      </div>

      <div class="lms-table-wrap br-table-shell">
        <table class="lms-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Requested Resource</th>
              <th>Date &amp; Notes</th>
              <th>Current Status</th>
              <th>Update &amp; Notify</th>
            </tr>
          </thead>
          <tbody id="adm-req-tbody">
            <tr><td colspan="5" style="text-align:center; padding:26px; color:var(--text-muted);">Loading requests...</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `;

  const tbody = bodyEl.querySelector("#adm-req-tbody");
  const searchInput = bodyEl.querySelector("#adm-req-search");
  const statusSelect = bodyEl.querySelector("#adm-req-status");

  async function loadQueue() {
    if (!document.body.contains(bodyEl)) return;
    try {
      const data = await store.listAdminBookRequests({
        status: filterState.status,
        q: filterState.q,
      });
      const list = data.requests || [];
      if (!list.length) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:32px; color:var(--text-muted);">No matching book requests found.</td></tr>`;
        return;
      }

      tbody.innerHTML = list
        .map((req) => {
          const curStatus = req.status === "Fulfilled" ? "Done" : req.status === "Pending" ? "Received" : (req.status || "Received");
          return `
            <tr data-req-row="${escapeHtml(req.id)}">
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(req.studentName || "KIU Student")}</strong>
                  <span class="stu-id-badge">${escapeHtml(req.studentId || "—")}</span>
                </div>
              </td>
              <td>
                <div class="lms-book-cell">
                  <strong>${escapeHtml(req.bookTitle)}</strong>
                  <span>${escapeHtml(req.author)}${req.isbnEdition ? ` · <code>${escapeHtml(req.isbnEdition)}</code>` : ""}</span>
                </div>
              </td>
              <td style="max-width:240px;">
                <div style="font-size:0.82rem; color:var(--text-main); font-weight:600;">${escapeHtml(req.createdAt || "—")}</div>
                <div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(req.notes || "No student note")}</div>
              </td>
              <td>${renderRequestBadge(curStatus)}</td>
              <td style="min-width:290px;">
                <div class="req-admin-controls">
                  <select class="form-select form-select--sm" data-req-status-select="${escapeHtml(req.id)}">
                    ${["Received", "Under Processing", "Done", "Declined"]
                      .map((opt) => `<option value="${opt}" ${curStatus === opt ? "selected" : ""}>${opt}</option>`)
                      .join("")}
                  </select>
                  <input type="text" class="form-input form-input--sm" data-req-note="${escapeHtml(req.id)}" placeholder="Optional message to student..." maxlength="180" />
                  <button type="button" class="btn btn-primary btn-sm" data-req-save="${escapeHtml(req.id)}">Save &amp; Notify</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join("");

      tbody.querySelectorAll("[data-req-save]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const reqId = btn.getAttribute("data-req-save");
          const row = btn.closest("tr");
          const statusVal = row?.querySelector(`[data-req-status-select="${CSS.escape(reqId)}"]`)?.value || "Under Processing";
          const noteVal = row?.querySelector(`[data-req-note="${CSS.escape(reqId)}"]`)?.value.trim() || "";
          btn.disabled = true;
          btn.textContent = "Saving...";
          try {
            await store.updateBookRequestStatus(reqId, statusVal, noteVal);
            showToast(`Book request ${reqId} set to "${statusVal}" and student notified.`);
            await Promise.all([loadQueue(), shell.refreshCounts()]);
          } catch (err) {
            btn.disabled = false;
            btn.textContent = "Save & Notify";
            showToast(err.message || "Could not update request status.");
          }
        });
      });
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:24px; color:var(--badge-overdue-text);">${escapeHtml(err.message || "Failed to load queue.")}</td></tr>`;
    }
  }

  let deb = null;
  searchInput?.addEventListener("input", () => {
    filterState.q = searchInput.value;
    clearTimeout(deb);
    deb = setTimeout(loadQueue, 180);
  });
  statusSelect?.addEventListener("change", () => {
    filterState.status = statusSelect.value;
    loadQueue();
  });
  bodyEl.querySelector("#adm-req-clear")?.addEventListener("click", () => {
    filterState.q = "";
    filterState.status = "";
    if (searchInput) searchInput.value = "";
    if (statusSelect) statusSelect.value = "";
    loadQueue();
  });
  mount.querySelector("#adm-refresh-req-btn")?.addEventListener("click", loadQueue);

  await loadQueue();
}

async function renderMessagesCenterView(bodyEl, shell) {
  bodyEl.innerHTML = `<div class="portal-panel-box"><p style="color:var(--text-muted); margin:0;">Loading Students &amp; Sent Messages Log...</p></div>`;

  let students = [];
  let sentMessages = [];
  try {
    const [stuData, msgData] = await Promise.all([
      store.listStudentsAdmin({ page: 1, limit: 150 }),
      store.listSentMessages(40),
    ]);
    students = stuData.students || [];
    sentMessages = msgData.messages || [];
  } catch (err) {
    bodyEl.innerHTML = `<div class="portal-panel-box"><div class="alert alert-error">${escapeHtml(err.message || "Could not load Messages Center.")}</div></div>`;
    return;
  }

  if (!document.body.contains(bodyEl)) return;

  function renderView() {
    bodyEl.innerHTML = `
      <div class="portal-panel-box" style="margin-bottom:20px;">
        <div class="portal-panel-head">
          <div>
            <h3>Compose Message / Fine Notice</h3>
            <p>Messages deliver instantly to the student's <strong>Library Messages Inbox</strong> inside their Student Portal.</p>
          </div>
        </div>

        <div class="msg-template-bar">
          <span class="msg-template-label">Smart Templates:</span>
          ${SMART_MESSAGE_TEMPLATES.map(
            (tpl) => `<button type="button" class="msg-tpl-chip" data-msg-tpl="${escapeHtml(tpl.id)}">${escapeHtml(tpl.label)}</button>`
          ).join("")}
        </div>

        <form id="center-msg-form" novalidate>
          <div id="center-msg-error" class="alert alert-error auth-compact-alert" hidden></div>

          <div class="auth-grid-3">
            <div class="form-group">
              <label class="form-label" for="cm-student">Recipient Student *</label>
              <select id="cm-student" name="studentUserId" class="form-select" required>
                <option value="">Select a student (2025-KIU-BS0000)</option>
                ${students
                  .map(
                    (s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.fullName)} · ${escapeHtml(s.studentId || s.id)}</option>`
                  )
                  .join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="cm-category">Category</label>
              <select id="cm-category" name="category" class="form-select">
                ${MESSAGE_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="cm-fine">Fine Amount (PKR)</label>
              <input id="cm-fine" name="fineAmount" type="number" min="0" step="10" class="form-input" value="0" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="cm-subject">Subject *</label>
            <input id="cm-subject" name="subject" type="text" class="form-input" placeholder="e.g., Overdue Reminder or Pickup Ready Confirmation" required />
          </div>

          <div class="form-group">
            <label class="form-label" for="cm-body">Message Body *</label>
            <textarea id="cm-body" name="body" rows="4" class="form-input" style="resize:vertical;" placeholder="Enter the message shown in the student's portal inbox..." required></textarea>
          </div>

          <div style="display:flex; justify-content:flex-end;">
            <button type="submit" class="btn btn-primary" id="cm-send-btn">Send Official Message</button>
          </div>
        </form>
      </div>

      <div class="portal-panel-box">
        <div class="portal-panel-head">
          <div>
            <h3>Sent Messages Log</h3>
            <p>Latest ${sentMessages.length} dispatches saved in SQLite.</p>
          </div>
        </div>
        ${
          !sentMessages.length
            ? `<p style="color:var(--text-muted); margin:10px 0 0;">No messages dispatched yet.</p>`
            : `
              <div class="lms-table-wrap br-table-shell">
                <table class="lms-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Student ID</th>
                      <th>Category &amp; Fine</th>
                      <th>Subject &amp; Excerpt</th>
                      <th>Sender</th>
                      <th>Read</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${sentMessages
                      .map(
                        (m) => `
                        <tr>
                          <td style="white-space:nowrap; font-size:0.82rem;">${escapeHtml(m.created_at || "")}</td>
                          <td>
                            <strong>${escapeHtml(m.studentName || "Student")}</strong><br>
                            <code class="stu-id-badge">${escapeHtml(m.student_id_code || m.student_user_id)}</code>
                          </td>
                          <td>
                            <span class="status-badge status-active">${escapeHtml(m.category || "General")}</span>
                            ${Number(m.fine_amount || 0) > 0 ? `<div style="margin-top:4px;"><span class="msg-fine-badge">Rs. ${Number(m.fine_amount).toLocaleString("en-US")}</span></div>` : ""}
                          </td>
                          <td style="max-width:340px;">
                            <strong>${escapeHtml(m.subject)}</strong>
                            <div style="font-size:0.82rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(m.body)}</div>
                          </td>
                          <td style="font-size:0.84rem;">${escapeHtml(m.sender_name || "Library Staff")}</td>
                          <td>
                            <span class="status-badge ${Number(m.is_read) === 1 ? "status-available" : "status-pending-approval"}">
                              ${Number(m.is_read) === 1 ? "Read" : "Unread"}
                            </span>
                          </td>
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

    const form = bodyEl.querySelector("#center-msg-form");
    const errEl = bodyEl.querySelector("#center-msg-error");
    const sendBtn = bodyEl.querySelector("#cm-send-btn");

    bodyEl.querySelectorAll("[data-msg-tpl]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tpl = SMART_MESSAGE_TEMPLATES.find((t) => t.id === btn.getAttribute("data-msg-tpl"));
        if (!tpl || !form) return;
        form.category.value = tpl.category;
        form.subject.value = tpl.subject;
        form.body.value = tpl.body;
        form.fineAmount.value = String(tpl.fineAmount || 0);
      });
    });

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      errEl.hidden = true;
      const studentUserId = form.studentUserId.value.trim();
      const category = form.category.value;
      const fineAmount = Math.max(0, Number(form.fineAmount.value || 0));
      const subject = form.subject.value.trim();
      const body = form.body.value.trim();

      if (!studentUserId) {
        errEl.textContent = "Please choose a recipient student.";
        errEl.hidden = false;
        return;
      }
      if (!subject || !body) {
        errEl.textContent = "Subject and message body are required.";
        errEl.hidden = false;
        return;
      }

      sendBtn.disabled = true;
      sendBtn.textContent = "Sending...";
      try {
        await store.sendStudentMessage({ studentUserId, category, subject, body, fineAmount });
        showToast("Official message delivered to student's Library Inbox.");
        const updated = await store.listSentMessages(40);
        sentMessages = updated.messages || [];
        shell.refreshCounts();
        renderView();
      } catch (err) {
        errEl.textContent = err.message || "Could not send message.";
        errEl.hidden = false;
        sendBtn.disabled = false;
        sendBtn.textContent = "Send Official Message";
      }
    });
  }

  renderView();
}
