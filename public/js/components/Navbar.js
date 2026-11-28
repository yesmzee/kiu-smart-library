import { store, showToast } from "../store.js";

const NAV_LINKS = [
  { label: "HOME", path: "/" },
  { label: "BOOKS", path: "/books" },
  { label: "STUDENTS", path: "/students" },
  { label: "BORROWING", path: "/borrowing" },
  { label: "MANAGEMENT", path: "/management" },
  { label: "ABOUT", path: "/about" },
];

const SUN_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`;
const MOON_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;

const CAP_ICON = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`;
const SHIELD_ICON = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
const USER_PLUS_ICON = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>`;
const STAFF_BADGE_ICON = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7 18c1.5-2 3.2-3 5-3s3.5 1 5 3"/></svg>`;

let activeDropdownOutsideHandler = null;
let activeDropdownEscapeHandler = null;

export function renderNavbar(currentPath, navigate) {
  const mount = document.getElementById("navbar-mount");
  if (!mount) return;

  const user = store.user;
  const isDark = store.theme === "dark";
  const roleLabel = user ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : "";

  const isStaff = store.isAdminOrStaff();
  const isStudent = Boolean(user && user.role === "student");
  const visibleLinks = NAV_LINKS.filter((item) => {
    if (isStaff && item.path === "/students") return false;
    if (isStudent && (item.path === "/borrowing" || item.path === "/management")) return false;
    return true;
  });

  const studentsTarget = !user ? "/login" : isStudent ? "/student-profile" : "/management";

  const linksHtml = visibleLinks.map((item) => {
    const targetPath = item.path === "/students" ? studentsTarget : item.path;
    const isStudentsActive =
      item.path === "/students" &&
      (isStudent ? currentPath === "/student-profile" : currentPath === "/login");
    const active = currentPath === item.path || isStudentsActive ? "active" : "";
    return `<a href="${targetPath}" class="nav-link ${active}" data-nav="${targetPath}">${item.label}</a>`;
  }).join("");

  const profileTarget = user?.role === "student" ? "/student-profile" : "/management";
  const unreadCount = isStudent ? Number(store.unreadMessagesCount || 0) : 0;
  const unreadBadgeHtml = unreadCount > 0
    ? `<span class="nav-unread-badge" title="${unreadCount} unread library message${unreadCount === 1 ? "" : "s"}"><span class="nav-unread-dot" aria-hidden="true"></span>${unreadCount}</span>`
    : "";
  const desktopAuthHtml = user
    ? `
      <a href="${profileTarget}" class="user-pill user-pill--link" data-nav="${profileTarget}" title="${user.role === "student" ? "Open Student Portal" : "Open Management Dashboard"}">
        <span>${escapeHtml(user.fullName)}</span>
        ${unreadBadgeHtml}
        <span class="role-badge ${escapeHtml(user.role)}">${escapeHtml(roleLabel)}</span>
      </a>
      <button type="button" class="btn btn-outline btn-pill btn-sm" id="nav-logout-btn">Logout</button>
    `
    : `
      <div class="nav-auth-dropdown" data-auth-dropdown="login">
        <button type="button" class="btn btn-outline btn-pill btn-sm nav-dropdown-trigger" aria-haspopup="true" aria-expanded="false">
          <span>Login</span>
          <span class="nav-chevron" aria-hidden="true">▾</span>
        </button>
        <div class="nav-auth-dropdown-menu" role="menu" aria-label="Login Options">
          <a href="/login" class="nav-dropdown-item" data-nav="/login" role="menuitem">
            <span class="nav-dropdown-icon nav-dropdown-icon--navy">${CAP_ICON}</span>
            <span class="nav-dropdown-copy">
              <strong>Student Login</strong>
              <small>Access books, notes &amp; LMS portal</small>
            </span>
          </a>
          <a href="/admin-login" class="nav-dropdown-item" data-nav="/admin-login" role="menuitem">
            <span class="nav-dropdown-icon nav-dropdown-icon--gold">${SHIELD_ICON}</span>
            <span class="nav-dropdown-copy">
              <strong>Admin Login</strong>
              <small>Staff &amp; library management portal</small>
            </span>
          </a>
        </div>
      </div>

      <div class="nav-auth-dropdown" data-auth-dropdown="signup">
        <button type="button" class="btn btn-primary btn-pill btn-sm nav-dropdown-trigger" aria-haspopup="true" aria-expanded="false">
          <span>Sign Up</span>
          <span class="nav-chevron" aria-hidden="true">▾</span>
        </button>
        <div class="nav-auth-dropdown-menu" role="menu" aria-label="Sign Up Options">
          <a href="/signup" class="nav-dropdown-item" data-nav="/signup" role="menuitem">
            <span class="nav-dropdown-icon nav-dropdown-icon--teal">${USER_PLUS_ICON}</span>
            <span class="nav-dropdown-copy">
              <strong>Student Sign Up</strong>
              <small>Register with your KIU Student ID</small>
            </span>
          </a>
          <a href="/admin-signup" class="nav-dropdown-item" data-nav="/admin-signup" role="menuitem">
            <span class="nav-dropdown-icon nav-dropdown-icon--gold">${STAFF_BADGE_ICON}</span>
            <span class="nav-dropdown-copy">
              <strong>Admin / Staff Sign Up</strong>
              <small>Authorized personnel registration</small>
            </span>
          </a>
        </div>
      </div>
    `;

  const mobileAuthHtml = user
    ? `
      <a href="${profileTarget}" class="user-pill user-pill--link" data-nav="${profileTarget}">
        <span>${escapeHtml(user.fullName)}</span>
        ${unreadBadgeHtml}
        <span class="role-badge ${escapeHtml(user.role)}">${escapeHtml(roleLabel)}</span>
      </a>
      <button type="button" class="btn btn-outline btn-pill btn-sm" id="nav-logout-btn">Logout</button>
    `
    : `
      <a href="/login" class="btn btn-outline btn-pill btn-sm" data-nav="/login">Student Login</a>
      <a href="/admin-login" class="btn btn-outline btn-pill btn-sm" data-nav="/admin-login">Admin Login</a>
      <a href="/signup" class="btn btn-primary btn-pill btn-sm" data-nav="/signup">Student Sign Up</a>
      <a href="/admin-signup" class="btn btn-outline btn-pill btn-sm" data-nav="/admin-signup">Admin / Staff Sign Up</a>
    `;

  mount.innerHTML = `
    <div class="header-wrapper">
      <!-- Top Tier -->
      <div class="navbar-top-tier">
        <div class="container navbar-top-inner">
          <a href="/" class="brand-lockup" data-nav="/">
            <span class="brand-logo-wrap">
              <img src="/assets/kiu%20logo.png" alt="Karakoram International University Logo" class="brand-logo-img" />
            </span>
            <span class="brand-divider" aria-hidden="true"></span>
            <span class="brand-text">
              <span class="brand-title">KIU Smart Library</span>
              <span class="brand-subtitle">EXCELLENCE · RESEARCH · INNOVATION</span>
            </span>
          </a>

          <div class="top-actions">
            <a href="https://www.kiu.edu.pk" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-pill btn-sm desktop-only">
              KIU Official Website ↗
            </a>
            <button
              type="button"
              class="theme-toggle-btn"
              id="theme-toggle-btn"
              title="${isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}"
              aria-label="${isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}"
            >
              ${isDark ? SUN_ICON : MOON_ICON}
            </button>
            <div class="desktop-only" style="display:flex; align-items:center; gap:8px;">
              ${desktopAuthHtml}
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom Tier (Solid KIU Blue, Sticky) -->
      <nav class="navbar-bottom-tier" aria-label="Primary Navigation">
        <div class="container navbar-bottom-inner">
          <div class="nav-links">
            ${linksHtml}
          </div>
          <div class="nav-bottom-badge">Karakoram International University · Gilgit</div>
          <button type="button" class="mobile-menu-btn" id="mobile-menu-toggle" aria-label="Toggle Menu">
            ☰ Menu
          </button>
        </div>
      </nav>

      <!-- Mobile Drawer -->
      <div class="mobile-drawer" id="mobile-drawer">
        <div class="mobile-drawer-links">
          ${linksHtml}
        </div>
        <div class="mobile-drawer-actions">
          <a href="https://www.kiu.edu.pk" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-pill btn-sm">
            KIU Official Website ↗
          </a>
          ${mobileAuthHtml}
        </div>
      </div>
    </div>
  `;

  if (activeDropdownOutsideHandler) {
    document.removeEventListener("click", activeDropdownOutsideHandler);
    activeDropdownOutsideHandler = null;
  }
  if (activeDropdownEscapeHandler) {
    document.removeEventListener("keydown", activeDropdownEscapeHandler);
    activeDropdownEscapeHandler = null;
  }

  const dropdowns = Array.from(mount.querySelectorAll("[data-auth-dropdown]"));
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
        if (dropdowns.some((dd) => dd.contains(document.activeElement))) {
          document.activeElement?.blur?.();
        }
      }
    };
    document.addEventListener("click", activeDropdownOutsideHandler);
    document.addEventListener("keydown", activeDropdownEscapeHandler);
  }

  mount.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      closeAllDropdowns();
      navigate(el.getAttribute("data-nav"));
    });
  });

  mount.querySelector("#theme-toggle-btn")?.addEventListener("click", () => {
    const next = store.toggleTheme();
    showToast(next === "dark" ? "Dark Mode enabled" : "Light Mode enabled");
  });

  mount.querySelectorAll("#nav-logout-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await store.logout();
      showToast("You have been logged out.");
      navigate("/");
    });
  });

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
