# 📚 KIU Smart Library Management System

A full-stack, database-driven hybrid library management platform designed for **Karakoram International University (KIU), Gilgit-Baltistan**. Built with Python, SQLite, and vanilla HTML/CSS/JavaScript, the system integrates real-time physical book circulation, instant digital resource downloads, role-based access control, an LMS-style Student Portal, and an executive Admin/Staff workspace.

---

## ✨ Key Features

### 🌐 Public Portal & Homepage (`/`)
- **KIU Brand Identity:** Official Karakoram International University branding styled in Royal Navy (`#003C71`), Gold (`#C59B27`), and Glacier Teal (`#0E7490`) with persistent **Light & Dark Mode**.
- **Interactive Hero Carousel:** 7-slide animated academic showcase featuring a live search bar with instant suggestions.
- **Live Metrics Dashboard:** Sequential live-tracking counters for catalog totals, registered students, active borrowings, and overdue alerts.
- **Academic Browsing & Updates:** 6 subject category cards, compact Latest Resources showcase, Deep Navy Announcements carousel, and a continuous Upcoming Events carousel.
- **About Page (`/about`):** Library mission, operating hours, circulation & fine policies, and a SQLite-backed contact inquiry form.

### 📖 Hybrid Books & Resources Catalog (`/books`)
- **Student Access Gating:** Prompts guest visitors to log in or register as a KIU student before accessing catalog items or search results.
- **Rich Academic Catalog:** 450+ categorized physical books (including dedicated Computer Science & Programming Language collections) alongside Lecture Notes, Past Papers, Research Archives, and E-Books.
- **Grid & List Views:** Uniform, subject-themed SVG vector covers in Grid View with a clean horizontal List View switcher and live multi-criteria filtering.
- **Physical vs. Digital Handling:**
  - **Physical Books:** Real-time `Available` / `Borrowed` shelf status with an **Online Borrowing Request** workflow for students.
  - **Digital Resources:** Direct downloads (`sample.pdf` for E-Books; `sample.docx` for Notes, Papers, and Research).
- **Bookmarks & Missing Book Requests:** Students can save resources to their portal or submit requests for unlisted books (Title, Author, ISBN/Edition, Reason).

### 🔐 Role-Based Authentication (`/login`, `/signup`, `/admin-login`, `/admin-signup`)
- Standalone full-viewport authentication pages with PBKDF2 password hashing and persistent sessions.
- **Student Registration:** Live password checklist, standardized KIU Student ID validation (`2025-KIU-BS0000`), and interactive 6-digit OTP email verification.
- **Admin / Staff Access:** Protected registration requiring a Staff Authorization Code and strict route protection for all management endpoints.
- **Password Recovery:** Built-in Forgot Password reset workflow.

### 🎓 Student LMS Portal (`/student-profile`)
- **Deep Navy Collapsible Sidebar** providing organized access to:
  - **Overview:** Personal KPIs and recent library activity.
  - **My Borrowings & Online Bookings:** Real-time tracking of pending approvals, confirmed books ready for campus pickup, due dates, and overdue fines (`Rs. 50/day`).
  - **Library Messages Inbox:** Unread counter badge and direct notifications from library staff regarding borrowing confirmations, due dates, fines, and book request updates.
  - **My Book Requests, Saved Resources, Borrowing History & Account Settings.**

### 🛠️ Admin & Staff Workspace (`/borrowing`, `/management`)
- **Unified Deep Navy Sidebar** connecting all staff operations:
  - **Borrowing & Circulation Desk:** Approve or decline student online booking requests with automatic confirmation messages, issue/return physical books (synced live with `/books` and `/student-profile`), extend due dates, and send overdue fine notices.
  - **Student Management:** Search and filter registered students (`2025-KIU-BS0000` format), manage Active/Inactive statuses, view borrowing histories, add/edit accounts, and message individual students.
  - **Book Requests Queue:** Update student requests (`Received` → `Under Processing` → `Done`) with instant student notifications.
  - **Messages & Alerts Center:** Smart templates for pickup notices, due date reminders, overdue fines, and a full Sent Messages log.
  - **Management Dashboard (`/management`):** Live SQLite analytics charts, Catalog CRUD, Homepage Announcements publisher, Activity Log, and one-click **CSV Report Exports** (Inventory, Borrowings, Overdue Fines, Students).

---

## 🧰 Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python 3 (`server.py`), RESTful API, PBKDF2 Password Hashing |
| **Database** | SQLite3 (auto-initialized with safe migrations & realistic seed data) |
| **Frontend** | HTML5, CSS3 (Custom Properties, Responsive Grid/Flexbox, Dark Mode), Vanilla JavaScript |
| **Assets** | Inline SVG Subject Vector Covers, Auto-Generated `.pdf` & `.docx` Sample Resources |

---

## 🚀 Getting Started

### Prerequisites
- Python 3.8 or higher installed on your machine.

### Installation & Running Locally
1. **Clone the repository:**
   ```bash
   git clone [https://github.com/YOUR-USERNAME/kiu-smart-library.git](https://github.com/YOUR-USERNAME/kiu-smart-library.git)
   cd kiu-smart-library
   ```

2. **Start the server:**
   ```bash
   python server.py
   ```
   *On first startup, the server automatically initializes the SQLite database, seeds catalog records, notifications, and demo accounts, and generates sample downloadable files.*

3. **Open in your browser:**
   ```text
   http://localhost:8000
   ```

---

## 🔑 Demo Credentials

Use these pre-seeded accounts to test all user roles immediately:

| Role | Login Identifier | Password | Notes |
| :--- | :--- | :--- | :--- |
| **Student** | `zeeshan.ali@kiu.edu.pk` or `2025-KIU-BS0005` | `Student@123` | Access `/books`, online borrowing, & `/student-profile` |
| **Administrator** | `admin@kiu.edu.pk` | `Admin@123` | Full access to `/borrowing` & `/management` |
| **New Staff Signup** | Any `@kiu.edu.pk` email | Custom | Authorization Code: `KIU-STAFF-2026` |

---

## 📋 Library Circulation Rules

- **Standard Loan Period:** 14 days (extendable via library staff)
- **Overdue Fine Rate:** Rs. 50 per day past the due date
- **Digital Resources:** Unlimited free PDF/DOCX downloads for registered KIU students
- **Student ID Format:** `YYYY-KIU-XX0000` (e.g., `2025-KIU-BS0005`)

---

## 👨‍💻 Author

**Zeeshan Ali**  
BS Artificial Intelligence — Karakoram International University (KIU), Gilgit-Baltistan
