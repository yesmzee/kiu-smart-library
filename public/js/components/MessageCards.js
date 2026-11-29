import { formatDisplayDate } from "../../demo-data.js";
import { escapeHtml } from "./Navbar.js";

const ISO_DATE_RE = /\b(\d{4}-\d{2}-\d{2})\b/g;
const REF_ID_RE = /\b((?:BR|REQ|INQ|MSG)-[A-Z0-9]+)\b/i;
const FINE_RE = /\b(Rs\.\s*[\d,]+(?:\.\d+)?)\b/i;

export function formatDatesInText(text) {
  return String(text || "").replace(ISO_DATE_RE, (m) => formatDisplayDate(m));
}

export function getMessageCategoryMeta(category, subject = "") {
  const raw = String(category || "General").trim();
  const low = raw.toLowerCase();
  const subLow = String(subject || "").toLowerCase();

  if (low.includes("overdue") || low.includes("fine")) {
    return { label: "Overdue", cls: "msg-cat--danger" };
  }
  if (low.includes("due")) {
    return { label: "Due Date", cls: "msg-cat--warn" };
  }
  if (low.includes("borrow")) {
    return { label: "Borrowing", cls: "msg-cat--navy" };
  }
  if (low.includes("request")) {
    return { label: "Book Request", cls: "msg-cat--teal" };
  }
  if (low.includes("inquir")) {
    return { label: "Inquiry", cls: "msg-cat--gold" };
  }
  if (
    low.includes("verif") ||
    subLow.includes("verified") ||
    subLow.includes("welcome") ||
    subLow.includes("portal assigned")
  ) {
    return { label: "Verification", cls: "msg-cat--teal" };
  }
  return { label: raw || "General", cls: "msg-cat--neutral" };
}

function pushDetailUnique(list, label, value) {
  const cleanLabel = String(label || "").trim();
  const cleanVal = formatDatesInText(String(value || "").trim());
  if (!cleanLabel || !cleanVal) return;
  const dup = list.some(
    (d) =>
      d.label.toLowerCase() === cleanLabel.toLowerCase() ||
      d.value.toLowerCase() === cleanVal.toLowerCase()
  );
  if (!dup) {
    list.push({ label: cleanLabel, value: cleanVal });
  }
}

export function parseStructuredMessage(rawBody, { fineAmount = 0, extraDetails = [] } = {}) {
  const raw = String(rawBody || "").replace(/\r\n/g, "\n").trim();
  const details = [];
  if (Array.isArray(extraDetails)) {
    extraDetails.forEach((d) => pushDetailUnique(details, d?.label, d?.value));
  }

  const lines = raw.split("\n");
  const bodyParagraphs = [];

  for (const line of lines) {
    let cleanLine = line.trim();
    if (!cleanLine) continue;

    if (cleanLine.includes("|")) {
      const pipeSegments = cleanLine.split("|").map((s) => s.trim()).filter(Boolean);
      const firstSeg = pipeSegments[0] || "";
      const kvColonIdx = firstSeg.indexOf(":");
      let leadProse = "";
      let kvParts = pipeSegments;

      if (kvColonIdx === -1) {
        leadProse = firstSeg;
        kvParts = pipeSegments.slice(1);
      } else {
        const beforeColon = firstSeg.slice(0, kvColonIdx);
        const sentenceBreak = Math.max(beforeColon.lastIndexOf(". "), beforeColon.lastIndexOf("! "));
        if (sentenceBreak !== -1) {
          leadProse = firstSeg.slice(0, sentenceBreak + 1).trim();
          kvParts = [firstSeg.slice(sentenceBreak + 2).trim(), ...pipeSegments.slice(1)];
        }
      }

      const validPairs = [];
      for (const seg of kvParts) {
        const cleanedSeg = seg.replace(/\.$/, "").trim();
        const colonPos = cleanedSeg.indexOf(":");
        if (colonPos > 0 && colonPos < 42) {
          validPairs.push([cleanedSeg.slice(0, colonPos).trim(), cleanedSeg.slice(colonPos + 1).trim()]);
        }
      }

      if (validPairs.length >= 1) {
        if (leadProse) {
          bodyParagraphs.push(formatDatesInText(leadProse));
        }
        validPairs.forEach(([k, v]) => pushDetailUnique(details, k, v));
        continue;
      }
    }

    const prefixMatch = /^(Reason|Staff Note|New Status)\s*:\s*(.+)$/i.exec(cleanLine);
    if (prefixMatch && prefixMatch[2].trim().length <= 140) {
      pushDetailUnique(details, prefixMatch[1], prefixMatch[2].trim());
      continue;
    }

    bodyParagraphs.push(formatDatesInText(cleanLine));
  }

  if (!bodyParagraphs.length && raw) {
    bodyParagraphs.push(formatDatesInText(raw));
  }

  const refMatch = REF_ID_RE.exec(raw);
  if (refMatch) {
    pushDetailUnique(details, "Reference ID", refMatch[1].toUpperCase());
  }

  const fineVal = Number(fineAmount || 0);
  if (fineVal > 0) {
    pushDetailUnique(details, "Fine Assessed", `Rs. ${fineVal.toLocaleString("en-US")}`);
  } else {
    const fineTextMatch = FINE_RE.exec(raw);
    if (fineTextMatch) {
      pushDetailUnique(details, "Fine Rate", fineTextMatch[1]);
    }
  }

  const snippetSource = bodyParagraphs.join(" ").replace(/\s+/g, " ").trim() || formatDatesInText(raw);
  const needsExpandCue = snippetSource.length > 72 || bodyParagraphs.length > 1 || details.length > 0;

  return {
    paragraphs: bodyParagraphs,
    details,
    snippet: snippetSource,
    needsExpandCue,
  };
}

