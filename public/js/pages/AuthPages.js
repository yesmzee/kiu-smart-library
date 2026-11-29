import { store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";

const AUTH_BG_IMAGE =
  "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1800&q=85";

const EYE_OPEN_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
const EYE_CLOSED_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;
const SUN_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
const MOON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
const SHIELD_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;

function getSafeNextUrl() {
  const raw = new URLSearchParams(window.location.search).get("next") || "";
  if (
    raw.startsWith("/") &&
    !raw.startsWith("//") &&
    !raw.startsWith("/login") &&
    !raw.startsWith("/signup") &&
    !raw.startsWith("/admin-login") &&
    !raw.startsWith("/admin-signup")
  ) {
    return raw;
  }
  return "";
}

function withNextParam(basePath, nextUrl) {
  return nextUrl ? `${basePath}?next=${encodeURIComponent(nextUrl)}` : basePath;
}

const PROGRAMS = [
  "BS Artificial Intelligence",
  "BS Computer Science",
  "BS Information Technology",
  "BS Software Engineering",
  "BS Data Science",
  "BE Civil Engineering",
  "BS Mathematics",
  "BS Physics",
  "MA Literature",
  "BBA",
  "Other",
];

const DEPARTMENTS = [
  "Computer Science & AI",
  "Information Technology",
  "Engineering",
  "Natural Sciences",
  "Mathematics",
  "Literature & Humanities",
  "Management Sciences",
];

const SEMESTERS = Array.from({ length: 8 }, (_, i) => `Semester ${i + 1}`);

function renderAuthBrandLockup() {
  return `
    <div class="auth-brand-lockup">
      <span class="auth-logo-wrap">
        <img src="/assets/kiu%20logo.png" alt="Karakoram International University Logo" class="auth-logo-img" />
      </span>
      <div class="auth-brand-text">
        <span class="auth-brand-title">KIU Smart Library</span>
        <span class="auth-brand-sub">EXCELLENCE · RESEARCH · INNOVATION</span>
      </div>
    </div>
  `;
}

function renderPasswordInput({ id, name, placeholder, autocomplete = "current-password", required = true }) {
  return `
    <div class="password-field-wrap">
      <input
        id="${escapeHtml(id)}"
        name="${escapeHtml(name)}"
        type="password"
        class="form-input password-field-input"
        placeholder="${escapeHtml(placeholder)}"
        autocomplete="${escapeHtml(autocomplete)}"
        ${required ? "required" : ""}
      />
      <button
        type="button"
        class="password-eye-btn"
        data-toggle-password="${escapeHtml(id)}"
        aria-label="Show password"
        aria-pressed="false"
      >
        ${EYE_OPEN_SVG}
      </button>
    </div>
  `;
}

function bindPasswordToggles(root) {
  root.querySelectorAll("[data-toggle-password]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-toggle-password");
      const input = root.querySelector(`#${CSS.escape(targetId)}`);
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.innerHTML = show ? EYE_CLOSED_SVG : EYE_OPEN_SVG;
      btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
      btn.setAttribute("aria-pressed", show ? "true" : "false");
    });
  });
}

function bindAuthNavLinks(root, navigate) {
  root.querySelectorAll("[data-auth-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(el.getAttribute("data-auth-nav"));
    });
  });

  const themeBtn = root.querySelector("#auth-theme-toggle");
  themeBtn?.addEventListener("click", () => {
    const nextTheme = store.toggleTheme();
    themeBtn.innerHTML = `
      ${nextTheme === "dark" ? SUN_SVG : MOON_SVG}
      <span>${nextTheme === "dark" ? "Light Mode" : "Dark Mode"}</span>
    `;
  });
}

function showAuthError(boxEl, content, { isHtml = false } = {}) {
  if (!boxEl) return;
  if (isHtml) {
    boxEl.innerHTML = content;
  } else {
    boxEl.textContent = content;
  }
  boxEl.hidden = false;
  boxEl.classList.remove("is-shaking");
  void boxEl.offsetWidth;
  boxEl.classList.add("is-shaking");
}

function hideBox(boxEl) {
  if (!boxEl) return;
  boxEl.hidden = true;
  boxEl.classList.remove("is-shaking");
}

