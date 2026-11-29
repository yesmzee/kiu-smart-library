import { store, showToast } from "../store.js";
import { escapeHtml } from "./Navbar.js";
import { openBulkMessageModal } from "./AdminSidebar.js";
import { renderEmptyState, renderSkeletonTableRows } from "./PortalUI.js";
import { formatDisplayDate } from "../../demo-data.js";
import { applyStaggeredCardEntrances } from "../utils/motion.js";

function renderVerificationBadge(status) {
  const s = String(status || "Verified").trim();
  if (s === "Pending Verification") {
    return `<span class="status-badge status-pending-approval">Pending Verification</span>`;
  }
  if (s === "Rejected") {
    return `<span class="status-badge status-overdue">Rejected</span>`;
  }
  return `<span class="status-badge status-available">Verified</span>`;
}

function openRejectModal(student, onConfirm) {
  const modalMount = document.getElementById("modal-mount");
  if (!modalMount) return;

  modalMount.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="reject-ver-title">
      <div class="modal-dialog br-modal-dialog" style="max-width:490px;">
        <div class="br-modal-gold-strip" aria-hidden="true"></div>
        <div class="br-modal-navy-head">
          <div>
            <span class="br-modal-kicker">KIU Student Registration Review</span>
            <h2 id="reject-ver-title">Reject Student Registration</h2>
          </div>
          <button type="button" class="modal-close modal-close--light" id="modal-close-btn" aria-label="Close">×</button>
        </div>
        <form id="ver-reject-form" style="padding:20px 24px;" novalidate>
          <p style="margin:0 0 12px; font-size:0.88rem; color:var(--text-muted); line-height:1.5;">
            Reject registration for <strong>${escapeHtml(student.fullName)}</strong> (<code>${escapeHtml(student.studentId || student.email)}</code>)? They will see this status note if they attempt to sign in.
          </p>
          <div class="form-group">
            <label class="form-label" for="ver-rej-reason">Rejection Reason / Staff Note (Optional)</label>
            <textarea id="ver-rej-reason" name="reason" rows="3" class="form-input" style="resize:vertical;" placeholder="e.g., Student ID does not match active Registrar semester roll."></textarea>
          </div>
          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:14px;">
            <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
            <button type="submit" class="btn admin-btn-danger" id="ver-rej-confirm">Confirm Rejection</button>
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

  const form = modalMount.querySelector("#ver-reject-form");
  const confirmBtn = modalMount.querySelector("#ver-rej-confirm");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const reason = form.reason.value.trim();
    confirmBtn.disabled = true;
    confirmBtn.textContent = "Rejecting...";
    try {
      await onConfirm(reason);
      close();
    } catch (err) {
      showToast(err.message || "Could not reject registration.");
      confirmBtn.disabled = false;
      confirmBtn.textContent = "Confirm Rejection";
    }
  });
}

