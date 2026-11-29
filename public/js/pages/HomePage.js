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

const ARCHIVE_OFFSETS = {
  totalBooks: 5392,
  registeredStudents: 1192,
  activeBorrowings: 672,
  overdueBooks: 299,
};

const HERO_SLIDES = [
  {
    image:
      "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1800&q=85",
    headline: "Find any book in seconds",
    subtext: "Search books, lecture notes, past papers and e-books from one place.",
    buttonLabel: "Explore Catalog",
    buttonLink: "/books",
  },
  {
    image:
      "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1800&q=85",
    headline: "Book online, pick up at the desk",
    subtext: "Request a book from your phone and collect it once staff confirm.",
    buttonLabel: "Check Availability",
    buttonLink: "/books?type=Book",
  },
  {
    image:
      "https://images.unsplash.com/photo-1568667256549-094345857637?auto=format&fit=crop&w=1800&q=85",
    headline: "Notes and past papers, ready to download",
    subtext: "Verified lecture notes and exam papers for every department.",
    buttonLabel: "Browse Papers",
    buttonLink: "/books?type=Papers",
  },
  {
    image:
      "https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?auto=format&fit=crop&w=1800&q=85",
    headline: "Never miss a due date",
    subtext: "Track loans and fines in your student portal. 14-day loans, Rs. 50 per day late fee.",
    buttonLabel: "Open My Portal",
    buttonLink: "/student-profile",
  },
];

const HERO_QUICK_CHIPS = ["Machine Learning", "Past Papers", "Python"];
const HERO_AUTOPLAY_MS = 6000;

const STAT_CARD_CONFIG = [
  {
    key: "totalBooks",
    label: "Total Books & Resources",
    tag: "Collection",
    isLive: false,
    suffix: "+",
    bar: "#C59B27",
    bg: "linear-gradient(145deg, #003C71 0%, #002344 100%)",
    icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
    watermark: `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 32h32a10 10 0 0 1 10 10v54a8 8 0 0 0-8-8H18V32z"/><path d="M102 32H70a10 10 0 0 0-10 10v54a8 8 0 0 1 8-8h34V32z"/><path d="M28 48h18M28 60h18M74 48h18M74 60h18"/><path d="M24 20h72" opacity="0.55"/></svg>`,
  },
  {
    key: "registeredStudents",
    label: "Registered Students",
    tag: "Members",
    isLive: true,
    suffix: "",
    bar: "#22D3EE",
    bg: "linear-gradient(145deg, #0E7490 0%, #084C61 100%)",
    icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    watermark: `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 40l44-18 44 18-44 18-44-18z"/><path d="M32 47v16c0 8 12.5 14 28 14s28-6 28-14V47"/><path d="M100 42v24"/><circle cx="60" cy="68" r="14" opacity="0.45"/><path d="M32 104c4-14 16-20 28-20s24 6 28 20"/></svg>`,
  },
  {
    key: "activeBorrowings",
    label: "Active Borrowings",
    tag: "Circulation",
    isLive: true,
    suffix: "",
    bar: "#C59B27",
    bg: "linear-gradient(145deg, #1B2A4A 0%, #0F1A30 100%)",
    icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
    watermark: `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M92 44A36 36 0 0 0 30 38"/><polyline points="26 24 28 40 44 38"/><path d="M28 76a36 36 0 0 0 62 6"/><polyline points="94 96 92 80 76 82"/><rect x="44" y="42" width="32" height="36" rx="4"/><line x1="52" y1="54" x2="68" y2="54"/><line x1="52" y1="64" x2="64" y2="64"/></svg>`,
  },
  {
    key: "overdueBooks",
    label: "Overdue Books",
    tag: "Alerts",
    isLive: true,
    suffix: "",
    bar: "#F87171",
    bg: "linear-gradient(145deg, #7F1D1D 0%, #4C1010 100%)",
    icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
    watermark: `<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="60" cy="62" r="38"/><polyline points="60 38 60 62 76 72"/><path d="M44 18h32"/><path d="M24 30l8-8M96 30l-8-8"/><circle cx="60" cy="62" r="28" stroke-dasharray="4 6" opacity="0.45"/></svg>`,
  },
];

