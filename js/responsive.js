(() => {
  const site = document.getElementById("site");
  let previousMode = "";
  const changed = new Map();
  const set = (element, values) => {
    if (!element) return;
    if (!changed.has(element)) changed.set(element, element.getAttribute("style"));
    Object.assign(element.style, values);
  };
  function apply() {
    for (const [element, original] of changed) {
      if (original === null) element.removeAttribute("style");
      else element.setAttribute("style", original);
    }
    changed.clear();
    const width = site.clientWidth;
    const mode = width < 600 ? "mobile" : width < 1100 ? "tablet" : "desktop";
    site.dataset.layout = mode;
    if (mode === "desktop") {
      if (previousMode !== mode) window.dispatchEvent(new Event("portfolio-layout"));
      previousMode = mode;
      return;
    }
    const data = portfolioResponsiveData[mode];
    const margin = mode === "mobile" ? 24 : 32;
    const baseWidth = mode === "mobile" ? 390 : 834;
    const scale = (width - 2 * margin) / (baseWidth - 2 * margin);
    const x = value => margin + (value - margin) * scale;
    const route = site.dataset.route || "home";
    const pageData = data[route];
    if (pageData && pageData.nodes) {
      let bottom = 0;
      for (const node of pageData.nodes) {
        const element = document.querySelector(node.selector);
        if (!element) continue;
        const [left, top, w, h] = node.box;
        const actualWidth = node.selector.startsWith(".home-nav") ? Math.max(w, w * scale) : w * scale;
        let height = h;
        if (element.matches("img")) height = actualWidth * (element.classList.contains("home-portrait") ? 365 / 326 : 104 / 93);
        set(element, { position: "absolute", left: (x(left) - (node.selector === ".home-nav-archive" ? actualWidth - w * scale : 0) - (node.selector.startsWith(".information-contacts a") ? margin : 0)) + "px", top: (top - (node.selector.startsWith(".information-contacts a") ? pageData.nodes.find(n => n.selector === ".information-contacts").box[1] : 0)) * scale + "px",
          right: "auto", bottom: "auto", width: actualWidth + "px", height: element.matches("img") ? height + "px" : "auto", margin: "0" });
        bottom = Math.max(bottom, top * scale + (element.matches("img") ? height : element.scrollHeight));
      }
      const page = document.getElementById(route === "resume" ? "information" : route);
      set(page, { height: Math.max(pageData.height * scale, bottom + 32, innerHeight) + "px" });
    }
    for (const catalog of ["projects", "archive"]) {
      const spec = data[catalog];
      const section = document.getElementById(catalog);
      const top = spec.top * scale;
      set(section, { paddingTop: top + "px" });
      let cursor = 0;
      const articles = catalog === "projects" ? [...section.querySelectorAll("article")] : [section.querySelector("#archive-list")];
      for (const article of articles) {
        const elements = [...article.querySelectorAll("[data-figma-layer]")];
        const entries = elements.map(element => {
          const node = spec.nodes.find(n => n.key === element.dataset.figmaLayer);
          return node ? { element, node } : null;
        }).filter(Boolean).sort((a, b) => a.node.box[1] - b.node.box[1]);
        if (!entries.length) continue;
        const origin = Math.min(...entries.map(e => e.node.box[1]));
        const placed = [];
        for (const { element, node } of entries) {
          const [left, originalTop, w, h] = node.box;
          let y = (originalTop - origin) * scale;
          const ew = w * scale;
          let eh = h * scale;
          set(element, { position: "absolute", left: x(left) + "px", top: y + "px", width: ew + "px", height: "auto", whiteSpace: "pre-line", transform: "none" });
          if (element.matches("figure")) {
            const image = element.querySelector("img");
            eh = ew * Number(image.height) / Number(image.width);
            set(element, { height: eh + "px", aspectRatio: "auto" });
          } else eh = element.scrollHeight;
          for (const prev of placed) {
            const horizontallyOverlaps = left < prev.left + prev.w - 1 && left + w > prev.left + 1;
            if (horizontallyOverlaps && originalTop >= prev.originalBottom - 1) y = Math.max(y, prev.bottom + Math.min(24, Math.max(8, (originalTop - prev.originalBottom) * scale)));
          }
          set(element, { top: y + "px" });
          placed.push({ left, w, originalBottom: originalTop + h, bottom: y + eh });
        }
        let height = Math.max(...placed.map(p => p.bottom)) + 24;
        set(article, { position: "relative", height: height + "px" });
        for (const composition of article.querySelectorAll(".project-composition")) {
          const children = [...composition.querySelectorAll("[data-figma-layer]")];
          const bounds = children.map(el => [parseFloat(el.style.top), el.offsetHeight]);
          const start = Math.min(...bounds.map(b => b[0]));
          const end = Math.max(...bounds.map(b => b[0] + b[1]));
          set(composition, { position: "absolute", left: "0", top: start + "px", width: "100%", height: end - start + "px", padding: "0", display: "block" });
          for (const el of children) set(el, { top: parseFloat(el.style.top) - start + "px" });
          const copy = composition.querySelector(".project-copy");
          if (copy) set(copy, { position: "static", width: "auto" });
        }
        cursor += height;
      }
    }
    window.dispatchEvent(new Event("portfolio-layout"));
    previousMode = mode;
  }
  let frame;
  function schedule() { cancelAnimationFrame(frame); frame = requestAnimationFrame(apply); }
  new MutationObserver(schedule).observe(site, { attributes: true, attributeFilter: ["data-route"] });
  window.addEventListener("resize", schedule);
  document.fonts.ready.then(schedule);
  apply();
})();
