import { store, showToast } from "../store.js";

const SUN_ICON = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`;
const MOON_ICON = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;

const BOOK_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`;
const NOTES_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/></svg>`;
const PAPERS_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`;
const RESEARCH_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
const EBOOK_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`;
const GRID_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>`;
const CLOCK_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
const MAIL_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`;
const CAP_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`;
const SHIELD_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
const USER_PLUS_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>`;
const STAFF_BADGE_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7 18c1.5-2 3.2-3 5-3s3.5 1 5 3"/></svg>`;
const SETTINGS_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
const LOGOUT_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`;

const COLLECTIONS_ITEMS = [
  { href: "/books", label: "All Catalog", sub: "1,100+ physical & digital titles", icon: GRID_ICON, tone: "navy" },
  { href: "/books?type=Book", label: "Physical Books", sub: "Core textbooks with shelf status", icon: BOOK_ICON, tone: "gold" },
  { href: "/books?type=Notes", label: "Lecture Notes (DOCX)", sub: "Course handouts curated by faculty", icon: NOTES_ICON, tone: "teal" },
  { href: "/books?type=Papers", label: "Past Papers (DOCX)", sub: "Examination & thesis archives", icon: PAPERS_ICON, tone: "navy" },
  { href: "/books?type=Research", label: "Research & Journals", sub: "Scholarly monographs & studies", icon: RESEARCH_ICON, tone: "teal" },
  { href: "/books?type=E-Book", label: "Digital E-Books (PDF)", sub: "Instant downloadable PDF volumes", icon: EBOOK_ICON, tone: "gold" },
];

const ABOUT_ITEMS = [
  { href: "/about#official-services", label: "Open Access & Services", sub: "Open shelves, Reference & OPAC", icon: BOOK_ICON, tone: "navy" },
  { href: "/about#how-it-works", label: "How It Works", sub: "Catalog, online booking & portals", icon: GRID_ICON, tone: "teal" },
  { href: "/about#policies", label: "Hours & Fine Policy", sub: "14-day loans & Rs. 50/day fine", icon: CLOCK_ICON, tone: "gold" },
  { href: "/about#contact", label: "Contact & Inquiry", sub: "Gilgit campus desk & inquiry form", icon: MAIL_ICON, tone: "navy" },
];

function getInitials(fullName) {
  const parts = String(fullName || "KIU").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return (parts[0] || "KU").slice(0, 2).toUpperCase();
}

let activeDropdownOutsideHandler = null;
let activeDropdownEscapeHandler = null;
let activeScrollListener = null;

export function renderNavbar(currentPath, navigate) {
  const mount = document.getElementById("navbar-mount");
  if (!mount) return;

  const user = store.user;
  const isDark = store.theme === "dark";
  const roleLabel = user ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : "";
  const isStudent = Boolean(user && user.role === "student");
  const isStaff = Boolean(user && user.role === "staff");
  const unreadCount = isStudent ? Number(store.unreadMessagesCount || 0) : 0;
  const initials = getInitials(user?.fullName);

  const profileTarget = isStudent ? "/student-profile" : isStaff ? "/staff-portal" : "/management";
  const profileTitle = isStudent
    ? "Student Portal"
    : isStaff
    ? "Staff Portal"
    : "Management Dashboard";

  const unreadBadgeHtml =
    unreadCount > 0
      ? `<span class="nav-unread-badge" title="${unreadCount} unread inbox message${unreadCount === 1 ? "" : "s"}"><span class="nav-unread-dot" aria-hidden="true"></span>${unreadCount}</span>`
      : "";

  const isMinimalStudentBar = currentPath === "/student-profile" && Boolean(user);

  const studentMinimalProfileHtml = user
    ? `
      <div class="nav-dropdown-wrap nav-dropdown-wrap--right" data-nav-dropdown="profile">
        <button type="button" class="nav-profile-chip nav-profile-chip--minimal nav-dropdown-trigger" aria-haspopup="true" aria-expanded="false">
          <span class="nav-avatar-initials" aria-hidden="true">${escapeHtml(initials)}</span>
          <span class="nav-profile-name">${escapeHtml(user.fullName)}</span>
          <span class="nav-chevron" aria-hidden="true">▾</span>
        </button>
        <div class="nav-glass-menu nav-glass-menu--right nav-glass-menu--compact" role="menu" aria-label="Student Account Menu">
          <a href="/student-profile?tab=settings" class="nav-dropdown-item" data-nav="/student-profile?tab=settings" role="menuitem">
            <span class="nav-dropdown-icon nav-dropdown-icon--navy">${SETTINGS_ICON}</span>
            <span class="nav-dropdown-copy">
              <strong>Account &amp; Settings</strong>
            </span>
          </a>
          <div class="nav-menu-divider"></div>
          <button type="button" class="nav-dropdown-item nav-dropdown-logout" id="nav-logout-btn" role="menuitem">
            <span class="nav-dropdown-icon nav-dropdown-icon--danger">${LOGOUT_ICON}</span>
            <span class="nav-dropdown-copy">
              <strong>Logout</strong>
            </span>
          </button>
        </div>
      </div>
    `
    : "";

  const desktopAuthHtml = user
    ? `
      <div class="nav-dropdown-wrap nav-dropdown-wrap--right" data-nav-dropdown="profile">
        <button type="button" class="nav-profile-chip nav-dropdown-trigger" aria-haspopup="true" aria-expanded="false">
          <span class="nav-avatar-initials" aria-hidden="true">${escapeHtml(initials)}</span>
          <span class="nav-profile-name">${escapeHtml(user.fullName)}</span>
          ${unreadBadgeHtml}
          <span class="role-badge ${escapeHtml(user.role)}">${escapeHtml(roleLabel)}</span>
          <span class="nav-chevron" aria-hidden="true">▾</span>
        </button>
        <div class="nav-glass-menu nav-glass-menu--right" role="menu" aria-label="Account Options">
          <div class="nav-menu-user-head">
            <strong>${escapeHtml(user.fullName)}</strong>
            <span>${escapeHtml(user.studentId || user.email || roleLabel)}</span>
          </div>
          <a href="${profileTarget}" class="nav-dropdown-item" data-nav="${profileTarget}" role="menuitem">
            <span class="nav-dropdown-icon nav-dropdown-icon--navy">${isStudent ? CAP_ICON : SHIELD_ICON}</span>
            <span class="nav-dropdown-copy">
              <strong>${escapeHtml(profileTitle)}</strong>
              <small>${isStudent ? "My borrowings, inbox & bookmarks" : "Open active workspace"}</small>
            </span>
          </a>
          ${
            isStudent
              ? `<a href="/student-profile?tab=messages" class="nav-dropdown-item" data-nav="/student-profile?tab=messages" role="menuitem">
                  <span class="nav-dropdown-icon nav-dropdown-icon--gold">${MAIL_ICON}</span>
                  <span class="nav-dropdown-copy">
                    <strong>Library Messages${unreadCount > 0 ? ` (${unreadCount})` : ""}</strong>
                    <small>Notices &amp; pickup confirmations</small>
                  </span>
                </a>`
              : isStaff
              ? `<a href="/staff-portal" class="nav-dropdown-item" data-nav="/staff-portal" role="menuitem">
                  <span class="nav-dropdown-icon nav-dropdown-icon--teal">${STAFF_BADGE_ICON}</span>
                  <span class="nav-dropdown-copy">
                    <strong>${escapeHtml(user.staff_duty || "Staff Section")}</strong>
                    <small>Assigned duty tasks &amp; library tools</small>
                  </span>
                </a>`
              : `<a href="/management" class="nav-dropdown-item" data-nav="/management" role="menuitem">
                  <span class="nav-dropdown-icon nav-dropdown-icon--teal">${GRID_ICON}</span>
                  <span class="nav-dropdown-copy">
                    <strong>Management Dashboard</strong>
                    <small>Analytics, catalog CRUD &amp; CSV reports</small>
                  </span>
                </a>
                <a href="/management?view=verifications" class="nav-dropdown-item" data-nav="/management?view=verifications" role="menuitem">
                  <span class="nav-dropdown-icon nav-dropdown-icon--gold">${USER_PLUS_ICON}</span>
                  <span class="nav-dropdown-copy">
                    <strong>Student Verifications</strong>
                    <small>Approve new registrations &amp; assign portal</small>
                  </span>
                </a>
                <a href="/borrowing" class="nav-dropdown-item" data-nav="/borrowing" role="menuitem">
                  <span class="nav-dropdown-icon nav-dropdown-icon--navy">${BOOK_ICON}</span>
                  <span class="nav-dropdown-copy">
                    <strong>Borrowing &amp; Requests</strong>
                    <small>Approve bookings &amp; issue returns</small>
                  </span>
                </a>`
          }
          <div class="nav-menu-divider"></div>
          <button type="button" class="nav-dropdown-item nav-dropdown-logout" id="nav-logout-btn" role="menuitem">
            <span class="nav-dropdown-icon nav-dropdown-icon--danger">${LOGOUT_ICON}</span>
            <span class="nav-dropdown-copy">
              <strong>Logout</strong>
              <small>Sign out of current session</small>
            </span>
          </button>
        </div>
      </div>
    `
    : `
      <div class="nav-dropdown-wrap nav-dropdown-wrap--right" data-nav-dropdown="login">
        <button type="button" class="nav-pill-btn nav-pill-btn--ghost nav-dropdown-trigger" aria-haspopup="true" aria-expanded="false">
          <span>Login</span>
          <span class="nav-chevron" aria-hidden="true">▾</span>
        </button>
        <div class="nav-glass-menu nav-glass-menu--right" role="menu" aria-label="Login Options">
          <a href="/login" class="nav-dropdown-item" data-nav="/login" role="menuitem">
            <span class="nav-dropdown-icon nav-dropdown-icon--navy">${CAP_ICON}</span>
            <span class="nav-dropdown-copy">
              <strong>Student Login</strong>
              <small>Access LMS portal, borrowings &amp; inbox</small>
            </span>
          </a>
          <a href="/admin-login" class="nav-dropdown-item" data-nav="/admin-login" role="menuitem">
            <span class="nav-dropdown-icon nav-dropdown-icon--teal">${STAFF_BADGE_ICON}</span>
            <span class="nav-dropdown-copy">
              <strong>Staff Portal Login</strong>
              <small>Circulation desk &amp; booking approvals</small>
            </span>
          </a>
          <a href="/admin-login" class="nav-dropdown-item" data-nav="/admin-login" role="menuitem">
            <span class="nav-dropdown-icon nav-dropdown-icon--gold">${SHIELD_ICON}</span>
            <span class="nav-dropdown-copy">
              <strong>Admin Login</strong>
              <small>Catalog CRUD, analytics &amp; management</small>
            </span>
          </a>
        </div>
      </div>

      <div class="nav-dropdown-wrap nav-dropdown-wrap--right" data-nav-dropdown="signup">
        <button type="button" class="nav-pill-btn nav-pill-btn--gold nav-dropdown-trigger" aria-haspopup="true" aria-expanded="false">
          <span>Sign Up</span>
          <span class="nav-chevron" aria-hidden="true">▾</span>
        </button>
        <div class="nav-glass-menu nav-glass-menu--right" role="menu" aria-label="Sign Up Options">
          <a href="/signup" class="nav-dropdown-item" data-nav="/signup" role="menuitem">
            <span class="nav-dropdown-icon nav-dropdown-icon--teal">${USER_PLUS_ICON}</span>
            <span class="nav-dropdown-copy">
              <strong>Register as Student</strong>
              <small>Create account with KIU Student ID</small>
            </span>
          </a>
          <a href="/admin-signup" class="nav-dropdown-item" data-nav="/admin-signup" role="menuitem">
            <span class="nav-dropdown-icon nav-dropdown-icon--gold">${STAFF_BADGE_ICON}</span>
            <span class="nav-dropdown-copy">
              <strong>Staff Registration</strong>
              <small>Authorized library personnel signup</small>
            </span>
          </a>
        </div>
      </div>
    `;

  const mobileAuthHtml = user
    ? `
      <a href="${profileTarget}" class="btn btn-primary btn-pill btn-sm" data-nav="${profileTarget}">
        ${escapeHtml(profileTitle)}${unreadCount > 0 ? ` (${unreadCount})` : ""}
      </a>
      <button type="button" class="btn btn-outline btn-pill btn-sm" id="nav-logout-btn-mobile">Logout</button>
    `
    : `
      <a href="/login" class="btn btn-outline btn-pill btn-sm" data-nav="/login">Student Login</a>
      <a href="/admin-login" class="btn btn-outline btn-pill btn-sm" data-nav="/admin-login">Admin / Staff Login</a>
      <a href="/signup" class="btn btn-primary btn-pill btn-sm" data-nav="/signup">Register as Student</a>
      <a href="/admin-signup" class="btn btn-outline btn-pill btn-sm" data-nav="/admin-signup">Staff Registration</a>
    `;

  if (isMinimalStudentBar) {
    mount.innerHTML = `
      <header class="kiu-glass-header kiu-glass-header--student-minimal ${window.scrollY > 12 ? "is-scrolled" : ""}" id="kiu-main-header">
        <div class="container kiu-header-inner">
          <a href="/student-profile" class="kiu-brand-lockup" data-nav="/student-profile">
            <span class="kiu-brand-logo-wrap">
              <img src="/assets/kiu%20logo.png" alt="Karakoram International University Logo" class="kiu-brand-logo" />
            </span>
            <span class="kiu-brand-text">
              <span class="kiu-brand-title">KIU Smart Library</span>
            </span>
          </a>

          <div class="kiu-right-actions">
            <button
              type="button"
              class="kiu-theme-pill"
              id="theme-toggle-btn"
              title="${isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}"
              aria-label="${isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}"
            >
              ${isDark ? SUN_ICON : MOON_ICON}
            </button>

            <div class="kiu-desktop-auth">
              ${studentMinimalProfileHtml}
            </div>
          </div>
        </div>
      </header>
    `;
  } else {
    mount.innerHTML = `
    <header class="kiu-glass-header ${window.scrollY > 12 ? "is-scrolled" : ""}" id="kiu-main-header">
      <div class="container kiu-header-inner">
        <!-- Left: Brand -->
        <a href="/" class="kiu-brand-lockup" data-nav="/">
          <span class="kiu-brand-logo-wrap">
            <img src="/assets/kiu%20logo.png" alt="Karakoram International University Logo" class="kiu-brand-logo" />
          </span>
          <span class="kiu-brand-text">
            <span class="kiu-brand-title">KIU Smart Library</span>
            <span class="kiu-brand-sub">CENTRAL LIBRARY · GILGIT</span>
          </span>
        </a>

        <!-- Center: Primary Navigation + Dropdowns -->
        <nav class="kiu-center-nav" aria-label="Primary Navigation">
          <a href="/" class="kiu-nav-link ${currentPath === "/" ? "active" : ""}" data-nav="/">Home</a>

          <div class="nav-dropdown-wrap" data-nav-dropdown="collections">
            <button type="button" class="kiu-nav-link nav-dropdown-trigger ${currentPath === "/books" ? "active" : ""}" aria-haspopup="true" aria-expanded="false">
              <span>Collections</span>
              <span class="nav-chevron" aria-hidden="true">▾</span>
            </button>
            <div class="nav-glass-menu nav-glass-menu--wide" role="menu" aria-label="Library Collections">
              ${COLLECTIONS_ITEMS.map(
                (item) => `
                <a href="${item.href}" class="nav-dropdown-item" data-nav="${item.href}" role="menuitem">
                  <span class="nav-dropdown-icon nav-dropdown-icon--${item.tone}">${item.icon}</span>
                  <span class="nav-dropdown-copy">
                    <strong>${escapeHtml(item.label)}</strong>
                    <small>${escapeHtml(item.sub)}</small>
                  </span>
                </a>
              `
              ).join("")}
            </div>
          </div>

          <div class="nav-dropdown-wrap" data-nav-dropdown="about">
            <button type="button" class="kiu-nav-link nav-dropdown-trigger ${currentPath === "/about" ? "active" : ""}" aria-haspopup="true" aria-expanded="false">
              <span>About Library</span>
              <span class="nav-chevron" aria-hidden="true">▾</span>
            </button>
            <div class="nav-glass-menu" role="menu" aria-label="About KIU Library">
              ${ABOUT_ITEMS.map(
                (item) => `
                <a href="${item.href}" class="nav-dropdown-item" data-nav="${item.href}" role="menuitem">
                  <span class="nav-dropdown-icon nav-dropdown-icon--${item.tone}">${item.icon}</span>
                  <span class="nav-dropdown-copy">
                    <strong>${escapeHtml(item.label)}</strong>
                    <small>${escapeHtml(item.sub)}</small>
                  </span>
                </a>
              `
              ).join("")}
            </div>
          </div>

          <a href="https://www.kiu.edu.pk" target="_blank" rel="noopener noreferrer" class="kiu-nav-link kiu-nav-link--ext">
            KIU Official ↗
          </a>
        </nav>

        <!-- Right: Theme Toggle + Auth Dropdowns / Profile Chip -->
        <div class="kiu-right-actions">
          <button
            type="button"
            class="kiu-theme-pill"
            id="theme-toggle-btn"
            title="${isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}"
            aria-label="${isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}"
          >
            ${isDark ? SUN_ICON : MOON_ICON}
          </button>

          <div class="kiu-desktop-auth">
            ${desktopAuthHtml}
          </div>

          <button type="button" class="mobile-menu-btn" id="mobile-menu-toggle" aria-label="Toggle Navigation Menu">
            ☰ Menu
          </button>
        </div>
      </div>

      <!-- Mobile Drawer -->
      <div class="mobile-drawer" id="mobile-drawer">
        <div class="mobile-drawer-links">
          <a href="/" class="nav-link ${currentPath === "/" ? "active" : ""}" data-nav="/">Home</a>
          <a href="/books" class="nav-link ${currentPath === "/books" ? "active" : ""}" data-nav="/books">All Catalog</a>
          <a href="/books?type=Book" class="nav-link" data-nav="/books?type=Book">Physical Books</a>
          <a href="/books?type=E-Book" class="nav-link" data-nav="/books?type=E-Book">Digital E-Books (PDF)</a>
          <a href="/about" class="nav-link ${currentPath === "/about" ? "active" : ""}" data-nav="/about">About Library</a>
          <a href="/about#policies" class="nav-link" data-nav="/about#policies">Hours &amp; Fine Policy</a>
          <a href="https://www.kiu.edu.pk" target="_blank" rel="noopener noreferrer" class="nav-link">KIU Official Website ↗</a>
        </div>
        <div class="mobile-drawer-actions">
          ${mobileAuthHtml}
        </div>
      </div>
    </header>
  `;
  }

  if (activeScrollListener) {
    window.removeEventListener("scroll", activeScrollListener);
  }
  const headerEl = mount.querySelector("#kiu-main-header");
  activeScrollListener = () => {
    if (!document.body.contains(mount)) return;
    headerEl?.classList.toggle("is-scrolled", window.scrollY > 12);
  };
  window.addEventListener("scroll", activeScrollListener, { passive: true });

  if (activeDropdownOutsideHandler) {
    document.removeEventListener("click", activeDropdownOutsideHandler);
    activeDropdownOutsideHandler = null;
  }
  if (activeDropdownEscapeHandler) {
    document.removeEventListener("keydown", activeDropdownEscapeHandler);
    activeDropdownEscapeHandler = null;
  }

  const dropdowns = Array.from(mount.querySelectorAll("[data-nav-dropdown]"));
  const closeAllDropdowns = () => {
    dropdowns.forEach((dd) => {
      dd.classList.remove("is-open");
      dd.querySelector(".nav-dropdown-trigger")?.setAttribute("aria-expanded", "false");
    });
  };

  dropdowns.forEach((dd) => {
    const trigger = dd.querySelector(".nav-dropdown-trigger");
    trigger?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const willOpen = !dd.classList.contains("is-open");
      closeAllDropdowns();
      if (willOpen) {
        dd.classList.add("is-open");
        trigger.setAttribute("aria-expanded", "true");
      }
    });
  });

  if (dropdowns.length) {
    activeDropdownOutsideHandler = (e) => {
      if (!document.body.contains(mount)) {
        document.removeEventListener("click", activeDropdownOutsideHandler);
        activeDropdownOutsideHandler = null;
        return;
      }
      if (!dropdowns.some((dd) => dd.contains(e.target))) {
        closeAllDropdowns();
      }
    };
    activeDropdownEscapeHandler = (e) => {
      if (e.key === "Escape") {
        closeAllDropdowns();
      }
    };
    document.addEventListener("click", activeDropdownOutsideHandler);
    document.addEventListener("keydown", activeDropdownEscapeHandler);
  }

  mount.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      closeAllDropdowns();
      mount.querySelector("#mobile-drawer")?.classList.remove("open");
      navigate(el.getAttribute("data-nav"));
    });
  });

  mount.querySelector("#theme-toggle-btn")?.addEventListener("click", () => {
    const next = store.toggleTheme();
    showToast(next === "dark" ? "Dark Mode enabled" : "Light Mode enabled");
  });

  const handleLogout = async () => {
    closeAllDropdowns();
    await store.logout();
    showToast("You have been logged out.");
    navigate("/");
  };

  mount.querySelector("#nav-logout-btn")?.addEventListener("click", handleLogout);
  mount.querySelector("#nav-logout-btn-mobile")?.addEventListener("click", handleLogout);

  const toggle = mount.querySelector("#mobile-menu-toggle");
  const drawer = mount.querySelector("#mobile-drawer");
  if (toggle && drawer) {
    toggle.addEventListener("click", () => {
      drawer.classList.toggle("open");
    });
  }
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
