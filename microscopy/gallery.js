const collection = document.querySelector("#collection");
const filters = document.querySelector("#filters");
const search = document.querySelector("#search");
const picker = document.querySelector(".category-picker");
const galleryBase = new URL(".", document.currentScript.src);
let selectedCategory = "";
let sortOrder = "newest";
const viewer = document.querySelector("#viewer");
const statusLine = document.querySelector("#status");
const mediaBox = document.querySelector("#media");
let observations = [];

function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function mediaURL(path) {
  if (!path) return null;
  try {
    const url = new URL(path, galleryBase);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}

function renderMedia(item) {
  const url = mediaURL(item.src);
  if (!url) return;
  const figure = element("figure");
  const link = element("a", item.type === "link" ? "Watch video ↗" : "");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener";
  if (item.type === "photo") {
    const image = element("img");
    image.src = url;
    image.alt = item.alt || item.caption || document.querySelector("#specimen").textContent;
    link.append(image);
    figure.append(link);
  } else if (item.type === "video") {
    const video = element("video");
    video.controls = true;
    video.playsInline = true;
    video.preload = "none";
    if (mediaURL(item.poster)) video.poster = mediaURL(item.poster);
    video.src = url;
    link.textContent = "Open original video ↗";
    figure.append(video, link);
  } else if (item.type === "link") {
    figure.append(link);
  } else { return; }
  if (item.caption) figure.append(element("figcaption", item.caption));
  mediaBox.append(figure);
}

function openObservation(entry) {
  document.querySelector("#specimen").textContent = entry.title;
  const facts = document.querySelector("#facts");
  facts.replaceChildren();
  for (const [label, value] of [["Observed", entry.date], ["Specimen", entry.category],
    ["Sample source", entry.source], ["Objective", entry.objective],
    ["Magnification", entry.magnification], ["Illumination", entry.illumination]]) {
    if (value) facts.append(element("dt", label), element("dd", value));
  }
  document.querySelector("#notes").textContent = entry.notes || "";
  mediaBox.replaceChildren();
  entry.media.forEach(renderMedia);
  viewer.showModal();
  viewer.scrollTop = 0;
}

function render() {
  const query = search.value.trim().toLowerCase();
  const shown = observations.filter(entry => {
    const fields = [entry.title, entry.category, entry.source, entry.notes, entry.objective,
      entry.date, entry.illumination, entry.magnification, ...entry.media.map(item => item.caption)];
    return (!selectedCategory || selectedCategory === entry.category)
      && fields.some(field => String(field || "").toLowerCase().includes(query));
  });
  if (sortOrder === "oldest") shown.reverse();
  cardLayout.disconnect();
  collection.replaceChildren();
  document.querySelector("#galleryCount").textContent = shown.length + " of " + observations.length + " observations";
  statusLine.hidden = shown.length > 0;
  statusLine.textContent = observations.length ? "No observations match your filters." : "No observations yet.";
  for (const entry of shown) {
    const card = element("button");
    card.className = "gallery-card";
    const cover = entry.media.find(item => item.type === "photo" || item.poster);
    const coverURL = cover && mediaURL(cover.type === "photo" ? cover.src : cover.poster);
    if (coverURL) {
      const image = element("img");
      image.loading = "lazy";
      image.alt = "";
      image.src = coverURL;
      card.append(image);
    } else {
      const tile = element("span", "▶ Video");
      tile.className = "video-tile";
      card.append(tile);
    }
    const caption = element("span");
    caption.className = "card-overlay";
    const title = element("strong", entry.title);
    title.className = "card-title";
    const subtitle = element("small", [entry.category, entry.date, entry.objective].filter(Boolean).join(" · "));
    subtitle.className = "card-category";
    caption.append(title, subtitle);
    card.append(caption);
    card.addEventListener("click", () => openObservation(entry));
    collection.append(card);
    cardLayout.observe(card);
  }
}

const cardLayout = new ResizeObserver(entries => {
  const styles = getComputedStyle(collection);
  const gap = parseFloat(styles.rowGap);
  const step = parseFloat(styles.gridAutoRows) + gap;
  for (const {target, contentRect} of entries) {
    target.style.gridRowEnd = "span " + Math.max(1, Math.ceil((contentRect.height + gap) / step));
  }
});

function setCategories(kinds) {
  for (const kind of ["", ...kinds]) {
    const button = element("button", kind || "View All");
    button.type = "button";
    button.className = "filter-button";
    button.dataset.kind = kind;
    button.classList.toggle("active", kind === selectedCategory);
    button.setAttribute("aria-pressed", String(kind === selectedCategory));
    filters.append(button);
  }
}

function activateButton(group, active) {
  for (const button of group.querySelectorAll("button")) {
    button.classList.toggle("active", button === active);
    button.setAttribute("aria-pressed", String(button === active));
  }
}

filters.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  selectedCategory = button.dataset.kind;
  picker.querySelector("summary").textContent = "Categories · " + button.textContent;
  activateButton(filters, button);
  render();
});
const sortControls = document.querySelector(".sort-controls");
sortControls.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  sortOrder = button.dataset.sort;
  activateButton(sortControls, button);
  render();
});
search.addEventListener("input", render);
const mobile = matchMedia("(max-width: 800px)");
function syncPicker() { picker.open = !mobile.matches; }
mobile.addEventListener("change", syncPicker);
syncPicker();
viewer.addEventListener("close", () => mediaBox.replaceChildren());
async function load() {
  try {
    const response = await fetch(new URL("observations.json", galleryBase));
    if (!response.ok) throw new Error("Catalogue unavailable");
    observations = (await response.json()).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    const kinds = new Set(["Plant cells", "Microorganisms"]);
    for (const entry of observations) if (entry.category) kinds.add(entry.category);
    setCategories(kinds);
    render();
  } catch { statusLine.textContent = "The collection could not be loaded. Please reload the page."; }
}
load();