const RESOURCE_CARDS = [
  {
    type: "Book",
    title: "Books",
    badge: "PRINT · LIBRARY",
    pillTone: "gold",
    desc: "Explore core textbooks and academic references across all KIU departments.",
    href: "/books?type=Book",
    image:
      "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=900&q=80",
    icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  },
  {
    type: "Notes",
    title: "Notes",
    badge: "DOCX · DIGITAL",
    pillTone: "default",
    desc: "Access verified lecture notes and course handouts curated by faculty.",
    href: "/books?type=Notes",
    image:
      "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
  },
  {
    type: "Papers",
    title: "Papers",
    badge: "DOCX · ARCHIVE",
    pillTone: "default",
    desc: "Browse past examination papers, thesis archives, and academic publications.",
    href: "/books?type=Papers",
    image:
      "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=80",
    icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`,
  },
  {
    type: "Research",
    title: "Research",
    badge: "DOCX · JOURNALS",
    pillTone: "default",
    desc: "Discover peer-reviewed journals, case studies, and research databases.",
    href: "/books?type=Research",
    image:
      "https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=900&q=80",
    icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>`,
  },
  {
    type: "E-Book",
    title: "E-Books",
    badge: "PDF · INSTANT",
    pillTone: "teal",
    desc: "Read downloadable digital books and study guides anytime, anywhere.",
    href: "/books?type=E-Book",
    image:
      "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80",
    icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
  },
];

const CATEGORY_VISUALS = {
  "Computer Science": {
    image: "https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=900&q=80",
    subtitle: "Algorithms, AI, networks & systems",
    icon: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/><line x1="14" y1="4" x2="10" y2="20"/></svg>`,
  },
  Engineering: {
    image: "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=900&q=80",
    subtitle: "Circuits, structures & hydro-power",
    icon: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`,
  },
  Science: {
    image: "https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=900&q=80",
    subtitle: "Physics, chemistry & glacier studies",
    icon: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M6.5 15h11"/></svg>`,
  },
  Literature: {
    image: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80",
    subtitle: "Urdu, English & regional folklore",
    icon: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
  },
  Mathematics: {
    image: "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=900&q=80",
    subtitle: "Calculus, linear algebra & discrete math",
    icon: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 4H6l6 8-6 8h12"/></svg>`,
  },
  "Social Sciences": {
    image: "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=900&q=80",
    subtitle: "Sociology, economics & global affairs",
    icon: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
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
    image:
      "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1474932430478-367dbb6832c1?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=900&q=80",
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
    image:
      "https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=900&q=80",
    description:
      "Welcome orientation introducing new students to borrowing privileges, quiet study zones, e-book access, and academic integrity tools.",
  },
];

let activeCarouselTimer = null;
let activeEventsTimer = null;
let activeNotifsTimer = null;
let activeNotifsCleanup = null;
let activeStatsCleanup = null;
let activeOutsideClickHandler = null;