export async function renderStudentVerificationsView(bodyEl, shell, { onUpdated = null } = {}) {
  const filterState = {
    status: "Pending Verification",
    q: "",
    selectedIds: new Set(),
  };

  bodyEl.innerHTML = `
    <div class="portal-panel-box">
      <div class="portal-panel-head">
        <div>
          <h3>Student Registration Verification Queue</h3>
          <p>Review newly registered KIU student accounts. Approving activates their portal and automatically sends a <strong>Welcome &amp; Portal Assigned</strong> inbox message.</p>
        </div>
      </div>

      <div class="ver-filter-pills" id="ver-filter-pills">
        <button type="button" class="ver-filter-pill is-active is-gold" data-ver-status="Pending Verification">Pending Verification (<span id="ver-cnt-pending">0</span>)</button>
        <button type="button" class="ver-filter-pill" data-ver-status="Verified">Verified (<span id="ver-cnt-verified">0</span>)</button>
        <button type="button" class="ver-filter-pill" data-ver-status="Rejected">Rejected (<span id="ver-cnt-rejected">0</span>)</button>
        <button type="button" class="ver-filter-pill" data-ver-status="all">All Students (<span id="ver-cnt-total">0</span>)</button>
      </div>

      <div class="br-navy-header-bar" style="border-radius:12px; margin:14px 0 16px;">
        <div class="br-filters-cluster" style="width:100%; justify-content:space-between;">
          <input type="search" id="ver-search-input" class="form-input br-bar-search" style="flex:1; min-width:220px;" placeholder="Search student name, 2025-KIU-BSxxxx, email, or program..." />
          <button type="button" id="ver-reset-btn" class="btn br-bar-clear-btn">Reset Filters</button>
        </div>
      </div>

      <div id="ver-bulk-bar" class="kiu-bulk-bar" hidden></div>

      <div id="ver-cards-mount">
        <div class="lms-table-wrap br-table-shell">
          <table class="lms-table">
            <tbody>${renderSkeletonTableRows(6, 4)}</tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  applyStaggeredCardEntrances(bodyEl);

  const cardsMount = bodyEl.querySelector("#ver-cards-mount");
  const bulkBar = bodyEl.querySelector("#ver-bulk-bar");
  const searchInput = bodyEl.querySelector("#ver-search-input");

  const resetFilters = () => {
    filterState.q = "";
    filterState.status = "Pending Verification";
    filterState.selectedIds.clear();
    if (searchInput) searchInput.value = "";
    bodyEl.querySelectorAll("[data-ver-status]").forEach((p) => {
      p.classList.toggle("is-active", p.getAttribute("data-ver-status") === "Pending Verification");
    });
    loadQueue();
  };

  function syncBulkBar(list = []) {
    if (!bulkBar) return;
    const visibleIds = new Set(list.map((s) => s.id));
    for (const id of Array.from(filterState.selectedIds)) {
      if (!visibleIds.has(id)) filterState.selectedIds.delete(id);
    }

    const selectAllEl = cardsMount.querySelector("#ver-select-all");
    if (selectAllEl) {
      const checkedCount = list.filter((s) => filterState.selectedIds.has(s.id)).length;
      selectAllEl.checked = list.length > 0 && checkedCount === list.length;
      selectAllEl.indeterminate = checkedCount > 0 && checkedCount < list.length;
    }

    if (filterState.selectedIds.size === 0) {
      bulkBar.hidden = true;
      bulkBar.innerHTML = "";
      return;
    }

    const selectedStudents = list.filter((s) => filterState.selectedIds.has(s.id));
    const approvable = selectedStudents.filter((s) => (s.verification_status || "Verified") !== "Verified");

    bulkBar.hidden = false;
    bulkBar.innerHTML = `
      <div class="kiu-bulk-bar-left">
        <span class="kiu-bulk-count">${selectedStudents.length} selected</span>
      </div>
      <div class="kiu-bulk-bar-actions">
        <button type="button" class="btn btn-primary btn-sm" id="ver-bulk-approve-btn" ${approvable.length === 0 ? "disabled" : ""}>✓ Approve Selected${approvable.length > 0 ? ` (${approvable.length})` : ""}</button>
        <button type="button" class="btn btn-gold-gloss btn-sm" id="ver-bulk-msg-btn">✉ Message Selected</button>
        <button type="button" class="btn btn-outline btn-sm" id="ver-bulk-clear-btn">Clear selection</button>
      </div>
    `;

    bulkBar.querySelector("#ver-bulk-clear-btn")?.addEventListener("click", () => {
      filterState.selectedIds.clear();
      cardsMount.querySelectorAll("[data-ver-select]").forEach((cb) => {
        cb.checked = false;
      });
      syncBulkBar(list);
    });

    bulkBar.querySelector("#ver-bulk-approve-btn")?.addEventListener("click", async () => {
      const btn = bulkBar.querySelector("#ver-bulk-approve-btn");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Approving...";
      }
      let approved = 0;
      let failed = 0;
      for (const stu of approvable) {
        try {
          await store.approveStudentVerification(stu.id);
          approved += 1;
        } catch {
          failed += 1;
        }
      }
      filterState.selectedIds.clear();
      showToast(
        failed > 0
          ? `Approved ${approved} student(s); ${failed} failed.`
          : `Verified ${approved} student${approved === 1 ? "" : "s"} & sent Welcome inbox notices.`
      );
      await Promise.all([loadQueue(), shell?.refreshCounts?.(), onUpdated?.()]);
    });

    bulkBar.querySelector("#ver-bulk-msg-btn")?.addEventListener("click", () => {
      openBulkMessageModal({
        recipients: selectedStudents.map((stu) => ({
          studentUserId: stu.id,
          studentId: stu.studentId || "",
          studentName: stu.fullName,
        })),
        defaultCategory: "General",
        defaultSubject: "KIU Smart Library Registration & Portal Notice",
        defaultBody: "Assalam-o-Alaikum, this is an official registration and portal verification notice from KIU Central Library Reference & Student Support.",
        title: "Message Selected Student Registrations",
        onSent: () => {
          filterState.selectedIds.clear();
          syncBulkBar(list);
          shell?.refreshCounts?.();
        },
      });
    });
  }

  async function loadQueue() {
    if (!document.body.contains(bodyEl)) return;
    filterState.selectedIds.clear();
    syncBulkBar([]);
    cardsMount.innerHTML = `
      <div class="lms-table-wrap br-table-shell">
        <table class="lms-table">
          <tbody>${renderSkeletonTableRows(6, 4)}</tbody>
        </table>
      </div>
    `;
    try {
      const data = await store.listStudentVerifications({
        status: filterState.status,
        q: filterState.q,
      });
      if (!document.body.contains(bodyEl)) return;
      const counts = data.counts || { pending: 0, verified: 0, rejected: 0, total: 0 };
      const list = data.verifications || [];

      const setCnt = (id, val) => {
        const el = bodyEl.querySelector(id);
        if (el) el.textContent = String(val || 0);
      };
      setCnt("#ver-cnt-pending", counts.pending);
      setCnt("#ver-cnt-verified", counts.verified);
      setCnt("#ver-cnt-rejected", counts.rejected);
      setCnt("#ver-cnt-total", counts.total);

      const hasFilters = Boolean(filterState.q || filterState.status !== "Pending Verification");
      if (!list.length) {
        cardsMount.innerHTML = renderEmptyState({
          icon: "shield",
          title: `No registrations in "${escapeHtml(filterState.status === "all" ? "All Students" : filterState.status)}"`,
          message: hasFilters
            ? "Try clearing your search or status filter to review all student verification records."
            : "New student signups from <code>/signup</code> automatically appear under <strong>Pending Verification</strong>.",
          showClear: hasFilters,
        });
        cardsMount.querySelector("[data-clear-filters]")?.addEventListener("click", resetFilters);
        syncBulkBar([]);
        return;
      }

      cardsMount.innerHTML = `
        <div class="lms-table-wrap br-table-shell">
          <table class="lms-table">
            <thead>
              <tr>
                <th class="kiu-check-col"><input type="checkbox" class="kiu-table-check" id="ver-select-all" aria-label="Select all student verifications" /></th>
                <th>Student</th>
                <th>Academic Program</th>
                <th>Registered</th>
                <th>Status</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${list
                .map((stu) => {
                  const vs = stu.verification_status || "Verified";
                  const isPending = vs === "Pending Verification";
                  const isRejected = vs === "Rejected";
                  return `
                    <tr data-ver-card="${escapeHtml(stu.id)}">
                      <td class="kiu-check-col"><input type="checkbox" class="kiu-table-check" data-ver-select="${escapeHtml(stu.id)}" aria-label="Select ${escapeHtml(stu.fullName)}" /></td>
                      <td>
                        <div class="lms-book-cell">
                          <strong>${escapeHtml(stu.fullName)}</strong>
                          <span><code class="stu-id-badge">${escapeHtml(stu.studentId || "—")}</code> · ${escapeHtml(stu.email)}</span>
                          <small style="color:var(--text-muted); font-size:0.75rem;">
                            ${stu.otpCompleted === false ? "Email OTP Pending" : "Email Confirmed"}
                            ${stu.verified_by ? ` · Reviewed by ${escapeHtml(stu.verified_by)}` : ""}
                          </small>
                        </div>
                      </td>
                      <td>
                        <div class="lms-book-cell">
                          <strong>${escapeHtml(stu.program || "—")}</strong>
                          <span>${escapeHtml(stu.department || "—")} · ${escapeHtml(stu.semester || "—")}</span>
                        </div>
                      </td>
                      <td class="kiu-date-cell">${escapeHtml(formatDisplayDate(stu.createdAt))}</td>
                      <td>
                        ${renderVerificationBadge(vs)}
                        ${stu.rejection_reason ? `<div class="ver-rej-note" style="font-size:0.74rem; margin-top:4px;">${escapeHtml(stu.rejection_reason)}</div>` : ""}
                      </td>
                      <td style="text-align:right; white-space:nowrap;">
                        <div class="admin-action-cluster" style="justify-content:flex-end;">
                          ${
                            isPending || isRejected
                              ? `<button type="button" class="admin-row-btn is-teal" data-ver-approve="${escapeHtml(stu.id)}">✓ Approve</button>`
                              : `<span class="ver-done-note">Portal Assigned</span>`
                          }
                          ${
                            isPending
                              ? `<button type="button" class="admin-row-btn is-danger" data-ver-reject="${escapeHtml(stu.id)}">✕ Reject</button>`
                              : ""
                          }
                        </div>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      `;

      const selectAllCheckbox = cardsMount.querySelector("#ver-select-all");
      selectAllCheckbox?.addEventListener("change", () => {
        if (selectAllCheckbox.checked) {
          list.forEach((s) => filterState.selectedIds.add(s.id));
        } else {
          filterState.selectedIds.clear();
        }
        cardsMount.querySelectorAll("[data-ver-select]").forEach((cb) => {
          cb.checked = selectAllCheckbox.checked;
        });
        syncBulkBar(list);
      });

      cardsMount.querySelectorAll("[data-ver-select]").forEach((cb) => {
        cb.addEventListener("change", () => {
          const id = cb.getAttribute("data-ver-select");
          if (!id) return;
          if (cb.checked) filterState.selectedIds.add(id);
          else filterState.selectedIds.delete(id);
          syncBulkBar(list);
        });
      });

      syncBulkBar(list);

      cardsMount.querySelectorAll("[data-ver-approve]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const uid = btn.getAttribute("data-ver-approve");
          btn.disabled = true;
          btn.textContent = "Approving...";
          try {
            const res = await store.approveStudentVerification(uid);
            showToast(`Verified ${res.user?.fullName || "student"} and sent Welcome inbox message!`);
            await Promise.all([loadQueue(), shell?.refreshCounts?.(), onUpdated?.()]);
          } catch (err) {
            btn.disabled = false;
            btn.textContent = "✓ Approve";
            showToast(err.message || "Could not approve registration.");
          }
        });
      });

      cardsMount.querySelectorAll("[data-ver-reject]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const uid = btn.getAttribute("data-ver-reject");
          const stu = list.find((s) => s.id === uid);
          if (!stu) return;
          openRejectModal(stu, async (reason) => {
            await store.rejectStudentVerification(uid, reason);
            showToast(`Rejected registration for ${stu.fullName}.`);
            await Promise.all([loadQueue(), shell?.refreshCounts?.(), onUpdated?.()]);
          });
        });
      });
    } catch (err) {
      cardsMount.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message || "Could not load Student Verifications.")}</div>`;
    }
  }

  bodyEl.querySelectorAll("[data-ver-status]").forEach((pill) => {
    pill.addEventListener("click", () => {
      filterState.status = pill.getAttribute("data-ver-status") || "Pending Verification";
      bodyEl.querySelectorAll("[data-ver-status]").forEach((p) => p.classList.toggle("is-active", p === pill));
      loadQueue();
    });
  });

  let deb = null;
  searchInput?.addEventListener("input", () => {
    filterState.q = searchInput.value;
    clearTimeout(deb);
    deb = setTimeout(loadQueue, 180);
  });

  bodyEl.querySelector("#ver-reset-btn")?.addEventListener("click", () => {
    filterState.q = "";
    filterState.status = "Pending Verification";
    if (searchInput) searchInput.value = "";
    bodyEl.querySelectorAll("[data-ver-status]").forEach((p) =>
      p.classList.toggle("is-active", p.getAttribute("data-ver-status") === "Pending Verification")
    );
    loadQueue();
  });

  await loadQueue();
}