function evaluatePassword(pw) {
  const hasLen = pw.length >= 8;
  const hasUpper = /[A-Z]/.test(pw);
  const hasNumber = /\d/.test(pw);
  const score = [hasLen, hasUpper, hasNumber, pw.length >= 12 || /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length;
  return {
    hasLen,
    hasUpper,
    hasNumber,
    valid: hasLen && hasUpper && hasNumber,
    level: !pw ? "none" : score <= 1 ? "weak" : score <= 2 ? "medium" : hasLen && hasUpper && hasNumber ? "strong" : "medium",
  };
}

function isValidUniversityEmail(email) {
  return /^[a-z0-9._%+-]+@([a-z0-9-]+\.)?kiu\.edu\.pk$/i.test(String(email || "").trim());
}

function openForgotPasswordModal({ isAdmin = false, prefillIdentifier = "", onResetSuccess } = {}) {
  const mount = document.getElementById("modal-mount");
  if (!mount) return;

  mount.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-reset-title">
      <div class="modal-dialog auth-modal-dialog">
        <div class="modal-header">
          <div>
            <span class="section-kicker" style="margin-bottom:4px;">${isAdmin ? "Staff Account Recovery" : "Student Account Recovery"}</span>
            <h2 id="modal-reset-title" style="font-size:1.3rem;">Reset Password</h2>
          </div>
          <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close">×</button>
        </div>

        <p style="font-size:0.88rem; color:var(--text-muted); margin-top:0; margin-bottom:16px;">
          Enter your ${isAdmin ? "staff username or @kiu.edu.pk email" : "Student ID or @kiu.edu.pk email"} and choose a new password.
        </p>

        <div id="reset-error" class="alert alert-error" hidden></div>
        <div id="reset-success" class="alert alert-success" hidden></div>

        <form id="reset-password-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="rp-ident">${isAdmin ? "Username or Institutional Email" : "Student ID or University Email"}</label>
            <input
              id="rp-ident"
              name="identifier"
              type="text"
              class="form-input"
              value="${escapeHtml(prefillIdentifier)}"
              placeholder="${isAdmin ? "admin@kiu.edu.pk or admin.kiu" : "student@kiu.edu.pk or KIU-2024-CS-101"}"
              required
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="rp-pass">New Password</label>
            ${renderPasswordInput({ id: "rp-pass", name: "newPassword", placeholder: "Minimum 8 chars, 1 uppercase, 1 number", autocomplete: "new-password" })}
          </div>

          <div class="form-group">
            <label class="form-label" for="rp-confirm">Confirm New Password</label>
            ${renderPasswordInput({ id: "rp-confirm", name: "confirmPassword", placeholder: "Re-enter new password", autocomplete: "new-password" })}
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:18px;">
            <button type="button" class="btn btn-outline" id="modal-dismiss-btn">Cancel</button>
            <button type="submit" class="btn btn-auth-primary" id="rp-submit-btn">Update Password</button>
          </div>
        </form>
      </div>
    </div>
  `;

  bindPasswordToggles(mount);

  const close = () => {
    document.removeEventListener("keydown", onKey);
    mount.innerHTML = "";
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

  const form = mount.querySelector("#reset-password-form");
  const errBox = mount.querySelector("#reset-error");
  const okBox = mount.querySelector("#reset-success");
  const submitBtn = mount.querySelector("#rp-submit-btn");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideBox(errBox);
    hideBox(okBox);

    const fd = new FormData(form);
    const identifier = String(fd.get("identifier") || "").trim();
    const newPassword = String(fd.get("newPassword") || "");
    const confirmPassword = String(fd.get("confirmPassword") || "");

    if (!identifier) {
      showAuthError(errBox, "Please enter your email, username, or Student ID.");
      return;
    }
    if (!evaluatePassword(newPassword).valid) {
      showAuthError(errBox, "New password must be at least 8 characters with 1 uppercase letter and 1 number.");
      return;
    }
    if (newPassword !== confirmPassword) {
      showAuthError(errBox, "Passwords do not match.");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Updating...";
    try {
      const res = await store.resetPassword({
        identifier,
        newPassword,
        portal: isAdmin ? "admin" : "student",
      });
      okBox.textContent = res.message || "Password updated successfully!";
      okBox.hidden = false;
      showToast("Password updated! You can now sign in.");
      onResetSuccess?.(identifier);
      setTimeout(close, 1100);
    } catch (err) {
      showAuthError(errBox, err.message || "Could not reset password.");
      submitBtn.disabled = false;
      submitBtn.textContent = "Update Password";
    }
  });
}

function openTermsModal() {
  const mount = document.getElementById("modal-mount");
  if (!mount) return;

  mount.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-terms-title">
      <div class="modal-dialog">
        <div class="modal-header">
          <div>
            <span class="section-kicker" style="margin-bottom:4px;">KIU Central Library Policy</span>
            <h2 id="modal-terms-title" style="font-size:1.28rem;">Smart Library Terms & Conditions</h2>
          </div>
          <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close">×</button>
        </div>

        <div style="font-size:0.9rem; color:var(--text-muted); line-height:1.65; margin-bottom:20px;">
          <p style="margin-top:0;">By registering for a Karakoram International University Smart Library account, you agree to:</p>
          <ul style="padding-left:18px; margin:0; display:flex; flex-direction:column; gap:8px;">
            <li>Use your valid KIU university email and Student ID accurately for circulation records.</li>
            <li>Return borrowed textbooks and reference materials on or before the circulation due date.</li>
            <li>Maintain academic integrity when accessing HEC, IEEE, and digital e-book collections.</li>
            <li>Keep your login credentials confidential and report unauthorized access immediately.</li>
          </ul>
        </div>

        <div style="display:flex; justify-content:flex-end;">
          <button type="button" class="btn btn-auth-primary" id="modal-dismiss-btn">Understood</button>
        </div>
      </div>
    </div>
  `;

  const close = () => {
    document.removeEventListener("keydown", onKey);
    mount.innerHTML = "";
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
}

function renderAuthShell(innerHtml) {
  const isDark = store.theme === "dark";
  return `
    <section class="auth-page-backdrop">
      <img src="${AUTH_BG_IMAGE}" alt="" class="auth-bg-photo" aria-hidden="true" onerror="this.style.display='none'" />
      <div class="auth-bg-overlay" aria-hidden="true"></div>
      <div class="auth-floating-bar">
        <a href="/" class="auth-float-pill" data-auth-nav="/">← Back to Smart Library</a>
        <button
          type="button"
          class="auth-float-theme-btn"
          id="auth-theme-toggle"
          aria-label="Toggle Light/Dark Mode"
          title="Switch Light / Dark Mode"
        >
          ${isDark ? SUN_SVG : MOON_SVG}
          <span>${isDark ? "Light Mode" : "Dark Mode"}</span>
        </button>
      </div>
      <div class="container auth-stage">
        ${innerHtml}
      </div>
    </section>
  `;
}

/* ============================================================
   1. STUDENT LOGIN (/login)
   ============================================================ */
export function renderStudentLoginPage(mount, navigate) {
  const redirectMsg = store.consumeRedirectMessage();
  const nextUrl = getSafeNextUrl();
  const signupHref = withNextParam("/signup", nextUrl);

  mount.innerHTML = renderAuthShell(`
    <div class="card auth-card auth-card--narrow">
      ${renderAuthBrandLockup()}

      <div class="auth-heading-block">
        <span class="role-badge student">Student Portal</span>
        <h1 class="auth-title">Student Login</h1>
        <p class="auth-subtitle">Sign in to access your KIU Smart Library account.</p>
      </div>

      ${redirectMsg ? `<div class="alert alert-warning auth-compact-alert">${escapeHtml(redirectMsg)}</div>` : ""}
      <div id="sl-status-panel" class="auth-status-panel" hidden></div>
      <div id="login-error" class="alert alert-error auth-compact-alert" hidden></div>

      <form id="student-login-form" novalidate>
        <div class="form-group">
          <label class="form-label" for="sl-ident">Student ID / University Email</label>
          <input
            id="sl-ident"
            name="identifier"
            type="text"
            class="form-input"
            placeholder="e.g., 2025-KIU-BS0001 or student@kiu.edu.pk"
            autocomplete="username"
            required
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="sl-pass">Password</label>
          ${renderPasswordInput({ id: "sl-pass", name: "password", placeholder: "Enter your password", autocomplete: "current-password" })}
        </div>

        <div class="auth-options-row">
          <label class="auth-check-label">
            <input type="checkbox" id="sl-remember" name="rememberMe" checked />
            <span>Remember me</span>
          </label>
          <button type="button" class="auth-inline-action" id="forgot-pw-btn">Forgot Password?</button>
        </div>

        <button type="submit" class="btn btn-auth-primary auth-submit-btn" id="sl-submit-btn">
          <span>Sign In</span>
          <span class="arrow-shift">→</span>
        </button>
      </form>

      <div class="auth-footer-links">
        <p class="auth-switch-line">
          Don't have an account?
          <a href="${escapeHtml(signupHref)}" class="auth-gold-link" data-auth-nav="${escapeHtml(signupHref)}">Create Student Account</a>
        </p>
        <div class="auth-divider"><span>or</span></div>
        <p class="auth-switch-line">
          Library Staff or Administrator?
          <a href="/admin-login" class="auth-teal-link" data-auth-nav="/admin-login">Sign in to Admin Portal →</a>
        </p>
      </div>

      <div class="auth-demo-pill">
        <div class="auth-demo-info">
          <span class="auth-demo-label">Demo:</span>
          <code>zeeshan.ali@kiu.edu.pk</code> / <code>Student@123</code>
        </div>
        <button type="button" class="btn btn-outline btn-sm auth-demo-fill-btn" id="fill-student-demo">Fill Demo</button>
      </div>
    </div>
  `);

  bindPasswordToggles(mount);
  bindAuthNavLinks(mount, navigate);

  const form = mount.querySelector("#student-login-form");
  const identInput = mount.querySelector("#sl-ident");
  const passInput = mount.querySelector("#sl-pass");
  const rememberInput = mount.querySelector("#sl-remember");
  const errBox = mount.querySelector("#login-error");
  const statusPanel = mount.querySelector("#sl-status-panel");
  const submitBtn = mount.querySelector("#sl-submit-btn");

  const hideAllNotices = () => {
    hideBox(errBox);
    if (statusPanel) {
      statusPanel.hidden = true;
      statusPanel.className = "auth-status-panel";
      statusPanel.innerHTML = "";
    }
  };

  mount.querySelector("#fill-student-demo")?.addEventListener("click", () => {
    if (identInput) identInput.value = "zeeshan.ali@kiu.edu.pk";
    if (passInput) passInput.value = "Student@123";
    hideAllNotices();
    identInput?.focus();
  });

  mount.querySelector("#forgot-pw-btn")?.addEventListener("click", () => {
    openForgotPasswordModal({
      isAdmin: false,
      prefillIdentifier: identInput?.value.trim() || "",
      onResetSuccess: (idVal) => {
        if (identInput && !identInput.value.trim()) identInput.value = idVal;
      },
    });
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideAllNotices();

    const identifier = (identInput?.value || "").trim();
    const password = passInput?.value || "";
    const rememberMe = Boolean(rememberInput?.checked);

    if (!identifier || !password) {
      showAuthError(errBox, "Please enter your Student ID / University Email and password.");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span>Signing In...</span>`;
    try {
      const user = await store.studentLogin({ identifier, password, rememberMe });
      showToast(`Welcome back, ${user.fullName}!`);
      navigate(nextUrl || "/student-profile");
    } catch (err) {
      if (err.code === "PENDING_ADMIN_VERIFICATION" || err.code === "EMAIL_OTP_PENDING") {
        const sid = err.data?.studentId || identifier;
        if (statusPanel) {
          statusPanel.className = "auth-status-panel is-pending";
          statusPanel.innerHTML = `
            <div class="auth-status-badge">STATUS: PENDING VERIFICATION</div>
            <strong>${err.code === "EMAIL_OTP_PENDING" ? "Email OTP &amp; Library Verification Pending" : "Awaiting KIU Library Administration Verification"}</strong>
            <p>
              ${
                err.code === "EMAIL_OTP_PENDING"
                  ? escapeHtml(err.message)
                  : `Your registration (<code>${escapeHtml(sid)}</code>) is currently <strong>Pending Verification</strong> by KIU Library Administration. Full Student Portal &amp; Catalog access will unlock once verified.`
              }
            </p>
          `;
          statusPanel.hidden = false;
        }
      } else if (err.code === "VERIFICATION_REJECTED") {
        const sid = err.data?.studentId || identifier;
        const reason = err.data?.rejectionReason || "";
        if (statusPanel) {
          statusPanel.className = "auth-status-panel is-rejected";
          statusPanel.innerHTML = `
            <div class="auth-status-badge is-rejected">STATUS: REJECTED</div>
            <strong>Student Registration Rejected (${escapeHtml(sid)})</strong>
            <p>
              ${escapeHtml(reason || "Your student registration was declined by KIU Library Administration.")}
              Please contact the KIU Central Library Reference &amp; Student Support Desk for assistance.
            </p>
          `;
          statusPanel.hidden = false;
        }
      } else if (err.code === "ADMIN_ACCOUNT") {
        showAuthError(
          errBox,
          `${escapeHtml(err.message)} <a href="/admin-login" class="auth-err-link" data-auth-nav="/admin-login">Sign in at Admin Portal →</a>`,
          { isHtml: true }
        );
        bindAuthNavLinks(errBox, navigate);
      } else {
        showAuthError(errBox, err.message || "Invalid student ID or password. Please check your credentials and try again.");
      }
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span>Sign In</span><span class="arrow-shift">→</span>`;
    }
  });
}

/* ============================================================
   2. STUDENT SIGN UP (/signup) + 6-DIGIT OTP VERIFICATION
   ============================================================ */
export function renderStudentSignupPage(mount, navigate) {
  let pendingStudent = null;
  const nextUrl = getSafeNextUrl();
  const loginHref = withNextParam("/login", nextUrl);

  mount.innerHTML = renderAuthShell(`
    <div class="card auth-card auth-card--wide">
      <div class="auth-top-bar">
        <a href="${escapeHtml(loginHref)}" class="auth-back-link" data-auth-nav="${escapeHtml(loginHref)}">← Student Login</a>
        <span class="role-badge student">Student Registration</span>
      </div>

      ${renderAuthBrandLockup()}

      <div class="auth-heading-block">
        <h1 class="auth-title" id="su-heading">Create Your Student Account</h1>
        <p class="auth-subtitle" id="su-subheading">Register to access your personal KIU Smart Library portal.</p>
      </div>

      <div id="signup-success" class="alert alert-success" hidden></div>
      <div id="signup-error" class="alert alert-error" hidden></div>

      <!-- Step 1: 2-Column Registration Form -->
      <form id="student-signup-form" novalidate>
        <div class="auth-grid-2">
          <div class="form-group">
            <label class="form-label" for="su-name">Full Name</label>
            <input id="su-name" name="fullName" type="text" class="form-input" placeholder="e.g., Ali Raza" required />
          </div>

          <div class="form-group">
            <label class="form-label" for="su-email">University Email</label>
            <input id="su-email" name="email" type="email" class="form-input" placeholder="name@kiu.edu.pk" required />
            <div class="field-hint-error" id="su-email-err" hidden>Please use a valid university email address (@kiu.edu.pk).</div>
          </div>

          <div class="form-group">
            <label class="form-label" for="su-sid">Student ID</label>
            <input id="su-sid" name="studentId" type="text" class="form-input" placeholder="e.g., 2025-KIU-BS0042" required />
            <div class="field-hint-muted">Format: <code>YYYY-KIU-XX0000</code> (e.g., <code>2025-KIU-BS0042</code>, <code>2024-KIU-BE0108</code>)</div>
          </div>

          <div class="form-group">
            <label class="form-label" for="su-program">Program</label>
            <select id="su-program" name="program" class="form-select" required>
              <option value="">Select your program</option>
              ${PROGRAMS.map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("")}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="su-dept">Department</label>
            <select id="su-dept" name="department" class="form-select" required>
              <option value="">Select department</option>
              ${DEPARTMENTS.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join("")}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="su-sem">Semester / Year</label>
            <select id="su-sem" name="semester" class="form-select" required>
              <option value="">Select semester</option>
              ${SEMESTERS.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("")}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="su-pass">Password</label>
            ${renderPasswordInput({ id: "su-pass", name: "password", placeholder: "Create a strong password", autocomplete: "new-password" })}
            <ul class="pw-checklist" id="su-pw-checklist">
              <li data-req="len"><span class="pw-req-icon">○</span> Minimum 8 characters</li>
              <li data-req="upper"><span class="pw-req-icon">○</span> One uppercase letter</li>
              <li data-req="num"><span class="pw-req-icon">○</span> One number</li>
            </ul>
          </div>

          <div class="form-group">
            <label class="form-label" for="su-confirm">Confirm Password</label>
            ${renderPasswordInput({ id: "su-confirm", name: "confirmPassword", placeholder: "Confirm password", autocomplete: "new-password" })}
            <div class="field-hint-error" id="su-confirm-err" hidden>Passwords do not match.</div>

            <div class="auth-info-callout">
              <span class="auth-info-icon" aria-hidden="true">i</span>
              <span>Your KIU Smart Library account gives you access to personal borrowing history, reservations, and due-date alerts.</span>
            </div>
          </div>
        </div>

        <label class="auth-terms-row">
          <input type="checkbox" id="su-terms" />
          <span>
            I agree to the Smart Library
            <button type="button" class="auth-inline-action" id="open-terms-btn">terms and conditions</button>
          </span>
        </label>

        <button type="submit" class="btn btn-auth-primary auth-submit-btn" id="su-submit-btn">
          <span>Create Account</span>
          <span class="arrow-shift">→</span>
        </button>
      </form>

      <!-- Step 2: Interactive 6-Digit Email Verification -->
      <div id="student-otp-step" class="otp-step-panel" hidden>
        <div class="otp-demo-inbox" id="otp-demo-inbox">
          <div>
            <strong>Local Demo University Inbox:</strong> Verification code for <span id="otp-email-label"></span>
            <div class="otp-demo-code-line">
              Code: <code id="otp-demo-code">000000</code>
            </div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="otp-autofill-btn">Auto-Fill Code</button>
        </div>

        <form id="student-otp-form" novalidate>
          <div class="otp-inputs-row" id="otp-inputs-row" role="group" aria-label="6-digit verification code">
            ${Array.from({ length: 6 }, (_, i) => `<input type="text" inputmode="numeric" maxlength="1" class="otp-box" data-otp-idx="${i}" aria-label="Digit ${i + 1}" />`).join("")}
          </div>

          <button type="submit" class="btn btn-auth-primary auth-submit-btn" id="otp-verify-btn">
            <span>Verify Account</span>
            <span class="arrow-shift">→</span>
          </button>

          <div class="otp-actions-footer">
            <button type="button" class="auth-inline-action" id="otp-resend-btn">Resend Verification Code</button>
          </div>
        </form>
      </div>

      <!-- Step 3: Account Pending Library Verification -->
      <div id="student-pending-verification-panel" class="pending-verify-panel" hidden>
        <div class="pending-verify-badge">STATUS · PENDING LIBRARY VERIFICATION</div>
        <div class="pending-verify-icon" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
        </div>
        <h2>Account Pending Library Verification</h2>
        <p id="pv-message-text">
          Your KIU Smart Library registration (<code id="pv-student-id">2025-KIU-BS0000</code>) has been submitted and is currently awaiting verification by KIU Library Administration. You will be assigned full Student Portal access once verified.
        </p>
        <div class="pending-verify-meta" id="pv-meta-box"></div>
        <div class="pending-verify-actions">
          <a href="/login" class="btn btn-auth-primary" data-auth-nav="/login">← Back to Student Login</a>
          <a href="/" class="btn btn-outline" data-auth-nav="/">Explore KIU Library Home</a>
        </div>
      </div>

      <div class="auth-footer-links">
        <p class="auth-switch-line">
          Already registered?
          <a href="/login" class="auth-gold-link" data-auth-nav="/login">Sign In to Student Portal</a>
        </p>
      </div>
    </div>
  `);

  bindPasswordToggles(mount);
  bindAuthNavLinks(mount, navigate);

  const step1Form = mount.querySelector("#student-signup-form");
  const otpPanel = mount.querySelector("#student-otp-step");
  const otpForm = mount.querySelector("#student-otp-form");
  const headingEl = mount.querySelector("#su-heading");
  const subheadingEl = mount.querySelector("#su-subheading");
  const errBox = mount.querySelector("#signup-error");
  const okBox = mount.querySelector("#signup-success");

  const emailInput = mount.querySelector("#su-email");
  const emailErr = mount.querySelector("#su-email-err");
  const passInput = mount.querySelector("#su-pass");
  const confirmInput = mount.querySelector("#su-confirm");
  const confirmErr = mount.querySelector("#su-confirm-err");
  const termsCheck = mount.querySelector("#su-terms");
  const submitBtn = mount.querySelector("#su-submit-btn");

  mount.querySelector("#open-terms-btn")?.addEventListener("click", openTermsModal);

  const updateChecklist = () => {
    const res = evaluatePassword(passInput?.value || "");
    const map = { len: res.hasLen, upper: res.hasUpper, num: res.hasNumber };
    mount.querySelectorAll("#su-pw-checklist [data-req]").forEach((li) => {
      const ok = Boolean(map[li.getAttribute("data-req")]);
      li.classList.toggle("is-met", ok);
      const icon = li.querySelector(".pw-req-icon");
      if (icon) icon.textContent = ok ? "✓" : "○";
    });
  };

  const checkConfirmLive = () => {
    const pw = passInput?.value || "";
    const cpw = confirmInput?.value || "";
    if (!cpw) {
      confirmErr.hidden = true;
      confirmInput?.classList.remove("input-invalid");
      return true;
    }
    const match = pw === cpw;
    confirmErr.hidden = match;
    confirmInput?.classList.toggle("input-invalid", !match);
    return match;
  };

  emailInput?.addEventListener("blur", () => {
    const val = emailInput.value.trim();
    if (!val) {
      emailErr.hidden = true;
      emailInput.classList.remove("input-invalid");
      return;
    }
    const ok = isValidUniversityEmail(val);
    emailErr.hidden = ok;
    emailInput.classList.toggle("input-invalid", !ok);
  });

  emailInput?.addEventListener("input", () => {
    if (!emailErr.hidden && isValidUniversityEmail(emailInput.value)) {
      emailErr.hidden = true;
      emailInput.classList.remove("input-invalid");
    }
  });

  passInput?.addEventListener("input", () => {
    updateChecklist();
    checkConfirmLive();
  });
  confirmInput?.addEventListener("input", checkConfirmLive);

  // OTP boxes behavior
  const otpBoxes = Array.from(mount.querySelectorAll(".otp-box"));
  const getOtpValue = () => otpBoxes.map((b) => b.value.trim()).join("");
  const setOtpValue = (code) => {
    const digits = String(code || "").replace(/\D/g, "").slice(0, 6);
    otpBoxes.forEach((b, i) => {
      b.value = digits[i] || "";
    });
    const focusIdx = Math.min(digits.length, 5);
    otpBoxes[focusIdx]?.focus();
  };

  otpBoxes.forEach((box, idx) => {
    box.addEventListener("input", (e) => {
      const clean = box.value.replace(/\D/g, "");
      if (clean.length > 1) {
        setOtpValue(clean);
        return;
      }
      box.value = clean;
      if (clean && idx < otpBoxes.length - 1) {
        otpBoxes[idx + 1].focus();
      }
    });

    box.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !box.value && idx > 0) {
        otpBoxes[idx - 1].focus();
        otpBoxes[idx - 1].value = "";
      } else if (e.key === "ArrowLeft" && idx > 0) {
        e.preventDefault();
        otpBoxes[idx - 1].focus();
      } else if (e.key === "ArrowRight" && idx < otpBoxes.length - 1) {
        e.preventDefault();
        otpBoxes[idx + 1].focus();
      }
    });

    box.addEventListener("paste", (e) => {
      const pasted = (e.clipboardData?.getData("text") || "").replace(/\D/g, "");
      if (pasted) {
        e.preventDefault();
        setOtpValue(pasted);
      }
    });
  });

  step1Form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideBox(errBox);
    hideBox(okBox);

    const fd = new FormData(step1Form);
    const fullName = String(fd.get("fullName") || "").trim();
    const email = String(fd.get("email") || "").trim();
    const studentId = String(fd.get("studentId") || "").trim().toUpperCase();
    const program = String(fd.get("program") || "").trim();
    const department = String(fd.get("department") || "").trim();
    const semester = String(fd.get("semester") || "").trim();
    const password = String(fd.get("password") || "");
    const confirmPassword = String(fd.get("confirmPassword") || "");

    if (!fullName || !email || !studentId || !program || !department || !semester) {
      showAuthError(errBox, "Please fill in all required student registration fields.");
      return;
    }
    if (!/^\d{4}-KIU-[A-Z]{2}\d{4}$/.test(studentId)) {
      showAuthError(errBox, "Student ID must follow YYYY-KIU-XX0000 (e.g., 2025-KIU-BS0042).");
      return;
    }
    if (!isValidUniversityEmail(email)) {
      emailErr.hidden = false;
      emailInput?.classList.add("input-invalid");
      showAuthError(errBox, "Please use a valid university email address (@kiu.edu.pk).");
      return;
    }
    if (!evaluatePassword(password).valid) {
      showAuthError(errBox, "Password must be at least 8 characters with 1 uppercase letter and 1 number.");
      return;
    }
    if (password !== confirmPassword) {
      confirmErr.hidden = false;
      confirmInput?.classList.add("input-invalid");
      showAuthError(errBox, "Passwords do not match.");
      return;
    }
    if (!termsCheck?.checked) {
      showAuthError(errBox, "Please agree to the Smart Library terms and conditions to continue.");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span>Creating Account...</span>`;
    try {
      const res = await store.studentSignup({
        fullName,
        email,
        studentId,
        program,
        department,
        semester,
        password,
      });

      pendingStudent = {
        email: res.user?.email || email,
        studentId: res.user?.studentId || studentId,
        code: res.verificationCode,
      };

      step1Form.hidden = true;
      otpPanel.hidden = false;
      headingEl.textContent = "Verify your university email";
      subheadingEl.textContent = `Enter the 6-digit verification code sent to ${pendingStudent.email}.`;
      okBox.textContent = "Account created successfully. Please verify your email.";
      okBox.hidden = false;

      mount.querySelector("#otp-email-label").textContent = pendingStudent.email;
      mount.querySelector("#otp-demo-code").textContent = pendingStudent.code;
      otpBoxes[0]?.focus();
    } catch (err) {
      showAuthError(errBox, err.message || "Unable to create student account.");
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span>Create Account</span><span class="arrow-shift">→</span>`;
    }
  });

  mount.querySelector("#otp-autofill-btn")?.addEventListener("click", () => {
    if (pendingStudent?.code) {
      setOtpValue(pendingStudent.code);
      hideBox(errBox);
    }
  });

  mount.querySelector("#otp-resend-btn")?.addEventListener("click", async () => {
    if (!pendingStudent) return;
    hideBox(errBox);
    try {
      const res = await store.resendStudentOtp({
        email: pendingStudent.email,
        studentId: pendingStudent.studentId,
      });
      pendingStudent.code = res.verificationCode;
      mount.querySelector("#otp-demo-code").textContent = res.verificationCode;
      showToast("A new 6-digit verification code was generated.");
    } catch (err) {
      showAuthError(errBox, err.message || "Could not resend verification code.");
    }
  });

  const verifyBtn = mount.querySelector("#otp-verify-btn");
  const pendingPanel = mount.querySelector("#student-pending-verification-panel");
  otpForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideBox(errBox);
    if (!pendingStudent) return;

    const code = getOtpValue();
    if (code.length !== 6) {
      showAuthError(errBox, "Please enter all 6 digits of your verification code.");
      return;
    }

    verifyBtn.disabled = true;
    verifyBtn.innerHTML = `<span>Verifying...</span>`;
    try {
      const verifyRes = await store.verifyStudentOtp({
        email: pendingStudent.email,
        studentId: pendingStudent.studentId,
        code,
        rememberMe: true,
      });
      if (verifyRes.pendingVerification) {
        const regUser = verifyRes.user || {};
        const sid = regUser.studentId || pendingStudent.studentId;
        otpPanel.hidden = true;
        hideBox(okBox);
        hideBox(errBox);
        headingEl.textContent = "Registration Submitted";
        subheadingEl.textContent = "Email confirmed — awaiting KIU Library Administration review.";
        const sidEl = mount.querySelector("#pv-student-id");
        if (sidEl) sidEl.textContent = sid;
        const msgEl = mount.querySelector("#pv-message-text");
        if (msgEl) {
          msgEl.innerHTML = `Your KIU Smart Library registration (<code>${escapeHtml(sid)}</code>) has been submitted and is currently awaiting verification by KIU Library Administration. You will be assigned full Student Portal access once verified.`;
        }
        const metaEl = mount.querySelector("#pv-meta-box");
        if (metaEl) {
          metaEl.innerHTML = `
            <div><span>Student Name</span><strong>${escapeHtml(regUser.fullName || "")}</strong></div>
            <div><span>University Email</span><strong>${escapeHtml(regUser.email || pendingStudent.email)}</strong></div>
            <div><span>Program</span><strong>${escapeHtml(regUser.program || "KIU Undergraduate")}</strong></div>
            <div><span>Portal Status</span><strong class="pv-status-tag">Pending Verification</strong></div>
          `;
        }
        if (pendingPanel) pendingPanel.hidden = false;
        showToast("Email verified! Account submitted for KIU Library verification.");
        return;
      }
      showToast(`Email verified! Welcome to KIU Smart Library, ${verifyRes.user?.fullName || "Student"}.`);
      navigate(nextUrl || "/student-profile");
    } catch (err) {
      showAuthError(errBox, err.message || "Invalid verification code.");
      verifyBtn.disabled = false;
      verifyBtn.innerHTML = `<span>Verify Account</span><span class="arrow-shift">→</span>`;
    }
  });
}

