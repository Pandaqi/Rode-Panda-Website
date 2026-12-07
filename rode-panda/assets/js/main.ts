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
