/**
 * Shared topic-matched academic covers, custom inline SVG vector covers,
 * and Digital vs. Physical resource helpers.
 */

const RESOURCE_TYPE_IMAGES = {
  Notes:
    "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=800&q=80",
  Papers:
    "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=800&q=80",
  "E-Book":
    "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80",
  Research:
    "https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=800&q=80",
};

const BOOK_CATEGORY_IMAGES = {
  "Computer Science": [
    "https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=800&q=80",
  ],
  Engineering: [
    "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80",
  ],
  Science: [
    "https://images.unsplash.com/photo-1507413245164-6160d8298b31?auto=format&fit=crop&w=800&q=80",
  ],
  Literature: [
    "https://images.unsplash.com/photo-1474932430478-367dbb6832c1?auto=format&fit=crop&w=800&q=80",
  ],
  Mathematics: [
    "https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=800&q=80",
  ],
  "Social Sciences": [
    "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=800&q=80",
  ],
};

const DEFAULT_BOOK_IMAGE =
  "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=800&q=80";

export function getResourceCoverImage(book) {
  const rType = String(book?.resourceType || "Book").trim();
  if (rType !== "Book" && RESOURCE_TYPE_IMAGES[rType]) {
    return RESOURCE_TYPE_IMAGES[rType];
  }
  const list = BOOK_CATEGORY_IMAGES[book?.category];
  if (list && list.length > 0) {
    const num = Number(String(book?.id || "").replace(/\D/g, "")) || 0;
    return list[num % list.length];
  }
  return DEFAULT_BOOK_IMAGE;
}

export function isPhysicalBook(book) {
  return String(book?.resourceType || "Book").trim().toLowerCase() === "book";
}

export function isDownloadableResource(book) {
  return !isPhysicalBook(book);
}

export function getDownloadFormat(book) {
  const rType = String(book?.resourceType || "Book").trim().toLowerCase();
  if (rType === "book") return null;
  return rType === "e-book" ? "PDF" : "DOCX";
}

export function getResourceDownloadUrl(bookId) {
  return `/api/resources/${encodeURIComponent(bookId)}/download`;
}

