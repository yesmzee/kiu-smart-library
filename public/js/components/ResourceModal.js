import { CATEGORIES, RESOURCE_TYPES, store, showToast } from "../store.js";
import { escapeHtml } from "./Navbar.js";
import { formatDisplayDate } from "../../demo-data.js";

export function openAddEditResourceModal({
  existingBook = null,
  kicker = "KIU Catalog Administration",
  onSaved = null,
} = {}) {
  const modalMount = document.getElementById("modal-mount");
  if (!modalMount) return;
  const isEdit = Boolean(existingBook);

  modalMount.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="res-modal-title">
      <div class="modal-dialog br-modal-dialog res-modal-dialog">
        <div class="br-modal-gold-strip" aria-hidden="true"></div>
        <div class="br-modal-navy-head">
          <div>
            <span class="br-modal-kicker">${escapeHtml(kicker)}</span>
            <h2 id="res-modal-title">${isEdit ? `Edit Resource (${escapeHtml(existingBook.id)})` : "Add Book or Digital Resource"}</h2>
          </div>
          <button type="button" class="modal-close modal-close--light" id="modal-close-btn" aria-label="Close">×</button>
        </div>

        <form id="res-modal-form" class="res-modal-body" novalidate>
          ${
            !isEdit
              ? `
              <div class="res-req-panel" id="res-req-panel">
                <div class="res-req-panel-head">
                  <div class="res-req-panel-title">
                    <span>Pending Student Requests</span>
                    <span class="res-req-count-badge" id="res-req-count-badge" hidden>0</span>
                  </div>
                  <span class="res-req-hint" id="res-req-hint">Click a request to pre-fill &amp; fulfill</span>
                </div>
                <div class="res-req-list" id="res-req-list">
                  <div class="res-req-loading">Checking pending student requests...</div>
                </div>
                <div class="res-req-selected-bar" id="res-req-selected-bar" hidden>
                  <span id="res-req-selected-label"></span>
                  <button type="button" class="res-req-clear-btn" id="res-req-clear-btn">Clear selection</button>
                </div>
              </div>
            `
              : ""
          }

          <input type="hidden" name="requestId" id="mb-request-id" value="" />
          <div id="res-modal-err" class="alert alert-error auth-compact-alert" hidden></div>

          <div class="form-group">
            <label class="form-label" for="mb-title">Title *</label>
            <input id="mb-title" name="title" type="text" class="form-input" value="${escapeHtml(existingBook?.title || "")}" placeholder="Enter resource title" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="mb-author">Author(s) *</label>
            <input id="mb-author" name="author" type="text" class="form-input" value="${escapeHtml(existingBook?.author || "")}" placeholder="e.g., Thomas H. Cormen" required />
          </div>
          <div class="auth-grid-2">
            <div class="form-group">
              <label class="form-label" for="mb-cat">Academic Category *</label>
              <select id="mb-cat" name="category" class="form-select">
                ${CATEGORIES.map(
                  (c) => `<option value="${escapeHtml(c)}" ${existingBook?.category === c ? "selected" : ""}>${escapeHtml(c)}</option>`
                ).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="mb-type">Resource Type *</label>
              <select id="mb-type" name="resourceType" class="form-select">
                ${RESOURCE_TYPES.map(
                  (t) => `<option value="${escapeHtml(t)}" ${existingBook?.resourceType === t ? "selected" : ""}>${escapeHtml(t)}</option>`
                ).join("")}
              </select>
            </div>
          </div>
          <div class="auth-grid-2">
            <div class="form-group" id="mb-isbn-group" ${(existingBook?.resourceType || "Book") !== "Book" ? "hidden" : ""}>
              <label class="form-label" for="mb-isbn">ISBN</label>
              <input id="mb-isbn" name="isbn" type="text" class="form-input" value="${escapeHtml((existingBook?.resourceType || "Book") === "Book" ? existingBook?.isbn || "" : "")}" placeholder="Auto-generated if left blank" />
            </div>
            <div class="form-group">
              <label class="form-label" for="mb-status">Availability Status</label>
              <select id="mb-status" name="status" class="form-select">
                <option value="Available" ${(existingBook?.status || "Available") === "Available" ? "selected" : ""}>Available</option>
                <option value="Borrowed" ${existingBook?.status === "Borrowed" ? "selected" : ""}>Borrowed</option>
              </select>
            </div>
          </div>

          <div class="res-modal-actions">
            <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
            <button type="submit" class="btn btn-primary" id="mb-save-btn">${isEdit ? "Save Changes" : "+ Add to Catalog"}</button>
          </div>
        </form>
      </div>
    </div>
  `;

  const close = () => {
    document.removeEventListener("keydown", onKey);
    modalMount.innerHTML = "";
  };
  const onKey = (e) => {
    if (e.key === "Escape") close();
  };
  document.addEventListener("keydown", onKey);
  modalMount.querySelector("#modal-close-btn")?.addEventListener("click", close);
  modalMount.querySelector("#modal-dismiss-btn")?.addEventListener("click", close);
  modalMount.querySelector("#modal-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") close();
  });

  const form = modalMount.querySelector("#res-modal-form");
  const errEl = modalMount.querySelector("#res-modal-err");
  const saveBtn = modalMount.querySelector("#mb-save-btn");
  const typeSelectEl = modalMount.querySelector("#mb-type");
  const isbnGroupEl = modalMount.querySelector("#mb-isbn-group");
  const isbnInputEl = modalMount.querySelector("#mb-isbn");
  const reqIdInputEl = modalMount.querySelector("#mb-request-id");

  const syncIsbnVisibility = () => {
    const isBook = (typeSelectEl?.value || "Book") === "Book";
    if (isbnGroupEl) isbnGroupEl.hidden = !isBook;
    if (!isBook && isbnInputEl) isbnInputEl.value = "";
  };
  typeSelectEl?.addEventListener("change", syncIsbnVisibility);
  syncIsbnVisibility();

  if (!isEdit) {
    const listEl = modalMount.querySelector("#res-req-list");
    const badgeEl = modalMount.querySelector("#res-req-count-badge");
    const hintEl = modalMount.querySelector("#res-req-hint");
    const selectedBar = modalMount.querySelector("#res-req-selected-bar");
    const selectedLabel = modalMount.querySelector("#res-req-selected-label");
    const clearSelBtn = modalMount.querySelector("#res-req-clear-btn");

    const selectRequest = (req, cardEl) => {
      listEl?.querySelectorAll(".res-req-item").forEach((el) => el.classList.remove("is-selected"));
      if (!req) {
        if (reqIdInputEl) reqIdInputEl.value = "";
        if (selectedBar) selectedBar.hidden = true;
        if (saveBtn) saveBtn.textContent = "+ Add to Catalog";
        return;
      }
      cardEl?.classList.add("is-selected");
      if (reqIdInputEl) reqIdInputEl.value = req.id;
      if (form) {
        form.title.value = req.bookTitle || "";
        form.author.value = req.author || "";
        if (req.category && CATEGORIES.includes(req.category)) {
          form.category.value = req.category;
        }
        const nextType = req.resourceType && RESOURCE_TYPES.includes(req.resourceType) ? req.resourceType : "Book";
        form.resourceType.value = nextType;
        syncIsbnVisibility();
        if (nextType === "Book" && req.isbnEdition && /\d/.test(req.isbnEdition) && isbnInputEl) {
          isbnInputEl.value = req.isbnEdition;
        }
      }
      if (selectedLabel) {
        selectedLabel.textContent = `Fulfilling ${req.id} (${req.studentName || req.studentId || "Student"}) — marks Fulfilled & notifies inbox`;
      }
      if (selectedBar) selectedBar.hidden = false;
      if (saveBtn) saveBtn.textContent = "+ Add & Fulfill Request";
    };

    clearSelBtn?.addEventListener("click", () => selectRequest(null, null));

    store
      .listAdminBookRequests({})
      .then((data) => {
        if (!document.body.contains(modalMount) || !listEl) return;
        const allReqs = data.requests || [];
        const pendingReqs = allReqs.filter((r) => ["Received", "Under Processing", "Pending"].includes(String(r.status || "").trim()));
        if (badgeEl) {
          badgeEl.textContent = `${pendingReqs.length} pending`;
          badgeEl.hidden = pendingReqs.length <= 0;
        }
        if (!pendingReqs.length) {
          if (hintEl) hintEl.hidden = true;
          listEl.innerHTML = `<div class="res-req-empty">No pending student book requests right now.</div>`;
          return;
        }
        if (hintEl) hintEl.hidden = false;
        const reqMap = new Map(pendingReqs.map((r) => [r.id, r]));
        listEl.innerHTML = pendingReqs
          .map((req) => {
            const rType = req.resourceType || "Book";
            const cat = req.category || "";
            const noteText = String(req.notes || "").trim();
            return `
              <button type="button" class="res-req-item" data-pick-req="${escapeHtml(req.id)}">
                <div class="res-req-item-top">
                  <strong class="res-req-item-title">${escapeHtml(req.bookTitle)}</strong>
                  <div class="res-req-item-pills">
                    <span class="res-req-type-pill">${escapeHtml(rType)}</span>
                    ${cat ? `<span class="res-req-cat-pill">${escapeHtml(cat)}</span>` : ""}
                  </div>
                </div>
                <div class="res-req-item-meta">
                  <span>${escapeHtml(req.author)}</span>
                  <span>·</span>
                  <span>${escapeHtml(req.studentName || "KIU Student")}${req.studentId ? ` (${escapeHtml(req.studentId)})` : ""}</span>
                  <span>·</span>
                  <span class="kiu-date-cell">${escapeHtml(formatDisplayDate(req.createdAt))}</span>
                </div>
                ${
                  noteText
                    ? `<div class="res-req-item-note">“${escapeHtml(noteText)}”</div>`
                    : `<div class="res-req-item-note is-muted">No note attached</div>`
                }
              </button>
            `;
          })
          .join("");

        listEl.querySelectorAll("[data-pick-req]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const rid = btn.getAttribute("data-pick-req");
            const picked = reqMap.get(rid);
            if (!picked) return;
            if (reqIdInputEl?.value === rid) {
              selectRequest(null, null);
            } else {
              selectRequest(picked, btn);
            }
          });
        });
      })
      .catch(() => {
        if (!document.body.contains(modalMount) || !listEl) return;
        listEl.innerHTML = `<div class="res-req-empty">Could not load pending student requests.</div>`;
      });
  }

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (errEl) errEl.hidden = true;
    const resourceType = form.resourceType.value;
    const boundRequestId = reqIdInputEl?.value.trim() || "";
    const payload = {
      title: form.title.value.trim(),
      author: form.author.value.trim(),
      category: form.category.value,
      resourceType,
      isbn: resourceType === "Book" ? form.isbn.value.trim() : "",
      status: form.status.value,
    };
    if (!isEdit && boundRequestId) {
      payload.requestId = boundRequestId;
    }
    if (!payload.title || !payload.author) {
      if (errEl) {
        errEl.textContent = "Title and author are required.";
        errEl.hidden = false;
      }
      return;
    }
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";
    try {
      let res;
      if (isEdit) {
        res = await store.updateBookAdmin(existingBook.id, payload);
        showToast(`Updated "${payload.title}" in catalog.`);
      } else {
        res = await store.createBookAdmin(payload);
        if (res?.fulfilledRequest) {
          showToast(`Added "${payload.title}", marked ${res.fulfilledRequest.id} Fulfilled & notified student.`);
        } else {
          showToast(`Added "${payload.title}" to KIU Library catalog.`);
        }
      }
      close();
      await onSaved?.(res);
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message || "Could not save catalog resource.";
        errEl.hidden = false;
      }
      saveBtn.disabled = false;
      saveBtn.textContent = isEdit
        ? "Save Changes"
        : boundRequestId
        ? "+ Add & Fulfill Request"
        : "+ Add to Catalog";
    }
  });
}
