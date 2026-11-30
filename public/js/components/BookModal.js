import { CATEGORIES, RESOURCE_TYPES, store, showToast } from "../store.js";
import { escapeHtml } from "./Navbar.js";
import { getDownloadFormat, getResourceDownloadUrl, isPhysicalBook } from "../utils/covers.js";
import { formatDisplayDate } from "../../demo-data.js";

const NOTIF_FALLBACK_IMAGES = {
  "New Arrival": "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=900&q=80",
  "Library Hours": "https://images.unsplash.com/photo-1568667256549-094345857637?auto=format&fit=crop&w=900&q=80",
  "Digital Access": "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80",
  "Academic Notice": "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
  "Exam Alert": "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=80",
  "Campus Update": "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=900&q=80",
  Notice: "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=80",
};

export function getNotificationTag(item) {
  if (item?.tag) return item.tag;
  if (item?.type === "warning") return "Exam Alert";
  if (item?.type === "update") return "New Arrival";
  return "Library Hours";
}

export function getNotificationImage(item) {
  if (item?.image) return item.image;
  const tag = getNotificationTag(item);
  return NOTIF_FALLBACK_IMAGES[tag] || NOTIF_FALLBACK_IMAGES.Notice;
}

export function getNotificationBadgeVariant(item) {
  const tag = getNotificationTag(item);
  if (tag === "Digital Access") return "digital";
  if (tag === "New Arrival") return "update";
  if (tag === "Exam Alert" || tag === "Notice") return "warning";
  if (tag === "Academic Notice") return "academic";
  if (tag === "Campus Update") return "campus";
  return "info";
}

function formatModalDate(iso) {
  return formatDisplayDate(iso);
}