const CATEGORY_VECTOR_THEMES = {
  "Computer Science": {
    start: "#003C71",
    end: "#1D4ED8",
    accent: "#60A5FA",
    glow: "#E2B94B",
    motif: (uid, shift) => `
      <g opacity="0.22" stroke="currentColor" stroke-width="1.5" fill="none">
        <path d="M22 ${34 + shift} H90 L114 ${58 + shift} H210" />
        <path d="M22 ${118 - shift} H145 L170 ${94 - shift} H290" />
        <circle cx="90" cy="${34 + shift}" r="3.5" fill="currentColor" />
        <circle cx="170" cy="${94 - shift}" r="3.5" fill="currentColor" />
        <circle cx="210" cy="${58 + shift}" r="4" fill="#E2B94B" stroke="none" />
      </g>
      <g class="vec-hero-shape" transform="translate(${172 + shift}, 28)">
        <rect x="0" y="0" width="92" height="72" rx="12" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.28)" stroke-width="1.4" />
        <path d="M28 24 L16 36 L28 48" stroke="#E2B94B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none" />
        <path d="M64 24 L76 36 L64 48" stroke="#E2B94B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none" />
        <line x1="51" y1="20" x2="41" y2="52" stroke="#93C5FD" stroke-width="2.6" stroke-linecap="round" />
      </g>
      <g opacity="0.32" fill="#93C5FD">
        <circle cx="285" cy="36" r="3" />
        <circle cx="298" cy="54" r="2.2" />
        <circle cx="272" cy="70" r="2.5" />
        <line x1="285" y1="36" x2="298" y2="54" stroke="#93C5FD" stroke-width="1" />
        <line x1="298" y1="54" x2="272" y2="70" stroke="#93C5FD" stroke-width="1" />
      </g>
    `,
  },
  Engineering: {
    start: "#7C2D12",
    end: "#C2410C",
    accent: "#FDBA74",
    glow: "#FDE68A",
    motif: (uid, shift) => `
      <defs>
        <pattern id="eng-grid-${uid}" width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M 18 0 L 0 0 0 18" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="0.8" />
        </pattern>
      </defs>
      <rect width="320" height="165" fill="url(#eng-grid-${uid})" />
      <g opacity="0.24" stroke="#FDBA74" stroke-width="1.4" fill="none">
        <polygon points="36,132 82,78 128,132" />
        <line x1="82" y1="78" x2="82" y2="132" />
        <line x1="59" y1="105" x2="105" y2="105" />
      </g>
      <g class="vec-hero-shape" transform="translate(${182 + shift}, 34)" stroke="#FDE68A" stroke-width="2.2" fill="none">
        <circle cx="34" cy="38" r="21" stroke-dasharray="6 4" />
        <circle cx="34" cy="38" r="11" fill="rgba(255,255,255,0.12)" />
        <circle cx="72" cy="60" r="15" stroke="#FDBA74" stroke-dasharray="5 3" />
        <circle cx="72" cy="60" r="6" fill="rgba(255,255,255,0.14)" />
      </g>
    `,
  },
  Science: {
    start: "#0E4F63",
    end: "#0E7490",
    accent: "#67E8F9",
    glow: "#A7F3D0",
    motif: (uid, shift) => `
      <g opacity="0.22" stroke="#67E8F9" stroke-width="1.3" fill="none">
        <polygon points="48,46 64,37 80,46 80,64 64,73 48,64" />
        <polygon points="80,64 96,55 112,64 112,82 96,91 80,82" />
        <circle cx="64" cy="55" r="2.8" fill="#A7F3D0" />
      </g>
      <g class="vec-hero-shape" transform="translate(${176 + shift}, 26)">
        <ellipse cx="46" cy="46" rx="40" ry="15" transform="rotate(32 46 46)" stroke="rgba(255,255,255,0.45)" stroke-width="1.8" fill="none" />
        <ellipse cx="46" cy="46" rx="40" ry="15" transform="rotate(-32 46 46)" stroke="#67E8F9" stroke-width="1.8" fill="none" />
        <ellipse cx="46" cy="46" rx="15" ry="40" stroke="rgba(226,185,75,0.65)" stroke-width="1.5" fill="none" />
        <circle cx="46" cy="46" r="7" fill="#E2B94B" />
        <circle cx="14" cy="28" r="3" fill="#67E8F9" />
        <circle cx="78" cy="66" r="3" fill="#A7F3D0" />
      </g>
    `,
  },
  Literature: {
    start: "#5E1228",
    end: "#9F1239",
    accent: "#FDA4AF",
    glow: "#FDE68A",
    motif: (uid, shift) => `
      <g opacity="0.18" stroke="#FDA4AF" stroke-width="1.3" fill="none">
        <path d="M36 120 Q80 96 124 120" />
        <path d="M46 130 Q80 112 114 130" />
        <circle cx="272" cy="116" r="28" />
        <circle cx="272" cy="116" r="18" stroke-dasharray="3 4" />
      </g>
      <g class="vec-hero-shape" transform="translate(${170 + shift}, 32)">
        <path d="M46 16 C32 10 14 12 4 18 V68 C14 62 32 60 46 66 C60 60 78 62 88 68 V18 C78 12 60 10 46 16 Z" fill="rgba(255,255,255,0.12)" stroke="#FDE68A" stroke-width="2" stroke-linejoin="round" />
        <line x1="46" y1="16" x2="46" y2="66" stroke="#FDE68A" stroke-width="1.8" />
        <line x1="16" y1="30" x2="36" y2="28" stroke="#FDA4AF" stroke-width="1.6" stroke-linecap="round" />
        <line x1="16" y1="42" x2="36" y2="40" stroke="#FDA4AF" stroke-width="1.6" stroke-linecap="round" />
        <path d="M72 6 C86 0 98 8 92 22 C84 36 68 44 60 48 L66 30 Z" fill="rgba(253,230,138,0.28)" stroke="#FDE68A" stroke-width="1.6" />
      </g>
    `,
  },
  Mathematics: {
    start: "#2E1065",
    end: "#4F46E5",
    accent: "#C4B5FD",
    glow: "#FDE68A",
    motif: (uid, shift) => `
      <g opacity="0.22" stroke="#C4B5FD" stroke-width="1.2" fill="none">
        <line x1="28" y1="128" x2="292" y2="128" />
        <line x1="60" y1="26" x2="60" y2="144" />
        <path d="M36 112 Q86 44 136 106 T236 88 T290 66" stroke="#FDE68A" stroke-width="2" />
      </g>
      <g class="vec-hero-shape" transform="translate(${176 + shift}, 28)">
        <polygon points="48,6 88,74 8,74" fill="rgba(255,255,255,0.09)" stroke="#C4B5FD" stroke-width="2" stroke-linejoin="round" />
        <circle cx="48" cy="50" r="18" stroke="#FDE68A" stroke-width="1.8" fill="none" />
        <line x1="48" y1="6" x2="48" y2="74" stroke="rgba(255,255,255,0.4)" stroke-width="1.2" stroke-dasharray="4 3" />
      </g>
    `,
  },
  "Social Sciences": {
    start: "#064E3B",
    end: "#047857",
    accent: "#6EE7B7",
    glow: "#FDE68A",
    motif: (uid, shift) => `
      <g opacity="0.22" stroke="#6EE7B7" stroke-width="1.4" fill="none">
        <circle cx="66" cy="96" r="28" />
        <ellipse cx="66" cy="96" rx="14" ry="28" />
        <line x1="38" y1="96" x2="94" y2="96" />
      </g>
      <g class="vec-hero-shape" transform="translate(${174 + shift}, 30)">
        <polygon points="48,8 92,28 4,28" fill="rgba(255,255,255,0.14)" stroke="#FDE68A" stroke-width="1.8" stroke-linejoin="round" />
        <rect x="14" y="34" width="10" height="34" rx="2" fill="rgba(255,255,255,0.22)" />
        <rect x="34" y="34" width="10" height="34" rx="2" fill="rgba(255,255,255,0.22)" />
        <rect x="54" y="34" width="10" height="34" rx="2" fill="rgba(255,255,255,0.22)" />
        <rect x="74" y="34" width="10" height="34" rx="2" fill="rgba(255,255,255,0.22)" />
        <rect x="6" y="70" width="86" height="6" rx="2" fill="#FDE68A" />
      </g>
    `,
  },
};

