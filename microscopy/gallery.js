const collection = document.querySelector("#collection");
const category = document.querySelector("#category");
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
    const url = new URL(path, location.href);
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
  const shown = observations.filter(entry => !category.value || entry.category === category.value);
  collection.replaceChildren();
  statusLine.textContent = shown.length ? shown.length + (shown.length === 1 ? " observation" : " observations") : "No observations yet.";
  for (const entry of shown) {
    const card = element("button");
    card.className = "card";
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
    caption.className = "caption";
    caption.append(element("strong", entry.title), element("small", [entry.date, entry.objective].filter(Boolean).join(" · ")));
    card.append(caption);
    card.addEventListener("click", () => openObservation(entry));
    collection.append(card);
  }
}

category.addEventListener("change", render);
viewer.addEventListener("close", () => mediaBox.replaceChildren());
async function load() {
  try {
    const response = await fetch("./observations.json");
    if (!response.ok) throw new Error("Catalogue unavailable");
    observations = (await response.json()).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    const kinds = [...new Set(observations.map(entry => entry.category).filter(Boolean))].sort();
    for (const kind of kinds) category.add(new Option(kind, kind));
    document.querySelector("#filterControl").hidden = kinds.length < 2;
    render();
  } catch { statusLine.textContent = "The collection could not be loaded. Please reload the page."; }
}
load();
