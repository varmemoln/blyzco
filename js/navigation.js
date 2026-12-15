(() => {
  const site = document.getElementById("site");
  const header = document.getElementById("site-header");
  const headings = [...header.querySelectorAll("[data-heading]")];
  const mailNumber = document.getElementById("mail-number");
  const resume = document.getElementById("resume-copy");
  const information = document.getElementById("information");
  const resumeLink = information.querySelector('[data-route="resume"]');
  const backLink = information.querySelector('[data-route="information"]');
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const dots = new PortfolioDots(document.getElementById("dots"), motion);
  const projectScroll = new ProjectScroll(document.getElementById("project-list"), header);
  const routes = {
    home: { id: "home", hash: "", title: "Veronika Apkalikova" },
    projects: { id: "projects", hash: "#selected-projects", title: "Selected projects | Veronika Apkalikova" },
    information: { id: "information", hash: "#information", title: "Information | Veronika Apkalikova" },
    resume: { id: "information", hash: "#information/resume", title: "Resume | Veronika Apkalikova" },
    archive: { id: "archive", hash: "#visual-archive", title: "Visual archive | Veronika Apkalikova" },
  };

  function updateLayoutWidth() {
    const width = site.clientWidth + "px";
    if (site.style.getPropertyValue("--layout-width") !== width) {
      site.style.setProperty("--layout-width", width);
    }
  }

  updateLayoutWidth();
  new ResizeObserver(updateLayoutWidth).observe(site);
  renderPortfolioProjects();
  renderPortfolioArchive();
  const pages = [...document.querySelectorAll("#main > section")];
  const scrollPositions = new Map();
  let nextEntry = Date.now();
  let entry = history.state?.portfolioEntry ?? nextEntry++;
  let requestedRoute = "";
  let shownRoute = "";
  let revision = 0;
  let runningFade;
  let ongoingFall;
  let introStarted = false;

  history.replaceState({ ...history.state, portfolioEntry: entry }, "");
  history.scrollRestoration = "manual";

  function routeFromUrl() {
    return Object.keys(routes).find(key => routes[key].hash === location.hash)
      ?? "home";
  }

  function reveal(route) {
    const activeRoute = routes[route];
    site.dataset.route = route;
    for (const page of pages) page.hidden = page.id !== activeRoute.id;
    const hasResume = route === "resume";
    resume.hidden = !hasResume;
    backLink.hidden = !hasResume;
    resumeLink.hidden = hasResume;
    for (const heading of headings) heading.hidden = heading.dataset.heading !== route;
    mailNumber.textContent = hasResume ? "03" : "02";
    document.title = activeRoute.title;
    shownRoute = route;
  }

  function fade(element, from, to, duration) {
    return element.animate([{ opacity: from }, { opacity: to }], {
      duration, easing: "ease", fill: "both",
    });
  }

  function focusAfterNavigation(route, fromRoute, activation) {
    if (activation !== "keyboard") return;
    if (route === "resume") {
      backLink.focus({ preventScroll: true });
    } else if (route === "information" && fromRoute === "resume") {
      resumeLink.focus({ preventScroll: true });
    } else {
      const page = document.getElementById(routes[route].id);
      page.tabIndex = -1;
      page.focus({ preventScroll: true });
    }
  }

  async function navigate(route, { restore = 0, animate = true, activation = "" } = {}) {
    if (route === requestedRoute && !introStarted) return;
    requestedRoute = route;
    const version = ++revision;
    const fromRoute = shownRoute;
    const useMotion = animate && !motion.matches && !introStarted;
    if (introStarted) {
      const home = document.getElementById("home");
      home.style.removeProperty("opacity");
      home.inert = false;
    }
    introStarted = false;
    delete site.dataset.intro;
    runningFade?.cancel();
    const samePage = fromRoute && routes[fromRoute].id === routes[route].id;
    const fromPage = fromRoute && document.getElementById(routes[fromRoute].id);

    if (fromRoute === route) {
      window.scrollTo(0, restore);
      dots.moveTo(route, 0);
      return;
    }

    if (samePage) {
      const animation = fromRoute === "resume" && useMotion ? fade(resume, 1, 0, 330) : null;
      runningFade = animation;
      if (animation) {
        await animation.finished.catch(() => {});
        if (revision !== version) return;
      }
      reveal(route);
      animation?.cancel();
      window.scrollTo(0, restore);
      dots.moveTo(route, useMotion ? 660 : 0, route === "information" && useMotion);
      if (route === "resume" && useMotion) runningFade = fade(resume, 0, 1, 520);
      focusAfterNavigation(route, fromRoute, activation);
      return;
    }

    if (fromPage && useMotion) {
      if (!ongoingFall) {
        ongoingFall = dots.fallOut().finally(() => { ongoingFall = null; });
      }
      await ongoingFall;
      if (revision !== version) return;
    }

    if (fromRoute === "projects") projectScroll.stop();
    runningFade?.cancel();
    reveal(route);
    window.scrollTo(0, restore);
    const drop = !motion.matches && (route === "information" || useMotion);
    dots.moveTo(route, drop ? 650 : 0, drop);
    if (route === "projects") projectScroll.start();

    if (useMotion) runningFade = fade(document.getElementById(routes[route].id), 0, 1, 290);
    focusAfterNavigation(route, fromRoute, activation);
  }

  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a[data-route], a[data-up]");
    if (!link) return;
    if (link.hasAttribute("data-up")) {
      event.preventDefault();
      if (!ongoingFall) window.scrollTo({ top: 0, behavior: motion.matches ? "auto" : "smooth" });
      return;
    }
    const route = link.dataset.route;
    event.preventDefault();
    if (route === requestedRoute) return;

    if (link.hasAttribute("data-resume-back") && history.state?.portfolioFrom === "information") {
      history.back();
      return;
    }

    const url = routes[route].hash || location.pathname + location.search;
    const replacingPendingClick = Boolean(ongoingFall && history.state?.portfolioFrom === shownRoute);
    if (!replacingPendingClick) {
      rememberScroll();
      entry = nextEntry++;
    }
    const state = { portfolioEntry: entry, portfolioFrom: shownRoute };
    if (replacingPendingClick) history.replaceState(state, "", url);
    else history.pushState(state, "", url);
    void navigate(route, { activation: event.detail === 0 ? "keyboard" : "pointer" });
  });

  function rememberScroll() {
    scrollPositions.set(entry, window.scrollY);
    try { sessionStorage.setItem("portfolio-scroll-" + entry, String(window.scrollY)); }
    catch { /* The current navigation still has the in-memory position. */ }
  }

  function savedScroll() {
    if (scrollPositions.has(entry)) return scrollPositions.get(entry);
    try { return Number(sessionStorage.getItem("portfolio-scroll-" + entry)) || 0; }
    catch { return 0; }
  }

  function syncHistory() {
    const route = routeFromUrl();
    const next = history.state?.portfolioEntry;
    if (next === entry && route === requestedRoute) return;
    if (!ongoingFall) rememberScroll();
    entry = next ?? nextEntry++;
    if (next == null) history.replaceState({ ...history.state, portfolioEntry: entry }, "");
    void navigate(route, { restore: savedScroll(), activation: "keyboard" });
  }

  window.addEventListener("popstate", syncHistory);
  window.addEventListener("hashchange", syncHistory);
  window.addEventListener("pagehide", () => { if (!ongoingFall) rememberScroll(); });

  const wait = duration => new Promise(resolve => setTimeout(resolve, duration));

  function shouldPlayIntro(route) {
    if (route !== "home" || motion.matches) return false;
    try {
      if (sessionStorage.getItem("portfolio-intro-seen")) return false;
      sessionStorage.setItem("portfolio-intro-seen", "true");
    } catch {
      // The animation can still play when file or private browsing storage is unavailable.
    }
    return true;
  }

  async function intro() {
    const version = ++revision;
    requestedRoute = "home";
    reveal("home");
    introStarted = true;
    site.dataset.intro = "";
    const home = document.getElementById("home");
    home.style.opacity = "0";
    home.inert = true;
    const portrait = home.querySelector("img");
    const resources = Promise.allSettled([portrait.decode(), document.fonts.ready]);
    dots.moveTo("loading-small", 130);
    await wait(130 / dotMotionRate);
    if (revision !== version) return;
    dots.moveTo("loading-large", 560);
    await Promise.all([wait(560 / dotMotionRate), resources]);
    if (revision !== version) return;
    dots.moveTo("home", 940);
    await wait(280 / dotMotionRate);
    if (revision !== version) return;
    delete site.dataset.intro;
    home.style.removeProperty("opacity");
    fade(header, 0, 1, 610 / dotMotionRate);
    runningFade = fade(home, 0, 1, 610 / dotMotionRate);
    await runningFade.finished.catch(() => {});
    if (revision !== version) return;
    home.inert = false;
    introStarted = false;
  }

  function finishIntro() {
    if (!introStarted) return;
    ++revision;
    introStarted = false;
    const home = document.getElementById("home");
    home.style.removeProperty("opacity");
    home.inert = false;
    delete site.dataset.intro;
    runningFade?.cancel();
    dots.moveTo("home", 0);
  }

  motion.addEventListener("change", () => {
    if (motion.matches) finishIntro();
  });

  const firstRoute = routeFromUrl();
  if (shouldPlayIntro(firstRoute)) {
    void intro();
  } else {
    void navigate(firstRoute, { animate: false, restore: savedScroll() });
  }
})();