function bindModalClose(mount, onClose) {
  const close = () => {
    document.removeEventListener("keydown", onKey);
    mount.innerHTML = "";
    onClose?.();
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

export function openStudentGateModal(requestedUrl, navigate, { onClose } = {}) {
  const mount = document.getElementById("modal-mount");
  if (!mount) return;

  const safeNext =
    requestedUrl && String(requestedUrl).startsWith("/") && !String(requestedUrl).startsWith("//")
      ? String(requestedUrl)
      : "/books";
  const nextQuery = `?next=${encodeURIComponent(safeNext)}`;

  mount.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-gate-title">
      <div class="modal-dialog gate-modal-dialog">
        <div class="gate-modal-accent-bar" aria-hidden="true"></div>
        <div class="modal-header" style="margin-bottom: 12px;">
          <div class="gate-modal-badge-row">
            <span class="gate-modal-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </span>
            <div>
              <span class="section-kicker" style="margin-bottom: 2px;">KIU Campus Portal Access</span>
              <h2 id="modal-gate-title" style="font-size: 1.28rem;">KIU Student Access Required</h2>
            </div>
          </div>
          <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close">×</button>
        </div>

        <p class="gate-modal-desc">
          Please sign in with your KIU student account or create an account to browse the full catalog, check shelf availability, and bookmark books.
        </p>

        <div class="gate-modal-actions">
          <button type="button" class="btn btn-auth-primary gate-modal-btn" id="gate-login-btn">
            <span>Student Login</span>
            <span class="arrow-shift">→</span>
          </button>
          <button type="button" class="btn btn-outline gate-modal-btn" id="gate-signup-btn">
            Create Student Account
          </button>
        </div>

        <div class="gate-modal-staff-row">
          <a href="/admin-login" class="gate-modal-staff-link" id="gate-admin-link">Staff / Admin? Sign in here</a>
        </div>
      </div>
    </div>
  `;

  const close = bindModalClose(mount, onClose);
  mount.querySelector("#gate-login-btn")?.addEventListener("click", () => {
    close();
    navigate(`/login${nextQuery}`);
  });
  mount.querySelector("#gate-signup-btn")?.addEventListener("click", () => {
    close();
    navigate(`/signup${nextQuery}`);
  });
  mount.querySelector("#gate-admin-link")?.addEventListener("click", (e) => {
    e.preventDefault();
    close();
    navigate("/admin-login");
  });
}

export function openBookModal(book, navigate, { onClose, onBookmarkChange, onBorrowSuccess } = {}) {
  const mount = document.getElementById("modal-mount");
  if (!mount || !book) return;

  if (!store.user) {
    openStudentGateModal(`/books?q=${encodeURIComponent(book.title || "")}`, navigate, { onClose });
    return;
  }

  const physical = isPhysicalBook(book);
  const dlFormat = getDownloadFormat(book);
  const isAvailable = String(book.status || "").trim() === "Available";
  const badgeClass = isAvailable ? "status-available" : "status-borrowed";
  const statusDisplayHtml = physical
    ? `<span class="status-badge ${badgeClass}">${isAvailable ? "Available (In Library)" : "Borrowed"}</span>`
    : `<span class="status-badge status-download-${dlFormat === "PDF" ? "pdf" : "docx"}">Download · ${dlFormat}</span>`;
  const downloadBtnHtml =
    !physical && dlFormat
      ? `
        <a
          href="${getResourceDownloadUrl(book.id)}"
          download
          class="btn btn-download-${dlFormat === "PDF" ? "pdf" : "docx"}"
          id="modal-download-btn"
        >
          <span>Download ${dlFormat} ↓</span>
        </a>
      `
      : "";
  const isStudentUser = store.user?.role === "student";
  const isPendingBorrow = physical && isStudentUser && store.hasPendingBorrow(book.id);
  const borrowOnlineBtnHtml =
    physical && isStudentUser
      ? isPendingBorrow
        ? `<span class="borrow-pending-pill">⏳ Pending Confirmation</span>`
        : isAvailable
        ? `<button type="button" class="btn btn-borrow-online" id="modal-borrow-online-btn">Borrow Online</button>`
        : `<span class="borrow-unavailable-pill">Currently Borrowed</span>`
      : "";
  let isSaved = store.hasBookmark(book.id);

  mount.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-book-title">
      <div class="modal-dialog">
        <div class="modal-header">
          <div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              <span class="category-tag">${escapeHtml(book.category)}</span>
              <span class="category-tag" style="background:var(--kiu-gold-tint); color:var(--kiu-gold);">${escapeHtml(book.resourceType || "Book")}</span>
            </div>
            <h2 id="modal-book-title" style="margin-top: 10px; font-size: 1.3rem;">${escapeHtml(book.title)}</h2>
          </div>
          <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close">×</button>
        </div>

        <div class="detail-list">
          <div class="detail-label">Resource ID</div>
          <div>${escapeHtml(book.id)}</div>

          <div class="detail-label">Author(s)</div>
          <div>${escapeHtml(book.author)}</div>

          ${
            physical
              ? `<div class="detail-label">ISBN</div>
          <div><code>${escapeHtml(book.isbn || "—")}</code></div>`
              : ""
          }

          <div class="detail-label">Type</div>
          <div>${escapeHtml(book.resourceType || "Book")}</div>

          <div class="detail-label">Category</div>
          <div>${escapeHtml(book.category)}</div>

          <div class="detail-label">${physical ? "Library Status" : "Format & Access"}</div>
          <div>${statusDisplayHtml}</div>

          <div class="detail-label">Added Date</div>
          <div>${escapeHtml(book.addedAt)}</div>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap;">
          <button type="button" class="btn bookmark-action-btn ${isSaved ? "is-saved" : ""}" id="modal-bookmark-btn">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="${isSaved ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
            <span>${isSaved ? "Saved ✓" : "Save / Bookmark"}</span>
          </button>
          <div style="display: flex; gap: 10px; flex-wrap: wrap; margin-left: auto; align-items:center;">
            ${downloadBtnHtml}
            ${borrowOnlineBtnHtml}
            <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Close</button>
            <button type="button" class="btn btn-primary" id="modal-catalog-btn">Open in Catalog</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const close = bindModalClose(mount, onClose);
  const bmBtn = mount.querySelector("#modal-bookmark-btn");
  bmBtn?.addEventListener("click", async () => {
    bmBtn.disabled = true;
    try {
      const res = await store.toggleBookmark(book.id);
      isSaved = res.saved;
      bmBtn.classList.toggle("is-saved", isSaved);
      const svg = bmBtn.querySelector("svg");
      const span = bmBtn.querySelector("span");
      if (svg) svg.setAttribute("fill", isSaved ? "currentColor" : "none");
      if (span) span.textContent = isSaved ? "Saved ✓" : "Save / Bookmark";
      showToast(isSaved ? `Saved "${book.title}" to your bookmarks.` : `Removed "${book.title}" from bookmarks.`);
      onBookmarkChange?.(isSaved);
    } catch (err) {
      showToast(err.message || "Could not update bookmark.");
    } finally {
      bmBtn.disabled = false;
    }
  });

  mount.querySelector("#modal-borrow-online-btn")?.addEventListener("click", () => {
    close();
    openOnlineBorrowModal(book, navigate, { onSuccess: onBorrowSuccess });
  });

  mount.querySelector("#modal-catalog-btn")?.addEventListener("click", () => {
    close();
    navigate(`/books?q=${encodeURIComponent(book.title)}`);
  });
}

export function openOnlineBorrowModal(book, navigate, { onSuccess, onClose } = {}) {
  const mount = document.getElementById("modal-mount");
  if (!mount) return;

  if (!store.user) {
    openStudentGateModal(`/books?q=${encodeURIComponent(book?.title || "")}`, navigate, { onClose });
    return;
  }
  if (store.user.role === "student" && String(store.user.suspension_status || "Active").trim() === "Suspended") {
    showToast("Your student portal is suspended. Please complete reactivation in your portal.");
    navigate?.("/student-profile");
    return;
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const studentName = store.user.fullName || "KIU Student";
  const studentIdCode = store.user.studentId || "2025-KIU-BS0000";

  mount.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-borrow-title">
      <div class="modal-dialog request-modal-dialog">
        <div class="request-modal-gold-bar" aria-hidden="true"></div>
        <div class="modal-header" style="margin-bottom: 12px;">
          <div>
            <span class="section-kicker" style="margin-bottom: 4px;">Online Circulation Request</span>
            <h2 id="modal-borrow-title" style="font-size: 1.28rem;">Borrow Book Online</h2>
          </div>
          <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close">×</button>
        </div>

        <div class="online-borrow-book-summary">
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
            <span class="category-tag">${escapeHtml(book.category)}</span>
            <span class="category-tag" style="background:var(--kiu-gold-tint); color:var(--kiu-gold);">${escapeHtml(book.id)}</span>
          </div>
          <div style="font-weight:700; font-size:1rem; color:var(--text-main);">${escapeHtml(book.title)}</div>
          <div style="font-size:0.86rem; color:var(--text-muted); margin-top:2px;">Author: ${escapeHtml(book.author)}</div>
        </div>

        <div id="borrow-modal-error" class="alert alert-error auth-compact-alert" hidden></div>

        <form id="online-borrow-form" novalidate>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
            <div class="form-group">
              <label class="form-label" for="ob-student-name">Student Name</label>
              <input id="ob-student-name" type="text" class="form-input" value="${escapeHtml(studentName)}" readonly />
            </div>
            <div class="form-group">
              <label class="form-label" for="ob-student-id">Student ID</label>
              <input id="ob-student-id" type="text" class="form-input" value="${escapeHtml(studentIdCode)}" readonly />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="ob-pickup-date">Preferred Pickup Date</label>
            <input id="ob-pickup-date" name="pickupDate" type="date" class="form-input" value="${todayIso}" min="${todayIso}" required />
          </div>

          <div class="form-group">
            <label class="form-label" for="ob-requested-days">Loan Duration (Days)</label>
            <div class="ob-duration-chips" id="ob-duration-chips">
              <button type="button" class="ob-dur-chip" data-duration-chip="3">3 days</button>
              <button type="button" class="ob-dur-chip" data-duration-chip="5">5 days</button>
              <button type="button" class="ob-dur-chip is-active" data-duration-chip="7">7 days (Default)</button>
              <button type="button" class="ob-dur-chip" data-duration-chip="10">10 days</button>
              <button type="button" class="ob-dur-chip" data-duration-chip="14">14 days</button>
            </div>
            <div class="ob-days-input-row">
              <input id="ob-requested-days" name="requestedDays" type="number" class="form-input" min="1" max="30" value="7" required style="max-width:120px;" />
              <span class="ob-fee-pill" id="ob-fee-pill">Standard Loan · No extra fee</span>
            </div>
          </div>

          <div class="online-borrow-notice" id="ob-policy-box">
            <div>Overdue fine of <strong>Rs. 50/day</strong> applies immediately after your selected <strong id="ob-days-echo">7</strong>-day return period.</div>
            <div id="ob-extended-policy-line" hidden style="margin-top:6px;">
              Extended loans require a valid reason, extra fee payment, and approval by <strong>Circulation Staff or Admin</strong>.
            </div>
          </div>

          <div class="form-group" id="ob-ext-reason-group" hidden>
            <label class="form-label" for="ob-ext-reason">Reason for Extended Loan (&gt; 7 days) *</label>
            <textarea id="ob-ext-reason" name="extendedReason" class="form-input" rows="2" maxlength="300" placeholder="Explain why you need more than 7 days (e.g., thesis chapter, lab project)..."></textarea>
          </div>

          <div class="form-group">
            <label class="form-label" for="ob-pickup-note">Pickup Note <span style="font-weight:500; color:var(--text-muted);">(Optional)</span></label>
            <input id="ob-pickup-note" name="pickupNote" type="text" class="form-input" placeholder="e.g., Afternoon pickup at KIU Central Library Desk" maxlength="180" />
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:18px; flex-wrap:wrap;">
            <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
            <button type="submit" class="btn btn-auth-primary" id="ob-submit-btn">Submit Online Borrow Request</button>
          </div>
        </form>
      </div>
    </div>
  `;

  const close = bindModalClose(mount, onClose);
  const form = mount.querySelector("#online-borrow-form");
  const errEl = mount.querySelector("#borrow-modal-error");
  const submitBtn = mount.querySelector("#ob-submit-btn");
  const daysInput = mount.querySelector("#ob-requested-days");
  const daysEcho = mount.querySelector("#ob-days-echo");
  const feePill = mount.querySelector("#ob-fee-pill");
  const extPolicyLine = mount.querySelector("#ob-extended-policy-line");
  const extReasonGroup = mount.querySelector("#ob-ext-reason-group");
  const extReasonInput = mount.querySelector("#ob-ext-reason");
  const chipBtns = Array.from(mount.querySelectorAll("[data-duration-chip]"));

  const syncDurationUI = (rawVal) => {
    let days = Number.parseInt(String(rawVal || "7"), 10);
    if (!Number.isFinite(days)) days = 7;
    days = Math.max(1, Math.min(30, days));
    if (daysEcho) daysEcho.textContent = String(days);
    const isExtended = days > 7;
    const extraFee = isExtended ? Math.max(10, (days - 7) * 10) : 0;
    if (feePill) {
      feePill.textContent = isExtended
        ? `Extended Loan · Extra Fee: Rs. ${extraFee.toLocaleString("en-US")} (Rs. 10/extra day)`
        : "Standard Loan · No extra fee";
      feePill.classList.toggle("is-extended", isExtended);
    }
    if (extPolicyLine) extPolicyLine.hidden = !isExtended;
    if (extReasonGroup) extReasonGroup.hidden = !isExtended;
    if (extReasonInput) extReasonInput.required = isExtended;
    chipBtns.forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.getAttribute("data-duration-chip")) === days);
    });
  };

  chipBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const d = Number(btn.getAttribute("data-duration-chip") || 7);
      if (daysInput) daysInput.value = String(d);
      syncDurationUI(d);
    });
  });

  daysInput?.addEventListener("input", () => {
    syncDurationUI(daysInput.value);
  });

  syncDurationUI(7);

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    errEl.hidden = true;
    const pickupDate = form.pickupDate.value.trim() || todayIso;
    const pickupNote = form.pickupNote.value.trim();
    const requestedDays = Math.max(1, Math.min(30, Number.parseInt(String(daysInput?.value || "7"), 10) || 7));
    const extendedReason = String(extReasonInput?.value || "").trim();

    if (requestedDays > 7 && !extendedReason) {
      errEl.textContent = "Please provide a valid reason for an extended loan exceeding 7 days.";
      errEl.hidden = false;
      extReasonInput?.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting Request...";
    try {
      const res = await store.requestOnlineBorrowing({
        bookId: book.id,
        pickupDate,
        pickupNote,
        requestedDays,
        extendedReason,
      });
      close();
      showToast(`Online borrow request sent for "${book.title}". Track status in your Student Portal!`);
      onSuccess?.(res);
    } catch (err) {
      errEl.textContent = err.message || "Could not submit online borrow request.";
      errEl.hidden = false;
      submitBtn.disabled = false;
      submitBtn.textContent = "Submit Online Borrow Request";
    }
  });
}

