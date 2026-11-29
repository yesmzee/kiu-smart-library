const EMPTY_ICONS = {
  search: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/></svg>`,
  book: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  users: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  mail: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`,
  shield: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`,
  clipboard: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="13" y2="17"/></svg>`,
  bell: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
};

export function renderSkeletonKpis(count = 4) {
  return `
    <div class="kiu-skeleton-kpi-grid" aria-hidden="true">
      ${Array.from({ length: count })
        .map(
          () => `
          <div class="kiu-skeleton-kpi">
            <span class="kiu-skeleton kiu-skeleton-line" style="width:46%; height:11px;"></span>
            <span class="kiu-skeleton kiu-skeleton-line" style="width:58%; height:28px; margin:12px 0 10px;"></span>
            <span class="kiu-skeleton kiu-skeleton-line" style="width:72%; height:11px;"></span>
          </div>
        `
        )
        .join("")}
    </div>
  `;
}

export function renderSkeletonTableRows(cols = 6, rows = 5) {
  const widths = ["58%", "78%", "64%", "48%", "52%", "60%", "42%"];
  return Array.from({ length: rows })
    .map(
      () => `
      <tr class="kiu-skeleton-row" aria-hidden="true">
        ${Array.from({ length: cols })
          .map((_, cIdx) => {
            const w = widths[cIdx % widths.length];
            const isLast = cIdx === cols - 1;
            return `
              <td ${isLast ? 'style="text-align:right;"' : ""}>
                <span class="kiu-skeleton kiu-skeleton-line" style="width:${isLast ? "68px" : w}; height:13px; ${isLast ? "margin-left:auto;" : ""}"></span>
                ${cIdx === 1 ? `<span class="kiu-skeleton kiu-skeleton-line" style="width:46%; height:10px; margin-top:6px;"></span>` : ""}
              </td>
            `;
          })
          .join("")}
      </tr>
    `
    )
    .join("");
}

export function renderSkeletonList(count = 4) {
  return `
    <div class="kiu-skeleton-list" aria-hidden="true">
      ${Array.from({ length: count })
        .map(
          () => `
          <div class="kiu-skeleton-list-item">
            <span class="kiu-skeleton kiu-skeleton-avatar"></span>
            <div style="flex:1; min-width:0;">
              <div style="display:flex; justify-content:space-between; gap:12px; margin-bottom:8px;">
                <span class="kiu-skeleton kiu-skeleton-line" style="width:42%; height:13px;"></span>
                <span class="kiu-skeleton kiu-skeleton-line" style="width:82px; height:11px;"></span>
              </div>
              <span class="kiu-skeleton kiu-skeleton-line" style="width:88%; height:11px;"></span>
            </div>
          </div>
        `
        )
        .join("")}
    </div>
  `;
}

export function renderSkeletonCards(count = 3) {
  return `
    <div class="kiu-skeleton-card-grid" aria-hidden="true">
      ${Array.from({ length: count })
        .map(
          () => `
          <div class="kiu-skeleton-card">
            <div style="display:flex; justify-content:space-between; gap:12px; margin-bottom:12px;">
              <span class="kiu-skeleton kiu-skeleton-line" style="width:44%; height:16px;"></span>
              <span class="kiu-skeleton kiu-skeleton-pill" style="width:94px; height:22px;"></span>
            </div>
            <span class="kiu-skeleton kiu-skeleton-line" style="width:76%; height:12px; margin-bottom:10px;"></span>
            <span class="kiu-skeleton kiu-skeleton-line" style="width:58%; height:12px;"></span>
          </div>
        `
        )
        .join("")}
    </div>
  `;
}

export function renderSkeletonWorkspace() {
  return `
    <div class="kiu-skeleton-workspace" aria-busy="true" aria-label="Loading content">
      ${renderSkeletonKpis(4)}
      <div class="portal-panel-box" style="margin-bottom:18px;">
        <span class="kiu-skeleton kiu-skeleton-line" style="width:220px; height:18px; margin-bottom:10px;"></span>
        <span class="kiu-skeleton kiu-skeleton-line" style="width:340px; max-width:90%; height:12px; margin-bottom:18px;"></span>
        <div class="lms-table-wrap">
          <table class="lms-table">
            <tbody>${renderSkeletonTableRows(5, 4)}</tbody>
          </table>
        </div>
      </div>
      <div class="portal-panel-box">
        <span class="kiu-skeleton kiu-skeleton-line" style="width:190px; height:18px; margin-bottom:14px;"></span>
        ${renderSkeletonList(3)}
      </div>
    </div>
  `;
}

export function renderEmptyState({
  icon = "search",
  title = "No items found",
  message = "There are no matching records to display right now.",
  showClear = false,
  clearAttr = "data-clear-filters",
  clearLabel = "Clear filters",
  actionHtml = "",
} = {}) {
  const svg = EMPTY_ICONS[icon] || EMPTY_ICONS.search;
  return `
    <div class="lms-empty-state">
      <div class="lms-empty-icon" aria-hidden="true">${svg}</div>
      <h3>${title}</h3>
      <p>${message}</p>
      ${
        showClear || actionHtml
          ? `<div class="lms-empty-actions">
              ${showClear ? `<button type="button" class="btn btn-outline btn-sm" ${clearAttr}>${clearLabel}</button>` : ""}
              ${actionHtml}
            </div>`
          : ""
      }
    </div>
  `;
}

export function renderTableEmptyState(cols = 6, opts = {}) {
  return `
    <tr>
      <td colspan="${cols}" class="kiu-empty-cell">
        ${renderEmptyState(opts)}
      </td>
    </tr>
  `;
}
