import { store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";
import { formatDisplayDate } from "../../demo-data.js";
import {
  MESSAGE_CATEGORIES,
  SMART_MESSAGE_TEMPLATES,
  openSendMessageModal,
  renderAdminSidebarShell,
} from "../components/AdminSidebar.js";
import { renderInteractiveMessageCard, wireInteractiveMessageCards } from "../components/MessageCards.js";
import { renderStudentVerificationsView } from "../components/VerificationQueue.js";
import { renderEmptyState, renderSkeletonList, renderSkeletonTableRows, renderTableEmptyState } from "../components/PortalUI.js";
import {
  renderAdminCatalogView,
  renderAdminReportsView,
  renderAdminSuspensionsView,
  renderManagementDashboardView,
} from "./ManagementDashboard.js";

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
  const view = ["catalog", "requests", "messages", "verifications", "suspensions", "reports", "staff"].includes(rawView) ? rawView : "overview";

  const metaByView = {
    overview: {
      activeKey: "overview",
      kicker: "KIU Library Administration",
      title: "Management Overview",
      actionsHtml: `
        <a href="/management?view=suspensions" class="btn btn-outline btn-sm" data-view-nav="/management?view=suspensions">⚠ Suspend Student</a>
        <a href="/management?view=verifications" class="btn btn-gold-gloss btn-sm" data-view-nav="/management?view=verifications">Student Verifications →</a>
        <a href="/borrowing?tab=pending" class="btn btn-primary btn-sm" data-view-nav="/borrowing?tab=pending">Review Online Borrowings →</a>
      `,
    },
    catalog: {
      activeKey: "catalog",
      kicker: "KIU Catalog Administration",
      title: "Catalog Manager",
      actionsHtml: `<button type="button" class="btn btn-gold-gloss btn-sm" id="adm-cat-add-top">+ Add Book / Resource</button>`,
    },
    suspensions: {
      activeKey: "suspensions",
      kicker: "KIU Governance & Conduct",
      title: "Portal Suspensions",
      actionsHtml: `<a href="/students" class="btn btn-outline btn-sm" data-view-nav="/students">Registered Students →</a>`,
    },
    reports: {
      activeKey: "reports",
      kicker: "KIU Governance & Compliance",
      title: "Reports, Suspensions & Appeals",
      actionsHtml: `<a href="/students" class="btn btn-outline btn-sm" data-view-nav="/students">Student Directory →</a>`,
    },
    verifications: {
      activeKey: "verifications",
      kicker: "KIU Registration Governance",
      title: "Student Verifications Queue",
      actionsHtml: `<a href="/students" class="btn btn-outline btn-sm" data-view-nav="/students">All Student Directory →</a>`,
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
    staff: {
      activeKey: "staff",
      kicker: "Super Admin Governance",
      title: "Library Staff & Duty Manager",
      actionsHtml: `<a href="/admin-signup" class="btn btn-outline btn-sm" data-view-nav="/admin-signup">+ Register Staff Account</a>`,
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
    await renderManagementDashboardView(mount, bodyEl, shell, navigate);
  } else if (view === "catalog") {
    await renderAdminCatalogView(mount, bodyEl, shell);
  } else if (view === "suspensions") {
    await renderAdminSuspensionsView(bodyEl, shell, navigate);
  } else if (view === "reports") {
    await renderAdminReportsView(bodyEl, shell, navigate);
  } else if (view === "verifications") {
    await renderStudentVerificationsView(bodyEl, shell);
  } else if (view === "requests") {
    await renderBookRequestsQueueView(mount, bodyEl, shell);
  } else if (view === "staff") {
    await renderStaffDutyManagerView(bodyEl, shell);
  } else {
    await renderMessagesCenterView(bodyEl, shell);
  }
}

export async function renderBookRequestsQueueView(mount, bodyEl, shell) {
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
            ${renderSkeletonTableRows(5, 5)}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const tbody = bodyEl.querySelector("#adm-req-tbody");
  const searchInput = bodyEl.querySelector("#adm-req-search");
  const statusSelect = bodyEl.querySelector("#adm-req-status");

  const resetQueueFilters = () => {
    filterState.q = "";
    filterState.status = "";
    if (searchInput) searchInput.value = "";
    if (statusSelect) statusSelect.value = "";
    loadQueue();
  };

  async function loadQueue() {
    if (!document.body.contains(bodyEl)) return;
    tbody.innerHTML = renderSkeletonTableRows(5, 5);
    try {
      const data = await store.listAdminBookRequests({
        status: filterState.status,
        q: filterState.q,
      });
      const list = data.requests || [];
      const hasFilters = Boolean(filterState.q || filterState.status);
      if (!list.length) {
        tbody.innerHTML = renderTableEmptyState(5, {
          icon: "clipboard",
          title: hasFilters ? "No matching book requests found" : "No student book requests yet",
          message: hasFilters
            ? "Clear your search or status filter to inspect all book acquisition requests."
            : "Student book acquisition requests submitted from their portal appear here.",
          showClear: hasFilters,
        });
        tbody.querySelector("[data-clear-filters]")?.addEventListener("click", resetQueueFilters);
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
                <div class="kiu-date-cell" style="font-size:0.82rem; color:var(--text-main); font-weight:600;">${escapeHtml(formatDisplayDate(req.createdAt))}</div>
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
  bodyEl.querySelector("#adm-req-clear")?.addEventListener("click", resetQueueFilters);
  mount.querySelector("#adm-refresh-req-btn")?.addEventListener("click", loadQueue);

  await loadQueue();
}

export async function renderMessagesCenterView(bodyEl, shell) {
  bodyEl.innerHTML = `<div class="portal-panel-box">${renderSkeletonList(4)}</div>`;

  let students = [];
  let sentMessages = [];
  let inquiries = [];
  const canViewInquiries = store.hasDuty("Reference & Student Support");
  try {
    const reqs = [
      store.listStudentsAdmin({ page: 1, limit: 150 }),
      store.listSentMessages(40),
    ];
    if (canViewInquiries) {
      reqs.push(store.listContactInquiries({}).catch(() => ({ inquiries: [] })));
    }
    const [stuData, msgData, inqData] = await Promise.all(reqs);
    students = stuData.students || [];
    sentMessages = msgData.messages || [];
    inquiries = (inqData && inqData.inquiries) || [];
  } catch (err) {
    bodyEl.innerHTML = `<div class="portal-panel-box"><div class="alert alert-error">${escapeHtml(err.message || "Could not load Messages Center.")}</div></div>`;
    return;
  }

  if (!document.body.contains(bodyEl)) return;
  const pinnedCenterIds = new Set();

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

      <div class="portal-panel-box" style="${canViewInquiries ? "margin-bottom:20px;" : ""}">
        <div class="portal-panel-head">
          <div>
            <h3>Sent Messages Log</h3>
            <p>Latest ${sentMessages.length} dispatches delivered to student inboxes.</p>
          </div>
        </div>
        ${
          !sentMessages.length
            ? renderEmptyState({
                icon: "mail",
                title: "No messages dispatched yet",
                message: "Official pickup confirmations, due reminders, and fine notices sent above will log here.",
              })
            : `
              <div class="kiu-msg-list">
                ${sentMessages
                  .map((m) => {
                    const isRead = Number(m.is_read || 0) === 1;
                    const recipientLabel = `${m.studentName || "Student"} (${m.student_id_code || m.student_user_id})`;
                    return renderInteractiveMessageCard({
                      id: m.id,
                      category: m.category || "General",
                      subject: m.subject,
                      body: m.body,
                      createdAt: m.created_at,
                      senderName: m.sender_name || "Library Staff",
                      senderRole: m.sender_role || "Staff",
                      statusLabel: isRead ? "Read" : "Unread",
                      statusTone: isRead ? "read" : "unread",
                      fineAmount: Number(m.fine_amount || 0),
                      extraDetails: [{ label: "Recipient", value: recipientLabel }],
                      pinned: pinnedCenterIds.has(m.id),
                      actionsHtml: `<button type="button" class="btn btn-outline btn-sm" data-center-reply="${escapeHtml(m.id)}">Reply / Follow-up</button>`,
                    });
                  })
                  .join("")}
              </div>
            `
        }
      </div>

      ${
        canViewInquiries
          ? `
            <div class="portal-panel-box">
              <div class="portal-panel-head">
                <div>
                  <h3>Reference &amp; Contact Inquiries</h3>
                  <p>Campus &amp; student inquiries submitted via <code>/about</code>.</p>
                </div>
              </div>
              ${
                !inquiries.length
                  ? renderEmptyState({
                      icon: "mail",
                      title: "No contact inquiries right now",
                      message: "Campus and student inquiries appear here cleanly.",
                    })
                  : `
                    <div class="kiu-msg-list">
                      ${inquiries
                        .slice(0, 12)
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
                            pinned: pinnedCenterIds.has(inq.id),
                            extraBodyHtml: `
                              <div class="kiu-msg-inq-controls" data-msg-interactive="1">
                                <select class="form-select form-select--sm" style="max-width:140px;" data-adm-inq-sel="${escapeHtml(inq.id)}">
                                  ${["Open", "Reviewed", "Resolved"].map((opt) => `<option value="${opt}" ${st === opt ? "selected" : ""}>${opt}</option>`).join("")}
                                </select>
                                <input type="text" class="form-input form-input--sm" data-adm-inq-note="${escapeHtml(inq.id)}" value="${escapeHtml(inq.staff_note || "")}" placeholder="Staff resolution note..." />
                                <button type="button" class="btn btn-primary btn-sm" data-adm-inq-save="${escapeHtml(inq.id)}">Save Status</button>
                              </div>
                            `,
                            actionsHtml: `<button type="button" class="btn btn-outline btn-sm" data-adm-inq-reply="${escapeHtml(inq.id)}">Reply</button>`,
                          });
                        })
                        .join("")}
                    </div>
                  `
              }
            </div>
          `
          : ""
      }
    `;

    const form = bodyEl.querySelector("#center-msg-form");
    const errEl = bodyEl.querySelector("#center-msg-error");
    const sendBtn = bodyEl.querySelector("#cm-send-btn");

    wireInteractiveMessageCards(bodyEl, {
      onPinOpen: (id) => pinnedCenterIds.add(id),
      onCollapse: (id) => pinnedCenterIds.delete(id),
    });

    const sentMap = new Map(sentMessages.map((m) => [m.id, m]));
    bodyEl.querySelectorAll("[data-center-reply]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const msg = sentMap.get(btn.getAttribute("data-center-reply"));
        if (!msg) return;
        openSendMessageModal({
          studentUserId: msg.student_user_id || "",
          studentId: msg.student_id_code || "",
          studentName: msg.studentName || msg.student_id_code || "Student",
          defaultCategory: msg.category || "General",
          defaultSubject: `Follow-up: ${msg.subject || "Library Notice"}`,
          title: "Send Follow-up to Student",
          onSent: async () => {
            const refreshed = await store.listSentMessages(40);
            sentMessages = refreshed.messages || [];
            renderView();
            shell.refreshCounts();
          },
        });
      });
    });

    const inqMap = new Map(inquiries.map((inq) => [inq.id, inq]));
    bodyEl.querySelectorAll("[data-adm-inq-reply]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const inq = inqMap.get(btn.getAttribute("data-adm-inq-reply"));
        if (!inq) return;
        if (inq.student_id) {
          openSendMessageModal({
            studentId: inq.student_id,
            studentName: inq.name || inq.student_id,
            defaultCategory: "General",
            defaultSubject: `Re: ${inq.subject || "Your Library Inquiry"}`,
            title: `Reply to ${inq.name || inq.student_id}`,
            onSent: async () => {
              const refreshed = await store.listSentMessages(40);
              sentMessages = refreshed.messages || [];
              renderView();
              shell.refreshCounts();
            },
          });
        } else {
          const noteInput = bodyEl.querySelector(`[data-adm-inq-note="${CSS.escape(inq.id)}"]`);
          noteInput?.focus();
          showToast(`Prepared response note for ${inq.email || inq.name}.`);
        }
      });
    });

    bodyEl.querySelectorAll("[data-adm-inq-save]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const inqId = btn.getAttribute("data-adm-inq-save");
        const statusVal = bodyEl.querySelector(`[data-adm-inq-sel="${CSS.escape(inqId)}"]`)?.value || "Reviewed";
        const noteVal = bodyEl.querySelector(`[data-adm-inq-note="${CSS.escape(inqId)}"]`)?.value.trim() || "";
        btn.disabled = true;
        btn.textContent = "Saving...";
        try {
          await store.updateContactInquiryStatus(inqId, statusVal, noteVal);
          showToast(`Inquiry ${inqId} updated to "${statusVal}".`);
          const refreshed = await store.listContactInquiries({});
          inquiries = refreshed.inquiries || [];
          renderView();
          shell.refreshCounts();
        } catch (err) {
          btn.disabled = false;
          btn.textContent = "Save Status";
          showToast(err.message || "Could not update inquiry.");
        }
      });
    });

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


async function renderStaffDutyManagerView(bodyEl, shell) {
  const STAFF_DUTIES = [
    "Circulation Desk",
    "Technical & Cataloging",
    "Reference & Student Support",
  ];

  bodyEl.innerHTML = `
    <div class="portal-panel-box">
      <div class="lms-table-wrap br-table-shell">
        <table class="lms-table">
          <tbody>${renderSkeletonTableRows(4, 4)}</tbody>
        </table>
      </div>
    </div>
  `;

  async function loadAndRender() {
    if (!document.body.contains(bodyEl)) return;
    try {
      const data = await store.listStaffAccounts();
      const staffList = data.staff || [];
      if (!document.body.contains(bodyEl)) return;

      bodyEl.innerHTML = `
        <div class="portal-panel-box">
          <div class="portal-panel-head">
            <div>
              <h3>KIU Library Staff &amp; Duty Assignments</h3>
              <p>Super Admin control: view all Administrator and Library Staff accounts and reassign functional library sections cleanly.</p>
            </div>
          </div>

          <div class="lms-table-wrap br-table-shell">
            <table class="lms-table staff-duty-table">
              <thead>
                <tr>
                  <th>Personnel &amp; Email</th>
                  <th>Role &amp; Status</th>
                  <th>Current Library Duty Section</th>
                  <th>Reassign Duty &amp; Status</th>
                </tr>
              </thead>
              <tbody>
                ${staffList
                  .map((person) => {
                    const isSelfAdmin = person.role === "admin";
                    const curDuty = person.staff_duty || (isSelfAdmin ? "Super Admin" : "Circulation Desk");
                    return `
                      <tr data-staff-row="${escapeHtml(person.id)}">
                        <td>
                          <div class="lms-book-cell">
                            <strong>${escapeHtml(person.fullName)}</strong>
                            <span>${escapeHtml(person.email)} · <code>${escapeHtml(person.username || person.id)}</code></span>
                          </div>
                        </td>
                        <td>
                          <div style="display:flex; flex-direction:column; align-items:flex-start; gap:5px;">
                            <span class="role-badge ${escapeHtml(person.role)}">${escapeHtml(person.role.toUpperCase())}</span>
                            <span class="status-badge ${person.status === "Active" ? "status-available" : "status-inactive"}">${escapeHtml(person.status)}</span>
                          </div>
                        </td>
                        <td><span class="staff-duty-chip">${escapeHtml(curDuty)}</span></td>
                        <td>
                          ${
                            isSelfAdmin
                              ? `<span style="font-size:0.82rem; color:var(--text-muted); font-weight:600;">Super Admin (Full System Access)</span>`
                              : `<div class="req-admin-controls" style="flex-wrap:wrap; gap:6px;">
                                  <select class="form-select form-select--sm" style="min-width:170px;" data-staff-duty-sel="${escapeHtml(person.id)}">
                                    ${STAFF_DUTIES.map(
                                      (d) => `<option value="${escapeHtml(d)}" ${curDuty === d ? "selected" : ""}>${escapeHtml(d)}</option>`
                                    ).join("")}
                                  </select>
                                  <select class="form-select form-select--sm" style="max-width:105px;" data-staff-status-sel="${escapeHtml(person.id)}">
                                    <option value="Active" ${person.status === "Active" ? "selected" : ""}>Active</option>
                                    <option value="Inactive" ${person.status === "Inactive" ? "selected" : ""}>Inactive</option>
                                  </select>
                                  <button type="button" class="btn btn-primary btn-sm" data-staff-save="${escapeHtml(person.id)}">Update Duty</button>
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
        </div>
      `;

      bodyEl.querySelectorAll("[data-staff-save]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const uid = btn.getAttribute("data-staff-save");
          const dutyVal = bodyEl.querySelector(`[data-staff-duty-sel="${CSS.escape(uid)}"]`)?.value || "Circulation Desk";
          const statusVal = bodyEl.querySelector(`[data-staff-status-sel="${CSS.escape(uid)}"]`)?.value || "Active";
          btn.disabled = true;
          btn.textContent = "Saving...";
          try {
            const res = await store.updateStaffDuty(uid, { staffDuty: dutyVal, status: statusVal });
            showToast(`Updated ${res.user?.fullName || "staff"}'s assigned duty to "${dutyVal}".`);
            await Promise.all([loadAndRender(), shell?.refreshCounts?.()]);
          } catch (err) {
            btn.disabled = false;
            btn.textContent = "Update Duty";
            showToast(err.message || "Could not update staff duty.");
          }
        });
      });
    } catch (err) {
      bodyEl.innerHTML = `<div class="portal-panel-box"><div class="alert alert-error">${escapeHtml(err.message || "Failed to load staff roster.")}</div></div>`;
    }
  }

  await loadAndRender();
}