export function openBookRequestModal({ initialTitle = "", onSubmitted } = {}) {
  const mount = document.getElementById("modal-mount");
  if (!mount) return;

  mount.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-req-title">
      <div class="modal-dialog request-modal-dialog">
        <div class="request-modal-gold-bar" aria-hidden="true"></div>
        <div class="modal-header" style="margin-bottom: 12px;">
          <div>
            <span class="section-kicker" style="margin-bottom: 4px;">KIU Acquisitions &amp; Catalog Desk</span>
            <h2 id="modal-req-title" style="font-size: 1.32rem;">Request a Book or Resource</h2>
          </div>
          <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close">×</button>
        </div>

        <p class="request-modal-intro">
          Can't find a textbook, reference volume, or academic edition in our collection? Submit a request to KIU Central Library staff.
        </p>

        <div id="req-modal-error" class="alert alert-error auth-compact-alert" hidden></div>

        <form id="book-request-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="req-book-title">Book Title *</label>
            <input
              id="req-book-title"
              name="bookTitle"
              type="text"
              class="form-input"
              value="${escapeHtml(initialTitle)}"
              placeholder="Enter exact book or resource title"
              required
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="req-book-author">Author *</label>
            <input
              id="req-book-author"
              name="author"
              type="text"
              class="form-input"
              placeholder="Enter author name(s)"
              required
            />
          </div>

          <div class="auth-grid-2">
            <div class="form-group">
              <label class="form-label" for="req-book-cat">Category</label>
              <select id="req-book-cat" name="category" class="form-select">
                ${CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="req-book-type">Resource Type</label>
              <select id="req-book-type" name="resourceType" class="form-select">
                ${RESOURCE_TYPES.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("")}
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="req-book-isbn">ISBN or Edition <span style="font-weight:500; color:var(--text-muted);">(Optional)</span></label>
            <input
              id="req-book-isbn"
              name="isbnEdition"
              type="text"
              class="form-input"
              placeholder="e.g., 978-0262046305 or 4th Edition"
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="req-book-notes">Notes / Reason</label>
            <textarea
              id="req-book-notes"
              name="notes"
              rows="3"
              class="form-input request-notes-area"
              placeholder="e.g., Needed for BS AI coursework, semester project, or thesis research..."
            ></textarea>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
            <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
            <button type="submit" class="btn btn-auth-primary" id="req-submit-btn">
              <span>Submit Request</span>
              <span class="arrow-shift">→</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  `;

  const close = bindModalClose(mount);
  const form = mount.querySelector("#book-request-form");
  const titleInput = mount.querySelector("#req-book-title");
  const authorInput = mount.querySelector("#req-book-author");
  const errBox = mount.querySelector("#req-modal-error");
  const submitBtn = mount.querySelector("#req-submit-btn");

  if (initialTitle) {
    authorInput?.focus();
  } else {
    titleInput?.focus();
  }

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (errBox) errBox.hidden = true;

    const fd = new FormData(form);
    const bookTitle = String(fd.get("bookTitle") || "").trim();
    const author = String(fd.get("author") || "").trim();
    const category = String(fd.get("category") || "").trim();
    const resourceType = String(fd.get("resourceType") || "Book").trim();
    const isbnEdition = String(fd.get("isbnEdition") || "").trim();
    const notes = String(fd.get("notes") || "").trim();

    if (!bookTitle || !author) {
      if (errBox) {
        errBox.textContent = "Please provide both the Book Title and Author.";
        errBox.hidden = false;
      }
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span>Submitting...</span>`;
    try {
      const res = await store.createBookRequest({ bookTitle, author, category, resourceType, isbnEdition, notes });
      close();
      showToast("Book request submitted! Library staff will review your request.");
      onSubmitted?.(res.request);
    } catch (err) {
      if (errBox) {
        errBox.textContent = err.message || "Could not submit book request.";
        errBox.hidden = false;
      }
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span>Submit Request</span><span class="arrow-shift">→</span>`;
    }
  });
}

export function openEventModal(eventItem, { onClose } = {}) {
  const mount = document.getElementById("modal-mount");
  if (!mount || !eventItem) return;

  mount.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-event-title">
      <div class="modal-dialog">
        <div class="modal-header">
          <div>
            <span class="category-tag" style="background:var(--kiu-gold-tint); color:var(--kiu-gold);">KIU Library Event</span>
            <h2 id="modal-event-title" style="margin-top: 10px; font-size: 1.3rem;">${escapeHtml(eventItem.title)}</h2>
          </div>
          <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close">×</button>
        </div>

        <div class="detail-list">
          <div class="detail-label">Date</div>
          <div>${escapeHtml(eventItem.dateFull)}</div>

          <div class="detail-label">Time</div>
          <div>${escapeHtml(eventItem.time)}</div>

          <div class="detail-label">Venue</div>
          <div>${escapeHtml(eventItem.location)}</div>

          <div class="detail-label">Organizer</div>
          <div>${escapeHtml(eventItem.organizer)}</div>
        </div>

        <p style="font-size:0.92rem; color:var(--text-muted); margin-top:0; margin-bottom:20px;">
          ${escapeHtml(eventItem.description)}
        </p>

        <div style="display: flex; justify-content: flex-end;">
          <button type="button" class="btn btn-primary" id="modal-dismiss-btn">Done</button>
        </div>
      </div>
    </div>
  `;

  bindModalClose(mount, onClose);
}

export function openAllNotificationsModal(notifications = [], { onClose } = {}) {
  const mount = document.getElementById("modal-mount");
  if (!mount) return;

  const filterTags = [
    "All",
    "New Arrival",
    "Library Hours",
    "Digital Access",
    "Academic Notice",
    "Exam Alert",
    "Campus Update",
  ];
  let activeFilter = "All";

  mount.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-notifs-title">
      <div class="modal-dialog modal-dialog--wide">
        <div class="modal-header" style="margin-bottom: 12px;">
          <div>
            <span class="section-kicker" style="margin-bottom:4px;">KIU Library Desk</span>
            <h2 id="modal-notifs-title" style="font-size: 1.35rem;">All Announcements & Notifications</h2>
          </div>
          <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close">×</button>
        </div>

        <div class="notif-modal-filter-row" id="notif-modal-filters" role="tablist" aria-label="Filter notifications by category">
          ${filterTags
            .map(
              (tag) =>
                `<button type="button" class="notif-filter-pill ${tag === "All" ? "active" : ""}" data-notif-filter="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`
            )
            .join("")}
        </div>

        <div class="notif-modal-count" id="notif-modal-count"></div>
        <div class="notif-modal-list" id="notif-modal-list"></div>

        <div class="notif-modal-footer">
          <button type="button" class="btn btn-primary" id="modal-dismiss-btn">Close</button>
        </div>
      </div>
    </div>
  `;

  bindModalClose(mount, onClose);

  const listEl = mount.querySelector("#notif-modal-list");
  const countEl = mount.querySelector("#notif-modal-count");
  const filterBtns = Array.from(mount.querySelectorAll("[data-notif-filter]"));

  function renderList() {
    const filtered =
      activeFilter === "All"
        ? notifications
        : notifications.filter((item) => getNotificationTag(item) === activeFilter);

    if (countEl) {
      countEl.textContent = `Showing ${filtered.length} ${filtered.length === 1 ? "announcement" : "announcements"}`;
    }

    if (!listEl) return;
    if (!filtered.length) {
      listEl.innerHTML = `
        <div class="notif-modal-empty">
          No announcements found under "${escapeHtml(activeFilter)}".
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered
      .map((item) => {
        const tagLabel = getNotificationTag(item);
        const variant = getNotificationBadgeVariant(item);
        const imgUrl = getNotificationImage(item);
        return `
          <article class="notif-modal-item ${escapeHtml(variant)}">
            <div class="notif-modal-thumb">
              <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.title)}" onerror="this.style.display='none'" />
            </div>
            <div class="notif-modal-item-body">
              <div class="notification-head">
                <span class="notif-type-badge ${escapeHtml(variant)}">${escapeHtml(tagLabel)}</span>
                <span class="notif-date">${escapeHtml(formatModalDate(item.createdAt))}</span>
              </div>
              <h3 class="notif-title" style="margin-top:6px;">${escapeHtml(item.title)}</h3>
              <p class="notif-message" style="margin-top:4px;">${escapeHtml(item.message)}</p>
            </div>
          </article>
        `;
      })
      .join("");
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.getAttribute("data-notif-filter") || "All";
      filterBtns.forEach((b) => b.classList.toggle("active", b === btn));
      renderList();
    });
  });

  renderList();
}
