import { store, showToast } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";

const ABOUT_HERO_IMAGE =
  "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1800&q=85";

export function renderAboutPage(mount, navigate) {
  const user = store.user;
  const portalHref = !user ? "/login" : user.role === "student" ? "/student-profile" : "/management";
  const portalLabel = !user
    ? "Student Portal Login →"
    : user.role === "student"
    ? "Open Student Portal →"
    : "Open Management Dashboard →";
  const staffHref = store.isAdminOrStaff() ? "/management" : "/admin-login";

  const HOW_IT_WORKS_CARDS = [
    {
      step: "01",
      title: "Hybrid Physical & Digital Collection",
      desc: "Browse 1,100+ cataloged textbooks tracked live on KIU shelves alongside instant downloadable PDF e-books, lecture notes, past exam papers, and research briefs.",
      tone: "navy",
      ctaLabel: "Explore Catalog →",
      href: "/books",
      icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
    },
    {
      step: "02",
      title: "Online Booking & Campus Pickup",
      desc: "Reserve available physical books directly from the catalog online and receive staff pickup confirmation in your Student Inbox before collecting at the circulation desk.",
      tone: "teal",
      ctaLabel: "Try Online Booking →",
      href: "/books?type=Book",
      icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M9 16l2 2 4-4"/></svg>`,
    },
    {
      step: "03",
      title: "Personal Student LMS Portal",
      desc: "Track active loans, due-date countdowns, saved bookmarks, missing book requests, overdue fine notices, and official librarian messages in a single sidebar portal.",
      tone: "gold",
      ctaLabel: "Open Student Portal →",
      href: user?.role === "student" ? "/student-profile" : "/login",
      icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 2 3 3 6 3s6-1 6-3v-5"/></svg>`,
    },
    {
      step: "04",
      title: "Smart Staff Administration",
      desc: "Streamlined desk circulation, instant Rs. 50/day overdue fine calculation, unified 2025-KIU-BS0000 student directory, announcements sync, and 1-click CSV reporting.",
      tone: "emerald",
      ctaLabel: "Staff Workspace →",
      href: staffHref,
      icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
    },
  ];

  mount.innerHTML = `
    <div class="about-page-shell">
      <!-- 1. Hero Banner -->
      <section class="page-banner about-hero-banner">
        <img
          src="${ABOUT_HERO_IMAGE}"
          alt="Karakoram International University Central Library"
          class="catalog-hero-bg"
          onerror="this.style.display='none'"
        />
        <div class="about-hero-overlay" aria-hidden="true"></div>
        <div class="container about-hero-inner">
          <div class="about-hero-badge-row">
            <img src="/assets/kiu%20logo.png" alt="KIU Logo" class="about-hero-logo" />
            <span class="section-kicker catalog-hero-kicker" style="margin:0;">KARAKORAM INTERNATIONAL UNIVERSITY · GILGIT</span>
          </div>
          <h1 class="catalog-hero-title">About KIU Smart Library</h1>
          <p class="page-banner-sub catalog-hero-sub" style="max-width:740px;">
            Advancing scholarly research, digital learning, and seamless campus circulation across Gilgit-Baltistan with modern library automation.
          </p>
        </div>
      </section>

      <!-- 2. Mission & Vision Band -->
      <section class="about-slate-band">
        <div class="container">
          <div class="about-mv-grid">
            <article class="about-mv-card about-mv-card--navy">
              <div class="about-mv-kicker">OUR MISSION</div>
              <h2>Seamless Knowledge Access for Every KIU Scholar</h2>
              <p>
                Empowering KIU students, researchers, and faculty across Gilgit-Baltistan with seamless physical book circulation and 24/7 digital academic resources.
              </p>
            </article>

            <article class="about-mv-card about-mv-card--teal">
              <div class="about-mv-kicker">OUR VISION</div>
              <h2>Smart Library Modernization &amp; Academic Excellence</h2>
              <p>
                Bridging traditional university scholarship with modern smart-library automation, real-time inventory tracking, and accessible digital learning.
              </p>
            </article>
          </div>
        </div>
      </section>

      <!-- 3. Official KIU Central Library Heritage & Services (#official-services) -->
      <section class="about-services-section" id="official-services">
        <div class="container">
          <div class="section-header">
            <div>
              <span class="section-kicker">OFFICIAL KIU CENTRAL LIBRARY</span>
              <h2 class="section-title">Open Access Heritage &amp; Library Services</h2>
              <p class="section-subtitle">
                Designed around direct scholarly discovery, reference mentorship, and specialized library operations at Karakoram International University.
              </p>
            </div>
          </div>

          <div class="about-bento-grid">
            <article class="about-bento-card about-bento-card--navy">
              <div class="about-bento-top">
                <span class="about-bento-pill">OPEN SHELVES</span>
                <span class="about-bento-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                </span>
              </div>
              <h3>Open Access Policy</h3>
              <p>
                KIU Central Library offers open access to its users. As a research-oriented university library, books, journals, and academic reading materials are arranged on open shelves—giving students, faculty, and researchers direct, barrier-free access to scholarly sources.
              </p>
            </article>

            <article class="about-bento-card about-bento-card--teal">
              <div class="about-bento-top">
                <span class="about-bento-pill">CIRCULATION FRONT DESK</span>
                <span class="about-bento-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                </span>
              </div>
              <h3>Reference &amp; Information Services</h3>
              <p>
                Located at the front of the circulation desk, the Reference Section houses essential academic reference tools including encyclopedias, dictionaries, biographical dictionaries, yearbooks, research reports, guides, and maps to support faculty, students, and researchers. Reference materials are consulted strictly within the library premises and are non-lendable.
              </p>
            </article>

            <article class="about-bento-card about-bento-card--gold">
              <div class="about-bento-top">
                <span class="about-bento-pill">OPAC &amp; TECHNICAL DIVISIONS</span>
                <span class="about-bento-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
                </span>
              </div>
              <h3>Assistance, OPAC Orientation &amp; Behind-the-Scenes Sections</h3>
              <p>
                Library staff guide students to become effective, independent learners—assisting in locating and searching materials and hosting dedicated orientation sessions on using the library catalog and OPAC search tools. Behind the scenes, specialized sections including Acquisition, Technical (Classification &amp; Cataloging), Reference, and Library Automation / Computer Section operate continuously.
              </p>
            </article>
          </div>

          <div class="about-access-callout-grid">
            <div class="about-access-card about-access-card--lendable">
              <div class="about-access-badge">LENDABLE · TAKE HOME</div>
              <h4>Borrowable Collections</h4>
              <p>
                <strong>General Book Collection</strong> &amp; <strong>Oriental Collection</strong> — available to all eligible KIU students and faculty for standard circulation borrowing.
              </p>
            </div>
            <div class="about-access-card about-access-card--premises">
              <div class="about-access-badge">NON-LENDABLE · IN-LIBRARY ONLY</div>
              <h4>Premises-Only Collections</h4>
              <p>
                <strong>Reference</strong>, <strong>Reserve</strong>, and <strong>Special Collections</strong> — open for in-library study, browsing, and research consultation only.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section class="about-gallery-section" id="inside-kiu-library">
        <div class="container">
          <div class="section-header">
            <div>
              <span class="section-kicker">CAMPUS SPACES</span>
              <h2 class="section-title">Inside KIU Central Library</h2>
              <p class="section-subtitle">
                Explore our open-shelf collections, quiet study halls, circulation desk, and research spaces at Karakoram International University.
              </p>
            </div>
          </div>

          <div class="about-gallery-grid">
            ${[
              {
                src: "/images/library/Campus-1-for-%5Badmin-site%5D.jpeg",
                caption: "KIU Central Library Campus Wing & Academic Complex",
              },
              {
                src: "/images/library/Campus-2.jpeg",
                caption: "Open-Access Academic Bookshelves & Reference Wing",
              },
              {
                src: "/images/library/Campus-3.jpeg",
                caption: "Quiet Reading Hall & Collaborative Study Tables",
              },
              {
                src: "/images/library/Campus-4.jpeg",
                caption: "Circulation Desk & OPAC Assistance Area",
              },
              {
                src: "/images/library/Campus-5.jpeg",
                caption: "Research, Journals & Periodicals Study Environment",
              },
            ]
              .map(
                (photo, idx) => `
                <button
                  type="button"
                  class="about-gallery-card"
                  data-gallery-src="${photo.src}"
                  data-gallery-caption="${escapeHtml(photo.caption)}"
                  aria-label="View larger: ${escapeHtml(photo.caption)}"
                >
                  <div class="about-gallery-thumb">
                    <img src="${photo.src}" alt="${escapeHtml(photo.caption)}" loading="lazy" decoding="async" />
                  </div>
                  <div class="about-gallery-caption">
                    <span>${escapeHtml(photo.caption)}</span>
                    <span class="about-gallery-zoom">View ↗</span>
                  </div>
                </button>
              `
              )
              .join("")}
          </div>
        </div>
      </section>

      <!-- 4. How KIU Smart Library Works (#how-it-works) -->
      <section class="about-slate-band" id="how-it-works">
        <div class="container">
          <div class="section-header">
            <div>
              <span class="section-kicker">SYSTEM CAPABILITIES</span>
              <h2 class="section-title">How KIU Smart Library Works</h2>
              <p class="section-subtitle">
                Built around the day-to-day academic workflows of Karakoram International University students and library staff.
              </p>
            </div>
          </div>

          <div class="about-features-grid">
            ${HOW_IT_WORKS_CARDS.map(
              (card) => `
              <a href="${card.href}" class="about-feature-card about-feature-card--${card.tone}" data-about-nav="${card.href}">
                <span class="about-step-watermark" aria-hidden="true">${card.step}</span>
                <div class="about-feature-content">
                  <div class="about-feature-icon" aria-hidden="true">${card.icon}</div>
                  <h3>${escapeHtml(card.title)}</h3>
                  <div class="about-feature-bar" aria-hidden="true"></div>
                  <p>${escapeHtml(card.desc)}</p>
                </div>
                <div class="about-feature-footer">
                  <span>${escapeHtml(card.ctaLabel)}</span>
                </div>
              </a>
            `
            ).join("")}
          </div>
        </div>
      </section>

      <!-- 5. Library Hours, Borrowing Rules & Fine Policy (#policies) -->
      <section class="about-navy-policy-band" id="policies">
        <div class="container">
          <div class="about-policy-grid">
            <div class="about-hours-card">
              <span class="about-band-kicker">CAMPUS SCHEDULE</span>
              <h2>Library Opening Hours</h2>
              <p class="about-hours-sub">KIU Central Library Desk · Main Campus, Gilgit</p>
              <ul class="about-hours-list">
                <li>
                  <span>Monday – Friday</span>
                  <strong>8:00 AM – 8:00 PM</strong>
                </li>
                <li>
                  <span>Saturday</span>
                  <strong>9:00 AM – 4:00 PM</strong>
                </li>
                <li>
                  <span>Extended Exam Hours</span>
                  <strong>8:00 AM – 9:00 PM</strong>
                </li>
                <li class="is-highlighted">
                  <span>Digital Portal &amp; Catalog</span>
                  <strong>24/7 Online</strong>
                </li>
              </ul>
            </div>

            <div class="about-rules-card">
              <span class="about-band-kicker">CIRCULATION CHARTER</span>
              <h2>Borrowing Rules &amp; Fine Policy</h2>
              <div class="about-policy-table-wrap">
                <table class="about-policy-table">
                  <thead>
                    <tr>
                      <th>Policy Area</th>
                      <th>KIU Smart Library Rule</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><strong>Standard Loan Period</strong></td>
                      <td><code>14 Days</code> (renewable +7 days via library staff)</td>
                    </tr>
                    <tr>
                      <td><strong>Maximum Concurrent Physical Books</strong></td>
                      <td><code>4 Books</code> per active KIU student</td>
                    </tr>
                    <tr>
                      <td><strong>Overdue Fine Policy</strong></td>
                      <td><span class="about-fine-pill">Rs. 50 / day</span> after return due date</td>
                    </tr>
                    <tr>
                      <td><strong>Digital Resources (E-Books, Notes, Papers, Research)</strong></td>
                      <td><strong>Unlimited Free Downloads</strong> (PDF &amp; DOCX)</td>
                    </tr>
                    <tr>
                      <td><strong>Missing Book Requests</strong></td>
                      <td>Submit directly from <a href="/books" data-about-nav="/books">/books</a> and track live in your Student Portal</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 6. Location, Contact & Quick Inquiry Section (#contact) -->
      <section class="about-slate-band" id="contact">
        <div class="container">
          <div class="about-contact-grid">
            <div class="about-contact-info-card">
              <span class="section-kicker">VISIT OR REACH US</span>
              <h2>KIU Central Library Contact Details</h2>
              <p class="about-contact-lead">
                Have a question about book reservations, semester clearance, HEC digital resources, or archival access? Reach out to our librarians directly.
              </p>

              <div class="about-contact-items">
                <div class="about-contact-row">
                  <span class="about-contact-dot" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                  </span>
                  <div>
                    <strong>Campus Address</strong>
                    <span>University Road, Konodas, Gilgit, Gilgit-Baltistan</span>
                  </div>
                </div>

                <div class="about-contact-row">
                  <span class="about-contact-dot" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                  </span>
                  <div>
                    <strong>Official Library Email</strong>
                    <span>library@kiu.edu.pk</span>
                  </div>
                </div>

                <div class="about-contact-row">
                  <span class="about-contact-dot" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.362 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                  </span>
                  <div>
                    <strong>Circulation Help Desk Phone</strong>
                    <span>+92-5811-960011</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="about-inquiry-card">
              <div class="request-modal-gold-bar" style="border-radius:14px 14px 0 0; margin:-24px -24px 18px;" aria-hidden="true"></div>
              <span class="section-kicker" style="margin-bottom:4px;">DIRECT LIBRARY DESK</span>
              <h2 style="margin:0 0 6px; font-size:1.3rem;">Send an Inquiry or Feedback</h2>
              <p style="margin:0 0 16px; color:var(--text-muted); font-size:0.88rem;">
                Submit questions, acquisition suggestions, or portal support feedback directly into our library desk log.
              </p>

              <div id="about-inq-ok" class="alert alert-success" hidden></div>
              <div id="about-inq-err" class="alert alert-error" hidden></div>

              <form id="about-inquiry-form" novalidate>
                <div class="auth-grid-2">
                  <div class="form-group">
                    <label class="form-label" for="inq-name">Full Name *</label>
                    <input id="inq-name" name="name" type="text" class="form-input" value="${escapeHtml(user?.fullName || "")}" placeholder="e.g., Zeeshan Ali" required />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="inq-email">Email Address *</label>
                    <input id="inq-email" name="email" type="email" class="form-input" value="${escapeHtml(user?.email || "")}" placeholder="you@kiu.edu.pk" required />
                  </div>
                </div>

                <div class="auth-grid-2">
                  <div class="form-group">
                    <label class="form-label" for="inq-sid">Student ID <span style="font-weight:500; color:var(--text-muted);">(Optional)</span></label>
                    <input id="inq-sid" name="studentId" type="text" class="form-input" value="${escapeHtml(user?.studentId || "")}" placeholder="2025-KIU-BS0001" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="inq-subject">Subject *</label>
                    <input id="inq-subject" name="subject" type="text" class="form-input" placeholder="e.g., Digital Access or Clearance" required />
                  </div>
                </div>

                <div class="form-group">
                  <label class="form-label" for="inq-message">Message *</label>
                  <textarea id="inq-message" name="message" rows="3" class="form-input" style="resize:vertical;" placeholder="Write your inquiry or feedback for KIU Library staff..." required></textarea>
                </div>

                <button type="submit" class="btn btn-primary" id="inq-submit-btn">Send Inquiry to Library Desk →</button>
              </form>
            </div>
          </div>
        </div>
      </section>

      <!-- 7. Bottom CTA Strip -->
      <section class="about-cta-strip">
        <div class="container about-cta-inner">
          <div>
            <h2>Ready to Explore KIU Smart Library Resources?</h2>
            <p>Discover academic books, lecture notes, past papers, or manage your borrowings online.</p>
          </div>
          <div class="about-cta-actions">
            <a href="/books" class="btn btn-gold-solid btn-lg-pill" data-about-nav="/books">Explore Catalog →</a>
            <a href="${portalHref}" class="btn about-cta-ghost-btn" data-about-nav="${portalHref}">${escapeHtml(portalLabel)}</a>
          </div>
        </div>
      </section>
    </div>
  `;

  mount.querySelectorAll("[data-about-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(el.getAttribute("data-about-nav"));
    });
  });

  mount.querySelectorAll("[data-gallery-src]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const modalMount = document.getElementById("modal-mount");
      if (!modalMount) return;
      const src = btn.getAttribute("data-gallery-src") || "";
      const caption = btn.getAttribute("data-gallery-caption") || "KIU Central Library";
      modalMount.innerHTML = `
        <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-label="${escapeHtml(caption)}">
          <div class="modal-dialog about-lightbox-dialog">
            <div class="about-lightbox-head">
              <strong>${escapeHtml(caption)}</strong>
              <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close">×</button>
            </div>
            <img src="${src}" alt="${escapeHtml(caption)}" class="about-lightbox-img" />
          </div>
        </div>
      `;
      const onKey = (e) => {
        if (e.key === "Escape") close();
      };
      const close = () => {
        document.removeEventListener("keydown", onKey);
        modalMount.innerHTML = "";
      };
      document.addEventListener("keydown", onKey);
      modalMount.querySelector("#modal-close-btn")?.addEventListener("click", close);
      modalMount.querySelector("#modal-backdrop")?.addEventListener("click", (e) => {
        if (e.target.id === "modal-backdrop") close();
      });
    });
  });

  const form = mount.querySelector("#about-inquiry-form");
  const okBox = mount.querySelector("#about-inq-ok");
  const errBox = mount.querySelector("#about-inq-err");
  const submitBtn = mount.querySelector("#inq-submit-btn");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    okBox.hidden = true;
    errBox.hidden = true;

    const payload = {
      name: form.name.value.trim(),
      email: form.email.value.trim(),
      studentId: form.studentId.value.trim(),
      subject: form.subject.value.trim(),
      message: form.message.value.trim(),
    };

    if (!payload.name || !payload.email || !payload.subject || !payload.message) {
      errBox.textContent = "Please fill in your name, email, subject, and message.";
      errBox.hidden = false;
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Sending Inquiry...";
    try {
      const res = await store.submitContactInquiry(payload);
      okBox.textContent = `Thank you! Your inquiry (${res.inquiry?.id || "Submitted"}) has been received by KIU Central Library.`;
      okBox.hidden = false;
      form.subject.value = "";
      form.message.value = "";
      showToast("Inquiry submitted to KIU Central Library!");
    } catch (err) {
      errBox.textContent = err.message || "Could not submit your inquiry.";
      errBox.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Send Inquiry to Library Desk →";
    }
  });
}
