import { CATEGORIES, RESOURCE_TYPES, store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";
import { openBookModal, openBookRequestModal, openOnlineBorrowModal, openStudentGateModal } from "../components/BookModal.js";
import {
  getDownloadFormat,
  getResourceDownloadUrl,
  isPhysicalBook,
  renderResourceVectorCover,
} from "../utils/covers.js";

const PAGE_SIZE = 24;

const CATEGORY_CLASS_MAP = {
  "Computer Science": "cat-cs",
  Engineering: "cat-eng",
  Science: "cat-sci",
  Literature: "cat-lit",
  Mathematics: "cat-math",
  "Social Sciences": "cat-soc",
};

const RESOURCE_TYPE_META = {
  Book: {
    cls: "type-book",
    icon: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  },
  Notes: {
    cls: "type-notes",
    icon: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
  },
  Papers: {
    cls: "type-papers",
    icon: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z"/></svg>`,
  },
  Research: {
    cls: "type-research",
    icon: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 3h6v4l3 7v4a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-4l3-7V3z"/><line x1="6" y1="15" x2="18" y2="15"/></svg>`,
  },
  "E-Book": {
    cls: "type-ebook",
    icon: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`,
  },
};

function buildPageList(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);

  const out = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      out.push("...");
    }
    out.push(sorted[i]);
  }
  return out;
}

export async function renderBooksPage(mount, queryParams, navigate = null) {
  const goTo =
    navigate ||
    ((url) => {
      window.history.pushState({}, "", url);
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

  if (!store.user || (store.user.role === "student" && !store.isVerifiedStudent())) {
    const isPendingStudent = Boolean(store.user && store.user.role === "student");
    const requestedUrl = `${window.location.pathname}${window.location.search}`;
    const nextQuery = `?next=${encodeURIComponent(requestedUrl || "/books")}`;
    mount.innerHTML = `
      <section class="page-banner catalog-hero-banner">
        <img
          src="https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1800&q=85"
          alt=""
          class="catalog-hero-bg"
          aria-hidden="true"
          onerror="this.style.display='none'"
        />
        <div class="catalog-hero-overlay" aria-hidden="true"></div>
        <div class="container catalog-hero-content">
          <span class="section-kicker catalog-hero-kicker">Academic Collection</span>
          <h1 class="catalog-hero-title">Books & Resources Catalog</h1>
          <p class="page-banner-sub catalog-hero-sub">
            Search across textbooks, faculty lecture notes, past papers, research archives, and digital e-books.
          </p>
        </div>
      </section>

      <section class="band-white catalog-main-section">
        <div class="container">
          <div class="card books-gate-card" id="books-gate-card">
            <div class="books-gate-icon" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </div>
            <span class="section-kicker">${isPendingStudent ? "Account Verification Required" : "KIU Campus Portal Access"}</span>
            <h2>${isPendingStudent ? "Account Pending Library Verification" : "KIU Student Access Required"}</h2>
            <p class="books-gate-text">
              ${
                isPendingStudent
                  ? `Your registration (${escapeHtml(store.user.studentId || store.user.email)}) is currently awaiting verification by KIU Library Administration. Full catalog access unlocks immediately upon approval.`
                  : "Please sign in with your KIU student account or create an account to browse the full catalog, check shelf availability, and bookmark books."
              }
            </p>
            <div class="books-gate-actions">
              <a href="/login${nextQuery}" class="btn btn-auth-primary" id="books-gate-login">${isPendingStudent ? "Back to Student Login →" : "Student Login →"}</a>
              <a href="/signup${nextQuery}" class="btn btn-outline" id="books-gate-signup">Create Student Account</a>
            </div>
            <p class="books-gate-staff-line">
              <a href="/admin-login" id="books-gate-admin">Staff / Admin? Sign in here</a>
            </p>
          </div>
        </div>
      </section>
    `;

    mount.querySelector("#books-gate-login")?.addEventListener("click", (e) => {
      e.preventDefault();
      goTo(`/login${nextQuery}`);
    });
    mount.querySelector("#books-gate-signup")?.addEventListener("click", (e) => {
      e.preventDefault();
      goTo(`/signup${nextQuery}`);
    });
    mount.querySelector("#books-gate-admin")?.addEventListener("click", (e) => {
      e.preventDefault();
      goTo("/admin-login");
    });

    openStudentGateModal(requestedUrl, goTo);
    return;
  }

  if (store.user.role === "student" && String(store.user.suspension_status || "Active").trim() === "Suspended") {
    mount.innerHTML = `
      <section class="band-white">
        <div class="container" style="padding:48px 20px; max-width:680px; margin:0 auto; text-align:center;">
          <div class="card susp-portal-card" style="padding:28px;">
            <span class="status-badge status-overdue">Portal Suspended</span>
            <h2 style="margin:12px 0 8px;">Student Catalog &amp; Borrowing Suspended</h2>
            <p style="color:var(--text-muted); margin:0 0 18px;">${escapeHtml(store.user.suspension_reason || "Your student portal is currently suspended.")}</p>
            <a href="/student-profile" class="btn btn-primary" id="books-suspended-portal-btn">Open Suspension Resolution →</a>
          </div>
        </div>
      </section>
    `;
    mount.querySelector("#books-suspended-portal-btn")?.addEventListener("click", (e) => {
      e.preventDefault();
      goTo("/student-profile");
    });
    return;
  }

  const initialPage = Number.parseInt(queryParams.get("page") || "1", 10);
  const state = {
    q: (queryParams.get("q") || "").trim(),
    category: (queryParams.get("category") || "").trim(),
    type: (queryParams.get("type") || "").trim(),
    status: (queryParams.get("status") || "").trim(),
    sort: (queryParams.get("sort") || "recent").trim(),
    page: Number.isFinite(initialPage) && initialPage > 0 ? initialPage : 1,
  };

  mount.innerHTML = `
    <section class="page-banner catalog-hero-banner">
      <img
        src="https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1800&q=85"
        alt=""
        class="catalog-hero-bg"
        aria-hidden="true"
        onerror="this.style.display='none'"
      />
      <div class="catalog-hero-overlay" aria-hidden="true"></div>
      <div class="container catalog-hero-content">
        <span class="section-kicker catalog-hero-kicker">Academic Collection</span>
        <h1 class="catalog-hero-title">Books & Resources Catalog</h1>
        <p class="page-banner-sub catalog-hero-sub">
          Search across textbooks, faculty lecture notes, past papers, research archives, and digital e-books.
        </p>
      </div>
    </section>

    <section class="band-white catalog-main-section">
      <div class="container">
        <div class="card catalog-toolbar catalog-toolbar--dark" id="catalog-toolbar">
          <div class="catalog-controls-row">
            <input
              type="search"
              id="cat-search-input"
              class="form-input"
              value="${escapeHtml(state.q)}"
              placeholder="Search by title, author, or ISBN..."
              aria-label="Search by title, author, or ISBN"
            />

            <select id="cat-type-select" class="form-select" aria-label="Filter by resource type">
              <option value="">All Resource Types</option>
              ${RESOURCE_TYPES.map((t) => `<option value="${escapeHtml(t)}" ${t.toLowerCase() === state.type.toLowerCase() ? "selected" : ""}>${escapeHtml(t)}</option>`).join("")}
            </select>

            <select id="cat-status-select" class="form-select" aria-label="Filter by availability or download">
              <option value="">All Statuses</option>
              <option value="available_physical" ${state.status.toLowerCase() === "available_physical" || state.status.toLowerCase() === "available" ? "selected" : ""}>Available (Physical Books)</option>
              <option value="borrowed_physical" ${state.status.toLowerCase() === "borrowed_physical" || state.status.toLowerCase() === "borrowed" ? "selected" : ""}>Borrowed (Physical Books)</option>
              <option value="downloadable" ${state.status.toLowerCase() === "downloadable" ? "selected" : ""}>Downloadable (Digital)</option>
            </select>

            <select id="cat-sort-select" class="form-select" aria-label="Sort results">
              <option value="recent" ${state.sort === "recent" ? "selected" : ""}>Recently Added</option>
              <option value="title_asc" ${state.sort === "title_asc" ? "selected" : ""}>Title A–Z</option>
              <option value="title_desc" ${state.sort === "title_desc" ? "selected" : ""}>Title Z–A</option>
            </select>

            <button type="button" id="cat-clear-btn" class="btn btn-outline catalog-clear-btn">Clear Filters</button>
          </div>

          <div class="category-tabs" id="cat-tabs" role="tablist" aria-label="Filter by Category">
            <button type="button" class="cat-tab ${!state.category ? "active" : ""}" data-cat-tab="">All Categories</button>
            ${CATEGORIES.map(
              (c) => `<button type="button" class="cat-tab ${c.toLowerCase() === state.category.toLowerCase() ? "active" : ""}" data-cat-tab="${escapeHtml(c)}">${escapeHtml(c)}</button>`
            ).join("")}
          </div>
        </div>

        <div class="catalog-meta-bar">
          <div id="catalog-count" style="font-size:0.9rem; font-weight:600; color:var(--text-muted);">Loading catalog...</div>
          <div class="catalog-meta-right">
            <div class="filter-chips" id="catalog-chips"></div>
            <button type="button" class="btn btn-gold-outline btn-sm catalog-request-pill" id="open-request-book-btn">
              <span>+ Request a Book</span>
            </button>
            <div class="view-mode-toggle" role="group" aria-label="Catalog layout view">
              <button type="button" class="view-mode-btn active" id="view-grid-btn" title="Grid View" aria-label="Grid View" aria-pressed="true">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
                <span>Grid</span>
              </button>
              <button type="button" class="view-mode-btn" id="view-list-btn" title="Shelf List View" aria-label="List View" aria-pressed="false">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
                <span>List</span>
              </button>
            </div>
          </div>
        </div>

        <div id="catalog-results" class="books-grid catalog-results--grid"></div>
        <nav id="catalog-pagination" class="catalog-pagination" aria-label="Catalog pagination"></nav>
      </div>
    </section>
  `;

  const toolbarEl = mount.querySelector("#catalog-toolbar");
  const searchInput = mount.querySelector("#cat-search-input");
  const typeSelect = mount.querySelector("#cat-type-select");
  const statusSelect = mount.querySelector("#cat-status-select");
  const sortSelect = mount.querySelector("#cat-sort-select");
  const clearBtn = mount.querySelector("#cat-clear-btn");
  const tabsWrap = mount.querySelector("#cat-tabs");
  const countEl = mount.querySelector("#catalog-count");
  const chipsEl = mount.querySelector("#catalog-chips");
  const resultsEl = mount.querySelector("#catalog-results");
  const paginationEl = mount.querySelector("#catalog-pagination");
  const gridBtn = mount.querySelector("#view-grid-btn");
  const listBtn = mount.querySelector("#view-list-btn");

  let viewMode = localStorage.getItem("kiu_catalog_view") === "list" ? "list" : "grid";

  function applyViewMode(mode) {
    viewMode = mode === "list" ? "list" : "grid";
    localStorage.setItem("kiu_catalog_view", viewMode);
    if (resultsEl) {
      resultsEl.classList.toggle("catalog-results--list", viewMode === "list");
      resultsEl.classList.toggle("books-grid", viewMode === "grid");
      resultsEl.classList.toggle("catalog-results--grid", viewMode === "grid");
    }
    if (gridBtn) {
      gridBtn.classList.toggle("active", viewMode === "grid");
      gridBtn.setAttribute("aria-pressed", viewMode === "grid" ? "true" : "false");
    }
    if (listBtn) {
      listBtn.classList.toggle("active", viewMode === "list");
      listBtn.setAttribute("aria-pressed", viewMode === "list" ? "true" : "false");
    }
  }

  gridBtn?.addEventListener("click", () => applyViewMode("grid"));
  listBtn?.addEventListener("click", () => applyViewMode("list"));
  applyViewMode(viewMode);

  mount.querySelector("#open-request-book-btn")?.addEventListener("click", () => {
    openBookRequestModal({ initialTitle: state.q.trim() });
  });

  let requestSeq = 0;

  function syncUrl() {
    const params = new URLSearchParams();
    if (state.q.trim()) params.set("q", state.q.trim());
    if (state.category.trim()) params.set("category", state.category.trim());
    if (state.type.trim()) params.set("type", state.type.trim());
    if (state.status.trim()) params.set("status", state.status.trim());
    if (state.sort && state.sort !== "recent") params.set("sort", state.sort);
    if (state.page > 1) params.set("page", String(state.page));
    const qs = params.toString();
    window.history.replaceState({}, "", `/books${qs ? `?${qs}` : ""}`);
  }

  function renderChips() {
    const chips = [];
    if (state.q.trim()) chips.push(`<span class="filter-chip">Search: "${escapeHtml(state.q.trim())}"</span>`);
    if (state.category.trim()) chips.push(`<span class="filter-chip">Category: ${escapeHtml(state.category.trim())}</span>`);
    if (state.type.trim()) chips.push(`<span class="filter-chip">Type: ${escapeHtml(state.type.trim())}</span>`);
    if (state.status.trim()) {
      const sMap = {
        available_physical: "Available (Physical Books)",
        borrowed_physical: "Borrowed (Physical Books)",
        downloadable: "Downloadable (Digital)",
      };
      const label = sMap[state.status.trim().toLowerCase()] || state.status.trim();
      chips.push(`<span class="filter-chip">Status: ${escapeHtml(label)}</span>`);
    }
    chipsEl.innerHTML = chips.join("");

    const hasAny = chips.length > 0 || state.sort !== "recent";
    clearBtn.style.visibility = hasAny ? "visible" : "hidden";
  }

  function renderPagination(currentPage, totalPages) {
    if (!paginationEl) return;
    if (totalPages <= 1) {
      paginationEl.innerHTML = "";
      return;
    }

    const items = buildPageList(currentPage, totalPages);
    const pagesHtml = items
      .map((item) => {
        if (item === "...") {
          return `<span class="page-ellipsis" aria-hidden="true">…</span>`;
        }
        return `<button type="button" class="page-btn ${item === currentPage ? "active" : ""}" data-page="${item}" aria-label="Page ${item}" ${
          item === currentPage ? 'aria-current="page"' : ""
        }>${item}</button>`;
      })
      .join("");

    paginationEl.innerHTML = `
      <button type="button" class="page-btn page-btn--nav" data-page="${currentPage - 1}" ${currentPage <= 1 ? "disabled" : ""}>
        ← Previous
      </button>
      <div class="page-numbers">${pagesHtml}</div>
      <button type="button" class="page-btn page-btn--nav" data-page="${currentPage + 1}" ${currentPage >= totalPages ? "disabled" : ""}>
        Next →
      </button>
    `;

    paginationEl.querySelectorAll("[data-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        const nextPage = Number(btn.getAttribute("data-page"));
        if (!Number.isFinite(nextPage) || nextPage === state.page) return;
        state.page = Math.max(1, Math.min(totalPages, nextPage));
        refreshResults({ scrollTop: true });
      });
    });
  }

  async function refreshResults({ scrollTop = false } = {}) {
    const seq = ++requestSeq;
    syncUrl();
    renderChips();

    let data;
    try {
      data = await store.listBooksPaginated({
        q: state.q.trim(),
        category: state.category.trim(),
        type: state.type.trim(),
        status: state.status.trim(),
        sort: state.sort,
        page: state.page,
        limit: PAGE_SIZE,
      });
    } catch (err) {
      if (seq !== requestSeq || !document.body.contains(mount)) return;
      countEl.textContent = "Unable to load catalog";
      resultsEl.innerHTML = `
        <div class="card scaffold-card" style="grid-column: 1 / -1; text-align:center;">
          <h3 style="margin-bottom:8px;">Could not load resources</h3>
          <p style="color:var(--text-muted); margin-top:0;">${escapeHtml(err.message || "Please try again.")}</p>
        </div>
      `;
      paginationEl.innerHTML = "";
      return;
    }

    if (seq !== requestSeq || !document.body.contains(mount)) return;

    const { books, total, page, totalPages } = data;
    state.page = page;
    syncUrl();

    if (total === 0) {
      countEl.textContent = "Showing 0 resources";
    } else {
      const startIdx = (page - 1) * PAGE_SIZE + 1;
      const endIdx = Math.min(total, startIdx + books.length - 1);
      countEl.textContent = `Showing ${startIdx}–${endIdx} of ${total.toLocaleString("en-US")} ${total === 1 ? "resource" : "resources"}`;
    }

    if (!books.length) {
      const hasSearchTerm = Boolean(state.q.trim());
      resultsEl.innerHTML = `
        <div class="card scaffold-card catalog-empty-panel" style="grid-column: 1 / -1; text-align:center;">
          <div class="catalog-empty-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          </div>
          <h3 style="margin-bottom:8px;">
            ${
              hasSearchTerm
                ? `We couldn't find "${escapeHtml(state.q.trim())}" in the KIU Smart Library catalog.`
                : "No matching resources found"
            }
          </h3>
          <p style="color:var(--text-muted); margin-top:0; margin-bottom:20px;">
            ${
              hasSearchTerm
                ? "Want this textbook or academic edition added to our library? Submit a direct request to KIU Acquisitions staff."
                : "Try adjusting your search keywords, category tab, resource type, or availability status."
            }
          </p>
          <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
            <button type="button" class="btn btn-auth-primary" id="empty-request-btn">+ Request This Book</button>
            <button type="button" class="btn btn-outline" id="empty-clear-btn">Clear All Filters</button>
          </div>
        </div>
      `;
      resultsEl.querySelector("#empty-request-btn")?.addEventListener("click", () => {
        openBookRequestModal({ initialTitle: state.q.trim() });
      });
      resultsEl.querySelector("#empty-clear-btn")?.addEventListener("click", resetFilters);
      paginationEl.innerHTML = "";
      return;
    }

    resultsEl.innerHTML = books
      .map((book) => {
        const physical = isPhysicalBook(book);
        const dlFormat = getDownloadFormat(book);
        const isAvailable = String(book.status || "").trim() === "Available";
        const rType = book.resourceType || "Book";
        const typeMeta = RESOURCE_TYPE_META[rType] || RESOURCE_TYPE_META.Book;
        const catClass = CATEGORY_CLASS_MAP[book.category] || "cat-cs";
        const isSaved = store.hasBookmark(book.id);

        const cardStateClass = physical
          ? isAvailable
            ? "book-card--available"
            : "book-card--borrowed"
          : dlFormat === "PDF"
          ? "book-card--digital-pdf"
          : "book-card--digital-docx";

        const statusMarkup = physical
          ? `
            <span class="catalog-status-dot ${isAvailable ? "is-available" : "is-borrowed"}">
              <span class="status-dot" aria-hidden="true"></span>
              <span>${isAvailable ? "Available (In Library)" : "Borrowed"}</span>
            </span>
          `
          : `
            <span class="catalog-dl-badge ${dlFormat === "PDF" ? "is-pdf" : "is-docx"}">
              <span>Download · ${dlFormat}</span>
            </span>
          `;

        const cornerFormatLabel = physical ? "Library Book" : `${rType} · ${dlFormat}`;
        const isStudentUser = store.user?.role === "student";
        const isPendingBorrow = physical && isStudentUser && store.hasPendingBorrow(book.id);
        const cardPrimaryActionHtml =
          !physical && dlFormat
            ? `
              <a
                href="${getResourceDownloadUrl(book.id)}"
                download
                class="catalog-dl-btn ${dlFormat === "PDF" ? "is-pdf" : "is-docx"}"
                data-download-link="${escapeHtml(book.id)}"
              >
                <span>Download ${dlFormat} ↓</span>
              </a>
            `
            : physical && isStudentUser
            ? isPendingBorrow
              ? `<span class="catalog-pending-pill" data-borrow-pill="${escapeHtml(book.id)}">⏳ Pending Confirmation</span>`
              : isAvailable
              ? `<button type="button" class="catalog-borrow-btn" data-borrow-online="${escapeHtml(book.id)}">Borrow Online</button>`
              : `<span class="catalog-borrowed-pill" data-borrow-pill="${escapeHtml(book.id)}">Currently Borrowed</span>`
            : "";

        return `
          <article class="card card-interactive book-card catalog-book-card ${cardStateClass} ${catClass} ${typeMeta.cls}" role="button" tabindex="0" data-card-open="${escapeHtml(book.id)}">
            <div class="catalog-cover-wrap">
              ${renderResourceVectorCover(book)}
              <span class="catalog-format-pill ${typeMeta.cls}">
                ${typeMeta.icon}
                <span>${escapeHtml(cornerFormatLabel)}</span>
              </span>
              <button
                type="button"
                class="catalog-bm-fab ${isSaved ? "is-saved" : ""}"
                data-toggle-bm="${escapeHtml(book.id)}"
                aria-label="${isSaved ? "Remove from Saved Bookmarks" : "Save / Bookmark Resource"}"
                title="${isSaved ? "Saved in Bookmarks — click to remove" : "Save to Bookmarks"}"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="${isSaved ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
              </button>
            </div>
            <div class="catalog-card-content">
              <div class="catalog-meta-line">
                <span class="catalog-cat-label">${escapeHtml(book.category)}</span>
                ${statusMarkup}
              </div>
              <h3 class="catalog-card-title">${escapeHtml(book.title)}</h3>
              <p class="catalog-card-author"><strong>Author:</strong> ${escapeHtml(book.author)}</p>
              <div class="catalog-card-action ${cardPrimaryActionHtml ? "has-download" : ""}">
                ${cardPrimaryActionHtml}
                <span class="catalog-explore-cue">
                  <span>Explore Details</span>
                  <span class="arrow-shift">→</span>
                </span>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    const syncCardBookmarkBtn = (bookId, saved) => {
      const btn = resultsEl.querySelector(`[data-toggle-bm="${CSS.escape(bookId)}"]`);
      if (!btn) return;
      btn.classList.toggle("is-saved", saved);
      btn.setAttribute("aria-label", saved ? "Remove from Saved Bookmarks" : "Save / Bookmark Resource");
      btn.setAttribute("title", saved ? "Saved in Bookmarks — click to remove" : "Save to Bookmarks");
      const svg = btn.querySelector("svg");
      if (svg) svg.setAttribute("fill", saved ? "currentColor" : "none");
    };

    const bookMap = new Map(books.map((b) => [b.id, b]));
    resultsEl.querySelectorAll("[data-toggle-bm]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const bookId = btn.getAttribute("data-toggle-bm");
        const book = bookMap.get(bookId);
        if (!bookId) return;
        btn.disabled = true;
        try {
          const res = await store.toggleBookmark(bookId);
          syncCardBookmarkBtn(bookId, res.saved);
          showToast(
            res.saved
              ? `Saved "${book?.title || bookId}" to bookmarks.`
              : `Removed "${book?.title || bookId}" from bookmarks.`
          );
        } catch (err) {
          showToast(err.message || "Could not update bookmark.");
        } finally {
          btn.disabled = false;
        }
      });
    });

    const openCardModal = (bookId) => {
      const book = bookMap.get(bookId);
      if (!book) return;
      openBookModal(
        book,
        (url) => {
          const parsed = new URL(url, window.location.origin);
          state.q = parsed.searchParams.get("q") || "";
          state.page = 1;
          searchInput.value = state.q;
          refreshResults();
        },
        {
          onBookmarkChange: (saved) => syncCardBookmarkBtn(book.id, saved),
          onBorrowSuccess: () => refreshResults(),
        }
      );
    };

    resultsEl.querySelectorAll("[data-borrow-online]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const bookId = btn.getAttribute("data-borrow-online");
        const book = bookMap.get(bookId);
        if (!book) return;
        openOnlineBorrowModal(book, navigate, {
          onSuccess: () => {
            refreshResults();
          },
        });
      });
    });

    resultsEl.querySelectorAll("[data-download-link]").forEach((dlEl) => {
      dlEl.addEventListener("click", (e) => {
        e.stopPropagation();
      });
    });

    resultsEl.querySelectorAll("[data-card-open]").forEach((card) => {
      const bookId = card.getAttribute("data-card-open");
      card.addEventListener("click", (e) => {
        if (
          e.target.closest("[data-toggle-bm]") ||
          e.target.closest("[data-download-link]") ||
          e.target.closest("[data-borrow-online]") ||
          e.target.closest("[data-borrow-pill]")
        ) return;
        openCardModal(bookId);
      });
      card.addEventListener("keydown", (e) => {
        if (
          e.target.closest("[data-toggle-bm]") ||
          e.target.closest("[data-download-link]") ||
          e.target.closest("[data-borrow-online]") ||
          e.target.closest("[data-borrow-pill]")
        ) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openCardModal(bookId);
        }
      });
    });

    renderPagination(page, totalPages);

    if (scrollTop && toolbarEl) {
      toolbarEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function resetFilters() {
    state.q = "";
    state.category = "";
    state.type = "";
    state.status = "";
    state.sort = "recent";
    state.page = 1;
    searchInput.value = "";
    typeSelect.value = "";
    statusSelect.value = "";
    sortSelect.value = "recent";
    tabsWrap.querySelectorAll(".cat-tab").forEach((t) => {
      t.classList.toggle("active", t.getAttribute("data-cat-tab") === "");
    });
    refreshResults();
  }

  let debounceTimer = null;
  searchInput.addEventListener("input", () => {
    state.q = searchInput.value;
    state.page = 1;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(refreshResults, 180);
  });

  typeSelect.addEventListener("change", () => {
    state.type = typeSelect.value.trim();
    state.page = 1;
    refreshResults();
  });

  statusSelect.addEventListener("change", () => {
    state.status = statusSelect.value.trim();
    state.page = 1;
    refreshResults();
  });

  sortSelect.addEventListener("change", () => {
    state.sort = sortSelect.value;
    state.page = 1;
    refreshResults();
  });

  tabsWrap.querySelectorAll(".cat-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      state.category = (tab.getAttribute("data-cat-tab") || "").trim();
      state.page = 1;
      tabsWrap.querySelectorAll(".cat-tab").forEach((t) => {
        t.classList.toggle("active", t === tab);
      });
      refreshResults();
    });
  });

  clearBtn.addEventListener("click", resetFilters);

  await refreshResults();
}
