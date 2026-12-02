import { CATEGORIES, store } from "../store.js";
import { escapeHtml } from "../components/Navbar.js";
import {
  getNotificationBadgeVariant,
  getNotificationImage,
  getNotificationTag,
  openAllNotificationsModal,
  openBookModal,
  openEventModal,
  openStudentGateModal,
} from "../components/BookModal.js";
import { getDownloadFormat, getResourceCoverImage, isPhysicalBook } from "../utils/covers.js";
import {
  DEMO_BASELINE,
  DAILY_OVERDUE_FINE_PKR,
  formatDisplayDate,
  normalizeBorrowingRecord,
} from "../../demo-data.js";

const HERO_SLIDES = [
  {
    image: "/images/library/hero-1.jpeg",
    headline: "Find any book in seconds",
    subtext: "Search books, lecture notes, past papers and e-books from one place.",
    buttonLabel: "Explore Catalog",
    buttonLink: "/books",
  },
  {
    image: "/images/library/Hero-2.jpeg",
    headline: "Book online, pick up at the desk",
    subtext: "Request a book from your phone and collect it once staff confirm.",
    buttonLabel: "Check Availability",
    buttonLink: "/books?type=Book",
  },
  {
    image: "/images/library/Hero-3.jpeg",
    headline: "Notes and past papers, ready to download",
    subtext: "Verified lecture notes and exam papers for every department.",
    buttonLabel: "Browse Papers",
    buttonLink: "/books?type=Papers",
  },
  {
    image: "/images/library/Hero-4.jpeg",
    headline: "Never miss a due date",
    subtext: "Track borrowed books and fines in your student portal. 14-day period, Rs. 50 per day late fee.",
    buttonLabel: "Open My Portal",
    buttonLink: "/student-profile",
  },
];

const HERO_QUICK_CHIPS = ["Machine Learning", "Past Papers", "Python"];
const HERO_AUTOPLAY_MS = 6000;

const GLANCE_SHOWCASE_STATS = {
  totalBooks: { start: 0, peak: 6500 },
  registeredStudents: { start: 0, peak: 1204 },
  activeBorrowings: { start: 0, peak: 678 },
  overdueBooks: { start: 0, peak: 300 },
};

const HOME_CAMPUS_SPACES = [
  {
    src: "/images/library/Campus-1.jpeg",
    zone: "Main Campus Wing",
    code: "01",
    caption: "KIU Central Library Campus Wing & Academic Complex",
    desc: "Primary university wing housing reference collections, student desks, and faculty reading corridors.",
    featured: true,
  },
  {
    src: "/images/library/Campus-4.jpeg?v=2",
    zone: "Service & OPAC",
    code: "02",
    caption: "Circulation Desk & OPAC Assistance Area",
    desc: "Dedicated physical book pickup, return clearance, and instant catalog lookup assistance.",
    featured: true,
  },
  {
    src: "/images/library/Campus-2.jpeg",
    zone: "Open Stacks",
    code: "03",
    caption: "Open-Access Academic Bookshelves & Reference Wing",
    desc: "Subject-indexed print collections spanning all six Karakoram International University faculties.",
    featured: false,
  },
  {
    src: "/images/library/Campus-3.jpeg",
    zone: "Quiet Study",
    code: "04",
    caption: "Quiet Reading Hall & Collaborative Study Tables",
    desc: "Daylit reading tables arranged for focused exam preparation and academic group sessions.",
    featured: false,
  },
  {
    src: "/images/library/Campus-5.jpeg",
    zone: "Research Archive",
    code: "05",
    caption: "Research, Journals & Periodicals Study Environment",
    desc: "Specialized periodicals, theses, and departmental research archives for senior scholars.",
    featured: false,
  },
];

const STAT_CARD_CONFIG = [
  {
    key: "totalBooks",
    label: "Total Books & Resources",
    categoryLabel: "Catalog",
    tone: "navy-1",
    trendPath: "M4 21 L22 17 L40 14 L58 9 L74 6 L84 3",
    watermark: `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 32h32a10 10 0 0 1 10 10v54a8 8 0 0 0-8-8H18V32z"/><path d="M102 32H70a10 10 0 0 0-10 10v54a8 8 0 0 1 8-8h34V32z"/><path d="M28 48h18M28 60h18M74 48h18M74 60h18"/><path d="M24 20h72" opacity="0.65"/></svg>`,
  },
  {
    key: "registeredStudents",
    label: "Registered Students",
    categoryLabel: "Members",
    tone: "navy-2",
    trendPath: "M4 22 L20 19 L38 15 L56 12 L72 7 L84 4",
    watermark: `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M16 40l44-18 44 18-44 18-44-18z"/><path d="M32 47v16c0 8 12.5 14 28 14s28-6 28-14V47"/><path d="M100 42v24"/><circle cx="60" cy="68" r="14" opacity="0.55"/><path d="M32 104c4-14 16-20 28-20s24 6 28 20"/></svg>`,
  },
  {
    key: "activeBorrowings",
    label: "Active Borrowings",
    categoryLabel: "Circulation",
    tone: "navy-3",
    trendPath: "M4 20 L20 14 L38 16 L54 9 L70 11 L84 5",
    watermark: `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M92 44A36 36 0 0 0 30 38"/><polyline points="26 24 28 40 44 38"/><path d="M28 76a36 36 0 0 0 62 6"/><polyline points="94 96 92 80 76 82"/><rect x="44" y="42" width="32" height="36" rx="4"/><line x1="52" y1="54" x2="68" y2="54"/><line x1="52" y1="64" x2="64" y2="64"/></svg>`,
  },
  {
    key: "overdueBooks",
    label: "Overdue Books",
    categoryLabel: "Compliance",
    tone: "navy-4",
    trendPath: "M4 12 L22 15 L40 11 L58 17 L74 14 L84 18",
    watermark: `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="60" cy="62" r="38"/><polyline points="60 38 60 62 76 72"/><path d="M44 18h32"/><path d="M24 30l8-8M96 30l-8-8"/><circle cx="60" cy="62" r="28" stroke-dasharray="4 6" opacity="0.55"/></svg>`,
  },
];

