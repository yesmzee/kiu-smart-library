import { store, showToast } from "../store.js";

const SUN_ICON = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`;
const MOON_ICON = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;

const COLLECTIONS_ITEMS = [
  { href: "/books", label: "All Catalog" },
  { href: "/books?type=Book", label: "Physical Books" },
  { href: "/books?type=Notes", label: "Lecture Notes" },
  { href: "/books?type=Papers", label: "Past Papers" },
  { href: "/books?type=Research", label: "Research & Journals" },
  { href: "/books?type=E-Book", label: "Digital E-Books" },
];

const ABOUT_ITEMS = [
  { href: "/about#official-services", label: "Open Access & Services" },
  { href: "/about#how-it-works", label: "How It Works" },
  { href: "/about#policies", label: "Hours & Fine Policy" },
  { href: "/about#contact", label: "Contact & Inquiry" },
];

const LOGIN_ITEMS = [
  { href: "/login", label: "Student Login" },
  { href: "/admin-login", label: "Staff Portal Login" },
  { href: "/admin-login", label: "Admin Login" },
];

const SIGNUP_ITEMS = [
  { href: "/signup", label: "Register as Student" },
  { href: "/admin-signup", label: "Staff Registration" },
];

const THEME_OPTIONS = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

function getInitials(fullName) {
  const parts = String(fullName || "KIU").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return (parts[0] || "KU").slice(0, 2).toUpperCase();
}

let activeDropdownOutsideHandler = null;
let activeDropdownEscapeHandler = null;
let activeDropdownFocusHandler = null;
let activeScrollListener = null;
let activeHoverOpenTimer = null;
let activeHoverCloseTimer = null;
let reopenDropdownKey = "";
let keepMobileDrawerOpen = false;
let mobileExpandedKey = "";

function clearHoverTimers() {
  if (activeHoverOpenTimer) {
    clearTimeout(activeHoverOpenTimer);
    activeHoverOpenTimer = null;
  }
  if (activeHoverCloseTimer) {
    clearTimeout(activeHoverCloseTimer);
    activeHoverCloseTimer = null;
  }
}

export function renderNavbar(currentPath, navigate) {
  const mount = document.getElementById("navbar-mount");
  if (!mount) return;

  const existingLogoEl = mount.querySelector(".kiu-brand-logo");
  const canReuseLogo = Boolean(existingLogoEl && existingLogoEl.complete && existingLogoEl.naturalWidth > 0);

  const user = store.user;
  const isDark = store.theme === "dark";
  const themePref = store.themePreference || "system";
  const roleLabel = user ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : "";
  const isStudent = Boolean(user && user.role === "student");
  const isStaff = Boolean(user && user.role === "staff");
  const unreadCount = isStudent ? Number(store.unreadMessagesCount || 0) : 0;
  const initials = getInitials(user?.fullName);

  const profileTarget = isStudent ? "/student-profile" : isStaff ? "/staff-portal" : "/management";
  const profileTitle = isStudent ? "Student Portal" : isStaff ? "Staff Portal" : "Management Dashboard";

  const unreadBadgeHtml =
    unreadCount > 0
      ? `<span class="nav-unread-badge" title="${unreadCount} unread inbox message${unreadCount === 1 ? "" : "s"}">${unreadCount}</span>`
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
          <a href="/student-profile?tab=settings" class="nav-dropdown-item nav-dropdown-item--text" data-nav="/student-profile?tab=settings" role="menuitem">Account &amp; Settings</a>
          <div class="nav-menu-divider"></div>
          <button type="button" class="nav-dropdown-item nav-dropdown-item--text nav-dropdown-logout" id="nav-logout-btn" role="menuitem">Logout</button>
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
          <a href="${profileTarget}" class="nav-dropdown-item nav-dropdown-item--text" data-nav="${profileTarget}" role="menuitem">${escapeHtml(profileTitle)}</a>
          ${
            isStudent
              ? `<a href="/student-profile?tab=messages" class="nav-dropdown-item nav-dropdown-item--text" data-nav="/student-profile?tab=messages" role="menuitem">Library Messages${unreadCount > 0 ? ` (${unreadCount})` : ""}</a>`
              : isStaff
              ? `<a href="/staff-portal" class="nav-dropdown-item nav-dropdown-item--text" data-nav="/staff-portal" role="menuitem">${escapeHtml(user.staff_duty || "Staff Section")}</a>`
              : `<a href="/management?view=verifications" class="nav-dropdown-item nav-dropdown-item--text" data-nav="/management?view=verifications" role="menuitem">Student Verifications</a>
                 <a href="/borrowing" class="nav-dropdown-item nav-dropdown-item--text" data-nav="/borrowing" role="menuitem">Borrowing &amp; Requests</a>`
          }
          <div class="nav-menu-divider"></div>
          <button type="button" class="nav-dropdown-item nav-dropdown-item--text nav-dropdown-logout" id="nav-logout-btn" role="menuitem">Logout</button>
        </div>
      </div>
    `
    : `
      <div class="nav-dropdown-wrap nav-dropdown-wrap--right" data-nav-dropdown="login">
        <button type="button" class="nav-rect-btn nav-rect-btn--outline nav-dropdown-trigger" aria-haspopup="true" aria-expanded="false">
          <span>Login</span>
          <span class="nav-chevron" aria-hidden="true">▾</span>
        </button>
        <div class="nav-glass-menu nav-glass-menu--right" role="menu" aria-label="Login Options">
          ${LOGIN_ITEMS.map(
            (item) => `<a href="${item.href}" class="nav-dropdown-item nav-dropdown-item--text" data-nav="${item.href}" role="menuitem">${escapeHtml(item.label)}</a>`
          ).join("")}
        </div>
      </div>

      <div class="nav-dropdown-wrap nav-dropdown-wrap--right" data-nav-dropdown="signup">
        <button type="button" class="nav-rect-btn nav-rect-btn--gold nav-dropdown-trigger" aria-haspopup="true" aria-expanded="false">
          <span>Sign Up</span>
          <span class="nav-chevron" aria-hidden="true">▾</span>
        </button>
        <div class="nav-glass-menu nav-glass-menu--right" role="menu" aria-label="Sign Up Options">
          ${SIGNUP_ITEMS.map(
            (item) => `<a href="${item.href}" class="nav-dropdown-item nav-dropdown-item--text" data-nav="${item.href}" role="menuitem">${escapeHtml(item.label)}</a>`
          ).join("")}
        </div>
      </div>
    `;

  const mobileAuthHtml = user
    ? `
      <a href="${profileTarget}" class="mobile-auth-btn mobile-auth-btn--gold" data-nav="${profileTarget}">
        ${escapeHtml(profileTitle)}${unreadCount > 0 ? ` (${unreadCount})` : ""}
      </a>
      <button type="button" class="mobile-auth-btn mobile-auth-btn--outline" id="nav-logout-btn-mobile">Logout</button>
    `
    : `
      <a href="/login" class="mobile-auth-btn mobile-auth-btn--outline" data-nav="/login">Login</a>
      <a href="/signup" class="mobile-auth-btn mobile-auth-btn--gold" data-nav="/signup">Sign Up</a>
    `;

  const logoImgHtml = `<img src="/assets/kiu%20logo.png" alt="Karakoram International University Logo" class="kiu-brand-logo" width="38" height="38" loading="eager" decoding="sync" fetchpriority="high" />`;
  const scrolledClass = window.scrollY > 4 ? "is-scrolled" : "";

  if (isMinimalStudentBar) {
    mount.innerHTML = `
      <header class="kiu-glass-header kiu-glass-header--student-minimal ${scrolledClass}" id="kiu-main-header">
        <div class="container kiu-header-inner">
          <a href="/student-profile" class="kiu-brand-lockup" data-nav="/student-profile">
            <span class="kiu-brand-logo-wrap">${logoImgHtml}</span>
            <span class="kiu-brand-text">
              <span class="kiu-brand-title">KIU Smart Library</span>
            </span>
          </a>

          <div class="kiu-right-actions">
            <button
              type="button"
              class="kiu-theme-btn"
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
    <header class="kiu-glass-header ${scrolledClass}" id="kiu-main-header">
      <div class="container kiu-header-inner">
        <a href="/" class="kiu-brand-lockup" data-nav="/">
          <span class="kiu-brand-logo-wrap">${logoImgHtml}</span>
          <span class="kiu-brand-text">
            <span class="kiu-brand-title">KIU Smart Library</span>
            <span class="kiu-brand-sub">CENTRAL LIBRARY · GILGIT</span>
          </span>
        </a>

        <nav class="kiu-center-nav" aria-label="Primary Navigation">
          <a href="/" class="kiu-nav-link ${currentPath === "/" ? "active" : ""}" ${currentPath === "/" ? 'aria-current="page"' : ""} data-nav="/">Home</a>

          <div class="nav-dropdown-wrap" data-nav-dropdown="collections">
            <button type="button" class="kiu-nav-link nav-dropdown-trigger ${currentPath === "/books" ? "active" : ""}" ${currentPath === "/books" ? 'aria-current="page"' : ""} aria-haspopup="true" aria-expanded="false">
              <span>Collections</span>
              <span class="nav-chevron" aria-hidden="true">▾</span>
            </button>
            <div class="nav-glass-menu nav-glass-menu--center" role="menu" aria-label="Library Collections">
              ${COLLECTIONS_ITEMS.map(
                (item) => `<a href="${item.href}" class="nav-dropdown-item nav-dropdown-item--text" data-nav="${item.href}" role="menuitem">${escapeHtml(item.label)}</a>`
              ).join("")}
            </div>
          </div>

          <div class="nav-dropdown-wrap" data-nav-dropdown="about">
            <button type="button" class="kiu-nav-link nav-dropdown-trigger ${currentPath === "/about" ? "active" : ""}" ${currentPath === "/about" ? 'aria-current="page"' : ""} aria-haspopup="true" aria-expanded="false">
              <span>About Library</span>
              <span class="nav-chevron" aria-hidden="true">▾</span>
            </button>
            <div class="nav-glass-menu nav-glass-menu--center" role="menu" aria-label="About KIU Library">
              ${ABOUT_ITEMS.map(
                (item) => `<a href="${item.href}" class="nav-dropdown-item nav-dropdown-item--text" data-nav="${item.href}" role="menuitem">${escapeHtml(item.label)}</a>`
              ).join("")}
            </div>
          </div>

          <a href="https://www.kiu.edu.pk" target="_blank" rel="noopener" class="kiu-nav-link kiu-nav-link--ext">KIU Official ↗</a>

          <div class="nav-dropdown-wrap" data-nav-dropdown="more">
            <button type="button" class="kiu-nav-link nav-dropdown-trigger" aria-haspopup="true" aria-expanded="false">
              <span>More</span>
              <span class="nav-chevron" aria-hidden="true">▾</span>
            </button>
            <div class="nav-glass-menu nav-glass-menu--center nav-glass-menu--more" role="menu" aria-label="More Options">
              <div class="nav-theme-label">Theme</div>
              <div class="nav-theme-list" role="radiogroup" aria-label="Theme Mode">
                ${THEME_OPTIONS.map(
                  (opt) => `
                  <button
                    type="button"
                    class="nav-dropdown-item nav-theme-option ${themePref === opt.value ? "is-active" : ""}"
                    data-theme-choice="${opt.value}"
                    role="menuitemradio"
                    aria-checked="${themePref === opt.value ? "true" : "false"}"
                  >
                    <span>${escapeHtml(opt.label)}</span>
                    <span class="nav-theme-check" aria-hidden="true">${themePref === opt.value ? "✓" : ""}</span>
                  </button>
                `
                ).join("")}
              </div>
            </div>
          </div>
        </nav>

        <div class="kiu-right-actions">
          <div class="kiu-desktop-auth">
            ${desktopAuthHtml}
          </div>

          <button type="button" class="mobile-menu-btn" id="mobile-menu-toggle" aria-label="Toggle Navigation Menu" aria-expanded="false" aria-controls="mobile-drawer">
            ☰ Menu
          </button>
        </div>
      </div>

      <div class="mobile-drawer" id="mobile-drawer" hidden>
        <div class="mobile-drawer-links">
          <a href="/" class="mobile-nav-link ${currentPath === "/" ? "active" : ""}" ${currentPath === "/" ? 'aria-current="page"' : ""} data-nav="/">Home</a>

          <div class="mobile-acc-group" data-mobile-acc="collections">
            <button type="button" class="mobile-acc-trigger" aria-expanded="${mobileExpandedKey === "collections" ? "true" : "false"}">
              <span>Collections</span>
              <span class="mobile-acc-chevron" aria-hidden="true">▾</span>
            </button>
            <div class="mobile-acc-panel" ${mobileExpandedKey === "collections" ? "" : "hidden"}>
              ${COLLECTIONS_ITEMS.map(
                (item) => `<a href="${item.href}" class="mobile-sub-link" data-nav="${item.href}">${escapeHtml(item.label)}</a>`
              ).join("")}
            </div>
          </div>

          <div class="mobile-acc-group" data-mobile-acc="about">
            <button type="button" class="mobile-acc-trigger" aria-expanded="${mobileExpandedKey === "about" ? "true" : "false"}">
              <span>About Library</span>
              <span class="mobile-acc-chevron" aria-hidden="true">▾</span>
            </button>
            <div class="mobile-acc-panel" ${mobileExpandedKey === "about" ? "" : "hidden"}>
              ${ABOUT_ITEMS.map(
                (item) => `<a href="${item.href}" class="mobile-sub-link" data-nav="${item.href}">${escapeHtml(item.label)}</a>`
              ).join("")}
            </div>
          </div>

          <a href="https://www.kiu.edu.pk" target="_blank" rel="noopener" class="mobile-nav-link">KIU Official ↗</a>

          <div class="mobile-acc-group" data-mobile-acc="more">
            <button type="button" class="mobile-acc-trigger" aria-expanded="${mobileExpandedKey === "more" ? "true" : "false"}">
              <span>More</span>
              <span class="mobile-acc-chevron" aria-hidden="true">▾</span>
            </button>
            <div class="mobile-acc-panel" ${mobileExpandedKey === "more" ? "" : "hidden"}>
              <div class="mobile-theme-label">Theme</div>
              <div class="mobile-theme-options">
                ${THEME_OPTIONS.map(
                  (opt) => `
                  <button
                    type="button"
                    class="mobile-theme-option ${themePref === opt.value ? "is-active" : ""}"
                    data-theme-choice="${opt.value}"
                    aria-pressed="${themePref === opt.value ? "true" : "false"}"
                  >
                    <span>${escapeHtml(opt.label)}</span>
                    <span aria-hidden="true">${themePref === opt.value ? "✓" : ""}</span>
                  </button>
                `
                ).join("")}
              </div>
            </div>
          </div>
        </div>
        <div class="mobile-drawer-actions">
          ${mobileAuthHtml}
        </div>
      </div>
    </header>
  `;
  }

  if (canReuseLogo) {
    const newLogoWrap = mount.querySelector(".kiu-brand-logo-wrap");
    const newLogoImg = newLogoWrap?.querySelector(".kiu-brand-logo");
    if (newLogoWrap && newLogoImg) {
      newLogoWrap.replaceChild(existingLogoEl, newLogoImg);
    }
  }

  if (activeScrollListener) {
    window.removeEventListener("scroll", activeScrollListener);
  }
  const headerEl = mount.querySelector("#kiu-main-header");
  activeScrollListener = () => {
    if (!document.body.contains(mount)) return;
    headerEl?.classList.toggle("is-scrolled", window.scrollY > 4);
  };
  window.addEventListener("scroll", activeScrollListener, { passive: true });

  clearHoverTimers();
  if (activeDropdownOutsideHandler) {
    document.removeEventListener("click", activeDropdownOutsideHandler);
    activeDropdownOutsideHandler = null;
  }
  if (activeDropdownEscapeHandler) {
    document.removeEventListener("keydown", activeDropdownEscapeHandler);
    activeDropdownEscapeHandler = null;
  }
  if (activeDropdownFocusHandler) {
    document.removeEventListener("focusin", activeDropdownFocusHandler);
    activeDropdownFocusHandler = null;
  }

  const dropdowns = Array.from(mount.querySelectorAll("[data-nav-dropdown]"));
  const closeAllDropdowns = () => {
    clearHoverTimers();
    dropdowns.forEach((dd) => {
      dd.classList.remove("is-open");
      dd.querySelector(".nav-dropdown-trigger")?.setAttribute("aria-expanded", "false");
    });
  };

  const openSingleDropdown = (targetDd) => {
    dropdowns.forEach((dd) => {
      const isTarget = dd === targetDd;
      dd.classList.toggle("is-open", isTarget);
      dd.querySelector(".nav-dropdown-trigger")?.setAttribute("aria-expanded", isTarget ? "true" : "false");
    });
  };

  const canHover = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  let lastHoverOpenedDd = null;
  let lastHoverOpenedAt = 0;

  dropdowns.forEach((dd) => {
    const trigger = dd.querySelector(".nav-dropdown-trigger");
    trigger?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      clearHoverTimers();
      if (dd === lastHoverOpenedDd && Date.now() - lastHoverOpenedAt < 1200 && dd.classList.contains("is-open")) {
        lastHoverOpenedDd = null;
        return;
      }
      lastHoverOpenedDd = null;
      const willOpen = !dd.classList.contains("is-open");
      if (willOpen) {
        openSingleDropdown(dd);
      } else {
        closeAllDropdowns();
      }
    });

    if (canHover) {
      dd.addEventListener("mouseenter", () => {
        if (activeHoverCloseTimer) {
          clearTimeout(activeHoverCloseTimer);
          activeHoverCloseTimer = null;
        }
        if (activeHoverOpenTimer) {
          clearTimeout(activeHoverOpenTimer);
        }
        activeHoverOpenTimer = setTimeout(() => {
          activeHoverOpenTimer = null;
          if (document.body.contains(dd)) {
            lastHoverOpenedDd = dd;
            lastHoverOpenedAt = Date.now();
            openSingleDropdown(dd);
          }
        }, 150);
      });

      dd.addEventListener("mouseleave", () => {
        if (activeHoverOpenTimer) {
          clearTimeout(activeHoverOpenTimer);
          activeHoverOpenTimer = null;
        }
        activeHoverCloseTimer = setTimeout(() => {
          activeHoverCloseTimer = null;
          if (document.body.contains(dd)) {
            dd.classList.remove("is-open");
            trigger?.setAttribute("aria-expanded", "false");
          }
        }, 160);
      });
    }
  });

  if (reopenDropdownKey) {
    const targetKey = reopenDropdownKey;
    reopenDropdownKey = "";
    const targetDd = dropdowns.find((dd) => dd.getAttribute("data-nav-dropdown") === targetKey);
    if (targetDd) openSingleDropdown(targetDd);
  }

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
        const opened = dropdowns.find((dd) => dd.classList.contains("is-open"));
        closeAllDropdowns();
        if (opened) {
          opened.querySelector(".nav-dropdown-trigger")?.focus();
        }
        const drawerEl = mount.querySelector("#mobile-drawer");
        const toggleEl = mount.querySelector("#mobile-menu-toggle");
        if (drawerEl && drawerEl.classList.contains("open")) {
          drawerEl.classList.remove("open");
          drawerEl.hidden = true;
          toggleEl?.setAttribute("aria-expanded", "false");
          toggleEl?.focus();
        }
      }
    };
    activeDropdownFocusHandler = (e) => {
      if (!document.body.contains(mount)) {
        document.removeEventListener("focusin", activeDropdownFocusHandler);
        activeDropdownFocusHandler = null;
        return;
      }
      if (!dropdowns.some((dd) => dd.contains(e.target))) {
        closeAllDropdowns();
      }
    };
    document.addEventListener("click", activeDropdownOutsideHandler);
    document.addEventListener("keydown", activeDropdownEscapeHandler);
    document.addEventListener("focusin", activeDropdownFocusHandler);
  }

  mount.querySelectorAll("[data-theme-choice]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const choice = btn.getAttribute("data-theme-choice") || "system";
      const inMobile = Boolean(btn.closest("#mobile-drawer"));
      if (inMobile) {
        keepMobileDrawerOpen = true;
        mobileExpandedKey = "more";
      } else {
        reopenDropdownKey = "more";
      }
      store.setTheme(choice);
      const label = choice === "system" ? "System theme active" : choice === "dark" ? "Dark Mode enabled" : "Light Mode enabled";
      showToast(label);
    });
  });

  const toggle = mount.querySelector("#mobile-menu-toggle");
  const drawer = mount.querySelector("#mobile-drawer");
  if (toggle && drawer) {
    if (keepMobileDrawerOpen) {
      keepMobileDrawerOpen = false;
      drawer.classList.add("open");
      drawer.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
    }
    toggle.addEventListener("click", () => {
      const nextOpen = !drawer.classList.contains("open");
      drawer.classList.toggle("open", nextOpen);
      drawer.hidden = !nextOpen;
      toggle.setAttribute("aria-expanded", nextOpen ? "true" : "false");
      if (!nextOpen) mobileExpandedKey = "";
    });
  }

  const accGroups = Array.from(mount.querySelectorAll("[data-mobile-acc]"));
  accGroups.forEach((group) => {
    const btn = group.querySelector(".mobile-acc-trigger");
    const panel = group.querySelector(".mobile-acc-panel");
    btn?.addEventListener("click", () => {
      const key = group.getAttribute("data-mobile-acc") || "";
      const willExpand = btn.getAttribute("aria-expanded") !== "true";
      mobileExpandedKey = willExpand ? key : "";
      accGroups.forEach((g) => {
        const gBtn = g.querySelector(".mobile-acc-trigger");
        const gPanel = g.querySelector(".mobile-acc-panel");
        const openThis = g === group && willExpand;
        gBtn?.setAttribute("aria-expanded", openThis ? "true" : "false");
        if (gPanel) gPanel.hidden = !openThis;
      });
      if (panel) panel.hidden = !willExpand;
    });
  });

  mount.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      closeAllDropdowns();
      mobileExpandedKey = "";
      keepMobileDrawerOpen = false;
      if (drawer) {
        drawer.classList.remove("open");
        drawer.hidden = true;
      }
      toggle?.setAttribute("aria-expanded", "false");
      navigate(el.getAttribute("data-nav"));
    });
  });

  mount.querySelector("#theme-toggle-btn")?.addEventListener("click", () => {
    const next = store.toggleTheme();
    showToast(next === "dark" ? "Dark Mode enabled" : "Light Mode enabled");
  });

  const handleLogout = async () => {
    closeAllDropdowns();
    mobileExpandedKey = "";
    keepMobileDrawerOpen = false;
    await store.logout();
    showToast("You have been logged out.");
    navigate("/");
  };

  mount.querySelector("#nav-logout-btn")?.addEventListener("click", handleLogout);
  mount.querySelector("#nav-logout-btn-mobile")?.addEventListener("click", handleLogout);
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