/* ============================================================
   3. ADMIN SIGN IN (/admin-login)
   ============================================================ */
export function renderAdminLoginPage(mount, navigate) {
  const redirectMsg = store.consumeRedirectMessage();
  const compactNoticeHtml = redirectMsg
    ? `<div class="auth-security-banner auth-security-banner--warn">${SHIELD_SVG}<span>${escapeHtml(redirectMsg)}</span></div>`
    : `<div class="auth-security-banner">${SHIELD_SVG}<span>Protected Management Portal — Authorized KIU Library Personnel Only.</span></div>`;

  mount.innerHTML = renderAuthShell(`
    <div class="card auth-card auth-card--narrow">
      ${renderAuthBrandLockup()}

      <div class="auth-heading-block">
        <span class="role-badge admin">Admin Portal</span>
        <h1 class="auth-title">Admin Sign In</h1>
        <p class="auth-subtitle">Sign in to manage the KIU Smart Library system.</p>
      </div>

      ${compactNoticeHtml}
      <div id="admin-login-error" class="alert alert-error auth-compact-alert" hidden></div>

      <form id="admin-login-form" novalidate>
        <div class="form-group">
          <label class="form-label" for="al-ident">Username or Email</label>
          <input
            id="al-ident"
            name="identifier"
            type="text"
            class="form-input"
            placeholder="admin@kiu.edu.pk or admin.kiu"
            autocomplete="username"
            required
          />
        </div>

        <div class="form-group">
          <label class="form-label" for="al-pass">Password</label>
          ${renderPasswordInput({ id: "al-pass", name: "password", placeholder: "Enter staff password", autocomplete: "current-password" })}
        </div>

        <div class="auth-options-row">
          <label class="auth-check-label">
            <input type="checkbox" id="al-remember" name="rememberMe" checked />
            <span>Remember me</span>
          </label>
          <button type="button" class="auth-inline-action" id="admin-forgot-btn">Forgot Password?</button>
        </div>

        <button type="submit" class="btn btn-auth-primary auth-submit-btn" id="al-submit-btn">
          <span>Sign In</span>
          <span class="arrow-shift">→</span>
        </button>
      </form>

      <div class="auth-footer-links">
        <p class="auth-switch-line">
          Need a staff account?
          <a href="/admin-signup" class="auth-gold-link" data-auth-nav="/admin-signup">Create Staff Account</a>
        </p>
        <div class="auth-divider"><span>or</span></div>
        <p class="auth-switch-line">
          <a href="/login" class="auth-teal-link" data-auth-nav="/login">← Student Login</a>
        </p>
      </div>

      <div class="auth-demo-stack">
        <div class="auth-demo-head">
          <span class="auth-demo-label">Quick Demo Access (Click to Auto-Fill):</span>
          <code>Admin@123 / Staff@123</code>
        </div>
        <div class="auth-demo-pills-row">
          <button type="button" class="auth-duty-fill-btn is-admin" data-demo-fill="admin@kiu.edu.pk|Admin@123">Super Admin</button>
          <button type="button" class="auth-duty-fill-btn is-teal" data-demo-fill="circulation.staff@kiu.edu.pk|Staff@123">Circulation Desk</button>
          <button type="button" class="auth-duty-fill-btn is-navy" data-demo-fill="catalog.staff@kiu.edu.pk|Staff@123">Technical &amp; Cataloging</button>
          <button type="button" class="auth-duty-fill-btn is-gold" data-demo-fill="reference.staff@kiu.edu.pk|Staff@123">Reference &amp; Support</button>
        </div>
      </div>
    </div>
  `);

  bindPasswordToggles(mount);
  bindAuthNavLinks(mount, navigate);

  const form = mount.querySelector("#admin-login-form");
  const identInput = mount.querySelector("#al-ident");
  const passInput = mount.querySelector("#al-pass");
  const rememberInput = mount.querySelector("#al-remember");
  const errBox = mount.querySelector("#admin-login-error");
  const submitBtn = mount.querySelector("#al-submit-btn");

  mount.querySelectorAll("[data-demo-fill]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [demoId, demoPw] = (btn.getAttribute("data-demo-fill") || "").split("|");
      if (identInput) identInput.value = demoId || "";
      if (passInput) passInput.value = demoPw || "";
      hideBox(errBox);
      identInput?.focus();
    });
  });

  mount.querySelector("#admin-forgot-btn")?.addEventListener("click", () => {
    openForgotPasswordModal({
      isAdmin: true,
      prefillIdentifier: identInput?.value.trim() || "",
      onResetSuccess: (idVal) => {
        if (identInput && !identInput.value.trim()) identInput.value = idVal;
      },
    });
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideBox(errBox);

    const identifier = (identInput?.value || "").trim();
    const password = passInput?.value || "";
    const rememberMe = Boolean(rememberInput?.checked);

    if (!identifier || !password) {
      showAuthError(errBox, "Please enter your username or email and password.");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span>Signing In...</span>`;
    try {
      const user = await store.adminLogin({ identifier, password, rememberMe });
      const fallbackTarget = user.role === "admin" ? "/management" : "/staff-portal";
      const storedTarget = store.consumeRedirectTarget("");
      const target =
        user.role === "admin"
          ? storedTarget || "/management"
          : storedTarget && storedTarget.startsWith("/staff-portal")
          ? storedTarget
          : "/staff-portal";
      showToast(`Welcome back, ${user.fullName}!`);
      navigate(target || fallbackTarget);
    } catch (err) {
      showAuthError(errBox, err.message || "Invalid username or password. Please try again.");
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span>Sign In</span><span class="arrow-shift">→</span>`;
    }
  });
}

