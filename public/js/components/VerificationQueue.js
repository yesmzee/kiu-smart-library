import { store, showToast } from "../store.js";
import { escapeHtml } from "./Navbar.js";
import { renderEmptyState, renderSkeletonCards } from "./PortalUI.js";
import { formatDisplayDate } from "../../demo-data.js";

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

      <div id="ver-cards-mount">
        ${renderSkeletonCards(3)}
      </div>
    </div>
  `;

  const cardsMount = bodyEl.querySelector("#ver-cards-mount");
  const searchInput = bodyEl.querySelector("#ver-search-input");

  const resetFilters = () => {
    filterState.q = "";
    filterState.status = "Pending Verification";
    if (searchInput) searchInput.value = "";
    bodyEl.querySelectorAll("[data-ver-status]").forEach((p) => {
      p.classList.toggle("is-active", p.getAttribute("data-ver-status") === "Pending Verification");
    });
    loadQueue();
  };

  async function loadQueue() {
    if (!document.body.contains(bodyEl)) return;
    cardsMount.innerHTML = renderSkeletonCards(3);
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
        return;
      }

      cardsMount.innerHTML = `
        <div class="ver-cards-grid">
          ${list
            .map((stu) => {
              const vs = stu.verification_status || "Verified";
              const isPending = vs === "Pending Verification";
              const isRejected = vs === "Rejected";
              return `
                <article class="ver-card ${isPending ? "is-pending" : isRejected ? "is-rejected" : "is-verified"}" data-ver-card="${escapeHtml(stu.id)}">
                  <div class="ver-card-head">
                    <div>
                      <div class="ver-card-name-row">
                        <strong>${escapeHtml(stu.fullName)}</strong>
                        ${renderVerificationBadge(vs)}
                      </div>
                      <div class="ver-card-id-line">
                        <span class="stu-id-badge">${escapeHtml(stu.studentId || "—")}</span>
                        <span class="ver-email-chip">${escapeHtml(stu.email)}</span>
                        ${
                          stu.otpCompleted === false
                            ? `<span class="ver-otp-tag is-wait">Email OTP Pending</span>`
                            : `<span class="ver-otp-tag is-ok">Email Confirmed</span>`
                        }
                      </div>
                    </div>
                    <span class="ver-date-chip kiu-date-cell">Registered ${escapeHtml(formatDisplayDate(stu.createdAt))}</span>
                  </div>

                  <div class="ver-meta-strip">
                    <span><strong>Program:</strong> ${escapeHtml(stu.program || "—")}</span>
                    <span><strong>Department:</strong> ${escapeHtml(stu.department || "—")}</span>
                    <span><strong>Semester:</strong> ${escapeHtml(stu.semester || "—")}</span>
                  </div>

                  ${
                    stu.verified_by || stu.rejection_reason
                      ? `<div class="ver-audit-line">
                          ${stu.verified_by ? `<span>Reviewed by <strong>${escapeHtml(stu.verified_by)}</strong></span>` : ""}
                          ${stu.rejection_reason ? `<span class="ver-rej-note">Reason: ${escapeHtml(stu.rejection_reason)}</span>` : ""}
                        </div>`
                      : ""
                  }

                  <div class="ver-card-actions">
                    ${
                      isPending || isRejected
                        ? `<button type="button" class="btn btn-primary btn-sm" data-ver-approve="${escapeHtml(stu.id)}">✓ Approve &amp; Assign Portal</button>`
                        : `<span class="ver-done-note">Portal Assigned (${escapeHtml(stu.status || "Active")})</span>`
                    }
                    ${
                      isPending
                        ? `<button type="button" class="btn admin-btn-danger btn-sm" data-ver-reject="${escapeHtml(stu.id)}">✕ Reject</button>`
                        : ""
                    }
                  </div>
                </article>
              `;
            })
            .join("")}
        </div>
      `;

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
            btn.textContent = "✓ Approve & Assign Portal";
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