function renderTypeBackdropSvg(rType, uid) {
  if (rType === "Notes") {
    return `
      <g opacity="0.16" stroke="#FFFFFF" stroke-width="1">
        <line x1="18" y1="42" x2="302" y2="42" />
        <line x1="18" y1="66" x2="302" y2="66" />
        <line x1="18" y1="90" x2="302" y2="90" />
        <line x1="18" y1="114" x2="302" y2="114" />
        <line x1="18" y1="138" x2="302" y2="138" />
        <line x1="44" y1="0" x2="44" y2="165" stroke="#E2B94B" stroke-width="1.3" />
      </g>
    `;
  }
  if (rType === "E-Book") {
    return `
      <g opacity="0.22" transform="translate(36, 46)">
        <rect x="0" y="0" width="54" height="72" rx="8" fill="rgba(255,255,255,0.08)" stroke="#FFFFFF" stroke-width="1.6" />
        <line x1="10" y1="16" x2="44" y2="16" stroke="#E2B94B" stroke-width="2" stroke-linecap="round" />
        <line x1="10" y1="28" x2="38" y2="28" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round" />
        <line x1="10" y1="38" x2="42" y2="38" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round" />
        <circle cx="27" cy="60" r="3" fill="#FFFFFF" />
      </g>
    `;
  }
  if (rType === "Papers") {
    return `
      <g opacity="0.2" transform="translate(32, 42)">
        <path d="M0 0 H38 L52 14 V72 H0 Z" fill="rgba(255,255,255,0.08)" stroke="#FFFFFF" stroke-width="1.6" />
        <polyline points="38,0 38,14 52,14" fill="none" stroke="#FFFFFF" stroke-width="1.4" />
        <line x1="10" y1="28" x2="42" y2="28" stroke="#E2B94B" stroke-width="2" stroke-linecap="round" />
        <line x1="10" y1="40" x2="42" y2="40" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" />
        <line x1="10" y1="52" x2="34" y2="52" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" />
      </g>
    `;
  }
  if (rType === "Research") {
    return `
      <g opacity="0.22" transform="translate(30, 52)">
        <rect x="0" y="34" width="12" height="26" rx="2" fill="#FFFFFF" />
        <rect x="18" y="18" width="12" height="42" rx="2" fill="#E2B94B" />
        <rect x="36" y="6" width="12" height="54" rx="2" fill="#FFFFFF" />
        <path d="M4 18 L24 4 L46 0" stroke="#E2B94B" stroke-width="2" fill="none" stroke-linecap="round" />
      </g>
    `;
  }
  // Book hardcover spine sheen on left edge
  return `
    <g opacity="0.3">
      <rect x="0" y="0" width="14" height="165" fill="rgba(0,0,0,0.28)" />
      <rect x="14" y="0" width="3" height="165" fill="rgba(255,255,255,0.34)" />
    </g>
  `;
}

export function renderResourceVectorCover(book) {
  const category = String(book?.category || "Computer Science").trim();
  const rType = String(book?.resourceType || "Book").trim();
  const theme = CATEGORY_VECTOR_THEMES[category] || CATEGORY_VECTOR_THEMES["Computer Science"];
  const rawNum = Number(String(book?.id || "").replace(/\D/g, "")) || 7;
  const uid = `${rawNum}-${rType.replace(/[^a-z0-9]/gi, "")}`;
  const shift = (rawNum % 5) * 4 - 8;

  return `
    <svg class="catalog-vector-svg" viewBox="0 0 320 165" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="cat-bg-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${theme.start}" />
          <stop offset="100%" stop-color="${theme.end}" />
        </linearGradient>
        <radialGradient id="cat-spot-${uid}" cx="78%" cy="22%" r="60%">
          <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0.34" />
          <stop offset="100%" stop-color="${theme.accent}" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="165" fill="url(#cat-bg-${uid})" />
      <rect width="320" height="165" fill="url(#cat-spot-${uid})" />
      ${renderTypeBackdropSvg(rType, uid)}
      ${theme.motif(uid, shift)}
    </svg>
  `;
}