function buildGlanceDemoModel(liveStats = null) {
  const s = liveStats || {};
  const booksMap = new Map(DEMO_BASELINE.books.map((b) => [b.id, b]));
  const totalCatalog = GLANCE_SHOWCASE_STATS.totalBooks.peak;
  const typeCounts = s.typeCounts || {
    Book: DEMO_BASELINE.catalogSummary.physicalBooks,
    "E-Book": 360,
    Notes: 354,
    Papers: 354,
    Research: 354,
  };
  const categoryCounts =
    s.categoryCounts ||
    Object.fromEntries(DEMO_BASELINE.catalogSummary.categoryBreakdown.map((c) => [c.category, c.total]));

  const demoStudents = DEMO_BASELINE.students || [];
  const totalStudents = GLANCE_SHOWCASE_STATS.registeredStudents.peak;
  const activeStudentsCount = demoStudents.filter((u) => u.status === "Active").length;
  const pendingVerifications = Math.max(0, Number(s.registeredStudents ?? demoStudents.length) - demoStudents.length);
  const deptCounter = new Map();
  demoStudents.forEach((st) => {
    const dept = st.department || "Other";
    deptCounter.set(dept, (deptCounter.get(dept) || 0) + 1);
  });
  if (pendingVerifications > 0) {
    deptCounter.set("Computer Science & AI", (deptCounter.get("Computer Science & AI") || 0) + pendingVerifications);
  }
  const topDepartments = Array.from(deptCounter.entries())
    .map(([department, count]) => ({ department, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);

  const normalizedBorrowings = (DEMO_BASELINE.borrowings || []).map(normalizeBorrowingRecord);
  const activeCount = GLANCE_SHOWCASE_STATS.activeBorrowings.peak;
  const borrowFreq = new Map();
  normalizedBorrowings.forEach((b) => {
    borrowFreq.set(b.bookId, (borrowFreq.get(b.bookId) || 0) + 1);
  });
  const topBorrowedBooks = [
    { bookId: "BK-1001", count: (borrowFreq.get("BK-1001") || 1) + 17 },
    { bookId: "BK-1002", count: (borrowFreq.get("BK-1002") || 1) + 14 },
    { bookId: "BK-1030", count: (borrowFreq.get("BK-1030") || 1) + 11 },
  ].map((entry) => {
    const book = booksMap.get(entry.bookId) || {};
    return {
      id: entry.bookId,
      title: book.title || entry.bookId,
      author: book.author || "KIU Central Library",
      category: book.category || "Computer Science",
      borrowCount: entry.count,
    };
  });

  const overdueCount = GLANCE_SHOWCASE_STATS.overdueBooks.peak;
  const overdueDemoItems = normalizedBorrowings
    .filter((b) => b.overdueDays > 0 && b.status !== "Returned")
    .map((b) => {
      const book = booksMap.get(b.bookId) || {};
      return {
        id: b.id,
        bookTitle: book.title || b.bookId,
        author: book.author || "KIU Central Library",
        dueDate: b.dueDate,
        overdueDays: b.overdueDays,
        fine: b.calculatedFine,
      };
    });

  return {
    counts: {
      totalBooks: totalCatalog,
      registeredStudents: totalStudents,
      activeBorrowings: activeCount,
      overdueBooks: overdueCount,
    },
    formats: [
      { label: "Physical Books", count: Number(typeCounts.Book || 0) },
      { label: "E-Books (PDF)", count: Number(typeCounts["E-Book"] || 0) },
      { label: "Lecture Notes", count: Number(typeCounts.Notes || 0) },
      { label: "Past Papers", count: Number(typeCounts.Papers || 0) },
      { label: "Research & Journals", count: Number(typeCounts.Research || 0) },
    ],
    categories: Object.entries(categoryCounts).map(([name, count]) => ({ name, count: Number(count || 0) })),
    studentsSummary: {
      total: totalStudents,
      active: activeStudentsCount,
      inactive: Math.max(0, demoStudents.length - activeStudentsCount),
      pending: pendingVerifications,
      topDepartments,
    },
    topBorrowedBooks,
    overdueInfo: {
      count: overdueCount,
      fineRate: DAILY_OVERDUE_FINE_PKR,
      items: overdueDemoItems,
    },
  };
}

const RESOURCE_CARDS = [
  {
    type: "Book",
    title: "Books",
    desc: "Campus shelf textbooks",
    href: "/books?type=Book",
    image: "/assets/resources/books.jpg",
  },
  {
    type: "Notes",
    title: "Notes",
    desc: "Verified course notes",
    href: "/books?type=Notes",
    image: "/assets/resources/notes.jpg",
  },
  {
    type: "Papers",
    title: "Papers",
    desc: "Past exam papers",
    href: "/books?type=Papers",
    image: "/assets/resources/papers.jpg",
  },
  {
    type: "Research",
    title: "Research",
    desc: "Journals & theses",
    href: "/books?type=Research",
    image: "/assets/resources/research.jpg",
  },
  {
    type: "E-Book",
    title: "E-Books",
    desc: "Instant PDF books",
    href: "/books?type=E-Book",
    image: "/assets/resources/ebooks.jpg",
  },
];

const CATEGORY_VISUALS = {
  "Computer Science": {
    num: "01",
    outline: "#8BC27B",
    accent: "#3E752E",
    grad: "linear-gradient(135deg, #8BC27B 0%, #4E8A3D 100%)",
    glow: "rgba(139, 194, 123, 0.28)",
    glowStrong: "rgba(139, 194, 123, 0.58)",
    subtitle: "Algorithms, artificial intelligence, software systems & distributed networks.",
    icon: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/><line x1="14" y1="4" x2="10" y2="20"/></svg>`,
  },
  Engineering: {
    num: "02",
    outline: "#002F95",
    accent: "#002F95",
    grad: "linear-gradient(135deg, #002F95 0%, #001B5C 100%)",
    glow: "rgba(0, 47, 149, 0.24)",
    glowStrong: "rgba(0, 47, 149, 0.52)",
    subtitle: "Power systems, civil infrastructure, circuits & Karakoram hydro-engineering.",
    icon: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`,
  },
  Science: {
    num: "03",
    outline: "#50A3BE",
    accent: "#286F87",
    grad: "linear-gradient(135deg, #50A3BE 0%, #2C738B 100%)",
    glow: "rgba(80, 163, 190, 0.28)",
    glowStrong: "rgba(80, 163, 190, 0.58)",
    subtitle: "Applied physics, organic chemistry & Karakoram glacier research archives.",
    icon: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M6.5 15h11"/></svg>`,
  },
  Literature: {
    num: "04",
    outline: "#C20000",
    accent: "#C20000",
    grad: "linear-gradient(135deg, #C20000 0%, #850000 100%)",
    glow: "rgba(194, 0, 0, 0.24)",
    glowStrong: "rgba(194, 0, 0, 0.52)",
    subtitle: "Classical Urdu prose, English literary criticism & northern regional folklore.",
    icon: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
  },
  Mathematics: {
    num: "05",
    outline: "#FFB62A",
    accent: "#B07200",
    grad: "linear-gradient(135deg, #FFB62A 0%, #D48806 100%)",
    glow: "rgba(255, 182, 42, 0.30)",
    glowStrong: "rgba(255, 182, 42, 0.60)",
    subtitle: "Multivariable calculus, linear algebra, probability & discrete analysis.",
    icon: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 4H6l6 8-6 8h12"/></svg>`,
  },
  "Social Sciences": {
    num: "06",
    outline: "#002F95",
    accent: "#002F95",
    grad: "linear-gradient(135deg, #002F95 0%, #001B5C 100%)",
    glow: "rgba(0, 47, 149, 0.24)",
    glowStrong: "rgba(0, 47, 149, 0.52)",
    subtitle: "Sociology, development economics & regional mountain governance studies.",
    icon: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
  },
};

const UPCOMING_EVENTS = [
  {
    id: "EVT-1",
    month: "DEC",
    day: "10",
    dateFull: "December 10, 2026",
    time: "10:00 AM – 1:00 PM",
    title: "AI & Academic Research Methodology Workshop",
    location: "KIU Main Library Hall",
    organizer: "KIU Central Library & Dept. of Computer Science",
    summary: "Literature synthesis, AI-assisted discovery, and ethical citation workflows.",
    image: "/assets/events/evt-ai-workshop.jpg",
    description:
      "Hands-on faculty and student workshop covering literature synthesis, AI-assisted research discovery, and ethical academic citation practices.",
  },
  {
    id: "EVT-2",
    month: "DEC",
    day: "18",
    dateFull: "December 18, 2026",
    time: "9:30 AM – 4:30 PM",
    title: "Annual KIU Winter Book Exhibition",
    location: "Central Campus Courtyard",
    organizer: "KIU Library Acquisition Committee",
    summary: "Newly arrived textbooks, regional heritage books, and faculty booths.",
    image: "/assets/events/evt-winter-bookfair.jpg",
    description:
      "Explore newly arrived textbooks, regional Gilgit-Baltistan heritage publications, and academic reference collections with faculty book-recommendation booths.",
  },
  {
    id: "EVT-3",
    month: "JAN",
    day: "08",
    dateFull: "January 08, 2027",
    time: "11:00 AM – 2:00 PM",
    title: "Thesis Formatting & Citation Seminar",
    location: "Digital Resource Lab",
    organizer: "Office of Research, Innovation & Commercialization (ORIC) & Library",
    summary: "KIU thesis templates, Zotero/IEEE referencing, and repository archiving.",
    image: "/assets/events/evt-thesis-seminar.jpg",
    description:
      "Practical training for BS, MS, and PhD candidates on KIU thesis formatting standards, Zotero/IEEE referencing, and institutional repository archiving.",
  },
  {
    id: "EVT-4",
    month: "JAN",
    day: "15",
    dateFull: "January 15, 2027",
    time: "2:00 PM – 5:00 PM",
    title: "Competitive Programming & C++ Bootcamp",
    location: "CS Seminar Hall",
    organizer: "KIU ACM Student Chapter & CS Dept.",
    summary: "Modern C++20 STL, graph algorithms, and ICPC problem-solving drills.",
    image: "/assets/events/evt-cpp-bootcamp.jpg",
    description:
      "Intensive coding bootcamp covering modern C++ standard library techniques, dynamic programming, and graph algorithms for university contests.",
  },
  {
    id: "EVT-5",
    month: "JAN",
    day: "22",
    dateFull: "January 22, 2027",
    time: "10:30 AM – 12:30 PM",
    title: "HEC Digital Library & IEEE Search Masterclass",
    location: "E-Library Wing",
    organizer: "KIU Digital Library Reference Desk",
    summary: "Advanced boolean queries across IEEE Xplore, SpringerLink, and HEC portals.",
    image: "/assets/events/evt-digital-masterclass.jpg",
    description:
      "Learn advanced literature search strategies, remote VPN access setup, and automated citation exports from HEC National Digital Library databases.",
  },
  {
    id: "EVT-6",
    month: "FEB",
    day: "02",
    dateFull: "February 02, 2027",
    time: "11:00 AM – 3:00 PM",
    title: "Gilgit-Baltistan Heritage & Literature Symposium",
    location: "KIU Auditorium",
    organizer: "Dept. of Languages & Cultural Studies",
    summary: "Celebrating Shina, Balti, Brushaski, and Urdu oral literary traditions.",
    image: "/assets/events/evt-heritage-symposium.jpg",
    description:
      "Scholars, poets, and students present archival manuscripts, folklore recordings, and critical essays on the literary heritage of Gilgit-Baltistan.",
  },
  {
    id: "EVT-7",
    month: "FEB",
    day: "11",
    dateFull: "February 11, 2027",
    time: "1:30 PM – 4:30 PM",
    title: "Python for Data Science & Research Workshop",
    location: "AI Innovation Lab",
    organizer: "KIU AI Research Lab & Central Library",
    summary: "Hands-on Pandas, Scikit-Learn, and reproducible research notebooks.",
    image: "/assets/events/evt-python-datascience.jpg",
    description:
      "Practical session on scientific data cleaning, statistical visualization, and machine learning pipelines using Python and Jupyter.",
  },
  {
    id: "EVT-8",
    month: "FEB",
    day: "20",
    dateFull: "February 20, 2027",
    time: "10:00 AM – 12:00 PM",
    title: "Meet the Authors: Mountain Ecology & Climate Talk",
    location: "Main Reading Hall",
    organizer: "Faculty of Life Sciences & KIU Press",
    summary: "Karakoram glacier hydrology, alpine biodiversity, and field research Q&A.",
    image: "/assets/events/evt-mountain-ecology.jpg",
    description:
      "KIU environmental science faculty share insights from recent Karakoram glacier expeditions and sign newly archived research monographs.",
  },
  {
    id: "EVT-9",
    month: "MAR",
    day: "01",
    dateFull: "March 01, 2027",
    time: "9:00 AM – 1:00 PM",
    title: "Spring Semester Library Orientation for Freshmen",
    location: "KIU Smart Library",
    organizer: "KIU Student Affairs & Circulation Desk",
    summary: "Guided campus library tour, smart catalog walkthrough, and card activation.",
    image: "/assets/events/evt-freshmen-orientation.jpg",
    description:
      "Welcome orientation introducing new students to borrowing privileges, quiet study zones, e-book access, and academic integrity tools.",
  },
];

let activeCarouselTimer = null;
let activeEventsTimer = null;
let activeNotifsTimer = null;
let activeNotifsCleanup = null;
let activeStatsCleanup = null;
let activeSpacesCleanup = null;
let activeOutsideClickHandler = null;

function formatDate(iso) {
  if (!iso) return "";
  const dt = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function openGlanceDetailModal(cardKey, model, triggerEl) {
  const mount = document.getElementById("modal-mount");
  if (!mount || !model) return;

  const titles = {
    totalBooks: { title: "Total Books & Resources", kicker: "Catalog Format & Category Breakdown" },
    registeredStudents: { title: "Registered Students", kicker: "KIU Student Accounts & Departments" },
    activeBorrowings: { title: "Active Borrowings", kicker: "Most Circulated Demo Titles" },
    overdueBooks: { title: "Overdue Books & Fines", kicker: "14-Day Borrowing Compliance · Rs. 50 / Day" },
  };
  const head = titles[cardKey] || titles.totalBooks;

  let bodyHtml = "";
  if (cardKey === "totalBooks") {
    bodyHtml = `
      <div class="glance-modal-stat-banner">
        <span>Total Catalog Items</span>
        <strong>${model.counts.totalBooks.toLocaleString("en-US")}</strong>
      </div>
      <div class="glance-modal-split">
        <div class="glance-modal-box">
          <h4>By Format</h4>
          <div class="glance-detail-rows">
            ${model.formats
              .map(
                (f) => `
              <div class="glance-detail-row">
                <span>${escapeHtml(f.label)}</span>
                <strong>${f.count.toLocaleString("en-US")}</strong>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
        <div class="glance-modal-box">
          <h4>By Academic Category</h4>
          <div class="glance-detail-rows">
            ${model.categories
              .map(
                (c) => `
              <div class="glance-detail-row">
                <span>${escapeHtml(c.name)}</span>
                <strong>${c.count.toLocaleString("en-US")}</strong>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      </div>
    `;
  } else if (cardKey === "registeredStudents") {
    const stu = model.studentsSummary;
    bodyHtml = `
      <div class="glance-modal-stat-banner">
        <span>Total Registered Students</span>
        <strong>${stu.total.toLocaleString("en-US")}</strong>
      </div>
      <div class="glance-modal-split">
        <div class="glance-modal-box">
          <h4>Account Status</h4>
          <div class="glance-detail-rows">
            <div class="glance-detail-row">
              <span>Active Accounts</span>
              <strong>${stu.active.toLocaleString("en-US")}</strong>
            </div>
            <div class="glance-detail-row">
              <span>Inactive Verified</span>
              <strong>${stu.inactive.toLocaleString("en-US")}</strong>
            </div>
            <div class="glance-detail-row">
              <span>Pending Verification</span>
              <strong>${stu.pending.toLocaleString("en-US")}</strong>
            </div>
          </div>
        </div>
        <div class="glance-modal-box">
          <h4>Top KIU Departments</h4>
          <div class="glance-detail-rows">
            ${stu.topDepartments
              .map(
                (d) => `
              <div class="glance-detail-row">
                <span>${escapeHtml(d.department)}</span>
                <strong>${d.count} student${d.count === 1 ? "" : "s"}</strong>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      </div>
    `;
  } else if (cardKey === "activeBorrowings") {
    bodyHtml = `
      <div class="glance-modal-stat-banner">
        <span>Currently Checked Out</span>
        <strong>${model.counts.activeBorrowings.toLocaleString("en-US")}</strong>
      </div>
      <div class="glance-modal-box">
        <h4>Top 3 Most Borrowed Demo Books</h4>
        <div class="glance-detail-list">
          ${model.topBorrowedBooks
            .map(
              (b, idx) => `
            <div class="glance-detail-item">
              <div class="glance-rank-num">${idx + 1}</div>
              <div class="glance-detail-item-copy">
                <strong>${escapeHtml(b.title)}</strong>
                <span>${escapeHtml(b.author)} · ${escapeHtml(b.category)}</span>
              </div>
              <div class="glance-detail-metric">${b.borrowCount} borrows</div>
            </div>
          `
            )
            .join("")}
        </div>
      </div>
    `;
  } else {
    const ov = model.overdueInfo;
    bodyHtml = `
      <div class="glance-modal-stat-banner">
        <span>Current Overdue Books</span>
        <strong>${ov.count.toLocaleString("en-US")}</strong>
      </div>
      <p class="glance-policy-line">
        KIU Central Library assesses a standard overdue fine of <strong>Rs. ${ov.fineRate}/day</strong> after the 14-day borrowing window.
      </p>
      <div class="glance-modal-box">
        <h4>${ov.count > 0 ? "Overdue Books & Accrued Fines" : "Demo Fine Calculation Schedule (Rs. 50 / day)"}</h4>
        <div class="glance-detail-list">
          ${ov.items
            .map(
              (item) => `
            <div class="glance-detail-item">
              <div class="glance-detail-item-copy">
                <strong>${escapeHtml(item.bookTitle)}</strong>
                <span>${escapeHtml(item.author)} · Due ${escapeHtml(formatDisplayDate(item.dueDate))}</span>
              </div>
              <div class="glance-detail-metric is-fine">${item.overdueDays}d overdue · Rs. ${item.fine.toLocaleString("en-US")}</div>
            </div>
          `
            )
            .join("")}
        </div>
      </div>
    `;
  }

  mount.innerHTML = `
    <div class="modal-backdrop glance-modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="glance-modal-title">
      <div class="modal-dialog glance-modal-dialog">
        <div class="modal-header" style="margin-bottom: 14px;">
          <div>
            <span class="section-kicker" style="margin-bottom: 4px;">${escapeHtml(head.kicker)}</span>
            <h2 id="glance-modal-title" style="font-size: 1.32rem;">${escapeHtml(head.title)}</h2>
          </div>
          <button type="button" class="modal-close" id="modal-close-btn" aria-label="Close detail panel">×</button>
        </div>
        <div class="glance-modal-body">${bodyHtml}</div>
        <div class="glance-modal-footer" style="justify-content:flex-end;">
          <button type="button" class="btn btn-primary btn-sm" id="modal-dismiss-btn">Close</button>
        </div>
      </div>
    </div>
  `;

  const close = () => {
    document.removeEventListener("keydown", onKey);
    mount.innerHTML = "";
    if (triggerEl && document.body.contains(triggerEl)) {
      triggerEl.focus();
    }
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
  mount.querySelector("#modal-close-btn")?.focus();
}

const GLANCE_CARD_WINDOWS = [
  [0.0, 0.34],
  [0.18, 0.52],
  [0.36, 0.7],
  [0.54, 0.88],
];

function setupStatsCounter(sectionEl, getModel) {
  if (!sectionEl) return null;

  const gridEl = sectionEl.querySelector(".stats-band-grid") || sectionEl;
  const slots = Array.from(sectionEl.querySelectorAll(".stat-card-slot"));
  const cards = Array.from(sectionEl.querySelectorAll(".stat-photo-card"));
  const watermarks = Array.from(sectionEl.querySelectorAll(".stat-vector-watermark"));
  const canHoverTilt =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const slotStates = slots.map((slot, idx) => {
    const el = slot.querySelector("[data-stat-key]");
    const win = GLANCE_CARD_WINDOWS[idx] || [0, 0.5];
    return {
      slot,
      el,
      winStart: win[0],
      winEnd: win[1],
      progress: 0,
    };
  });
  let scrollRafId = null;

  const isReducedMotion = () =>
    Boolean(
      typeof window !== "undefined" &&
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );

  const stopScrollRaf = () => {
    if (scrollRafId !== null) {
      cancelAnimationFrame(scrollRafId);
      scrollRafId = null;
    }
  };

  const getScrollProgress = () => {
    const rect = gridEl.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    const startTop = vh * 0.82;
    const endTop = vh * 0.22;
    if (rect.top >= startTop) return 0;
    if (rect.top <= endTop || startTop <= endTop) return 1;
    return Math.max(0, Math.min(1, (startTop - rect.top) / (startTop - endTop)));
  };

  const renderFinalState = () => {
    stopScrollRaf();
    sectionEl.classList.add("is-in-view");
    slotStates.forEach((st) => {
      st.progress = 1;
      st.slot.style.opacity = "1";
      st.slot.style.transform = "translate3d(0, 0, 0) scale(1)";
      if (st.el) {
        const peak = Number(st.el.getAttribute("data-target") || 0);
        st.el.textContent = peak.toLocaleString("en-US");
      }
    });
    watermarks.forEach((w) => {
      w.style.transform = "";
    });
  };

  const stepScrollFrame = () => {
    scrollRafId = null;
    if (!document.body.contains(sectionEl)) return;
    if (isReducedMotion()) {
      renderFinalState();
      return;
    }

    const secRect = sectionEl.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    const sectionProgress = getScrollProgress();
    sectionEl.classList.toggle("is-in-view", secRect.top < vh * 0.9 && secRect.bottom > 0);

    let needsMore = false;
    slotStates.forEach((st) => {
      const span = Math.max(0.01, st.winEnd - st.winStart);
      const targetP = Math.max(0, Math.min(1, (sectionProgress - st.winStart) / span));
      const rawNext = st.progress + (targetP - st.progress) * 0.26;
      const settled = Math.abs(targetP - rawNext) <= 0.004;
      const p = settled ? targetP : rawNext;
      st.progress = p;
      const eased = 1 - Math.pow(1 - p, 3);
      const translateY = (40 * (1 - eased)).toFixed(2);
      const scaleVal = (0.95 + 0.05 * eased).toFixed(4);

      st.slot.style.opacity = eased.toFixed(3);
      st.slot.style.transform = `translate3d(0, ${translateY}px, 0) scale(${scaleVal})`;

      if (st.el) {
        const startVal = Number(st.el.getAttribute("data-start") || 0);
        const peakVal = Number(st.el.getAttribute("data-target") || 0);
        const displayNum = Math.round(startVal + (peakVal - startVal) * eased);
        st.el.textContent = displayNum.toLocaleString("en-US");
      }
      if (!settled) {
        needsMore = true;
      }
    });

    if (secRect.bottom >= 0 && secRect.top <= vh) {
      const centerNorm = Math.max(-1, Math.min(1, ((secRect.top + secRect.height / 2) - vh / 2) / vh));
      const offsetY = (centerNorm * 16).toFixed(2);
      watermarks.forEach((w) => {
        w.style.transform = `translate3d(0, ${offsetY}px, 0)`;
      });
    } else {
      watermarks.forEach((w) => {
        w.style.transform = "";
      });
    }

    if (needsMore) {
      scrollRafId = requestAnimationFrame(stepScrollFrame);
    }
  };

  const scheduleScrollSync = () => {
    if (scrollRafId === null) {
      scrollRafId = requestAnimationFrame(stepScrollFrame);
    }
  };

  const onScroll = () => {
    if (isReducedMotion()) {
      renderFinalState();
      return;
    }
    scheduleScrollSync();
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });

  if (canHoverTilt) {
    cards.forEach((card) => {
      card.addEventListener("mousemove", (e) => {
        if (isReducedMotion()) return;
        const rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        const rotateY = ((px - 0.5) * 9).toFixed(2);
        const rotateX = ((0.5 - py) * 9).toFixed(2);
        card.style.setProperty("--tilt-rx", `${rotateX}deg`);
        card.style.setProperty("--tilt-ry", `${rotateY}deg`);
        card.style.setProperty("--glow-x", `${(px * 100).toFixed(1)}%`);
        card.style.setProperty("--glow-y", `${(py * 100).toFixed(1)}%`);
        card.classList.add("is-tilting");
      });

      card.addEventListener("mouseleave", () => {
        card.classList.remove("is-tilting");
        card.style.removeProperty("--tilt-rx");
        card.style.removeProperty("--tilt-ry");
      });
    });
  }

  cards.forEach((card) => {
    card.addEventListener("click", () => {
      const key = card.getAttribute("data-glance-card");
      const model = typeof getModel === "function" ? getModel() : null;
      if (key && model) {
        openGlanceDetailModal(key, model, card);
      }
    });
  });

  sectionEl.__syncStatsCounter = () => {
    if (isReducedMotion()) {
      renderFinalState();
      return;
    }
    stepScrollFrame();
  };

  sectionEl.__syncStatsCounter();

  return () => {
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onScroll);
    stopScrollRaf();
  };
}

export async function renderHomePage(mount, navigate) {
  if (activeCarouselTimer) {
    clearTimeout(activeCarouselTimer);
    activeCarouselTimer = null;
  }
  if (activeEventsTimer) {
    clearInterval(activeEventsTimer);
    activeEventsTimer = null;
  }
  if (activeNotifsTimer) {
    clearInterval(activeNotifsTimer);
    activeNotifsTimer = null;
  }
  if (activeNotifsCleanup) {
    activeNotifsCleanup();
    activeNotifsCleanup = null;
  }
  if (activeStatsCleanup) {
    activeStatsCleanup();
    activeStatsCleanup = null;
  }
  if (activeSpacesCleanup) {
    activeSpacesCleanup();
    activeSpacesCleanup = null;
  }
  if (activeOutsideClickHandler) {
    document.removeEventListener("click", activeOutsideClickHandler);
    activeOutsideClickHandler = null;
  }

  const slidesStageHtml = HERO_SLIDES.map(
    (s, idx) => `
      <div class="hero-slide ${idx === 0 ? "is-active" : ""}" data-slide="${idx}" aria-hidden="${idx === 0 ? "false" : "true"}">
        <img
          ${idx === 0 ? `src="${s.image}" loading="eager" fetchpriority="high" decoding="sync"` : `data-src="${s.image}" loading="lazy" decoding="async"`}
          alt="${escapeHtml(s.headline)}"
          class="hero-slide-img"
        />
        <div class="hero-slide-tint" aria-hidden="true"></div>
        <div class="hero-slide-overlay" aria-hidden="true"></div>
      </div>
    `
  ).join("");

  const dotsHtml = HERO_SLIDES.map(
    (_, idx) => `
      <button type="button" class="carousel-dot ${idx === 0 ? "active" : ""}" data-dot="${idx}" aria-label="Go to slide ${idx + 1}" aria-pressed="${idx === 0 ? "true" : "false"}">
        <span class="carousel-dot-fill" aria-hidden="true"></span>
      </button>
    `
  ).join("");

  const quickChipsHtml = HERO_QUICK_CHIPS.map(
    (term) =>
      `<button type="button" class="hero-quick-chip" data-quick-search="${escapeHtml(term)}">${escapeHtml(term)}</button>`
  ).join("");

  const exploreResourcesHtml = RESOURCE_CARDS.map(
    (card) => `
      <a href="${card.href}" class="resource-editorial-card" data-home-nav="${card.href}" aria-label="${escapeHtml(card.title)} — ${escapeHtml(card.desc)}">
        <img src="${card.image}" alt="${escapeHtml(card.title)}" class="resource-ed-img" onerror="this.style.display='none'" />
        <div class="resource-ed-overlay" aria-hidden="true"></div>
        <div class="resource-ed-bottom">
          <div class="resource-ed-copy">
            <h3 class="resource-ed-title">${escapeHtml(card.title)}</h3>
            <p class="resource-ed-desc">${escapeHtml(card.desc)}</p>
          </div>
          <span class="resource-ed-hover-arrow" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
          </span>
        </div>
      </a>
    `
  ).join("");

  const statsCardsHtml = STAT_CARD_CONFIG.map(
    (item, idx) => `
      <div class="stat-card-slot" style="--card-delay:${idx * 150}ms;">
        <button type="button" class="stat-photo-card stat-photo-card--${item.tone}" data-glance-card="${item.key}" aria-label="Inspect ${escapeHtml(item.label)} details">
          <div class="stat-card-glow" aria-hidden="true"></div>
          <div class="stat-photo-overlay" aria-hidden="true"></div>
          <div class="stat-vector-watermark" aria-hidden="true">${item.watermark}</div>
          <div class="stat-photo-top">
            <span class="stat-photo-tag">${escapeHtml(item.categoryLabel)}</span>
            <svg class="stat-sparkline" viewBox="0 0 88 26" width="88" height="26" aria-hidden="true">
              <path class="stat-sparkline-track" d="${item.trendPath}" />
              <path class="stat-sparkline-line" d="${item.trendPath}" />
            </svg>
          </div>
          <div class="stat-photo-bottom">
            <div class="stat-photo-value" data-stat-key="${item.key}" data-start="${GLANCE_SHOWCASE_STATS[item.key]?.start ?? 0}" data-target="${GLANCE_SHOWCASE_STATS[item.key]?.peak ?? 0}">${GLANCE_SHOWCASE_STATS[item.key]?.start ?? 0}</div>
            <div class="stat-photo-label-row">
              <span class="stat-photo-label">${escapeHtml(item.label)}</span>
              <span class="stat-photo-hint" aria-hidden="true">Details →</span>
            </div>
          </div>
        </button>
      </div>
    `
  ).join("");

  // Clone first 3 events at the end so cards continuously exit left & enter right seamlessly
  const eventTrackItems = [...UPCOMING_EVENTS, ...UPCOMING_EVENTS.slice(0, 3)];
  const eventsHtml = eventTrackItems
    .map(
      (evt) => `
        <article class="card card-interactive event-card">
          <div class="event-thumb">
            <img src="${evt.image}" alt="${escapeHtml(evt.title)}" onerror="this.style.display='none'" />
            <div class="event-date-badge">
              <div class="event-date-month">${escapeHtml(evt.month)}</div>
              <div class="event-date-day">${escapeHtml(evt.day)}</div>
            </div>
          </div>
          <div class="event-body">
            <div>
              <h3 class="book-title">${escapeHtml(evt.title)}</h3>
              <p class="event-location">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                <span>${escapeHtml(evt.location)}</span>
              </p>
              <p class="event-summary">${escapeHtml(evt.summary || "")}</p>
            </div>
            <div class="event-footer-row">
              <span style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(evt.dateFull)}</span>
              <button type="button" class="btn btn-outline btn-sm" data-view-event="${escapeHtml(evt.id)}">
                <span>View Details</span>
                <span class="arrow-shift">→</span>
              </button>
            </div>
          </div>
        </article>
      `
    )
    .join("");

  const eventDotsHtml = UPCOMING_EVENTS.map(
    (_, idx) =>
      `<button type="button" class="carousel-dot-dark ${idx === 0 ? "active" : ""}" data-event-dot="${idx}" aria-label="Event ${idx + 1}"></button>`
  ).join("");

  mount.innerHTML = `
    <section class="hero-carousel" id="hero-carousel" aria-label="KIU Smart Library Highlights" tabindex="0">
      <div class="hero-slides-viewport">
        <div class="hero-slides-stage" id="hero-slides-stage">
          ${slidesStageHtml}
        </div>
      </div>

      <div class="hero-static-overlay">
        <div class="container hero-content-layer">
          <div class="hero-content-inner">
            <div class="hero-headline-group is-entering" id="hero-headline-group" aria-live="polite">
              <h1 class="hero-slide-title" id="hero-slide-title">${escapeHtml(HERO_SLIDES[0].headline)}</h1>
              <p class="hero-slide-subtitle" id="hero-slide-subtitle">${escapeHtml(HERO_SLIDES[0].subtext)}</p>
            </div>

            <div class="hero-search-wrap" id="hero-search-wrap">
              <form class="hero-search-form" id="hero-search-form" role="search" autocomplete="off">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="hero-search-icon" aria-hidden="true">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input
                  type="search"
                  id="hero-search-input"
                  class="hero-search-input"
                  placeholder="Search by book title, author, category, or ISBN..."
                  aria-label="Search by book title, author, category, or ISBN"
                  aria-autocomplete="list"
                  aria-expanded="false"
                  aria-controls="hero-search-dropdown"
                />
                <button type="submit" class="hero-search-submit">Search</button>
              </form>

              <div
                id="hero-search-dropdown"
                class="hero-search-dropdown"
                role="listbox"
                aria-label="Live catalog suggestions"
                hidden
              ></div>

              <div class="hero-quick-chips" role="group" aria-label="Quick searches">
                ${quickChipsHtml}
              </div>
            </div>

            <div class="hero-cta-row is-entering" id="hero-cta-row">
              <a href="${HERO_SLIDES[0].buttonLink}" class="btn hero-cta-gold" id="hero-slide-cta" data-home-nav="${HERO_SLIDES[0].buttonLink}">
                <span id="hero-slide-cta-label">${escapeHtml(HERO_SLIDES[0].buttonLabel)}</span>
                <span class="arrow-shift" aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      <button type="button" class="carousel-arrow prev" id="hero-prev" aria-label="Previous slide">‹</button>
      <button type="button" class="carousel-arrow next" id="hero-next" aria-label="Next slide">›</button>
      <div class="carousel-controls-bar">
        <div class="carousel-dots" role="group" aria-label="Slide navigation">${dotsHtml}</div>
      </div>
    </section>

    <section class="resources-editorial-band" id="explore-resources-section">
      <div class="container">
        <div class="resources-editorial-header">
          <div>
            <div class="resources-eyebrow-row">
              <span class="resources-eyebrow-line" aria-hidden="true"></span>
              <span class="resources-kicker-navy">DIGITAL &amp; PRINT COLLECTIONS</span>
            </div>
            <h2 class="section-title" style="margin-bottom:6px;">Explore Our Resources</h2>
            <p class="section-desc" style="margin:0;">Jump straight into textbooks, faculty lecture notes, past papers, research, and e-books.</p>
          </div>
          <a href="/books" class="resources-catalog-link" data-home-nav="/books">
            <span>View Full Catalog</span>
            <span class="arrow-shift" aria-hidden="true">→</span>
          </a>
        </div>
        <div class="resources-5-grid">
          ${exploreResourcesHtml}
        </div>
      </div>
    </section>

    <section class="band-pearl section stats-band-section" id="kiu-stats-band">
      <div class="container">
        <div class="stats-header-centered">
          <h2 class="section-title">KIU Library at a Glance</h2>
          <div class="stats-gold-underline" aria-hidden="true"></div>
          <p class="section-desc">
            Unified academic catalog, campus readership, and circulation overview. Click any card for details.
          </p>
        </div>
        <div class="stats-band-grid">
          ${statsCardsHtml}
        </div>
      </div>
    </section>

    <section class="band-white section" id="home-categories-section">
      <div class="container">
        <div class="section-header cat-section-header">
          <div>
            <span class="section-kicker">KIU Departments</span>
            <h2 class="section-title">Browse by Academic Category</h2>
            <p class="section-desc">Explore live catalog volumes, reference texts, and academic archives across all six university faculties.</p>
          </div>
          <a href="/books" class="btn btn-outline btn-pill cat-catalog-btn" data-home-nav="/books">
            <span>View Full Catalog</span>
            <span class="arrow-shift">→</span>
          </a>
        </div>
        <div class="categories-grid" id="home-categories-grid"></div>
      </div>
    </section>

    <section class="band-navy-notices section" id="announcements-section">
      <div class="container">
        <div class="section-header">
          <div>
            <span class="section-kicker notices-kicker">Library Desk Updates</span>
            <h2 class="section-title notices-title">Announcements & Notifications</h2>
            <p class="section-desc notices-desc">Live notices, exam alerts, schedule updates, and new arrivals from KIU Library Administration.</p>
          </div>
          <div class="section-carousel-controls">
            <button type="button" class="carousel-circle-btn carousel-circle-btn--gold" id="notifs-prev" aria-label="Previous announcements">‹</button>
            <button type="button" class="carousel-circle-btn carousel-circle-btn--gold" id="notifs-next" aria-label="Next announcements">›</button>
          </div>
        </div>

        <div class="notif-carousel" id="notif-carousel">
          <div class="notif-carousel-viewport">
            <div class="notif-carousel-track" id="notif-carousel-track"></div>
          </div>
          <div class="section-carousel-dots" id="notifs-dots"></div>
        </div>

        <div class="notifications-view-all-wrap">
          <button type="button" class="btn btn-pill notifications-view-all-btn notices-cta-gold" id="view-all-notifications-btn">
            <span>View All Notifications</span>
            <span class="arrow-shift">→</span>
          </button>
        </div>
      </div>
    </section>

    <section class="band-white section home-spaces-section" id="home-campus-spaces">
      <div class="home-spaces-ambient" aria-hidden="true"></div>
      <div class="container home-spaces-container">
        <div class="section-header home-spaces-header">
          <div>
            <span class="home-spaces-kicker-badge">
              <span class="home-spaces-pulse-dot" aria-hidden="true"></span>
              <span>Campus Spaces</span>
            </span>
            <h2 class="section-title">Inside KIU Central Library</h2>
            <p class="section-desc">Explore our open-shelf collections, quiet study halls, circulation desk, and research spaces at Karakoram International University.</p>
          </div>
          <div class="home-spaces-actions">
            <span class="home-spaces-count-pill">5 Library Wings</span>
            <a href="/about" class="btn btn-outline btn-pill home-spaces-all-link" data-home-nav="/about">
              <span>Full Gallery & Hours</span>
              <span class="arrow-shift">→</span>
            </a>
          </div>
        </div>

        <div class="home-spaces-grid">
          ${HOME_CAMPUS_SPACES.map(
            (space, idx) => `
              <button
                type="button"
                class="home-space-card ${space.featured ? "is-featured" : ""}"
                style="--space-delay:${idx * 85}ms;"
                data-home-space-idx="${idx}"
                data-home-space-src="${escapeHtml(space.src)}"
                data-home-space-zone="${escapeHtml(space.zone)}"
                data-home-space-caption="${escapeHtml(space.caption)}"
                aria-label="Inspect ${escapeHtml(space.caption)}"
              >
                <div class="home-space-glow" aria-hidden="true"></div>
                <div class="home-space-media">
                  <img src="${escapeHtml(space.src)}" alt="${escapeHtml(space.caption)}" loading="lazy" />
                  <div class="home-space-scrim" aria-hidden="true"></div>
                  <div class="home-space-sheen" aria-hidden="true"></div>
                  <div class="home-space-badges">
                    <span class="home-space-zone-pill">
                      <span class="home-space-code">${escapeHtml(space.code)}</span>
                      <span>${escapeHtml(space.zone)}</span>
                    </span>
                    <span class="home-space-expand-pill" aria-hidden="true">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
                    </span>
                  </div>
                  <span class="home-space-inspect-chip" aria-hidden="true">
                    <span>Full View</span>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>
                  </span>
                </div>
                <div class="home-space-body">
                  <div class="home-space-kicker">${escapeHtml(space.zone)}</div>
                  <h3 class="home-space-title">${escapeHtml(space.caption)}</h3>
                  <p class="home-space-desc">${escapeHtml(space.desc)}</p>
                  <div class="home-space-foot">
                    <span class="home-space-foot-meta">KIU Central Library</span>
                    <span class="home-space-foot-cta">Inspect Photo <span class="arrow-shift">↗</span></span>
                  </div>
                </div>
              </button>
            `
          ).join("")}
        </div>
      </div>
    </section>

    <section class="band-soft-mist section" id="upcoming-events-section">
      <div class="container">
        <div class="section-header">
          <div>
            <span class="section-kicker">Campus & Library Calendar</span>
            <h2 class="section-title">Upcoming Events</h2>
            <p class="section-desc">Workshops, exhibitions, bootcamps, and research seminars hosted at KIU Central Library.</p>
          </div>
          <div class="section-carousel-controls">
            <button type="button" class="carousel-circle-btn carousel-circle-btn--light" id="events-prev" aria-label="Previous event">‹</button>
            <button type="button" class="carousel-circle-btn carousel-circle-btn--light" id="events-next" aria-label="Next event">›</button>
          </div>
        </div>

        <div class="events-carousel" id="events-carousel">
          <div class="events-carousel-viewport">
            <div class="events-carousel-track" id="events-carousel-track">
              ${eventsHtml}
            </div>
          </div>
          <div class="section-carousel-dots" id="events-dots">
            ${eventDotsHtml}
          </div>
        </div>
      </div>
    </section>

    <section class="band-white section" id="home-about-section">
      <div class="container">
        <div class="about-2col">
          <div class="about-photo-frame">
            <img
              src="/images/library/Campus-3.jpeg"
              alt="Karakoram International University Academic Library"
              onerror="this.style.display='none'"
            />
          </div>
          <div>
            <span class="section-kicker">Karakoram International University</span>
            <h2 class="section-title">About KIU Smart Library</h2>
            <p class="section-desc" style="font-size:0.98rem; line-height:1.7;">
              Built for students, researchers, and faculty in Gilgit-Baltistan, the KIU Smart Library unifies
              catalog search, real-time shelf availability, student circulation tracking, and departmental study
              archives in one fast academic portal.
            </p>
            <div class="about-highlights">
              <div class="about-highlight-item">Real-Time Shelf Status</div>
              <div class="about-highlight-item">6 Academic Faculties</div>
              <div class="about-highlight-item">Print & Digital Resources</div>
              <div class="about-highlight-item">Role-Protected Operations</div>
            </div>
            <a href="/about" class="btn btn-primary" data-home-nav="/about">
              <span>Learn More</span>
              <span class="arrow-shift">→</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  `;

  let glanceModel = buildGlanceDemoModel(null);
  const statsSection = mount.querySelector("#kiu-stats-band");
  activeStatsCleanup = setupStatsCounter(statsSection, () => glanceModel);

  const heroEl = mount.querySelector("#hero-carousel");
  const slideEls = Array.from(mount.querySelectorAll(".hero-slide"));
  const dots = Array.from(mount.querySelectorAll(".carousel-dot"));
  const titleEl = mount.querySelector("#hero-slide-title");
  const subtitleEl = mount.querySelector("#hero-slide-subtitle");
  const ctaRowEl = mount.querySelector("#hero-cta-row");
  const ctaEl = mount.querySelector("#hero-slide-cta");
  const ctaLabelEl = mount.querySelector("#hero-slide-cta-label");
  const headlineGroup = mount.querySelector("#hero-headline-group");

  const searchWrap = mount.querySelector("#hero-search-wrap");
  const searchForm = mount.querySelector("#hero-search-form");
  const searchInput = mount.querySelector("#hero-search-input");
  const dropdownEl = mount.querySelector("#hero-search-dropdown");

  let slideIdx = 0;
  let isSearchFocused = false;
  let isDropdownOpen = false;
  let isHoverPaused = false;
  let isFocusPaused = false;
  let remainingMs = HERO_AUTOPLAY_MS;
  let slideStartedAt = 0;
  let currentSuggestions = [];
  let activeSuggestionIdx = -1;
  let suggestDebounce = null;
  let searchSeq = 0;

  const ensureSlideLoaded = (idx) => {
    const img = slideEls[idx]?.querySelector("img[data-src]");
    if (img) {
      const src = img.getAttribute("data-src");
      if (src) {
        img.setAttribute("src", src);
        img.removeAttribute("data-src");
      }
    }
  };

  const deferSecondarySlides = () => {
    for (let i = 1; i < slideEls.length; i += 1) {
      ensureSlideLoaded(i);
    }
  };
  if (document.readyState === "complete") {
    setTimeout(deferSecondarySlides, 180);
  } else {
    window.addEventListener("load", deferSecondarySlides, { once: true });
  }

  const shouldPauseAutoplay = () => {
    const hasText = Boolean(searchInput && searchInput.value.trim().length > 0);
    return isHoverPaused || isFocusPaused || isSearchFocused || hasText || isDropdownOpen;
  };

  const stopAutoplay = () => {
    if (activeCarouselTimer) {
      clearTimeout(activeCarouselTimer);
      activeCarouselTimer = null;
    }
  };

  const pauseProgressVisual = (paused) => {
    heroEl?.classList.toggle("is-paused", paused);
  };

  const syncAutoplay = () => {
    if (!document.body.contains(mount) || !heroEl) {
      stopAutoplay();
      return;
    }
    if (shouldPauseAutoplay()) {
      if (activeCarouselTimer) {
        const elapsed = slideStartedAt ? Date.now() - slideStartedAt : 0;
        remainingMs = Math.max(250, remainingMs - elapsed);
        stopAutoplay();
      }
      pauseProgressVisual(true);
      return;
    }
    pauseProgressVisual(false);
    if (!activeCarouselTimer) {
      slideStartedAt = Date.now();
      activeCarouselTimer = setTimeout(() => {
        activeCarouselTimer = null;
        if (!document.body.contains(mount) || !heroEl) return;
        if (shouldPauseAutoplay()) {
          syncAutoplay();
          return;
        }
        showSlide(slideIdx + 1);
      }, remainingMs);
    }
  };

  const showSlide = (nextIdx) => {
    slideIdx = (nextIdx + HERO_SLIDES.length) % HERO_SLIDES.length;
    ensureSlideLoaded(slideIdx);

    slideEls.forEach((el, i) => {
      const active = i === slideIdx;
      el.classList.toggle("is-active", active);
      el.setAttribute("aria-hidden", active ? "false" : "true");
    });

    dots.forEach((dot, i) => {
      dot.classList.remove("active");
      dot.setAttribute("aria-pressed", i === slideIdx ? "true" : "false");
    });
    const activeDot = dots[slideIdx];
    if (activeDot) {
      void activeDot.offsetWidth;
      activeDot.classList.add("active");
    }

    const slide = HERO_SLIDES[slideIdx];
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (headlineGroup && titleEl && subtitleEl && slide) {
      headlineGroup.classList.remove("is-entering");
      ctaRowEl?.classList.remove("is-entering");
      titleEl.textContent = slide.headline;
      subtitleEl.textContent = slide.subtext;
      if (ctaEl && ctaLabelEl) {
        ctaEl.setAttribute("href", slide.buttonLink);
        ctaEl.setAttribute("data-home-nav", slide.buttonLink);
        ctaLabelEl.textContent = slide.buttonLabel;
      }
      if (!reducedMotion) {
        void headlineGroup.offsetWidth;
        headlineGroup.classList.add("is-entering");
        ctaRowEl?.classList.add("is-entering");
      }
    }

    remainingMs = HERO_AUTOPLAY_MS;
    stopAutoplay();
    syncAutoplay();
  };

  heroEl?.addEventListener("mouseenter", () => {
    isHoverPaused = true;
    syncAutoplay();
  });

  heroEl?.addEventListener("mouseleave", () => {
    isHoverPaused = false;
    syncAutoplay();
  });

  heroEl?.addEventListener("focusin", () => {
    isFocusPaused = true;
    syncAutoplay();
  });

  heroEl?.addEventListener("focusout", (e) => {
    if (!e.relatedTarget || !heroEl.contains(e.relatedTarget)) {
      isFocusPaused = false;
      syncAutoplay();
    }
  });

  heroEl?.addEventListener("keydown", (e) => {
    const tag = (document.activeElement?.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      showSlide(slideIdx - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      showSlide(slideIdx + 1);
    }
  });

  let touchStartX = 0;
  let touchStartY = 0;
  heroEl?.addEventListener(
    "touchstart",
    (e) => {
      const t = e.changedTouches?.[0];
      if (!t) return;
      touchStartX = t.clientX;
      touchStartY = t.clientY;
    },
    { passive: true }
  );

  heroEl?.addEventListener(
    "touchend",
    (e) => {
      const t = e.changedTouches?.[0];
      if (!t) return;
      const dx = t.clientX - touchStartX;
      const dy = t.clientY - touchStartY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
        showSlide(dx < 0 ? slideIdx + 1 : slideIdx - 1);
      }
    },
    { passive: true }
  );

  mount.querySelector("#hero-prev")?.addEventListener("click", () => {
    showSlide(slideIdx - 1);
  });

  mount.querySelector("#hero-next")?.addEventListener("click", () => {
    showSlide(slideIdx + 1);
  });

  dots.forEach((dot) => {
    dot.addEventListener("click", () => {
      showSlide(Number(dot.getAttribute("data-dot")));
    });
  });

  const closeDropdown = () => {
    if (!dropdownEl) return;
    isDropdownOpen = false;
    activeSuggestionIdx = -1;
    dropdownEl.hidden = true;
    dropdownEl.innerHTML = "";
    searchInput?.setAttribute("aria-expanded", "false");
    searchInput?.removeAttribute("aria-activedescendant");
    syncAutoplay();
  };

  const updateActiveSuggestion = (nextIdx) => {
    if (!dropdownEl || !currentSuggestions.length) return;
    activeSuggestionIdx = nextIdx;
    const items = Array.from(dropdownEl.querySelectorAll(".hero-suggestion-item"));
    items.forEach((el, idx) => {
      const isActive = idx === activeSuggestionIdx;
      el.classList.toggle("active", isActive);
      el.setAttribute("aria-selected", isActive ? "true" : "false");
      if (isActive) {
        searchInput?.setAttribute("aria-activedescendant", el.id);
        el.scrollIntoView({ block: "nearest" });
      }
    });
    if (activeSuggestionIdx === -1) {
      searchInput?.removeAttribute("aria-activedescendant");
    }
  };

  const selectSuggestion = (book) => {
    if (!book) return;
    closeDropdown();
    if (!store.user) {
      openStudentGateModal(`/books?q=${encodeURIComponent(book.title)}`, navigate, { onClose: syncAutoplay });
      return;
    }
    openBookModal(book, navigate, { onClose: syncAutoplay });
  };

  const renderSuggestions = (books, queryText) => {
    if (!dropdownEl) return;
    currentSuggestions = books.slice(0, 6);
    activeSuggestionIdx = -1;

    if (!currentSuggestions.length) {
      dropdownEl.innerHTML = `
        <div class="hero-suggestion-empty">
          No catalog matches found for "<strong>${escapeHtml(queryText)}</strong>". Press <code>Enter</code> to view full catalog.
        </div>
      `;
    } else {
      dropdownEl.innerHTML = currentSuggestions
        .map((book, idx) => {
          const physical = isPhysicalBook(book);
          const dlFormat = getDownloadFormat(book);
          const isAvailable = String(book.status || "").trim() === "Available";
          const statusChip = physical
            ? `<span class="status-badge ${isAvailable ? "status-available" : "status-borrowed"}">${isAvailable ? "Available (In Library)" : "Borrowed"}</span>`
            : `<span class="status-badge status-download-${dlFormat === "PDF" ? "pdf" : "docx"}">Download · ${dlFormat}</span>`;
          return `
            <button
              type="button"
              id="hero-sugg-${idx}"
              class="hero-suggestion-item"
              role="option"
              aria-selected="false"
              data-sugg-idx="${idx}"
            >
              <div class="hero-sugg-main">
                <div class="hero-sugg-title">${escapeHtml(book.title)}</div>
                <div class="hero-sugg-meta">
                  <span class="hero-sugg-author"><strong>Author:</strong> ${escapeHtml(book.author)}</span>
                  <span class="category-tag">${escapeHtml(book.category)}</span>
                </div>
              </div>
              ${statusChip}
            </button>
          `;
        })
        .join("");

      dropdownEl.querySelectorAll("[data-sugg-idx]").forEach((btn) => {
        btn.addEventListener("mousedown", (e) => {
          e.preventDefault();
        });
        btn.addEventListener("click", () => {
          const idx = Number(btn.getAttribute("data-sugg-idx"));
          selectSuggestion(currentSuggestions[idx]);
        });
      });
    }

    isDropdownOpen = true;
    dropdownEl.hidden = false;
    searchInput?.setAttribute("aria-expanded", "true");
    stopAutoplay();
  };

  const fetchSuggestions = async (queryText) => {
    const reqId = ++searchSeq;
    try {
      const books = await store.listBooks({ q: queryText, limit: 6 });
      if (reqId !== searchSeq) return;
      if (!searchInput || searchInput.value.trim() !== queryText) return;
      renderSuggestions(books, queryText);
    } catch {
      if (reqId === searchSeq) closeDropdown();
    }
  };

  searchInput?.addEventListener("focus", () => {
    isSearchFocused = true;
    stopAutoplay();
    const q = searchInput.value.trim();
    if (q.length >= 1) {
      fetchSuggestions(q);
    }
  });

  searchInput?.addEventListener("blur", () => {
    isSearchFocused = false;
    setTimeout(() => {
      if (!searchWrap?.contains(document.activeElement)) {
        closeDropdown();
      }
      syncAutoplay();
    }, 120);
  });

  searchInput?.addEventListener("input", () => {
    const q = searchInput.value.trim();
    stopAutoplay();
    clearTimeout(suggestDebounce);
    if (!q) {
      currentSuggestions = [];
      closeDropdown();
      return;
    }
    suggestDebounce = setTimeout(() => {
      fetchSuggestions(q);
    }, 120);
  });

  searchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (isDropdownOpen) {
        e.preventDefault();
        closeDropdown();
      }
      return;
    }
    if (!isDropdownOpen || !currentSuggestions.length) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = activeSuggestionIdx + 1 >= currentSuggestions.length ? 0 : activeSuggestionIdx + 1;
      updateActiveSuggestion(next);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prev = activeSuggestionIdx <= 0 ? currentSuggestions.length - 1 : activeSuggestionIdx - 1;
      updateActiveSuggestion(prev);
    } else if (e.key === "Enter" && activeSuggestionIdx >= 0) {
      e.preventDefault();
      selectSuggestion(currentSuggestions[activeSuggestionIdx]);
    }
  });

  activeOutsideClickHandler = (e) => {
    if (!document.body.contains(mount)) {
      document.removeEventListener("click", activeOutsideClickHandler);
      activeOutsideClickHandler = null;
      return;
    }
    if (searchWrap && !searchWrap.contains(e.target)) {
      closeDropdown();
    }
  };
  document.addEventListener("click", activeOutsideClickHandler);

  const gateOrNavigate = (targetUrl) => {
    if (!store.user && String(targetUrl || "").startsWith("/books")) {
      openStudentGateModal(targetUrl, navigate, { onClose: syncAutoplay });
      return;
    }
    navigate(targetUrl);
  };

  searchForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = (searchInput?.value || "").trim();
    closeDropdown();
    gateOrNavigate(q ? `/books?q=${encodeURIComponent(q)}` : "/books");
  });

  mount.querySelectorAll("[data-quick-search]").forEach((chip) => {
    chip.addEventListener("click", () => {
      const term = (chip.getAttribute("data-quick-search") || "").trim();
      if (!term) return;
      if (searchInput) searchInput.value = term;
      closeDropdown();
      gateOrNavigate(`/books?q=${encodeURIComponent(term)}`);
    });
  });

  syncAutoplay();

  mount.querySelectorAll("[data-home-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      gateOrNavigate(el.getAttribute("data-home-nav"));
    });
  });

  // Wire Upcoming Events Continuous Left-to-Right Carousel
  const eventsCarouselEl = mount.querySelector("#events-carousel");
  const eventsTrackEl = mount.querySelector("#events-carousel-track");
  const eventDots = Array.from(mount.querySelectorAll("[data-event-dot]"));
  const eventCount = UPCOMING_EVENTS.length;
  let eventIdx = 0;
  let isEventsHover = false;
  let isEventModalOpen = false;
  let isEventSnapping = false;

  const updateEventTrack = (animate = true) => {
    if (!eventsTrackEl) return;
    eventsTrackEl.style.transition = animate
      ? "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)"
      : "none";
    eventsTrackEl.style.transform = `translateX(calc(-${eventIdx} * ((100% + 22px) / var(--ev-cols))))`;
    const activeDot = ((eventIdx % eventCount) + eventCount) % eventCount;
    eventDots.forEach((d, i) => d.classList.toggle("active", i === activeDot));
  };

  const stopEventsAutoplay = () => {
    if (activeEventsTimer) {
      clearInterval(activeEventsTimer);
      activeEventsTimer = null;
    }
  };

  const syncEventsAutoplay = () => {
    if (isEventsHover || isEventModalOpen) {
      stopEventsAutoplay();
      return;
    }
    if (!activeEventsTimer && document.body.contains(mount) && eventsTrackEl) {
      activeEventsTimer = setInterval(() => {
        if (!document.body.contains(mount) || !eventsTrackEl) {
          stopEventsAutoplay();
          return;
        }
        if (isEventsHover || isEventModalOpen) {
          stopEventsAutoplay();
          return;
        }
        goEventNext();
      }, 1650);
    }
  };

  const goEventNext = () => {
    if (isEventSnapping) return;
    eventIdx += 1;
    updateEventTrack(true);
  };

  const goEventPrev = () => {
    if (isEventSnapping) return;
    if (eventIdx <= 0) {
      isEventSnapping = true;
      eventIdx = eventCount;
      updateEventTrack(false);
      void eventsTrackEl?.offsetWidth;
      requestAnimationFrame(() => {
        isEventSnapping = false;
        eventIdx = eventCount - 1;
        updateEventTrack(true);
      });
    } else {
      eventIdx -= 1;
      updateEventTrack(true);
    }
  };

  eventsTrackEl?.addEventListener("transitionend", (e) => {
    if (e.target !== eventsTrackEl || e.propertyName !== "transform") return;
    if (eventIdx >= eventCount) {
      isEventSnapping = true;
      eventIdx = eventIdx % eventCount;
      updateEventTrack(false);
      void eventsTrackEl.offsetWidth;
      requestAnimationFrame(() => {
        isEventSnapping = false;
      });
    }
  });

  mount.querySelector("#events-prev")?.addEventListener("click", () => {
    goEventPrev();
    stopEventsAutoplay();
    syncEventsAutoplay();
  });

  mount.querySelector("#events-next")?.addEventListener("click", () => {
    goEventNext();
    stopEventsAutoplay();
    syncEventsAutoplay();
  });

  eventDots.forEach((dot) => {
    dot.addEventListener("click", () => {
      eventIdx = Number(dot.getAttribute("data-event-dot")) || 0;
      updateEventTrack(true);
      stopEventsAutoplay();
      syncEventsAutoplay();
    });
  });

  eventsCarouselEl?.addEventListener("mouseenter", () => {
    isEventsHover = true;
    stopEventsAutoplay();
  });
  eventsCarouselEl?.addEventListener("mouseleave", () => {
    isEventsHover = false;
    syncEventsAutoplay();
  });

  updateEventTrack(false);
  syncEventsAutoplay();

  const eventMap = new Map(UPCOMING_EVENTS.map((ev) => [ev.id, ev]));
  mount.querySelectorAll("[data-view-event]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ev = eventMap.get(btn.getAttribute("data-view-event"));
      if (ev) {
        isEventModalOpen = true;
        stopEventsAutoplay();
        openEventModal(ev, {
          onClose: () => {
            isEventModalOpen = false;
            syncEventsAutoplay();
          },
        });
      }
    });
  });

  const [stats, recentBooks, notifications] = await Promise.all([
    store.getStats().catch(() => null),
    store.listBooks({ limit: 4 }),
    store.listNotifications(12),
  ]);

  if (!document.body.contains(mount) || !mount.querySelector("#kiu-stats-band")) return;

  glanceModel = buildGlanceDemoModel(stats);
  for (const [key, val] of Object.entries(glanceModel.counts)) {
    const el = statsSection.querySelector(`[data-stat-key="${key}"]`);
    if (el) el.setAttribute("data-target", String(val));
  }
  statsSection.dataset.ready = "1";
  statsSection.__syncStatsCounter?.();

  const categoriesGrid = mount.querySelector("#home-categories-grid");
  if (categoriesGrid) {
    categoriesGrid.innerHTML = CATEGORIES.map((cat) => {
      const visual = CATEGORY_VISUALS[cat] || {};
      const catUrl = `/books?category=${encodeURIComponent(cat)}`;
      return `
        <a
          href="${catUrl}"
          class="cat-folio-card"
          data-cat-nav="${escapeHtml(catUrl)}"
          style="--cat-outline:${visual.outline || "#002F95"}; --cat-accent:${visual.accent || "#002F95"}; --cat-grad:${visual.grad || "linear-gradient(135deg, #002F95 0%, #001B5C 100%)"}; --cat-glow:${visual.glow || "rgba(0, 47, 149, 0.24)"}; --cat-glow-strong:${visual.glowStrong || "rgba(0, 47, 149, 0.52)"};"
        >
          <div class="cat-folio-sheen" aria-hidden="true"></div>
          <div class="cat-folio-body">
            <div class="cat-folio-top">
              <span class="cat-folio-badge" aria-hidden="true">${visual.icon || ""}</span>
              <span class="cat-folio-num" aria-hidden="true">${escapeHtml(visual.num || "01")}</span>
            </div>
            <h3 class="cat-folio-title">${escapeHtml(cat)}</h3>
            <p class="cat-folio-sub">${escapeHtml(visual.subtitle || "")}</p>
          </div>
          <div class="cat-folio-foot">
            <span class="cat-folio-cta">
              <span class="cat-folio-cta-label">Explore</span>
              <span class="cat-folio-arrow-pill" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>
              </span>
            </span>
          </div>
        </a>
      `;
    }).join("");

    categoriesGrid.querySelectorAll("[data-cat-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        const url = el.getAttribute("data-cat-nav");
        if (url) gateOrNavigate(url);
      });
    });
  }

  // Populate Announcements & Notifications 2-Card-Per-Slide Carousel (1 card on mobile)
  const notifCarouselEl = mount.querySelector("#notif-carousel");
  const notifTrackEl = mount.querySelector("#notif-carousel-track");
  const notifDotsEl = mount.querySelector("#notifs-dots");
  const notifsPrevBtn = mount.querySelector("#notifs-prev");
  const notifsNextBtn = mount.querySelector("#notifs-next");

  if (notifTrackEl && notifDotsEl) {
    let notifSlideIdx = 0;
    let totalNotifSlides = 1;
    let isNotifHover = false;
    let isNotifModalOpen = false;
    const mqMobile = window.matchMedia("(max-width: 900px)");

    const stopNotifsAutoplay = () => {
      if (activeNotifsTimer) {
        clearInterval(activeNotifsTimer);
        activeNotifsTimer = null;
      }
    };

    const syncNotifsAutoplay = () => {
      if (isNotifHover || isNotifModalOpen || totalNotifSlides <= 1) {
        stopNotifsAutoplay();
        return;
      }
      if (!activeNotifsTimer && document.body.contains(mount) && notifTrackEl) {
        activeNotifsTimer = setInterval(() => {
          if (!document.body.contains(mount) || !notifTrackEl) {
            stopNotifsAutoplay();
            return;
          }
          if (isNotifHover || isNotifModalOpen) {
            stopNotifsAutoplay();
            return;
          }
          showNotifSlide(notifSlideIdx + 1);
        }, 3200);
      }
    };

    const showNotifSlide = (nextIdx) => {
      if (totalNotifSlides <= 0) return;
      notifSlideIdx = ((nextIdx % totalNotifSlides) + totalNotifSlides) % totalNotifSlides;
      notifTrackEl.style.transform = `translateX(-${notifSlideIdx * 100}%)`;
      notifDotsEl.querySelectorAll("[data-notif-dot]").forEach((dot, idx) => {
        dot.classList.toggle("active", idx === notifSlideIdx);
      });
    };

    const renderNotifCard = (item) => {
      const tagLabel = getNotificationTag(item);
      const variant = getNotificationBadgeVariant(item);
      const imgUrl = getNotificationImage(item);
      return `
        <article class="card card-interactive notification-rich-card notif-navy-card ${escapeHtml(variant)}">
          <div class="notif-thumb-wrap">
            <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.title)}" class="notif-thumb-img" onerror="this.style.display='none'" />
          </div>
          <div class="notif-rich-body">
            <div class="notification-head">
              <span class="notif-type-badge ${escapeHtml(variant)}">${escapeHtml(tagLabel)}</span>
              <span class="notif-date">${escapeHtml(formatDate(item.createdAt))}</span>
            </div>
            <h3 class="notif-title">${escapeHtml(item.title)}</h3>
            <p class="notif-message">${escapeHtml(item.message)}</p>
          </div>
        </article>
      `;
    };

    const buildNotifSlides = () => {
      const perSlide = mqMobile.matches ? 1 : 2;
      const chunks = [];
      for (let i = 0; i < notifications.length; i += perSlide) {
        chunks.push(notifications.slice(i, i + perSlide));
      }
      totalNotifSlides = Math.max(1, chunks.length);
      notifSlideIdx = Math.min(notifSlideIdx, totalNotifSlides - 1);

      notifTrackEl.innerHTML = chunks
        .map(
          (pair) => `
            <div class="notif-slide-page ${perSlide === 1 ? "is-single" : ""}">
              ${pair.map(renderNotifCard).join("")}
            </div>
          `
        )
        .join("");

      notifDotsEl.innerHTML = chunks
        .map(
          (_, idx) =>
            `<button type="button" class="carousel-dot-gold ${idx === notifSlideIdx ? "active" : ""}" data-notif-dot="${idx}" aria-label="Announcement slide ${idx + 1}"></button>`
        )
        .join("");

      notifDotsEl.querySelectorAll("[data-notif-dot]").forEach((dot) => {
        dot.addEventListener("click", () => {
          showNotifSlide(Number(dot.getAttribute("data-notif-dot")) || 0);
          stopNotifsAutoplay();
          syncNotifsAutoplay();
        });
      });

      showNotifSlide(notifSlideIdx);
    };

    buildNotifSlides();
    syncNotifsAutoplay();

    const onBreakpointChange = () => {
      buildNotifSlides();
      stopNotifsAutoplay();
      syncNotifsAutoplay();
    };
    mqMobile.addEventListener("change", onBreakpointChange);

    notifsPrevBtn?.addEventListener("click", () => {
      showNotifSlide(notifSlideIdx - 1);
      stopNotifsAutoplay();
      syncNotifsAutoplay();
    });

    notifsNextBtn?.addEventListener("click", () => {
      showNotifSlide(notifSlideIdx + 1);
      stopNotifsAutoplay();
      syncNotifsAutoplay();
    });

    notifCarouselEl?.addEventListener("mouseenter", () => {
      isNotifHover = true;
      stopNotifsAutoplay();
    });
    notifCarouselEl?.addEventListener("mouseleave", () => {
      isNotifHover = false;
      syncNotifsAutoplay();
    });

    activeNotifsCleanup = () => {
      mqMobile.removeEventListener("change", onBreakpointChange);
      stopNotifsAutoplay();
    };

    mount.querySelector("#view-all-notifications-btn")?.addEventListener("click", async () => {
      isNotifModalOpen = true;
      stopNotifsAutoplay();
      const allNotifications = await store.listNotifications();
      openAllNotificationsModal(allNotifications, {
        onClose: () => {
          isNotifModalOpen = false;
          syncNotifsAutoplay();
        },
      });
    });
  }

  const spacesSection = mount.querySelector("#home-campus-spaces");
  const spaceCards = Array.from(mount.querySelectorAll("[data-home-space-src]"));
  const reducedMotion = Boolean(
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const finePointer = Boolean(
    window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches
  );

  let spacesObserver = null;
  if (spacesSection) {
    if (!reducedMotion && "IntersectionObserver" in window) {
      const rect = spacesSection.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.95) {
        spacesSection.classList.add("is-spaces-revealed");
      } else {
        spacesSection.classList.add("is-spaces-pending");
        spacesObserver = new IntersectionObserver(
          (entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
              spacesSection.classList.remove("is-spaces-pending");
              spacesSection.classList.add("is-spaces-revealed");
              spacesObserver?.disconnect();
              spacesObserver = null;
            }
          },
          { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
        );
        spacesObserver.observe(spacesSection);
      }
    } else {
      spacesSection.classList.add("is-spaces-revealed");
    }
  }

  const openSpaceLightbox = (startIndex) => {
    const modalMount = document.getElementById("modal-mount");
    if (!modalMount || !HOME_CAMPUS_SPACES.length) return;
    let activeIdx = ((startIndex % HOME_CAMPUS_SPACES.length) + HOME_CAMPUS_SPACES.length) % HOME_CAMPUS_SPACES.length;

    const closeLightbox = () => {
      modalMount.innerHTML = "";
      document.removeEventListener("keydown", onKeyDown);
    };

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        closeLightbox();
      } else if (e.key === "ArrowRight") {
        renderSlide(activeIdx + 1);
      } else if (e.key === "ArrowLeft") {
        renderSlide(activeIdx - 1);
      }
    };

    const renderSlide = (nextIndex) => {
      activeIdx = ((nextIndex % HOME_CAMPUS_SPACES.length) + HOME_CAMPUS_SPACES.length) % HOME_CAMPUS_SPACES.length;
      const item = HOME_CAMPUS_SPACES[activeIdx];
      modalMount.innerHTML = `
        <div class="modal-backdrop home-lightbox-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="home-space-lightbox-title">
          <div class="modal-dialog about-lightbox-dialog home-lightbox-dialog">
            <div class="about-lightbox-head">
              <div>
                <span class="about-lightbox-kicker">${escapeHtml(item.code)} · ${escapeHtml(item.zone)}</span>
                <strong id="home-space-lightbox-title">${escapeHtml(item.caption)}</strong>
              </div>
              <div class="home-lightbox-controls">
                <span class="home-lightbox-counter">${String(activeIdx + 1).padStart(2, "0")} / ${String(HOME_CAMPUS_SPACES.length).padStart(2, "0")}</span>
                <button type="button" class="home-lightbox-nav-btn" id="home-lightbox-prev" aria-label="Previous library space">‹</button>
                <button type="button" class="home-lightbox-nav-btn" id="home-lightbox-next" aria-label="Next library space">›</button>
                <button type="button" class="modal-close" id="home-lightbox-close" aria-label="Close">×</button>
              </div>
            </div>
            <img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.caption)}" class="about-lightbox-img home-lightbox-img" />
            <p class="home-lightbox-desc">${escapeHtml(item.desc)}</p>
          </div>
        </div>
      `;

      document.getElementById("home-lightbox-close")?.addEventListener("click", closeLightbox);
      document.getElementById("home-lightbox-prev")?.addEventListener("click", () => renderSlide(activeIdx - 1));
      document.getElementById("home-lightbox-next")?.addEventListener("click", () => renderSlide(activeIdx + 1));
      document.getElementById("modal-backdrop")?.addEventListener("click", (e) => {
        if (e.target.id === "modal-backdrop") closeLightbox();
      });
    };

    document.addEventListener("keydown", onKeyDown);
    renderSlide(activeIdx);
  };

  spaceCards.forEach((btn) => {
    if (finePointer && !reducedMotion) {
      btn.addEventListener("mousemove", (e) => {
        const rect = btn.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        btn.style.setProperty("--space-rx", `${((0.5 - py) * 5).toFixed(2)}deg`);
        btn.style.setProperty("--space-ry", `${((px - 0.5) * 6).toFixed(2)}deg`);
        btn.style.setProperty("--space-gx", `${(px * 100).toFixed(1)}%`);
        btn.style.setProperty("--space-gy", `${(py * 100).toFixed(1)}%`);
        btn.classList.add("is-tilting");
      });
      btn.addEventListener("mouseleave", () => {
        btn.classList.remove("is-tilting");
        btn.style.removeProperty("--space-rx");
        btn.style.removeProperty("--space-ry");
      });
    }

    btn.addEventListener("click", () => {
      const idx = Number(btn.getAttribute("data-home-space-idx") || 0);
      openSpaceLightbox(Number.isFinite(idx) ? idx : 0);
    });
  });

  activeSpacesCleanup = () => {
    spacesObserver?.disconnect();
    spacesObserver = null;
  };
}
