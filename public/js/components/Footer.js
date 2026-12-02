export function renderFooter(navigate) {
  const mount = document.getElementById("footer-mount");
  if (!mount) return;

  mount.innerHTML = `
    <footer class="footer footer--navbar-style">
      <div class="container">
        <div class="footer-grid">
          <div>
            <a href="/" class="kiu-brand-lockup" data-footer-nav="/">
              <span class="kiu-brand-logo-wrap">
                <img src="/assets/kiu%20logo.png" alt="Karakoram International University Logo" class="kiu-brand-logo" />
              </span>
              <span class="kiu-brand-text">
                <span class="kiu-brand-title footer-brand-title">KIU Smart Library</span>
                <span class="kiu-brand-sub footer-brand-subtitle">CENTRAL LIBRARY · GILGIT</span>
              </span>
            </a>
            <p class="footer-desc">
              Official digital catalog and academic circulation portal for Karakoram International University, Gilgit-Baltistan, Pakistan.
            </p>
          </div>

          <div>
            <div class="footer-col-title">Resources</div>
            <ul class="footer-links">
              <li><a href="/books" data-footer-nav="/books">Books</a></li>
              <li><a href="/books?type=Notes" data-footer-nav="/books?type=Notes">Lecture Notes</a></li>
              <li><a href="/books?type=Research" data-footer-nav="/books?type=Research">Research & Papers</a></li>
              <li><a href="/books?status=Available" data-footer-nav="/books?status=Available">Availability</a></li>
            </ul>
          </div>

          <div>
            <div class="footer-col-title">Management</div>
            <ul class="footer-links">
              <li><a href="/management" data-footer-nav="/management">Dashboard</a></li>
              <li><a href="/borrowing" data-footer-nav="/borrowing">Borrowing</a></li>
              <li><a href="/students" data-footer-nav="/students">Students</a></li>
              <li><a href="/admin-login" data-footer-nav="/admin-login">Admin Login</a></li>
            </ul>
          </div>

          <div>
            <div class="footer-col-title">Quick Links</div>
            <ul class="footer-links">
              <li>
                <a href="https://www.kiu.edu.pk" target="_blank" rel="noopener noreferrer">
                  KIU Official Website ↗
                </a>
              </li>
              <li><a href="/about" data-footer-nav="/about">About</a></li>
              <li><a href="/login" data-footer-nav="/login">Student Login</a></li>
              <li><a href="/signup" data-footer-nav="/signup">Student Sign Up</a></li>
            </ul>
          </div>
        </div>
      </div>

      <div class="footer-bottom">
        <div class="container">
          © 2026 Karakoram International University. All rights reserved.
        </div>
      </div>
    </footer>
  `;

  mount.querySelectorAll("[data-footer-nav]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(link.getAttribute("data-footer-nav"));
    });
  });
}
