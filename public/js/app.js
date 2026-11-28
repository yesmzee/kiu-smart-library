import { store } from "./store.js";
import { renderNavbar } from "./components/Navbar.js";
import { renderFooter } from "./components/Footer.js";
import { renderHomePage } from "./pages/HomePage.js";
import { renderBooksPage } from "./pages/BooksPage.js";
import { renderStudentProfilePage } from "./pages/StudentProfilePage.js";
import {
  renderAboutScaffold,
  renderProtectedScaffold,
} from "./pages/ScaffoldPages.js";
import {
  renderAdminLoginPage,
  renderAdminSignupPage,
  renderStudentLoginPage,
  renderStudentSignupPage,
} from "./pages/AuthPages.js";

const STAFF_ROUTES = new Set(["/students", "/borrowing", "/management"]);
const AUTH_ROUTES = new Set(["/login", "/signup", "/admin-login", "/admin-signup"]);

function normalizePath(pathname) {
  if (!pathname || pathname === "/") return "/";
  return pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

export function navigate(targetUrl, { replace = false } = {}) {
  const url = new URL(targetUrl, window.location.origin);
  const path = normalizePath(url.pathname);

  if (STAFF_ROUTES.has(path) && !store.isAdminOrStaff()) {
    store.setRedirectTarget(`${path}${url.search}`);
    store.setRedirectMessage(
      "Please sign in with an Administrator or Library Staff account to access management tools."
    );
    window.history.replaceState({}, "", "/admin-login");
    renderCurrentRoute();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const nextHref = `${path}${url.search}`;
  if (replace) {
    window.history.replaceState({}, "", nextHref);
  } else {
    window.history.pushState({}, "", nextHref);
  }
  renderCurrentRoute();
  window.scrollTo({ top: 0, behavior: "smooth" });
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

  if (path === "/student-profile") {
    if (!store.user) {
      store.setRedirectMessage("Please sign in to access your KIU Student Library Portal.");
      window.history.replaceState({}, "", "/login?next=%2Fstudent-profile");
      return renderCurrentRoute();
    }
    if (store.isAdminOrStaff()) {
      window.history.replaceState({}, "", "/management");
      return renderCurrentRoute();
    }
  }

  const appShell = document.getElementById("app-shell");
  const navbarMount = document.getElementById("navbar-mount");
  const footerMount = document.getElementById("footer-mount");
  if (AUTH_ROUTES.has(path)) {
    appShell?.classList.add("is-auth-standalone");
    if (navbarMount) navbarMount.innerHTML = "";
    if (footerMount) footerMount.innerHTML = "";
  } else {
    appShell?.classList.remove("is-auth-standalone");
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
    await renderProtectedScaffold(
      pageMount,
      {
        title: "Students Directory",
        subtitle: "Manage registered Karakoram International University students and active library memberships.",
        description: "Student registration table, search, department filters, and status controls will be built here next.",
        endpoint: "students",
      },
      navigate
    );
  } else if (path === "/borrowing") {
    await renderProtectedScaffold(
      pageMount,
      {
        title: "Borrowing & Circulation",
        subtitle: "Issue books, track due dates, and process returns.",
        description: "Circulation table, issue/return forms, and overdue tracking will be built here next.",
        endpoint: "borrowing",
      },
      navigate
    );
  } else if (path === "/management") {
    await renderProtectedScaffold(
      pageMount,
      {
        title: "Library Management Dashboard",
        subtitle: "Central administration panel for KIU Smart Library operations.",
        description: "Full administrative CRUD for books, students, borrowings, and announcements will be built here next.",
        endpoint: "management",
      },
      navigate
    );
  } else if (path === "/about") {
    renderAboutScaffold(pageMount, navigate);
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
