(() => {
  "use strict";

  const { imageData, thumbnailPath } = window.astroGallery ?? {};
  const { createCamera, panCamera, skyCoordinates, unproject } = window.astroSkyProjection ?? {};
  const { createSkyRenderer, prepareCatalog, preparePlate } = window.astroSkyRenderer ?? {};

  const byId = id => document.getElementById(id);
  const canvas = byId("sky-canvas");
  const stage = byId("sky-stage");
  const tooltip = byId("sky-tooltip");
  const selection = byId("sky-selection");
  const search = byId("sky-search");
  const indexResults = byId("index-results");
  const message = byId("sky-message");
  const zoomIn = byId("zoom-in");
  const zoomOut = byId("zoom-out");
  const toggleLines = byId("toggle-lines");
  const toggleImages = byId("toggle-images");
  const scale = byId("sky-scale");
  const scaleLabel = byId("sky-scale-label");
  const scaleBar = byId("sky-scale-bar");
  const moonDisc = byId("sky-moon-disc");
  const moonNote = byId("sky-moon-note");
  const galleryHref = byId("gallery-nav-link")?.getAttribute("href") ?? "./astro.html";

  const minimumFov = 0.14;
  const defaultFov = 44;
  const moonDiameter = 1800;
  const moonRatioFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
  const scaleSteps = [45, 30, 20, 15, 10, 5, 3, 2, 1];
  const scaleSpans = [3600, 60, 1].flatMap(unit => scaleSteps.map(step => step * unit));
  const home = { ra: 72, dec: 8, roll: 0 };
  let camera;
  let pixelRatio = 1;
  let showLines = false;
  let showImages = true;
  let selected = null;
  let highlighted = null;
  let catalog;
  let entries = [];
  let frame = 0;
  let renderer;
  let atlasMessage = "";
  const pointers = new Map();
  let gesture;

  function maxFov(width, height) {
    return Math.min(104, 2 * Math.atan(Math.tan(64 * Math.PI / 180) * height / width) * 180 / Math.PI);
  }

  function fitFov(desired, width, height) {
    return Math.max(minimumFov, Math.min(maxFov(width, height), desired));
  }

  function verticalFov(angle, width, height) {
    return 2 * Math.atan(Math.tan(angle * Math.PI / 360) * Math.max(1, height / width)) * 180 / Math.PI;
  }

  function makeCamera(view) {
    return createCamera({ ...view, fov: fitFov(view.fov, view.width, view.height) });
  }

  function homeView() {
    const { width, height } = camera;
    return makeCamera({ ...home, width, height, fov: verticalFov(defaultFov, width, height) });
  }

  function requestRender() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function drawScale({ width, focalLength }) {
    const rulerWidth = Math.min(112, width * .30);
    const radiansPerArcsecond = Math.PI / 648000;
    const maxSpan = 2 * Math.atan(rulerWidth / (2 * focalLength)) / radiansPerArcsecond;
    const span = scaleSpans.find(step => step <= maxSpan) ?? 1;
    const [factor, symbol, unit] = span >= 3600 ? [3600, "°", "degree"]
      : span >= 60 ? [60, "′", "arcminute"] : [1, "″", "arcsecond"];
    const value = span / factor;
    const label = value + symbol;
    const pixelsAcross = angle => 2 * focalLength * Math.tan(angle * radiansPerArcsecond / 2);
    const moonWidth = pixelsAcross(moonDiameter);
    const minimumMoonWidth = 6;
    const maximumMoonWidth = Math.min(64, width * .22);
    const smaller = moonWidth > maximumMoonWidth;
    const larger = moonWidth < minimumMoonWidth;
    const comparison = smaller ? moonRatioFormat.format(moonDiameter / span) : "";
    const note = smaller ? `Shown smaller · ${comparison}× ruler` : larger ? "Shown larger" : "";
    if (scaleLabel.textContent !== label || (moonNote && moonNote.textContent !== note)) {
      scaleLabel.textContent = label;
      if (moonNote) {
        moonNote.textContent = note;
        moonNote.hidden = !note;
      }
      const rulerLengths = span === moonDiameter ? "one ruler length" : `${comparison} ruler lengths`;
      const diagram = smaller ? ` The drawing is reduced. The Moon spans about ${rulerLengths}.`
        : larger ? " The Moon drawing is enlarged." : "";
      scale.setAttribute("aria-label", `Angular scale at map center. ${value} ${unit}${value === 1 ? "" : "s"}. The Moon is about half a degree across.${diagram}`);
    }
    scaleBar.style.width = pixelsAcross(span) + "px";
    moonDisc.hidden = false;
    moonDisc.style.width = moonDisc.style.height = Math.max(minimumMoonWidth, Math.min(maximumMoonWidth, moonWidth)) + "px";
    scale.hidden = false;
  }

  function draw() {
    frame = 0;
    if (!camera || !renderer) return;
    renderer.draw(camera, catalog, entries, { pixelRatio, showLines, showImages, highlighted: highlighted?.id, selected: selected?.id });

    const raMinutes = Math.round(camera.ra * 4) % 1440;
    const hours = String(Math.floor(raMinutes / 60)).padStart(2, "0");
    const minutes = String(raMinutes % 60).padStart(2, "0");
    const dec = (camera.dec < 0 ? "−" : "+") + Math.abs(camera.dec).toFixed(1);
    byId("sky-coordinates").textContent = `RA ${hours}h ${minutes}m · Dec ${dec}°`;
    drawScale(camera);
    zoomIn.disabled = camera.fov <= minimumFov;
    zoomOut.disabled = camera.fov >= maxFov(camera.width, camera.height);
  }

  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    if (width === 0 || height === 0) return;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    if (camera) {
      camera = makeCamera({ ...camera, width, height });
    } else {
      camera = makeCamera({ ...home, width, height, fov: verticalFov(defaultFov, width, height) });
    }
    requestRender();
  }

  function setMessage(text) {
    message.textContent = text;
    message.hidden = !text;
  }

  function setPhotoLayer(visible) {
    showImages = visible;
    toggleImages.setAttribute("aria-pressed", String(visible));
    showTooltip(null);
    requestRender();
  }

  function toSearch(text) {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, "");
  }

  function renderIndex() {
    const query = toSearch(search.value);
    const matches = entries.filter(entry =>
      toSearch([entry.title, entry.objects, entry.description, entry.category, entry.details].join(" ")).includes(query)
    );
    const groups = [
      ["Aligned photographs", matches.filter(entry => entry.plate)],
      ["Gallery photographs", matches.filter(entry => !entry.direction)]
    ].filter(([, items]) => items.length);

    indexResults.replaceChildren();
    for (const [label, items] of groups) {
      const section = document.createElement("section");
      section.className = "index-section";
      if (groups.length > 1) {
        const heading = document.createElement("h3");
        heading.textContent = label;
        section.append(heading);
      }
      const list = document.createElement("ul");
      for (const entry of items) {
        const item = document.createElement("li");
        const thumb = document.createElement("img");
        thumb.className = "index-thumb";
        thumb.src = entry.thumbnail;
        thumb.alt = "";
        thumb.loading = "lazy";
        thumb.decoding = "async";
        const name = document.createElement("strong");
        name.textContent = entry.title;
        const label = document.createElement("small");
        label.textContent = entry.category;
        const copy = document.createElement("span");
        copy.append(name, label);
        const control = document.createElement(entry.direction && renderer ? "button" : "a");
        control.dataset.id = entry.id;
        control.className = "index-item";
        if (control instanceof HTMLButtonElement) {
          control.type = "button";
          control.setAttribute("aria-pressed", String(selected?.id === entry.id));
          control.addEventListener("click", event => {
            selectEntry(entry, { center: true });
            if (event.detail && matchMedia("(max-width: 790px)").matches) stage.scrollIntoView({ block: "start" });
          });
        } else {
          control.href = entry.galleryUrl;
        }
        control.append(thumb, copy);
        item.append(control);
        list.append(item);
      }
      section.append(list);
      indexResults.append(section);
    }

    if (!matches.length) {
      const empty = document.createElement("p");
      empty.textContent = "No photographs match your search.";
      indexResults.append(empty);
    }
  }

  function setHash(id) {
    const hash = id ? "#" + id : "";
    if (location.hash !== hash) {
      const url = new URL(location.href);
      url.hash = hash;
      history.replaceState(history.state, "", url);
    }
  }

  function setSelection(entry, { updateHash = true } = {}) {
    const old = selected;
    selected = entry;
    if (old) indexResults.querySelector(`button[data-id="${old.id}"]`)?.setAttribute("aria-pressed", "false");
    selection.hidden = !entry;
    if (entry) {
      indexResults.querySelector(`button[data-id="${entry.id}"]`)?.setAttribute("aria-pressed", "true");
      byId("selection-image").src = entry.thumbnail;
      byId("selection-category").textContent = entry.category;
      byId("selection-title").textContent = entry.title;
      byId("selection-link").href = entry.galleryUrl;
    }
    if (updateHash) setHash(entry?.id);
    showTooltip(null);
    requestRender();
  }

  function selectEntry(entry, { center = false, updateHash = true } = {}) {
    if (!entry.direction || !camera) return;
    if (!showImages) setPhotoLayer(true);
    if (center) {
      const { width, height } = camera;
      const desired = Math.min(110, Math.max(.65, entry.plate.radius * 3.15));
      camera = makeCamera({ ...skyCoordinates(entry.direction), roll: 0, width, height, fov: verticalFov(desired, width, height) });
    }
    setSelection(entry, { updateHash });
  }

  function followHash() {
    const entry = entries.find(item => "#" + item.id === location.hash);
    if (entry) selectEntry(entry, { center: true, updateHash: false });
    else setSelection(null, { updateHash: false });
  }

  function pointInStage(event) {
    const rect = stage.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function showTooltip(entry, point) {
    if (highlighted !== entry) {
      highlighted = entry;
      canvas.classList.toggle("has-target", Boolean(entry));
      requestRender();
    }
    tooltip.hidden = !entry;
    if (!entry) return;
    tooltip.querySelector("strong").textContent = entry.title;
    tooltip.querySelector("span").textContent = entry.objects || entry.category;
    const margin = 6;
    const x = Math.max(margin, Math.min(point.x + 14, camera.width - tooltip.offsetWidth - margin));
    const preferredY = point.y + 16;
    const y = Math.max(margin, preferredY + tooltip.offsetHeight < camera.height
      ? preferredY : point.y - tooltip.offsetHeight - margin);
    tooltip.style.left = x + "px";
    tooltip.style.top = y + "px";
  }

  function zoomAt(factor, point) {
    if (!camera) return;
    const { x, y } = point || { x: camera.width / 2, y: camera.height / 2 };
    const anchor = unproject(x, y, camera);
    camera = panCamera(makeCamera({ ...camera, fov: camera.fov * factor }), anchor, x, y);
    showTooltip(null);
    requestRender();
  }

  function gestureGeometry() {
    const [a, b] = pointers.values();
    if (!b) return { ...a, distance: 0 };
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  }

  function startGesture(moved) {
    const start = gestureGeometry();
    gesture = { start, camera, anchor: unproject(start.x, start.y, camera), moved };
  }

  function attachControls() {
    search.addEventListener("input", renderIndex);
    if (!renderer) {
      stage.querySelectorAll("button").forEach(button => { button.disabled = true; });
      return;
    }

    canvas.addEventListener("pointerdown", event => {
      if (event.button !== 0 || pointers.size >= 2) return;
      canvas.classList.add("is-pointer-focused");
      pointers.set(event.pointerId, pointInStage(event));
      canvas.setPointerCapture(event.pointerId);
      if (event.pointerType === "mouse") canvas.focus({ preventScroll: true });
      startGesture(pointers.size > 1);
      showTooltip(null);
    });

    canvas.addEventListener("pointermove", event => {
      const point = pointInStage(event);
      if (!pointers.has(event.pointerId)) {
        if (!pointers.size && event.pointerType !== "touch") showTooltip(renderer.hitTest(point, 11), point);
        return;
      }
      pointers.set(event.pointerId, point);
      const current = gestureGeometry();
      const { start, moved, anchor } = gesture;
      if (!moved && Math.hypot(current.x - start.x, current.y - start.y) < 4) return;
      gesture.moved = true;
      canvas.classList.add("is-dragging");
      const view = gesture.camera;
      const factor = start.distance > 0 ? start.distance / Math.max(1, current.distance) : 1;
      camera = panCamera(makeCamera({ ...view, fov: view.fov * factor }), anchor, current.x, current.y);
      requestRender();
    });

    function releasePointer(event) {
      if (!pointers.has(event.pointerId)) return;
      const tap = !gesture.moved && event.type === "pointerup";
      pointers.delete(event.pointerId);
      if (pointers.size) {
        startGesture(true);
        return;
      }
      if (tap) {
        const hit = renderer.hitTest(pointInStage(event), event.pointerType === "touch" ? 20 : 11);
        if (hit) selectEntry(hit);
        else setSelection(null);
      }
      gesture = null;
      canvas.classList.remove("is-dragging");
    }

    canvas.addEventListener("pointerup", releasePointer);
    canvas.addEventListener("lostpointercapture", releasePointer);
    canvas.addEventListener("pointercancel", releasePointer);
    canvas.addEventListener("pointerleave", () => showTooltip(null));
    canvas.addEventListener("wheel", event => {
      event.preventDefault();
      const delta = event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 250 : 1);
      zoomAt(Math.exp(Math.max(-.48, Math.min(.48, delta * .0018))), pointInStage(event));
    }, { passive: false });

    canvas.addEventListener("blur", () => canvas.classList.remove("is-pointer-focused"));
    canvas.addEventListener("keydown", event => {
      canvas.classList.remove("is-pointer-focused");
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const step = Math.min(camera.width, camera.height) * .14;
      const x = camera.width / 2;
      const y = camera.height / 2;
      const offsets = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (offsets[event.key]) {
        const [dx, dy] = offsets[event.key];
        camera = panCamera(camera, unproject(x + dx, y + dy, camera), x, y);
        showTooltip(null);
        requestRender();
      } else if (event.key === "+" || event.key === "=") zoomAt(.7);
      else if (event.key === "-") zoomAt(1 / .7);
      else if (event.key === "Escape" && selected) setSelection(null);
      else return;
      event.preventDefault();
    });

    zoomIn.addEventListener("click", () => zoomAt(.7));
    zoomOut.addEventListener("click", () => zoomAt(1 / .7));
    byId("reset-view").addEventListener("click", () => {
      camera = homeView();
      setSelection(null);
    });
    byId("clear-selection").addEventListener("click", event => {
      setSelection(null);
      canvas.classList.toggle("is-pointer-focused", event.detail > 0);
      canvas.focus({ preventScroll: true });
    });
    toggleLines.addEventListener("click", () => {
      showLines = !showLines;
      toggleLines.setAttribute("aria-pressed", String(showLines));
      requestRender();
    });
    toggleImages.addEventListener("click", () => {
      setPhotoLayer(!showImages);
      if (!showImages) setSelection(null);
    });
    window.addEventListener("hashchange", followHash);
    canvas.addEventListener("contextlost", () => setMessage("The sky map graphics were interrupted."));
    canvas.addEventListener("contextrestored", () => {
      setMessage(atlasMessage);
      requestRender();
    });
  }

  function addCredits(attribution) {
    if (!attribution?.length) return;
    const credits = byId("sky-credits");
    function link(label, url) {
      const anchor = document.createElement("a");
      anchor.textContent = label;
      anchor.href = url;
      return anchor;
    }
    credits.append(" · ");
    attribution.forEach((source, index) => {
      if (index) credits.append(", ");
      credits.append(link(source.title, source.url));
    });
    credits.append(" (", link(attribution[0].license, attribution[0].licenseUrl), ")");
  }

  function initialize() {
    if (!imageData || !createCamera || !createSkyRenderer) {
      setMessage("Some atlas files could not load. The map needs the assets folder beside this page.");
      return;
    }

    const starData = window.astroSkyStars;
    const { plates } = window.astroSkyPlates ?? { plates: {} };
    catalog = prepareCatalog(starData ?? {});
    entries = imageData.filter(image => image.category !== "Solar System").map(image => {
      const plate = plates[image.id] ? preparePlate(plates[image.id]) : null;
      return {
        ...image, plate, direction: plate?.direction,
        thumbnail: thumbnailPath(image.src),
        detailSrc: plate ? `./astro_details/${image.id}.webp` : null,
        galleryUrl: galleryHref + "#" + image.id
      };
    });
    const featured = ["orion-running-man", "horsehead-flame", "pleiades", "andromeda", "whirlpool", "milky-way"];
    const rank = entry => featured.includes(entry.id) ? featured.indexOf(entry.id) : featured.length + entry.rank;
    entries.sort((a, b) => rank(a) - rank(b));

    try {
      renderer = createSkyRenderer(canvas, requestRender);
    } catch {
      atlasMessage = "Your browser could not render the sky map. Gallery links are available in the image index.";
    }
    if (renderer && !starData) atlasMessage = "The background star catalog could not load.";
    if (renderer && !window.astroSkyPlates) atlasMessage = "Photograph positions could not load. You can still explore the stars.";
    setMessage(atlasMessage);

    const mapped = entries.filter(entry => entry.plate).length;
    byId("atlas-count").textContent = `${mapped} aligned photographs`;
    renderIndex();
    addCredits(starData?.attribution);
    attachControls();
    if (renderer) {
      resize();
      new ResizeObserver(resize).observe(stage);
      followHash();
    }
  }

  try {
    initialize();
  } catch (error) {
    console.error(error);
    setMessage("Something went wrong loading the atlas. The gallery is available from the navigation above.");
  }
})();
