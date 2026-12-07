const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

document.getElementById("gotoTopBtn")?.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion.matches ? "auto" : "smooth" });
});

document.getElementById("randProjBtn")?.addEventListener("click", () => {
  const node = document.getElementById("site-pages");
  const pages = node?.dataset.pages?.split(",").filter(Boolean);
  if (!pages || pages.length === 0) return;
  window.location.href = pages[Math.floor(Math.random() * pages.length)];
});

// The breadcrumb trail never wraps or clips. It shrinks the type first, then
// collapses to icons, and finally steps aside when even the icons cannot fit.
const crumbs = document.querySelector<HTMLElement>(".crumbs");
const crumbList = crumbs?.querySelector<HTMLElement>(".crumbs__list");
const CRUMB_MIN = 10;

function crumbFits(): boolean {
  return !!crumbs && !!crumbList && crumbList.scrollWidth <= crumbs.clientWidth;
}

function setCrumbSize(size: number): void {
  crumbs?.style.setProperty("--crumb-size", `${size}px`);
}

function fitCrumbs(): void {
  if (!crumbs || !crumbList) return;

  crumbs.classList.remove("crumbs--compact", "crumbs--hidden");
  crumbs.style.removeProperty("--crumb-size");
  const base = parseFloat(getComputedStyle(crumbs).fontSize) || 17;

  let size = base;
  setCrumbSize(size);
  while (size > CRUMB_MIN && !crumbFits()) {
    size -= 0.5;
    setCrumbSize(size);
  }

  if (crumbFits()) return;

  crumbs.classList.add("crumbs--compact");
  if (crumbFits()) return;

  crumbs.classList.add("crumbs--hidden");
}

let crumbFrame = 0;
function scheduleCrumbFit(): void {
  cancelAnimationFrame(crumbFrame);
  crumbFrame = requestAnimationFrame(fitCrumbs);
}

fitCrumbs();
window.addEventListener("resize", scheduleCrumbFit, { passive: true });
document.fonts?.ready.then(fitCrumbs).catch(() => {});
