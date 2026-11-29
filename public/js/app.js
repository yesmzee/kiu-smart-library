import { store } from "./store.js";
import { renderNavbar } from "./components/Navbar.js";
import { renderFooter } from "./components/Footer.js";
import { renderHomePage } from "./pages/HomePage.js";
import { renderBooksPage } from "./pages/BooksPage.js";
import { renderStudentProfilePage } from "./pages/StudentProfilePage.js";
import { renderStudentsAdminPage } from "./pages/StudentsAdminPage.js";
import { renderBorrowingAdminPage } from "./pages/BorrowingAdminPage.js";
import { renderAdminManagementPage } from "./pages/AdminPortalPages.js";
import { renderStaffPortalPage } from "./pages/StaffPortalPage.js";
import { renderAboutPage } from "./pages/AboutPage.js";
import {
  renderAdminLoginPage,
  renderAdminSignupPage,
  renderStudentLoginPage,
  renderStudentSignupPage,
} from "./pages/AuthPages.js";

const STAFF_ROUTES = new Set(["/students", "/borrowing", "/management", "/staff-portal"]);
const PORTAL_ROUTES = new Set(["/student-profile", "/students", "/borrowing", "/management", "/staff-portal"]);
const AUTH_ROUTES = new Set(["/login", "/signup", "/admin-login", "/admin-signup"]);

function normalizePath(pathname) {
  if (!pathname || pathname === "/") return "/";
  return pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

function scrollToTargetOrTop(hash = "") {
  if (hash && hash.startsWith("#")) {
    const target = document.getElementById(hash.slice(1));
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

export async function navigate(targetUrl, { replace = false } = {}) {
  const url = new URL(targetUrl, window.location.origin);
  const path = normalizePath(url.pathname);

  if (STAFF_ROUTES.has(path) && !store.isAdminOrStaff()) {
    store.setRedirectTarget(`${path}${url.search}${url.hash}`);
    store.setRedirectMessage(
      "Please sign in with an Administrator or Library Staff account to access management tools."
    );
    window.history.replaceState({}, "", "/admin-login");
    await renderCurrentRoute();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const wasPortal = PORTAL_ROUTES.has(normalizePath(window.location.pathname));
  const nextHref = `${path}${url.search}${url.hash}`;
  if (replace) {
    window.history.replaceState({}, "", nextHref);
  } else {
    window.history.pushState({}, "", nextHref);
  }
  await renderCurrentRoute();
  if (!(wasPortal && PORTAL_ROUTES.has(path) && !url.hash)) {
    scrollToTargetOrTop(url.hash);
  }
}

async function renderCurrentRoute() {
  const path = normalizePath(window.location.pathname);
  const queryParams = new URLSearchParams(window.location.search);

  if (STAFF_ROUTES.has(path) && !store.isAdminOrStaff()) {
    store.setRedirectTarget(`${path}${window.location.search}`);
    store.setRedirectMessage(
      "Please sign in with an Administrator or Library Staff account to access management tools."
    );
    window.history.replaceState({}, "", "/admin-login");
    return renderCurrentRoute();
  }

  if (store.isStaff() && (path === "/management" || path === "/students" || path === "/borrowing")) {
    const dutyRedirect =
      path === "/borrowing" && store.hasDuty("Circulation Desk")
        ? "/staff-portal?section=borrowings"
        : path === "/students" && store.hasDuty("Reference & Student Support")
        ? "/staff-portal?section=directory"
        : "/staff-portal";
    window.history.replaceState({}, "", dutyRedirect);
    return renderCurrentRoute();
  }

  if (path === "/student-profile") {
    if (!store.user) {
      store.setRedirectMessage("Please sign in to access your KIU Student Library Portal.");
      window.history.replaceState({}, "", "/login?next=%2Fstudent-profile");
      return renderCurrentRoute();
    }
    if (store.isAdmin()) {
      window.history.replaceState({}, "", "/management");
      return renderCurrentRoute();
    }
    if (store.isStaff()) {
      window.history.replaceState({}, "", "/staff-portal");
      return renderCurrentRoute();
    }
    if (!store.isVerifiedStudent()) {
      store.setRedirectMessage(
        "Your registration is currently Pending Verification by KIU Library Administration. Access opens once approved."
      );
      await store.logout();
      window.history.replaceState({}, "", "/login");
      return renderCurrentRoute();
    }
  }

  const appShell = document.getElementById("app-shell");
  const navbarMount = document.getElementById("navbar-mount");
  const footerMount = document.getElementById("footer-mount");
  if (AUTH_ROUTES.has(path)) {
    appShell?.classList.add("is-auth-standalone");
    appShell?.classList.remove("is-portal-workspace");
    if (navbarMount) navbarMount.innerHTML = "";
    if (footerMount) footerMount.innerHTML = "";
  } else if (PORTAL_ROUTES.has(path)) {
    appShell?.classList.remove("is-auth-standalone");
    appShell?.classList.add("is-portal-workspace");
    renderNavbar(path, navigate);
    if (footerMount) footerMount.innerHTML = "";
  } else {
    appShell?.classList.remove("is-auth-standalone");
    appShell?.classList.remove("is-portal-workspace");
    renderNavbar(path, navigate);
    renderFooter(navigate);
  }

  const pageMount = document.getElementById("page-mount");
  if (!pageMount) return;

  if (path === "/") {
    await renderHomePage(pageMount, navigate);
  } else if (path === "/books") {
    await renderBooksPage(pageMount, queryParams, navigate);
  } else if (path === "/student-profile") {
    await renderStudentProfilePage(pageMount, navigate);
  } else if (path === "/students") {
    await renderStudentsAdminPage(pageMount, navigate);
  } else if (path === "/borrowing") {
    await renderBorrowingAdminPage(pageMount, navigate);
  } else if (path === "/staff-portal") {
    await renderStaffPortalPage(pageMount, navigate);
  } else if (path === "/management") {
    await renderAdminManagementPage(pageMount, navigate);
  } else if (path === "/about") {
    renderAboutPage(pageMount, navigate);
  } else if (path === "/login") {
    renderStudentLoginPage(pageMount, navigate);
  } else if (path === "/signup") {
    renderStudentSignupPage(pageMount, navigate);
  } else if (path === "/admin-login") {
    renderAdminLoginPage(pageMount, navigate);
  } else if (path === "/admin-signup") {
    renderAdminSignupPage(pageMount, navigate);
  } else {
    pageMount.innerHTML = `
      <section class="section">
        <div class="container">
          <div class="card scaffold-card">
            <h1>Page Not Found</h1>
            <p style="color:var(--text-muted);">The requested page does not exist.</p>
            <a href="/" class="btn btn-primary" id="not-found-home">Back to Home</a>
          </div>
        </div>
      </section>
    `;
    pageMount.querySelector("#not-found-home")?.addEventListener("click", (e) => {
      e.preventDefault();
      navigate("/");
    });
  }
}

window.addEventListener("popstate", () => {
  renderCurrentRoute();
});

store.subscribe(() => {
  const path = normalizePath(window.location.pathname);
  if (!AUTH_ROUTES.has(path)) {
    renderNavbar(path, navigate);
  }
});

async function bootstrap() {
  await store.syncSession();
  await renderCurrentRoute();
}

bootstrap();
