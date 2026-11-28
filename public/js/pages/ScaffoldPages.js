import { CATEGORIES, store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";
import { openBookModal } from "../components/BookModal.js";

export async function renderBooksScaffold(mount, queryParams, navigate) {
  const q = queryParams.get("q") || "";
  const category = queryParams.get("category") || "";
  const status = queryParams.get("status") || "";

  const books = await store.listBooks({ q, category, status });

  const chips = [];
  if (q) chips.push(`<span class="filter-chip">Search: "${escapeHtml(q)}"</span>`);
  if (category) chips.push(`<span class="filter-chip">Category: ${escapeHtml(category)}</span>`);
  if (status) chips.push(`<span class="filter-chip">Status: ${escapeHtml(status)}</span>`);

  const rowsHtml = books.length
    ? books
        .map((book) => {
          const badgeClass = book.status === "Available" ? "status-available" : "status-borrowed";
          return `
            <article class="card book-card">
              <div>
                <div class="book-meta-top">
                  <span class="category-tag">${escapeHtml(book.category)}</span>
                  <span class="status-badge ${badgeClass}">${escapeHtml(book.status)}</span>
                </div>
                <h3 class="book-title">${escapeHtml(book.title)}</h3>
                <p class="book-author">${escapeHtml(book.author)}</p>
              </div>
              <div class="book-card-footer">
                <span>ISBN ${escapeHtml(book.isbn)}</span>
                <button type="button" class="btn btn-outline btn-sm" data-view-book="${escapeHtml(book.id)}">
                  View Details
                </button>
              </div>
            </article>
          `;
        })
        .join("")
    : `<div class="card scaffold-card"><p style="margin:0;color:var(--text-muted);">No books matched the current filter criteria.</p></div>`;

  mount.innerHTML = `
    <section class="page-banner">
      <div class="container">
        <h1>Books Catalog</h1>
        <p class="page-banner-sub">Browse and filter KIU Smart Library books (${books.length} matching records). Full catalog management page will be expanded next.</p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="card scaffold-card" style="margin-bottom: 24px;">
          <form id="books-filter-form" style="display:flex; flex-wrap:wrap; gap:12px; align-items:center;">
            <input type="search" name="q" class="form-input" style="flex:2; min-width:200px;" value="${escapeHtml(q)}" placeholder="Search title, author, ISBN..." />
            <select name="category" class="form-select" style="flex:1; min-width:160px;">
              <option value="">All Categories</option>
              ${CATEGORIES.map((c) => `<option value="${escapeHtml(c)}" ${c === category ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
            </select>
            <select name="status" class="form-select" style="flex:1; min-width:140px;">
              <option value="">All Statuses</option>
              <option value="Available" ${status === "Available" ? "selected" : ""}>Available</option>
              <option value="Borrowed" ${status === "Borrowed" ? "selected" : ""}>Borrowed</option>
            </select>
            <button type="submit" class="btn btn-primary">Apply Filter</button>
            ${chips.length ? `<a href="/books" class="btn btn-outline" data-scaffold-nav="/books">Reset</a>` : ""}
          </form>
          ${chips.length ? `<div class="filter-chips" style="margin-top:14px; margin-bottom:0;">${chips.join("")}</div>` : ""}
        </div>

        <div class="books-grid">
          ${rowsHtml}
        </div>
      </div>
    </section>
  `;

  mount.querySelector("#books-filter-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const params = new URLSearchParams();
    for (const [k, v] of fd.entries()) {
      const val = String(v).trim();
      if (val) params.set(k, val);
    }
    const qs = params.toString();
    navigate(`/books${qs ? `?${qs}` : ""}`);
  });

  mount.querySelectorAll("[data-scaffold-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(el.getAttribute("data-scaffold-nav"));
    });
  });

  const bookMap = new Map(books.map((b) => [b.id, b]));
  mount.querySelectorAll("[data-view-book]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const book = bookMap.get(btn.getAttribute("data-view-book"));
      if (book) openBookModal(book, navigate);
    });
  });
}

export async function renderProtectedScaffold(mount, { title, subtitle, description, endpoint }, navigate) {
  let summary = "";
  try {
    if (endpoint === "students") {
      const users = await store.listUsers({ role: "student" });
      summary = `${users.length} registered student accounts currently stored in SQLite.`;
    } else if (endpoint === "borrowing") {
      const records = await store.listBorrowings();
      summary = `${records.length} circulation records currently stored in SQLite.`;
    } else {
      const stats = await store.getStats();
      summary = `${stats.totalBooks} books · ${stats.registeredStudents} students · ${stats.activeBorrowings} active borrowings.`;
    }
  } catch {
    summary = "Connected to KIU Smart Library data store.";
  }

  mount.innerHTML = `
    <section class="page-banner">
      <div class="container">
        <span class="role-badge admin" style="margin-bottom:8px;">Admin / Staff Workspace</span>
        <h1>${escapeHtml(title)}</h1>
        <p class="page-banner-sub">${escapeHtml(subtitle)}</p>
      </div>
    </section>
    <section class="section">
      <div class="container">
        <div class="card scaffold-card">
          <h2 style="font-size:1.2rem; margin-bottom:10px;">Module Ready for Page Build</h2>
          <p style="color:var(--text-muted); margin-top:0;">${escapeHtml(description)}</p>
          <div class="alert alert-info" style="margin-bottom:18px;">${escapeHtml(summary)}</div>
          <a href="/" class="btn btn-primary" data-scaffold-nav="/">Return to Homepage</a>
        </div>
      </div>
    </section>
  `;

  mount.querySelectorAll("[data-scaffold-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(el.getAttribute("data-scaffold-nav"));
    });
  });
}

export function renderAboutScaffold(mount, navigate) {
  mount.innerHTML = `
    <section class="page-banner">
      <div class="container">
        <h1>About KIU Smart Library</h1>
        <p class="page-banner-sub">Karakoram International University · Gilgit-Baltistan, Pakistan</p>
      </div>
    </section>
    <section class="section">
      <div class="container">
        <div class="card scaffold-card">
          <h2 style="font-size:1.25rem; margin-bottom:10px;">Academic Mission & Digital Modernization</h2>
          <p style="color:var(--text-muted); margin-top:0;">
            The KIU Smart Library Management System provides Karakoram International University students, faculty,
            and librarians with a unified portal for catalog discovery, availability verification, student records,
            and circulation management.
          </p>
          <div style="display:flex; gap:12px; flex-wrap:wrap; margin-top:18px;">
            <a href="/books" class="btn btn-primary" data-scaffold-nav="/books">Explore Books</a>
            <a href="https://www.kiu.edu.pk" target="_blank" rel="noopener noreferrer" class="btn btn-outline">Visit KIU Official Website ↗</a>
          </div>
        </div>
      </div>
    </section>
  `;
  mount.querySelectorAll("[data-scaffold-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(el.getAttribute("data-scaffold-nav"));
    });
  });
}

export function renderLoginPage(mount, { isAdmin = false }, navigate) {
  const redirectMsg = store.consumeRedirectMessage();
  const title = isAdmin ? "Admin & Staff Login" : "Student Login";
  const subtitle = isAdmin
    ? "Authorized access for KIU librarians and library administrators."
    : "Sign in with your KIU student email or Student ID.";

  mount.innerHTML = `
    <section class="auth-wrapper">
      <div class="container" style="display:flex; justify-content:center;">
        <div class="card auth-card">
          <div style="margin-bottom:20px;">
            <span class="role-badge ${isAdmin ? "admin" : "student"}" style="margin-bottom:8px;">
              ${isAdmin ? "Staff Portal" : "Student Portal"}
            </span>
            <h1 style="font-size:1.5rem;">${title}</h1>
            <p class="page-banner-sub">${subtitle}</p>
          </div>

          ${redirectMsg ? `<div class="alert alert-warning">${escapeHtml(redirectMsg)}</div>` : ""}
          <div id="login-error" class="alert alert-error" style="display:none;"></div>

          <form id="login-form">
            <div class="form-group">
              <label class="form-label" for="login-identifier">${isAdmin ? "Staff Email or Username" : "KIU Email or Student ID"}</label>
              <input id="login-identifier" name="identifier" type="text" class="form-input" required placeholder="${isAdmin ? "admin@kiu.edu.pk or admin.kiu" : "student@kiu.edu.pk"}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="login-password">Password</label>
              <input id="login-password" name="password" type="password" class="form-input" required placeholder="Enter password" />
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;">Sign In</button>
          </form>

          <div class="demo-box">
            <strong>Seeded Test Credentials:</strong><br/>
            ${
              isAdmin
                ? `Admin: <code>admin@kiu.edu.pk</code> / <code>Admin@123</code>`
                : `Student: <code>student@kiu.edu.pk</code> / <code>Student@123</code>`
            }
          </div>

          <div style="margin-top:18px; display:flex; justify-content:space-between; font-size:0.86rem; color:var(--text-muted);">
            <a href="${isAdmin ? "/admin-signup" : "/signup"}" data-auth-nav="${isAdmin ? "/admin-signup" : "/signup"}" style="color:var(--kiu-navy); font-weight:600;">
              Create ${isAdmin ? "Staff" : "Student"} Account
            </a>
            <a href="${isAdmin ? "/login" : "/admin-login"}" data-auth-nav="${isAdmin ? "/login" : "/admin-login"}">
              ${isAdmin ? "Student Login →" : "Admin Login →"}
            </a>
          </div>
        </div>
      </div>
    </section>
  `;

  mount.querySelectorAll("[data-auth-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(el.getAttribute("data-auth-nav"));
    });
  });

  const form = mount.querySelector("#login-form");
  const errorBox = mount.querySelector("#login-error");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorBox.style.display = "none";
    const fd = new FormData(form);
    try {
      const user = await store.login({
        identifier: String(fd.get("identifier") || ""),
        password: String(fd.get("password") || ""),
        portal: isAdmin ? "admin" : "student",
      });
      showToast(`Welcome back, ${user.fullName}!`);
      navigate(user.role === "admin" || user.role === "staff" ? "/management" : "/");
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.style.display = "block";
    }
  });
}

export function renderSignupPage(mount, { isAdmin = false }, navigate) {
  const title = isAdmin ? "Staff / Admin Registration" : "Student Sign Up";

  mount.innerHTML = `
    <section class="auth-wrapper">
      <div class="container" style="display:flex; justify-content:center;">
        <div class="card auth-card" style="max-width:540px;">
          <div style="margin-bottom:20px;">
            <span class="role-badge ${isAdmin ? "admin" : "student"}" style="margin-bottom:8px;">
              ${isAdmin ? "Staff Registration" : "Student Registration"}
            </span>
            <h1 style="font-size:1.5rem;">${title}</h1>
            <p class="page-banner-sub">Create a new KIU Smart Library account stored in the central database.</p>
          </div>

          <div id="signup-error" class="alert alert-error" style="display:none;"></div>

          <form id="signup-form">
            <div class="form-group">
              <label class="form-label" for="su-name">Full Name</label>
              <input id="su-name" name="fullName" type="text" class="form-input" required placeholder="e.g., Ali Raza" />
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="su-email">KIU Email</label>
                <input id="su-email" name="email" type="email" class="form-input" required placeholder="name@kiu.edu.pk" />
              </div>
              <div class="form-group">
                <label class="form-label" for="su-${isAdmin ? "username" : "sid"}">${isAdmin ? "Staff Username" : "Student ID"}</label>
                <input id="su-${isAdmin ? "username" : "sid"}" name="${isAdmin ? "username" : "studentId"}" type="text" class="form-input" required placeholder="${isAdmin ? "librarian.kiu" : "KIU-2026-CS-105"}" />
              </div>
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="su-dept">Department</label>
                <input id="su-dept" name="department" type="text" class="form-input" required placeholder="Computer Science" />
              </div>
              <div class="form-group">
                <label class="form-label" for="su-${isAdmin ? "role" : "program"}">${isAdmin ? "Staff Role" : "Program"}</label>
                ${
                  isAdmin
                    ? `<select id="su-role" name="role" class="form-select"><option value="staff">Staff</option><option value="admin">Admin</option></select>`
                    : `<input id="su-program" name="program" type="text" class="form-input" required placeholder="BS Computer Science" />`
                }
              </div>
            </div>

            ${
              isAdmin
                ? ""
                : `<div class="form-group"><label class="form-label" for="su-sem">Semester</label><input id="su-sem" name="semester" type="text" class="form-input" placeholder="e.g., 5th" /></div>`
            }

            <div class="form-group">
              <label class="form-label" for="su-pass">Password</label>
              <input id="su-pass" name="password" type="password" class="form-input" required minlength="6" placeholder="Minimum 6 characters" />
            </div>

            <button type="submit" class="btn btn-primary" style="width:100%;">Create Account</button>
          </form>

          <div style="margin-top:16px; text-align:center; font-size:0.86rem; color:var(--text-muted);">
            Already registered?
            <a href="${isAdmin ? "/admin-login" : "/login"}" data-auth-nav="${isAdmin ? "/admin-login" : "/login"}" style="color:var(--kiu-navy); font-weight:600;">
              Sign In
            </a>
          </div>
        </div>
      </div>
    </section>
  `;

  mount.querySelectorAll("[data-auth-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(el.getAttribute("data-auth-nav"));
    });
  });

  const form = mount.querySelector("#signup-form");
  const errorBox = mount.querySelector("#signup-error");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorBox.style.display = "none";
    const fd = new FormData(form);
    const payload = {
      fullName: String(fd.get("fullName") || ""),
      email: String(fd.get("email") || ""),
      password: String(fd.get("password") || ""),
      department: String(fd.get("department") || ""),
      role: isAdmin ? String(fd.get("role") || "staff") : "student",
      program: isAdmin ? "Library Administration" : String(fd.get("program") || ""),
      semester: isAdmin ? "Staff" : String(fd.get("semester") || "1st"),
      studentId: isAdmin ? null : String(fd.get("studentId") || ""),
      username: isAdmin ? String(fd.get("username") || "") : null,
    };

    try {
      const user = await store.signup(payload);
      showToast(`Account created for ${user.fullName}!`);
      navigate(isAdmin ? "/management" : "/");
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.style.display = "block";
    }
  });
}
