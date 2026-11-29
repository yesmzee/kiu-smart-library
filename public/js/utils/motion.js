export function prefersReducedMotion() {
  return Boolean(
    typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function applyStaggeredCardEntrances(
  container,
  selector = ".portal-kpi-card, .mgmt-kpi-card, .br-kpi-card, .portal-panel-box, .mgmt-analytics-card, .staff-duty-banner, .staff-module-card, .mgmt-queue-tile, .mgmt-hero-banner, .br-workspace-panel"
) {
  if (!container || prefersReducedMotion()) return;
  const items = Array.from(container.querySelectorAll(selector)).filter(
    (el) => el.getAttribute("data-kiu-entered") !== "1"
  );
  items.forEach((el, idx) => {
    el.setAttribute("data-kiu-entered", "1");
    el.style.setProperty("--kiu-enter-delay", `${Math.min(idx, 10) * 65}ms`);
    el.classList.add("kiu-card-enter");
  });
}

export function animateKpiCountUp(
  container,
  selector = ".portal-kpi-value, .mgmt-kpi-value, .br-kpi-value",
  duration = 600
) {
  if (!container) return;
  const reduced = prefersReducedMotion();
  const els = Array.from(container.querySelectorAll(selector));

  els.forEach((el) => {
    if (el.getAttribute("data-kpi-counted") === "1") return;
    const finalText = (el.textContent || "").trim();
    if (!finalText || finalText === "—") return;

    el.setAttribute("data-kpi-counted", "1");
    if (reduced) return;

    const matches = [];
    const regex = /\d[\d,]*/g;
    let m;
    while ((m = regex.exec(finalText)) !== null) {
      const targetVal = Number(m[0].replaceAll(",", ""));
      if (Number.isFinite(targetVal)) {
        matches.push({ start: m.index, end: m.index + m[0].length, target: targetVal });
      }
    }
    if (!matches.length || matches.every((x) => x.target === 0)) return;

    const startTime = performance.now();
    const tick = (now) => {
      if (!document.body.contains(el)) return;
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);

      if (progress >= 1) {
        el.textContent = finalText;
        return;
      }

      let out = "";
      let cursor = 0;
      for (const item of matches) {
        out += finalText.slice(cursor, item.start);
        const currentVal = Math.round(item.target * eased);
        out += currentVal.toLocaleString("en-US");
        cursor = item.end;
      }
      out += finalText.slice(cursor);
      el.textContent = out;
      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  });
}