/* ============================================================
   4. CREATE STAFF ACCOUNT (/admin-signup)
   ============================================================ */
export function renderAdminSignupPage(mount, navigate) {
  mount.innerHTML = renderAuthShell(`
    <div class="card auth-card auth-card--wide">
      <div class="auth-top-bar">
        <a href="/admin-login" class="auth-back-link" data-auth-nav="/admin-login">← Back to Admin Login</a>
        <span class="role-badge admin">Staff Registration</span>
      </div>

      ${renderAuthBrandLockup()}

      <div class="auth-heading-block">
        <h1 class="auth-title">Create Staff Account</h1>
        <p class="auth-subtitle">Create an authorized account for access to the Smart Library management system.</p>
      </div>

      <div id="as-success" class="alert alert-success" hidden></div>
      <div id="as-error" class="alert alert-error" hidden></div>

      <form id="admin-signup-form" novalidate>
        <div class="auth-grid-2">
          <div class="form-group">
            <label class="form-label" for="as-name">Full Name</label>
            <input id="as-name" name="fullName" type="text" class="form-input" placeholder="Enter full name" required />
          </div>

          <div class="form-group">
            <label class="form-label" for="as-username">Username</label>
            <input id="as-username" name="username" type="text" class="form-input" placeholder="Choose a username" required />
          </div>

          <div class="form-group">
            <label class="form-label" for="as-email">Institutional Email</label>
            <input id="as-email" name="email" type="email" class="form-input" placeholder="name@kiu.edu.pk" required />
            <div class="field-hint-error" id="as-email-err" hidden>Please enter a valid @kiu.edu.pk institutional email address.</div>
          </div>

          <div class="form-group">
            <label class="form-label" for="as-role">Account Role</label>
            <div class="auth-role-toggle" id="as-role-toggle" role="group" aria-label="Account Role">
              <button type="button" class="auth-role-pill is-active" data-role-opt="Library Staff">Library Staff</button>
              <button type="button" class="auth-role-pill" data-role-opt="Administrator">Administrator</button>
            </div>
            <input type="hidden" id="as-role" name="role" value="Library Staff" />
          </div>

          <div class="form-group" id="as-duty-group">
            <label class="form-label" for="as-duty">Assigned Library Section / Duty</label>
            <select id="as-duty" name="staffDuty" class="form-select" required>
              <option value="Circulation Desk">Circulation Desk (Borrow Approvals, Issue/Return &amp; Overdue)</option>
              <option value="Technical &amp; Cataloging">Technical &amp; Cataloging (Catalog CRUD &amp; Book Requests)</option>
              <option value="Reference &amp; Student Support">Reference &amp; Student Support (Student Verifications &amp; Inquiries)</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="as-code">Staff Authorization Code</label>
            <input id="as-code" name="staffCode" type="text" class="form-input" placeholder="Enter staff authorization code" required />
            <div class="field-hint-muted">Demo code: <code>KIU-STAFF-2026</code></div>
          </div>

          <div class="form-group">
            <label class="form-label" for="as-pass">Password</label>
            ${renderPasswordInput({ id: "as-pass", name: "password", placeholder: "Create a strong password", autocomplete: "new-password" })}
            <div class="strength-meter" id="as-strength-meter">
              <div class="strength-bars">
                <span class="strength-seg" data-seg="1"></span>
                <span class="strength-seg" data-seg="2"></span>
                <span class="strength-seg" data-seg="3"></span>
              </div>
              <span class="strength-label" id="as-strength-label">Enter a password</span>
            </div>
            <ul class="pw-checklist" id="as-pw-checklist">
              <li data-req="len"><span class="pw-req-icon">○</span> Minimum 8 characters</li>
              <li data-req="upper"><span class="pw-req-icon">○</span> Contains uppercase letter</li>
              <li data-req="num"><span class="pw-req-icon">○</span> Contains a number</li>
            </ul>
          </div>

          <div class="form-group">
            <label class="form-label" for="as-confirm">Confirm Password</label>
            ${renderPasswordInput({ id: "as-confirm", name: "confirmPassword", placeholder: "Confirm password", autocomplete: "new-password" })}
            <div class="field-hint-error" id="as-confirm-err" hidden>Passwords do not match.</div>
          </div>
        </div>

        <div class="auth-btn-pair">
          <button type="submit" class="btn btn-auth-primary auth-submit-btn" id="as-submit-btn">
            <span>Create Account</span>
            <span class="arrow-shift">→</span>
          </button>
          <a href="/admin-login" class="btn btn-outline auth-cancel-btn" data-auth-nav="/admin-login">Cancel</a>
        </div>
      </form>

      <p class="auth-bottom-notice">
        Only authorized library personnel should create or receive management accounts.
      </p>
    </div>
  `);

  bindPasswordToggles(mount);
  bindAuthNavLinks(mount, navigate);

  const form = mount.querySelector("#admin-signup-form");
  const roleHidden = mount.querySelector("#as-role");
  const dutyGroup = mount.querySelector("#as-duty-group");
  const dutySelect = mount.querySelector("#as-duty");
  mount.querySelectorAll("[data-role-opt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const selectedRole = btn.getAttribute("data-role-opt") || "Library Staff";
      if (roleHidden) roleHidden.value = selectedRole;
      mount.querySelectorAll("[data-role-opt]").forEach((b) => b.classList.toggle("is-active", b === btn));
      if (dutyGroup) {
        dutyGroup.hidden = selectedRole === "Administrator";
      }
      if (dutySelect) {
        dutySelect.required = selectedRole !== "Administrator";
      }
    });
  });

  const emailInput = mount.querySelector("#as-email");
  const emailErr = mount.querySelector("#as-email-err");
  const passInput = mount.querySelector("#as-pass");
  const confirmInput = mount.querySelector("#as-confirm");
  const confirmErr = mount.querySelector("#as-confirm-err");
  const errBox = mount.querySelector("#as-error");
  const okBox = mount.querySelector("#as-success");
  const submitBtn = mount.querySelector("#as-submit-btn");
  const meter = mount.querySelector("#as-strength-meter");
  const strengthLabel = mount.querySelector("#as-strength-label");

  const updateStrength = () => {
    const pw = passInput?.value || "";
    const res = evaluatePassword(pw);

    const map = { len: res.hasLen, upper: res.hasUpper, num: res.hasNumber };
    mount.querySelectorAll("#as-pw-checklist [data-req]").forEach((li) => {
      const ok = Boolean(map[li.getAttribute("data-req")]);
      li.classList.toggle("is-met", ok);
      const icon = li.querySelector(".pw-req-icon");
      if (icon) icon.textContent = ok ? "✓" : "○";
    });

    if (meter && strengthLabel) {
      meter.dataset.level = res.level;
      strengthLabel.textContent =
        res.level === "none"
          ? "Enter a password"
          : res.level === "weak"
          ? "Weak"
          : res.level === "medium"
          ? "Medium"
          : "Strong";
    }
  };

  const checkConfirmLive = () => {
    const pw = passInput?.value || "";
    const cpw = confirmInput?.value || "";
    if (!cpw) {
      confirmErr.hidden = true;
      confirmInput?.classList.remove("input-invalid");
      return true;
    }
    const match = pw === cpw;
    confirmErr.hidden = match;
    confirmInput?.classList.toggle("input-invalid", !match);
    return match;
  };

  emailInput?.addEventListener("blur", () => {
    const val = emailInput.value.trim();
    if (!val) {
      emailErr.hidden = true;
      emailInput.classList.remove("input-invalid");
      return;
    }
    const ok = isValidUniversityEmail(val);
    emailErr.hidden = ok;
    emailInput.classList.toggle("input-invalid", !ok);
  });

  emailInput?.addEventListener("input", () => {
    if (!emailErr.hidden && isValidUniversityEmail(emailInput.value)) {
      emailErr.hidden = true;
      emailInput.classList.remove("input-invalid");
    }
  });

  passInput?.addEventListener("input", () => {
    updateStrength();
    checkConfirmLive();
  });
  confirmInput?.addEventListener("input", checkConfirmLive);

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideBox(errBox);
    hideBox(okBox);

    const fd = new FormData(form);
    const fullName = String(fd.get("fullName") || "").trim();
    const username = String(fd.get("username") || "").trim();
    const email = String(fd.get("email") || "").trim();
    const role = String(fd.get("role") || "Library Staff").trim();
    const staffDuty = role === "Administrator" ? "Super Admin" : String(fd.get("staffDuty") || "").trim();
    const staffCode = String(fd.get("staffCode") || "").trim();
    const password = String(fd.get("password") || "");
    const confirmPassword = String(fd.get("confirmPassword") || "");

    if (!fullName || !username || !email || !staffCode || (role !== "Administrator" && !staffDuty)) {
      showAuthError(errBox, "Please complete all required staff registration fields and select an assigned section.");
      return;
    }
    if (!isValidUniversityEmail(email)) {
      emailErr.hidden = false;
      emailInput?.classList.add("input-invalid");
      showAuthError(errBox, "Please enter a valid @kiu.edu.pk institutional email address.");
      return;
    }
    if (!evaluatePassword(password).valid) {
      showAuthError(errBox, "Password must be at least 8 characters with 1 uppercase letter and 1 number.");
      return;
    }
    if (password !== confirmPassword) {
      confirmErr.hidden = false;
      confirmInput?.classList.add("input-invalid");
      showAuthError(errBox, "Passwords do not match.");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span>Creating Account...</span>`;
    try {
      const res = await store.adminSignup({
        fullName,
        username,
        email,
        role,
        staffDuty,
        staffCode,
        password,
      });
      okBox.textContent = `${res.message || "Staff account created successfully!"} Redirecting to Admin Sign In...`;
      okBox.hidden = false;
      showToast(`Staff account created for ${res.user?.fullName || fullName}!`);
      setTimeout(() => navigate("/admin-login"), 1100);
    } catch (err) {
      showAuthError(errBox, err.message || "Could not create staff account.");
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span>Create Account</span><span class="arrow-shift">→</span>`;
    }
  });
}
