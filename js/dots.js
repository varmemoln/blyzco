const dotMotionRate = 1.05;

class PortfolioDots {
  constructor(svg, motion) {
    this.svg = svg;
    this.motion = motion;
    this.dots = [];
    this.layout = "";
    this.frame = 0;
    this.pointer = null;
    this.scrollY = window.scrollY;
    this.canHover = matchMedia("(hover: hover) and (pointer: fine)");
    this.tick = this.tick.bind(this);
    window.addEventListener("portfolio-layout", () => { if (!this.flight) this.moveTo(this.layout, 0); });

    window.addEventListener("pointermove", event => {
      if (!this.canHover.matches || event.pointerType === "touch" || this.motion.matches) return;
      if (this.flight || this.layout !== "home" && this.layout !== "information") return;
      this.pointer = [event.clientX, event.clientY];
      this.requestFrame();
    }, { passive: true });

    const leave = () => {
      this.pointer = null;
      this.requestFrame();
    };
    document.documentElement.addEventListener("pointerleave", leave);
    window.addEventListener("blur", leave);
    window.addEventListener("resize", () => {
      if (this.flight === "exit") {
        for (const dot of this.dots) dot.to.y = Math.max(dot.to.y, this.svg.clientHeight + dot.r + 64);
      } else {
        this.moveTo(this.layout, 0);
      }
    });
    window.addEventListener("scroll", () => {
      const shift = this.scrollY - window.scrollY;
      this.scrollY = window.scrollY;
      if (!shift || this.flight === "exit" || (this.layout !== "home" && this.layout !== "information")) return;
      for (const dot of this.dots) {
        dot.from.y += shift;
        dot.to.y += shift;
      }
      this.pointer = null;
      this.requestFrame();
    }, { passive: true });
    this.motion.addEventListener("change", () => {
      if (this.motion.matches) this.moveTo(this.flight === "exit" ? "resume" : this.layout, 0);
    });
  }

  positions(layout) {
    const width = this.svg.clientWidth;
    const height = this.svg.clientHeight;
    const mobile = width < 900;
    if (typeof portfolioResponsiveData !== "undefined" && width < 1100) {
      const mode = width < 600 ? "mobile" : "tablet";
      const spec = portfolioResponsiveData[mode][layout];
      if (!spec) return [];
      const margin = mode === "mobile" ? 24 : 32;
      const scale = (width - 2 * margin) / (spec.width - 2 * margin);
      return (spec.dots || []).map(([label, x, y, d, color]) => ({
        label, x: margin + (x + d / 2 - margin) * scale,
        y: (y + d / 2) * scale - (layout.startsWith("loading") ? 0 : window.scrollY),
        r: d * scale / 2, color, opacity: 1
      }));
    }
    const targets = portfolioDotLayouts[layout] || [];
    const isRing = layout.startsWith("loading-");
    const area = layout === "home" || layout === "information"
      ? document.getElementById(layout + "-dot-area").getBoundingClientRect()
      : null;

    return targets.map(([label, topX, topY, diameter, color]) => {
      const middleX = topX + diameter / 2;
      const middleY = topY + diameter / 2;
      if (isRing) {
        const scale = Math.min(1, width / 570, height / 560);
        return { label, x: width / 2 + (middleX - 720) * scale,
          y: height / 2 + (middleY - 450) * scale, r: diameter * scale / 2, color, opacity: 1 };
      }
      if (area) {
        const home = layout === "home";
        const scale = mobile ? Math.min(.72, area.width / 547) : 1;
        const baseX = home ? 54 : 883;
        const baseY = home ? 559 : 22;
        const baseWidth = 547;
        return { label, x: area.left + (middleX - baseX) * area.width / baseWidth,
          y: area.top + (middleY - baseY) * area.height / 318,
          r: diameter * scale / 2, color, opacity: 1 };
      }
      return { label, x: width + middleX - 1440, y: middleY * (mobile ? .84 : 1),
        r: diameter / 2 * (mobile ? .72 : 1), color, opacity: 1 };
    });
  }