function formatDate(iso) {
  if (!iso) return "";
  const dt = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function setupStatsCounter(sectionEl) {
  if (!sectionEl) return null;

  const counters = Array.from(sectionEl.querySelectorAll("[data-stat-key]"));
  const currentValues = new Map(counters.map((el) => [el, 0]));
  const liveDeltas = {
    totalBooks: 0,
    registeredStudents: 0,
    activeBorrowings: 0,
    overdueBooks: 0,
  };
  let rafId = null;
  let liveStarted = false;
  const liveTimers = [];

  const getScrollProgress = () => {
    const rect = sectionEl.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    const startTop = vh * 0.96;
    const endTop = Math.min(vh * 0.34, vh - rect.height * 0.78);
    if (rect.top >= startTop) return 0;
    if (rect.top <= endTop || startTop <= endTop) return 1;
    return Math.max(0, Math.min(1, (startTop - rect.top) / (startTop - endTop)));
  };

  const perCardTimers = new Map();

  const triggerActiveCardAnim = (cardEl, valueEl) => {
    if (!cardEl || !valueEl) return;
    const prevTimer = perCardTimers.get(cardEl);
    if (prevTimer) clearTimeout(prevTimer);

    cardEl.classList.remove("is-live-updating");
    valueEl.classList.remove("stat-value-flip");
    void valueEl.offsetWidth;
    cardEl.classList.add("is-live-updating");
    valueEl.classList.add("stat-value-flip");

    const cleanup = setTimeout(() => {
      cardEl.classList.remove("is-live-updating");
      valueEl.classList.remove("stat-value-flip");
    }, 560);
    perCardTimers.set(cardEl, cleanup);
    liveTimers.push(cleanup);
  };

  const formatStatText = (el, val, isSettled) => {
    const suffix = el.getAttribute("data-suffix") || "";
    const rounded = Math.round(val);
    const formatted = rounded.toLocaleString("en-US");
    return suffix && isSettled ? `${formatted}${suffix}` : formatted;
  };

  const randomBetween = (minMs, maxMs) =>
    Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;

  const pickDeltaInBounds = (currentVal, choices, minVal, maxVal) => {
    const valid = choices.filter((d) => currentVal + d >= minVal && currentVal + d <= maxVal);
    const pool = valid.length ? valid : [currentVal <= minVal ? 1 : -1];
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const LIVE_PROFILES = [
    { key: "registeredStudents", choices: [-1, 1, 1], min: 1195, max: 1225 },
    { key: "activeBorrowings", choices: [-2, -1, 1, 2], min: 655, max: 705 },
    { key: "overdueBooks", choices: [-2, -1, 1, 2], min: 285, max: 315 },
  ];

  const startIndependentLoop = (profile) => {
    const scheduleTick = () => {
      const delay = randomBetween(1800, 5200);
      const timer = setTimeout(() => {
        if (!document.body.contains(sectionEl)) return;
        if (!document.hidden) {
          const progress = getScrollProgress();
          if (progress >= 0.99 && sectionEl.dataset.ready === "1") {
            const el = sectionEl.querySelector(`[data-stat-key="${profile.key}"]`);
            const cardEl = el?.closest(".stat-photo-card");
            const base = Number(el?.getAttribute("data-target")) || 0;
            const currentVal = base + (liveDeltas[profile.key] || 0);
            const delta = pickDeltaInBounds(currentVal, profile.choices, profile.min, profile.max);

            if (delta !== 0 && el) {
              liveDeltas[profile.key] = (liveDeltas[profile.key] || 0) + delta;
              const finalVal = base + liveDeltas[profile.key];
              currentValues.set(el, finalVal);
              el.textContent = formatStatText(el, finalVal, true);
              triggerActiveCardAnim(cardEl, el);
            }
          }
        }
        scheduleTick();
      }, delay);
      liveTimers.push(timer);
    };
    scheduleTick();
  };

  const startLiveTracking = () => {
    if (liveStarted) return;
    liveStarted = true;
    for (const profile of LIVE_PROFILES) {
      startIndependentLoop(profile);
    }
  };

  const renderFrame = () => {
    rafId = null;
    if (!document.body.contains(sectionEl)) return;

    const ready = sectionEl.dataset.ready === "1";
    const progress = ready ? getScrollProgress() : 0;
    let needsMore = false;
    let allSettledAtFull = ready && progress >= 0.99;

    for (const el of counters) {
      const key = el.getAttribute("data-stat-key");
      const baseTarget = Number(el.getAttribute("data-target")) || 0;
      const effectiveTarget = baseTarget + (liveDeltas[key] || 0);
      const desired = effectiveTarget * progress;
      const prev = currentValues.get(el) ?? 0;
      const diff = desired - prev;

      if (Math.abs(diff) <= 0.45) {
        currentValues.set(el, desired);
        el.textContent = formatStatText(el, desired, ready && progress >= 0.99);
      } else {
        const next = prev + diff * 0.12;
        currentValues.set(el, next);
        el.textContent = formatStatText(el, next, false);
        needsMore = true;
        allSettledAtFull = false;
      }
    }

    if (allSettledAtFull && !liveStarted) {
      startLiveTracking();
    }

    if (needsMore) {
      rafId = requestAnimationFrame(renderFrame);
    }
  };

  const wake = () => {
    if (!document.body.contains(sectionEl)) return;
    if (rafId === null) {
      rafId = requestAnimationFrame(renderFrame);
    }
  };

  sectionEl.__syncStatsCounter = wake;

  const onScrollOrResize = () => wake();
  const onVisibilityChange = () => {
    if (!document.hidden) wake();
  };
  window.addEventListener("scroll", onScrollOrResize, { passive: true });
  window.addEventListener("resize", onScrollOrResize, { passive: true });
  document.addEventListener("visibilitychange", onVisibilityChange);

  return () => {
    window.removeEventListener("scroll", onScrollOrResize);
    window.removeEventListener("resize", onScrollOrResize);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    for (const t of liveTimers) clearTimeout(t);
    liveTimers.length = 0;
    perCardTimers.clear();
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

  const exploreResourcesHtml = RESOURCE_CARDS.map((card) => {
    const pillClass =
      card.pillTone === "gold"
        ? "resource-ed-pill resource-ed-pill--gold"
        : card.pillTone === "teal"
        ? "resource-ed-pill resource-ed-pill--teal"
        : "resource-ed-pill";
    return `
      <a href="${card.href}" class="resource-editorial-card" data-home-nav="${card.href}" aria-label="Explore ${escapeHtml(card.title)} collection">
        <img src="${card.image}" alt="${escapeHtml(card.title)}" class="resource-ed-img" onerror="this.style.display='none'" />
        <div class="resource-ed-overlay" aria-hidden="true"></div>

        <div class="resource-ed-top">
          <span class="${pillClass}">${escapeHtml(card.badge)}</span>
          <span class="resource-ed-icon-box" aria-hidden="true">${card.icon}</span>
        </div>

        <div class="resource-ed-bottom">
          <div>
            <h3 class="resource-ed-title">${escapeHtml(card.title)}</h3>
            <div class="resource-ed-underline" aria-hidden="true"></div>
          </div>
          <p class="resource-ed-desc">${escapeHtml(card.desc)}</p>
          <div class="resource-ed-footer">
            <span>Explore Collection</span>
            <span class="resource-ed-arrow-circle" aria-hidden="true">→</span>
          </div>
        </div>
      </a>
    `;
  }).join("");

  const statsCardsHtml = STAT_CARD_CONFIG.map(
    (item) => `
      <div class="stat-photo-card" style="--stat-bar:${item.bar}; --stat-bg:${item.bg};">
        <div class="stat-photo-overlay" aria-hidden="true"></div>
        <div class="stat-vector-watermark" aria-hidden="true">${item.watermark}</div>
        <div class="stat-photo-top">
          <div class="stat-glass-icon">${item.icon}</div>
          <div class="stat-top-badges">
            ${
              item.isLive
                ? `<span class="stat-live-badge" title="Live tracking active"><span class="stat-live-dot"></span>LIVE</span>`
                : ""
            }
            <span class="stat-photo-tag">${escapeHtml(item.tag)}</span>
          </div>
        </div>
        <div class="stat-photo-bottom">
          <div class="stat-photo-value" data-stat-key="${item.key}" data-suffix="${escapeHtml(item.suffix || "")}" data-target="0">0</div>
          <div class="stat-photo-label">${escapeHtml(item.label)}</div>
        </div>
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
        <div class="carousel-counter" id="hero-slide-counter" aria-label="Slide counter">01 / ${String(HERO_SLIDES.length).padStart(2, "0")}</div>
      </div>
    </section>

    <!-- 2. Explore Our Resources (Editorial Showcase Cards) -->
    <section class="resources-editorial-band">
      <div class="container">
        <div class="resources-editorial-header">
          <div>
            <div class="resources-eyebrow-row">
              <span class="resources-eyebrow-line" aria-hidden="true"></span>
              <span class="section-kicker" style="margin:0;">DIGITAL &amp; PRINT COLLECTIONS</span>
            </div>
            <h2 class="section-title" style="margin-bottom:6px;">Explore Our Resources</h2>
            <p class="section-desc" style="margin:0;">Jump straight into textbooks, faculty lecture notes, past papers, research, and e-books.</p>
          </div>
          <a href="/books" class="resources-catalog-pill" data-home-nav="/books">
            <span>View Full Catalog</span>
            <span class="arrow-shift">→</span>
          </a>
        </div>
        <div class="resources-5-grid">
          ${exploreResourcesHtml}
        </div>
      </div>
    </section>

    <!-- 3. Redesigned Warm Pearl Animated Stats Section (KIU Library at a Glance) -->
    <section class="band-pearl section" id="kiu-stats-band">
      <div class="container">
        <div class="stats-header-centered">
          <h2 class="section-title">KIU Library at a Glance</h2>
          <div class="stats-gold-underline"></div>
          <p class="section-desc" style="font-style: italic;">
            Live metrics reflecting our expanding academic catalog and active campus readership.
          </p>
        </div>
        <div class="stats-band-grid">
          ${statsCardsHtml}
        </div>
      </div>
    </section>

    <!-- 4. Browse by Academic Category (6 Visual Photo Cards) -->
    <section class="band-white section">
      <div class="container">
        <div class="section-header">
          <div>
            <span class="section-kicker">KIU Departments</span>
            <h2 class="section-title">Browse by Academic Category</h2>
            <p class="section-desc">Live resource counts across all six Karakoram International University disciplines.</p>
          </div>
          <a href="/books" class="btn btn-outline btn-sm" data-home-nav="/books">
            <span>View Full Catalog</span>
            <span class="arrow-shift">→</span>
          </a>
        </div>
        <div class="categories-grid" id="home-categories-grid"></div>
      </div>
    </section>

    <!-- 5. Latest Resources (4 Compact Image Cards in One Row) -->
    <section class="band-mist section">
      <div class="container">
        <div class="section-header">
          <div>
            <span class="section-kicker">Freshly Cataloged</span>
            <h2 class="section-title">Latest Resources</h2>
            <p class="section-desc">Newest textbooks, lecture notes, research publications, and digital guides in our collection.</p>
          </div>
        </div>
        <div class="latest-grid" id="home-latest-grid"></div>
        <div class="latest-view-all-wrap">
          <a href="/books" class="btn btn-pill latest-view-all-btn" data-home-nav="/books">
            <span>View All Resources</span>
            <span class="arrow-shift">→</span>
          </a>
        </div>
      </div>
    </section>

    <!-- 6. Upcoming Events (Continuous Directional Carousel on Soft Mist Band) -->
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

    <!-- 7. Announcements & Notifications (Deep KIU Navy Band + 2-Card Carousel) -->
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

    <!-- 8. About KIU Smart Library Preview -->
    <section class="band-white section">
      <div class="container">
        <div class="about-2col">
          <div class="about-photo-frame">
            <img
              src="https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1000&q=80"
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

  // Wire stats counter
  const statsSection = mount.querySelector("#kiu-stats-band");
  activeStatsCleanup = setupStatsCounter(statsSection);

  const heroEl = mount.querySelector("#hero-carousel");
  const slideEls = Array.from(mount.querySelectorAll(".hero-slide"));
  const dots = Array.from(mount.querySelectorAll(".carousel-dot"));
  const titleEl = mount.querySelector("#hero-slide-title");
  const subtitleEl = mount.querySelector("#hero-slide-subtitle");
  const ctaRowEl = mount.querySelector("#hero-cta-row");
  const ctaEl = mount.querySelector("#hero-slide-cta");
  const ctaLabelEl = mount.querySelector("#hero-slide-cta-label");
  const counterEl = mount.querySelector("#hero-slide-counter");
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

    if (counterEl) {
      counterEl.textContent = `${String(slideIdx + 1).padStart(2, "0")} / ${String(HERO_SLIDES.length).padStart(2, "0")}`;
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
      ? "transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1)"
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
      }, 2800);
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

  // Fetch live SQLite data and populate Stats targets, Categories, Latest 4 Resources, and 12 Notifications
  const [stats, recentBooks, notifications] = await Promise.all([
    store.getStats(),
    store.listBooks({ limit: 4 }),
    store.listNotifications(12),
  ]);

  if (!document.body.contains(mount) || !mount.querySelector("#kiu-stats-band")) return;

  // Populate real data-target values and trigger bidirectional scroll-reactive counter
  const targets = {
    totalBooks: 6500,
    registeredStudents: ARCHIVE_OFFSETS.registeredStudents + (stats.registeredStudents || 0),
    activeBorrowings: ARCHIVE_OFFSETS.activeBorrowings + (stats.activeBorrowings || 0),
    overdueBooks: ARCHIVE_OFFSETS.overdueBooks + (stats.overdueBooks || 0),
  };

  for (const [key, val] of Object.entries(targets)) {
    const el = statsSection.querySelector(`[data-stat-key="${key}"]`);
    if (el) el.setAttribute("data-target", String(val));
  }
  statsSection.dataset.ready = "1";
  statsSection.__syncStatsCounter?.();

  // Populate Redesigned Deep-Navy Shine Academic Category Cards (No Resource Counts)
  const categoriesGrid = mount.querySelector("#home-categories-grid");
  if (categoriesGrid) {
    categoriesGrid.innerHTML = CATEGORIES.map((cat) => {
      const visual = CATEGORY_VISUALS[cat] || {};
      return `
        <article class="cat-visual-card" role="button" tabindex="0" data-category="${escapeHtml(cat)}">
          <div class="cat-visual-content">
            <div class="cat-visual-top">
              <div class="cat-visual-icon">${visual.icon || ""}</div>
            </div>
            <div class="cat-visual-bottom">
              <div>
                <h3 class="cat-visual-title">${escapeHtml(cat)}</h3>
                <p class="cat-visual-sub">${escapeHtml(visual.subtitle || "")}</p>
              </div>
              <span class="cat-visual-explore">Explore <span class="arrow-shift">→</span></span>
            </div>
          </div>
        </article>
      `;
    }).join("");

    categoriesGrid.querySelectorAll("[data-category]").forEach((card) => {
      const go = () => {
        const cat = card.getAttribute("data-category");
        gateOrNavigate(`/books?category=${encodeURIComponent(cat)}`);
      };
      card.addEventListener("click", go);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          go();
        }
      });
    });
  }

  // Populate Latest Resources (4 compact clickable cards: cover + Title + Author)
  const latestGrid = mount.querySelector("#home-latest-grid");
  if (latestGrid) {
    latestGrid.innerHTML = recentBooks
      .slice(0, 4)
      .map((book) => {
        const physical = isPhysicalBook(book);
        const dlFormat = getDownloadFormat(book);
        const isAvailable = String(book.status || "").trim() === "Available";
        const badgeHtml = physical
          ? `<span class="status-badge ${isAvailable ? "status-available" : "status-borrowed"}">${isAvailable ? "Available (In Library)" : "Borrowed"}</span>`
          : `<span class="status-badge status-download-${dlFormat === "PDF" ? "pdf" : "docx"}">Download · ${dlFormat}</span>`;
        const cardStateClass = physical
          ? isAvailable
            ? "book-card--available"
            : "book-card--borrowed"
          : dlFormat === "PDF"
          ? "book-card--digital-pdf"
          : "book-card--digital-docx";
        const rType = book.resourceType || "Book";
        const coverUrl = getResourceCoverImage(book);
        return `
          <article class="card card-interactive book-card latest-compact-card ${cardStateClass}" role="button" tabindex="0" data-view-book="${escapeHtml(book.id)}">
            <div class="book-cover-media">
              <img src="${coverUrl}" alt="${escapeHtml(book.title)}" class="book-cover-photo" onerror="this.style.display='none'" />
              <div class="book-cover-scrim"></div>
              <div class="book-cover-badges">
                <span class="book-cover-type-pill">${escapeHtml(rType)}</span>
                ${badgeHtml}
              </div>
            </div>
            <div class="book-card-body">
              <h3 class="book-title latest-book-title">${escapeHtml(book.title)}</h3>
              <p class="book-author latest-book-author"><strong>Author:</strong> ${escapeHtml(book.author)}</p>
            </div>
          </article>
        `;
      })
      .join("");

    const bookMap = new Map(recentBooks.map((b) => [b.id, b]));
    latestGrid.querySelectorAll("[data-view-book]").forEach((card) => {
      const openDetails = () => {
        const book = bookMap.get(card.getAttribute("data-view-book"));
        if (!book) return;
        if (!store.user) {
          openStudentGateModal(`/books?q=${encodeURIComponent(book.title)}`, navigate, { onClose: syncAutoplay });
          return;
        }
        openBookModal(book, navigate, { onClose: syncAutoplay });
      };
      card.addEventListener("click", openDetails);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openDetails();
        }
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
}
