class ProjectScroll {
  constructor(list, header) {
    this.list = list;
    this.header = header;
    this.active = null;
    this.blocks = [];
    this.frame = 0;
    this.enabled = false;
    this.schedule = this.schedule.bind(this);
    this.measure = this.measure.bind(this);
    window.addEventListener("portfolio-layout", this.measure);
    this.observer = new IntersectionObserver(this.schedule);
    this.resizeObserver = new ResizeObserver(this.measure);
  }

  start() {
    if (this.enabled) return;
    this.enabled = true;
    for (const block of this.list.querySelectorAll("[data-color-region]")) this.observer.observe(block);
    this.resizeObserver.observe(this.list);
    window.addEventListener("scroll", this.schedule, { passive: true });
    window.addEventListener("resize", this.measure);
    this.measure();
    this.update();
  }

  stop() {
    this.enabled = false;
    this.observer.disconnect();
    this.resizeObserver.disconnect();
    window.removeEventListener("scroll", this.schedule);
    window.removeEventListener("resize", this.measure);
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.active?.removeAttribute("data-active");
    this.active = null;
  }

  measure() {
    if (!this.enabled) return;
    this.blocks = Array.from(this.list.querySelectorAll("[data-color-region]"), block => {
      const rect = block.getBoundingClientRect();
      return { block, top: rect.top + window.scrollY, bottom: rect.bottom + window.scrollY };
    });
    this.schedule();
  }

  schedule() {
    if (!this.enabled || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.update();
    });
  }

  update() {
    if (!this.blocks.length) return;
    const center = window.scrollY + (this.header.offsetHeight + window.innerHeight) / 2;
    const current = this.blocks.find(entry => entry.block === this.active);
    const buffer = 26;
    if (current && center >= current.top - buffer && center <= current.bottom + buffer) return;

    const entry = this.blocks.find(block => center < block.bottom) || this.blocks.at(-1);
    if (entry.block === this.active) return;
    this.active?.removeAttribute("data-active");
    entry.block.setAttribute("data-active", "");
    this.active = entry.block;
  }
}