export function renderInteractiveMessageCard({
  id = "",
  category = "General",
  subject = "",
  body = "",
  createdAt = "",
  senderName = "KIU Central Library",
  senderRole = "Staff",
  isUnread = null,
  statusLabel = "",
  statusTone = "",
  fineAmount = 0,
  extraDetails = [],
  actionsHtml = "",
  extraBodyHtml = "",
  pinned = false,
  cardAttrs = "",
} = {}) {
  const catMeta = getMessageCategoryMeta(category, subject);
  const parsed = parseStructuredMessage(body, { fineAmount, extraDetails });
  const fine = Number(fineAmount || 0);
  const unreadBool = isUnread === true;
  const openCls = pinned ? " is-pinned" : "";

  let statusRightHtml = "";
  if (isUnread === true) {
    statusRightHtml = `<span class="kiu-msg-status-pill is-unread"><span class="kiu-msg-gold-dot" aria-hidden="true"></span>Unread</span>`;
  } else if (isUnread === false) {
    statusRightHtml = `<span class="kiu-msg-status-pill is-read">Read</span>`;
  } else if (statusLabel) {
    statusRightHtml = `<span class="kiu-msg-status-pill ${statusTone ? `is-${escapeHtml(statusTone)}` : ""}">${escapeHtml(statusLabel)}</span>`;
  }

  const detailsBarHtml = parsed.details.length
    ? `
      <div class="kiu-msg-details-bar" aria-label="Key Details">
        ${parsed.details
          .map(
            (d) => `
            <span class="kiu-msg-detail-chip">
              <span class="kiu-msg-detail-key">${escapeHtml(d.label)}:</span>
              <strong class="kiu-msg-detail-val">${escapeHtml(d.value)}</strong>
            </span>
          `
          )
          .join("")}
      </div>
    `
    : "";

  return `
    <article
      class="kiu-msg-card${unreadBool ? " is-unread" : ""}${openCls}"
      data-kiu-msg-card="${escapeHtml(id)}"
      ${cardAttrs}
      tabindex="0"
      aria-expanded="${pinned ? "true" : "false"}"
    >
      <div class="kiu-msg-accent-bar" aria-hidden="true"></div>
      <div class="kiu-msg-top">
        <div class="kiu-msg-badges">
          <span class="msg-cat-badge ${catMeta.cls}">${escapeHtml(catMeta.label)}</span>
          ${fine > 0 ? `<span class="msg-fine-badge">Rs. ${fine.toLocaleString("en-US")}</span>` : ""}
        </div>
        <div class="kiu-msg-meta-right">
          <span class="kiu-msg-date kiu-date-cell">${escapeHtml(formatDisplayDate(createdAt))}</span>
          ${statusRightHtml}
        </div>
      </div>

      <h4 class="kiu-msg-subject">${escapeHtml(subject)}</h4>

      <div class="kiu-msg-preview-row">
        <p class="kiu-msg-snippet">${escapeHtml(parsed.snippet)}</p>
        ${parsed.needsExpandCue ? `<span class="kiu-msg-cue">Hover or click to read</span>` : ""}
      </div>

      <div class="kiu-msg-drawer">
        <div class="kiu-msg-drawer-inner">
          <div class="kiu-msg-body-wrap">
            ${parsed.paragraphs.map((p) => `<p class="kiu-msg-body-p">${escapeHtml(p)}</p>`).join("")}
          </div>
          ${detailsBarHtml}
          ${extraBodyHtml}
          <div class="kiu-msg-footer">
            <div class="kiu-msg-sender">
              From: <strong>${escapeHtml(senderName || "KIU Central Library")}</strong>
              <span class="kiu-msg-role-tag">${escapeHtml(senderRole || "Staff")}</span>
            </div>
            <div class="kiu-msg-actions">
              ${actionsHtml}
            </div>
          </div>
        </div>
      </div>
    </article>
  `;
}

