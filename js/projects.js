const portfolioPhotoSource = name => "./assets/" + name;

function keepRussianWordsTogether(text) {
  return text
    .replace(/(?<!\p{L})(а|без|в|во|для|до|за|и|из|к|ко|на|над|не|но|о|об|от|по|под|при|про|с|со|у) +(?=[«„(]?[\p{L}\d])/giu, "$1\u00a0")
    .replace(/(Артёмом?|[А-ЯЁ]\.) (?=Рясн|[А-ЯЁ])/gu, "$1\u00a0")
    .replace(/Арт-среда/g, "Арт-\u2060среда");
}

function positionArtwork(element, box, origin = 0) {
  const [x, y, width, height] = box;
  for (const [key, value] of Object.entries({ x, y: y - origin, w: width, h: height })) {
    element.style.setProperty("--" + key, value);
  }
}

function createWorkPhoto(photo, origin, mobile, eager = false) {
  const frame = document.createElement("figure");
  frame.className = "work-photo";
  frame.dataset.figmaLayer = photo.layer;
  positionArtwork(frame, photo.box, origin);
  frame.style.setProperty("--mobile-col", mobile.column);
  frame.style.setProperty("--mobile-row", mobile.row);

  if (photo.file) {
    const image = document.createElement("img");
    image.src = portfolioPhotoSource(photo.file);
    image.alt = photo.label;
    image.width = Math.round(photo.box[2]);
    image.height = Math.round(photo.box[3]);
    image.loading = eager ? "eager" : "lazy";
    image.decoding = "async";
    image.draggable = false;
    image.addEventListener("error", () => {
      frame.dataset.missingAsset = photo.file;
      image.style.visibility = "hidden";
      frame.style.backgroundColor = "#f4f4f4";
    }, { once: true });
    frame.append(image);
  }
  return frame;
}

function mobilePhotoSlots(photos, archive = false) {
  // Group artwork with nearby upper edges and retain the Figma column offsets.
  let row = 1;
  let rowTop = -Infinity;
  let rightEdge = 0;
  const minColumns = archive ? 3 : 2;

  return photos.map(({ box: [x, y, width] }) => {
    const span = Math.min(12, Math.max(minColumns, Math.round(width / 116.667)));
    const start = Math.min(13 - span, Math.max(1, Math.round(x / 116.667) + 1));
    if (y - rowTop > 112 || start < rightEdge) {
      if (rowTop !== -Infinity) row++;
      rowTop = y;
      rightEdge = 0;
    }
    rightEdge = start + span;
    return { column: start + " / span " + span, row };
  });
}

function projectCopyElement(tag, className, copy, origin) {
  const element = document.createElement(tag);
  element.className = className;
  element.dataset.figmaLayer = copy.layer;
  element.dataset.align = copy.align;
  positionArtwork(element, copy.box, origin);
  element.textContent = keepRussianWordsTogether(copy.text);
  return element;
}

function renderPortfolioProjects() {
  const list = document.getElementById("project-list");
  const social = document.createElement("div");
  social.id = "social-media";

  for (const project of portfolioProjectData) {
    const article = document.createElement("article");
    article.className = "project";
    article.id = project.id;
    article.lang = "ru";
    article.setAttribute("aria-labelledby", project.id + "-title");
    if (project.rule) article.dataset.rule = project.rule;

    for (const [index, region] of project.regions.entries()) {
      const composition = document.createElement("div");
      composition.className = "project-composition";
      composition.dataset.colorRegion = "";
      composition.style.setProperty("--section-height", region.bottom - region.top);

      if (index === 0) {
        const title = projectCopyElement("h2", "project-caption", project.title, region.top);
        title.id = project.id + "-title";
        if (project.title.box[3] < 28) title.classList.add("single-line-title");
        const description = projectCopyElement("p", "project-description", project.description, region.top);
        const copy = document.createElement("div");
        copy.className = "project-copy";
        copy.append(title, description);
        composition.append(copy);
      }

      const slots = mobilePhotoSlots(region.photos);
      composition.style.setProperty("--mobile-copy-row", (slots.at(-1)?.row || 0) + 1);
      region.photos.forEach((photo, i) =>
        composition.append(createWorkPhoto(photo, region.top, slots[i], project.top === 113)));
      article.append(composition);
    }
    (project.id.endsWith("-social-media") ? social : list).append(article);
  }
  list.append(social);
}

function renderPortfolioArchive() {
  const list = document.getElementById("archive-list");
  const slots = mobilePhotoSlots(portfolioArchiveData, true);
  portfolioArchiveData.forEach((photo, i) => list.append(createWorkPhoto(photo, 113, slots[i], i < 3)));
}