  moveTo(layout, duration, arrival = false) {
    if (!layout) return;
    this.layout = layout;
    this.scrollY = window.scrollY;
    this.pointer = null;
    if (arrival && !this.motion.matches) {
      this.dots.forEach(dot => dot.circle.remove());
      this.dots = [];
    }
    const targets = this.positions(layout);
    const candidates = [];

    for (const dot of this.dots) {
      for (const target of targets) {
        if (dot.color !== target.color) continue;
        const distance = Math.hypot(dot.x - target.x, dot.y - target.y);
        candidates.push({ dot, target, distance: distance - (dot.label === target.label ? 10000 : 0) });
      }
    }

    const matchedDots = new Set();
    const matchedTargets = new Set();
    const pairs = [];
    for (const { dot, target } of candidates.sort((a, b) => a.distance - b.distance)) {
      if (matchedDots.has(dot) || matchedTargets.has(target)) continue;
      pairs.push([dot, target]);
      matchedDots.add(dot);
      matchedTargets.add(target);
    }

    for (const target of targets) {
      if (matchedTargets.has(target)) continue;
      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("fill", target.color);
      this.svg.append(circle);
      const origin = this.dots
        .filter(dot => dot.color === target.color && dot.opacity > 0)
        .sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y))[0];
      const dot = { ...target, circle, dx: 0, dy: 0, opacity: arrival ? 1 : 0 };
      if (arrival) {
        const offset = (target.label * 13) % 55;
        dot.y = Math.min(-target.r - 9, target.y - (this.svg.clientHeight * .54 + offset));
      } else if (origin) {
        dot.x = origin.x;
        dot.y = origin.y;
        dot.r = origin.r;
      }
      pairs.push([dot, target]);
    }

    for (const dot of this.dots) {
      if (!matchedDots.has(dot)) pairs.push([dot, { ...dot, opacity: 0 }]);
    }

    this.begin(pairs, duration, arrival && !this.motion.matches ? "entry" : "");
  }

  fallOut() {
    if (!this.dots.length || this.motion.matches) {
      this.moveTo("resume", 0);
      return Promise.resolve();
    }

    this.pointer = null;
    const bottom = this.svg.clientHeight;
    const pairs = this.dots.map(dot => [
      dot,
      { ...dot, x: dot.x + dot.dx, y: bottom + dot.r + 64 + dot.label % 7 * 4 },
    ]);
    return new Promise(resolve => {
      this.begin(pairs, 465, "exit");
      this.onFlightEnd = resolve;
    });
  }

  begin(pairs, duration, flight) {
    this.onFlightEnd?.();
    this.onFlightEnd = null;
    const time = performance.now();
    this.flight = flight;
    this.duration = this.motion.matches ? 0 : duration / dotMotionRate;
    this.start = time;
    this.dots = pairs.map(([dot, target]) => {
      dot.from = { x: dot.x + dot.dx, y: dot.y + dot.dy, r: dot.r, opacity: dot.opacity };
      dot.to = target;
      dot.label = target.label;
      dot.dx = 0;
      dot.dy = 0;
      return dot;
    });

    this.paint(time);
    if (this.duration) this.requestFrame();
  }

  requestFrame() {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  }

  tick(time) {
    this.frame = 0;
    if (this.paint(time)) this.requestFrame();
  }

  paint(time) {
    const progress = !this.duration ? 1 : Math.min(1, (time - this.start) / this.duration);
    const endingFlight = progress === 1 && this.flight;
    let moving = progress < 1;
    const previousTime = this.lastTime ?? time - 16;
    const elapsed = Math.min(40, Math.max(1, time - previousTime));
    this.lastTime = time;
    const smoothing = 1 - Math.exp(-elapsed / (76 / dotMotionRate));

    this.dots = this.dots.filter(dot => {
      if (progress === 1 && dot.to.opacity === 0) {
        dot.circle.remove();
        return false;
      }
      const phaseOffset = this.flight ? (dot.label * 19 % 55) / 1000 : 0;
      const p = Math.max(0, (progress - phaseOffset) / (1 - phaseOffset));
      let t = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
      if (this.flight === "exit") t = .16 * p + .84 * p ** 2;
      if (this.flight === "entry") t = p < .64
        ? .81 * (p / .64) ** 1.7
        : .81 + .19 * (1 - (1 - (p - .64) / .36) ** 4);
      for (const key of ["x", "y", "r", "opacity"]) dot[key] = dot.from[key] + (dot.to[key] - dot.from[key]) * t;

      let repelX = 0;
      let repelY = 0;
      if (this.pointer && !this.flight && progress === 1) {
        const differenceX = dot.x - this.pointer[0];
        const differenceY = dot.y - this.pointer[1];
        const distance = Math.hypot(differenceX, differenceY);
        if (distance < 128) {
          const strength = 26 * (1 - distance / 128) ** 2;
          repelX = distance ? differenceX / distance * strength : strength;
          repelY = distance ? differenceY / distance * strength : 0;
        }
      }

      dot.dx += (repelX - dot.dx) * smoothing;
      dot.dy += (repelY - dot.dy) * smoothing;
      if (Math.abs(repelX - dot.dx) < .025) dot.dx = repelX;
      if (Math.abs(repelY - dot.dy) < .025) dot.dy = repelY;
      moving ||= dot.dx !== repelX || dot.dy !== repelY;
      dot.circle.setAttribute("cx", dot.x + dot.dx);
      dot.circle.setAttribute("cy", dot.y + dot.dy);
      dot.circle.setAttribute("r", Math.max(0, dot.r));
      dot.circle.setAttribute("opacity", dot.opacity);
      return true;
    });

    if (endingFlight) {
      if (endingFlight === "exit") {
        this.dots.forEach(dot => dot.circle.remove());
        this.dots = [];
      }
      this.flight = "";
      this.onFlightEnd?.();
      this.onFlightEnd = null;
    }

    return moving;
  }
}