export function wireInteractiveMessageCards(container, { onPinOpen = null, onCollapse = null } = {}) {
  if (!container) return;

  const isReducedMotion = () =>
    Boolean(
      typeof window !== "undefined" &&
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );

  const canHoverExpand = () =>
    Boolean(
      typeof window !== "undefined" &&
        window.matchMedia &&
        window.matchMedia("(hover: hover) and (pointer: fine)").matches
    );

  container.querySelectorAll("[data-kiu-msg-card]").forEach((card) => {
    const id = card.getAttribute("data-kiu-msg-card") || "";
    let hoverTimer = null;

    const syncAria = () => {
      const open = card.classList.contains("is-pinned") || card.classList.contains("is-hover-open");
      card.setAttribute("aria-expanded", open ? "true" : "false");
    };

    const togglePin = () => {
      const nextPinned = !card.classList.contains("is-pinned");
      card.classList.toggle("is-pinned", nextPinned);
      if (!nextPinned) {
        card.classList.remove("is-hover-open");
      }
      syncAria();
      if (nextPinned && typeof onPinOpen === "function") {
        onPinOpen(id, card);
      } else if (!nextPinned && typeof onCollapse === "function") {
        onCollapse(id, card);
      }
    };

    card.addEventListener("mouseenter", () => {
      if (!canHoverExpand()) return;
      clearTimeout(hoverTimer);
      const delay = isReducedMotion() ? 0 : 120;
      hoverTimer = setTimeout(() => {
        card.classList.add("is-hover-open");
        syncAria();
      }, delay);
    });

    card.addEventListener("mouseleave", () => {
      clearTimeout(hoverTimer);
      card.classList.remove("is-hover-open");
      syncAria();
    });

    card.addEventListener("click", (e) => {
      if (e.target.closest("button, a, input, select, textarea, label")) return;
      const selText = typeof window !== "undefined" && window.getSelection ? String(window.getSelection() || "").trim() : "";
      if (card.classList.contains("is-pinned") && selText.length > 0) return;
      togglePin();
    });

    card.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        clearTimeout(hoverTimer);
        card.classList.remove("is-pinned", "is-hover-open");
        syncAria();
        if (typeof onCollapse === "function") {
          onCollapse(id, card);
        }
        return;
      }
      if ((e.key === "Enter" || e.key === " ") && e.target === card) {
        e.preventDefault();
        togglePin();
      }
    });
  });
}
