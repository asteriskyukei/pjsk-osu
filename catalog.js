"use strict";
let filters = new URLSearchParams(location.search);
let status = filters.get("status") ?? "ranked";
let mode = filters.get("mode") || "";
let query = filters.get("q") || "";
const sorts = ["popular","plays","favorites","recent","updated","stars","title"];
let sort = sorts.includes(filters.get("sort")) ? filters.get("sort") : "popular";
const songView = filters.get("view") === "unmapped";
const favoriteView = !songView && filters.get("favorites") === "1";
const activeNav = document.querySelector(songView ? "#nav-unmapped" : favoriteView ? "#nav-favorites" : "#nav-maps");
activeNav.classList.add("selected");
activeNav.setAttribute("aria-current","page");
const form = document.querySelector(".filters");
const groupOptions = [...document.querySelectorAll(".group-picker button[data-group]")];
const groupLabels = Object.fromEntries(groupOptions.map(button => [button.dataset.group,button.textContent.trim()]));
const requestedGroup = filters.get("group") || "";
let group = Object.hasOwn(groupLabels,requestedGroup) ? requestedGroup : "";
for (const [field,value] of Object.entries({status,mode,sort,group,q:query})) form.elements[field].value = value;
if (songView || favoriteView) {
  const field = document.createElement("input");
  Object.assign(field,{type:"hidden",name:songView ? "view" : "favorites",value:songView ? "unmapped" : "1"});
  form.append(field);
}
const outlet = document.querySelector("#maps");
const info = document.querySelector("#status");
if (songView) {
  document.querySelector("#page-title").textContent = t("unmapped");
  document.querySelector("#page-description").textContent = t("unmappedDescription");
  form.elements.q.placeholder = t("songQuery");
  for (const field of ["status","mode","sort"]) {
    form.elements[field].disabled = true;
    form.elements[field].closest("label").hidden = true;
  }
  outlet.className = "song-grid";
  document.querySelector("#jacket-credit").hidden = false;
}
const pagination = document.querySelector("#pages");
const liveCatalog = "https://raw.githubusercontent.com/asteriskyukei/pjsk-osu/refs/heads/catalog-data/catalog.json";
let shownRevision = null;
let refreshInProgress = false;
const favoriteIds = new Set(read("pages-favorites",[]));
const element = (tag,text) => {
  const output = document.createElement(tag);
  if (text != null) output.textContent = text;
  return output;
};
function link(text, href) {
  const item = element("a",text);
  item.href = href;
  return item;
}
const modeInfo = [
  ["osu",t("osu"),"◎"], ["taiko",t("taiko"),"🥁"], ["fruits",t("fruits"),"🍒"], ["mania",t("mania"),"▥"]
];
const modeBadge = (mode, label, icon, count) => {
  const badge = element("span");
  badge.className = "mode-badge";
  badge.dataset.mode = mode;
  badge.setAttribute("role","img");
  const description = count == null ? label : label + " · " + t("diffCount",count);
  badge.setAttribute("aria-label",description);
  badge.title = description;
  const mark = element("span",icon);
  mark.setAttribute("aria-hidden","true");
  badge.append(mark);
  if (count != null) {
    const text = element("span",t("diffCount",count));
    text.setAttribute("aria-hidden","true");
    badge.append(text);
  }
  return badge;
};
const number = value => Number(value) || 0;
const timestamp = value => Date.parse(value) || 0;
const displayTitle = map => map.title_unicode || map.title || "";
const orderBy = {
  popular:(a,b) => (number(b.map.plays) + 10 * number(b.map.favorites)) - (number(a.map.plays) + 10 * number(a.map.favorites)),
  plays:(a,b) => number(b.map.plays) - number(a.map.plays),
  favorites:(a,b) => number(b.map.favorites) - number(a.map.favorites),
  recent:(a,b) => timestamp(b.map.submitted) - timestamp(a.map.submitted),
  updated:(a,b) => timestamp(b.map.updated) - timestamp(a.map.updated),
  stars:(a,b) => b.maxStars - a.maxStars,
  title:(a,b) => displayTitle(a.map).localeCompare(displayTitle(b.map),uiLocale,{numeric:true,sensitivity:"base"}),
};
const countFormat = new Intl.NumberFormat(uiLocale);
let previewVolume = Math.min(100,Math.max(0,Number(read("preview-volume",65)) || 0));
let visibleVolume = null;
function stopCatalogPreview() {
  if (playing) playing.setAttribute("aria-label",t("preview"));
  stopPreview();
  if (visibleVolume) visibleVolume.hidden = true;
  visibleVolume = null;
}
function makePreview(url,label = "▶") {
  const feedback = element("small");
  feedback.className = "preview-feedback";
  feedback.setAttribute("role","status");
  const preview = element("button",label);
  preview.type = "button";
  preview.setAttribute("aria-label",t("preview"));
  const volumeControl = element("label");
  volumeControl.className = "preview-volume";
  volumeControl.hidden = true;
  const slider = element("input");
  Object.assign(slider,{type:"range",min:0,max:100,step:1,value:previewVolume});
  slider.setAttribute("aria-label",t("previewVolume"));
  const value = element("output",previewVolume + "%");
  slider.addEventListener("input",() => {
    previewVolume = Number(slider.value);
    value.textContent = previewVolume + "%";
    if (playing === preview && player) player.volume = previewVolume / 100;
    store("preview-volume",previewVolume);
  });
  volumeControl.append(element("span",t("volume")),slider,value);
  preview.onclick = async () => {
    if (playing === preview) { stopCatalogPreview(); return; }
    stopCatalogPreview();
    preview.dataset.label = label;
    feedback.textContent = "";
    playing = preview;
    const audio = new Audio(url);
    player = audio;
    audio.volume = previewVolume / 100;
    slider.value = previewVolume;
    value.textContent = previewVolume + "%";
    visibleVolume = volumeControl;
    volumeControl.hidden = false;
    preview.textContent = "■ " + t("stop");
    preview.setAttribute("aria-label",t("stop"));
    audio.onended = () => { if (player === audio) stopCatalogPreview(); };
    try { await audio.play(); } catch {
      if (player === audio && playing === preview) {
        stopCatalogPreview();
        feedback.textContent = t("audioError");
      }
    }
  };
  return {button:preview,volume:volumeControl,feedback};
}
function metaBadge(type,label,value) {
  const badge = element("span");
  badge.className = "map-meta-badge";
  badge.dataset.type = type;
  badge.append(element("span",label),element("strong",value));
  return badge;
}

function appendGroups(container, groups) {
  if (!groups?.length) return;
  const badges = element("div");
  badges.className = "group-badges";
  for (const group of groups) {
    const href = new URLSearchParams(filters);
    href.set("group",group);
    href.delete("page");
    const badge = link(groupLabels[group] || group,"?" + href);
    badge.addEventListener("click",event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      form.elements.group.value = group;
      updateFilters("pushState");
    });
    badge.className = "group-badge";
    badge.dataset.group = group;
    badges.append(badge);
  }
  container.append(badges);
}

function card(map, difficulties) {
  const article = element("article");
  article.className = "map-card";
  const cover = link(null,"https://osu.ppy.sh/beatmapsets/" + map.id);
  cover.className = "map-cover";
  if (map.cover) {
    const image = element("img");
    Object.assign(image,{src:map.cover,alt:"",loading:"lazy"});
    cover.append(image);
  }
  const content = element("div");
  content.className = "card-copy";
  content.append(element("strong",map.title_unicode || map.title));
  if (map.artist_unicode || map.artist) content.append(element("span",map.artist_unicode || map.artist));
  const metadata = element("div");
  metadata.className = "map-metadata";
  if (map.creator) metadata.append(metaBadge("mapper",t("mapper"),map.creator));
  if (map.status) {
    const badge = metaBadge("status",t("status"),t(map.status));
    badge.dataset.status = map.status;
    metadata.append(badge);
  }
  if (map.plays != null) {
    metadata.append(metaBadge("plays",t("plays"),"▶ " + countFormat.format(map.plays)));
  }
  if (map.favorites != null) {
    metadata.append(metaBadge("favorites",t("osuFavorites"),"♥ " + countFormat.format(map.favorites)));
  }
  if (map.status === "pending") {
    const pending = element("span",t("rankPotential"));
    pending.className = "chip pending-chip";
    pending.title = t("rankHelp");
    metadata.append(pending);
  }
  content.append(metadata);
  appendGroups(content,map.groups);
  content.append(element("small",map.source));
  const actions = element("div");
  actions.className = "actions";
  const osuPage = link(t("osuPage"),cover.href);
  osuPage.target = "_blank";
  osuPage.rel = "noopener noreferrer";
  actions.append(osuPage,link(t("download"),cover.href + "/download"));
  const previewControls = map.preview ? makePreview(map.preview) : null;
  if (previewControls) actions.prepend(previewControls.button);
  const favorite = element("button",favoriteIds.has(map.id) ? "♥" : "♡");
  favorite.type = "button";
  favorite.setAttribute("aria-label",t("favoriteToggle"));
  favorite.onclick = () => {
    if (favoriteIds.has(map.id)) favoriteIds.delete(map.id);
    else favoriteIds.add(map.id);
    favorite.textContent = favoriteIds.has(map.id) ? "♥" : "♡";
    store("pages-favorites",[...favoriteIds]);
    if (favoriteView) renderResults(loadedCatalog);
  };
  actions.append(favorite);
  content.append(actions);
  if (previewControls) content.append(previewControls.volume,previewControls.feedback);
  if (difficulties.length) {
    const detail = element("details");
    const summary = element("summary");
    const counts = element("span");
    counts.className = "mode-counts";
    for (const [mode,label,icon] of modeInfo) {
      const count = difficulties.filter(diff => diff.mode === mode).length;
      if (count) counts.append(modeBadge(mode,label,icon,count));
    }
    summary.append(counts);
    detail.append(summary);
    for (const diff of difficulties) {
      const line = element("div");
      line.className = "difficulty-row";
      const difficulty = link(diff.version,"https://osu.ppy.sh/beatmaps/" + diff.id);
      difficulty.className = "difficulty-link";
      const mode = modeInfo.find(([key]) => key === diff.mode);
      if (mode) difficulty.append(modeBadge(...mode));
      const stars = element("span",diff.stars == null ? "—" : diff.stars + "★");
      stars.className = "difficulty-stars";
      difficulty.append(stars);
      line.append(difficulty);
      detail.append(line);
    }
    content.append(detail);
  }
  article.append(cover,content);
  return article;
}
function songCard(song) {
  const card = element("article");
  card.className = "song-card";
  const art = element("div");
  art.className = "art";
  const fallback = element("span","♫");
  fallback.className = "song-jacket-placeholder";
  fallback.setAttribute("aria-hidden","true");
  art.append(fallback);
  if (song.jacket) {
    const image = element("img");
    Object.assign(image,{alt:"",loading:"lazy",decoding:"async",referrerPolicy:"no-referrer"});
    image.addEventListener("error",() => image.remove(),{once:true});
    image.src = song.jacket.replace("/sekai-tw-assets/","/sekai-tc-assets/");
    art.append(image);
  }
  const copy = element("div");
  copy.className = "card-copy";
  copy.append(element("strong",song.title));
  const artist = song.artist || song.composer;
  if (artist) copy.append(element("span",artist));
  appendGroups(copy,song.groups);
  if (song.unit && !song.groups?.length) copy.append(element("small",song.unit));
  if (song.regions) copy.append(element("small",song.regions));
  if (song.preview) {
    const preview = makePreview(song.preview,"▶ " + t("preview"));
    const actions = element("div");
    actions.className = "actions";
    actions.append(preview.button);
    copy.append(actions,preview.volume,preview.feedback);
  }
  card.append(art,copy);
  return card;
}
let loadedCatalog;
let searchTimeout;
function syncGroupButtons() {
  for (const option of groupOptions) option.setAttribute("aria-pressed",String(option.dataset.group === group));
}
function updateFilters(historyMode) {
  clearTimeout(searchTimeout);
  const next = new URLSearchParams(new FormData(form));
  for (const [key,value] of [...next]) if (!value) next.delete(key);
  if (next.toString() === filters.toString()) return;
  history[historyMode](null,"","?" + next);
  restoreFilters();
}
function restoreFilters() {
  clearTimeout(searchTimeout);
  filters = new URLSearchParams(location.search);
  status = filters.get("status") ?? "ranked";
  mode = filters.get("mode") || "";
  query = filters.get("q") || "";
  sort = sorts.includes(filters.get("sort")) ? filters.get("sort") : "popular";
  group = Object.hasOwn(groupLabels,filters.get("group")) ? filters.get("group") : "";
  for (const [field,value] of Object.entries({status,mode,sort,group,q:query})) form.elements[field].value = value;
  syncGroupButtons();
  if (loadedCatalog) {
    stopCatalogPreview();
    renderResults(loadedCatalog);
  }
}
for (const option of groupOptions) {
  option.addEventListener("click",() => {
    form.elements.group.value = option.dataset.group;
    updateFilters("pushState");
  });
}
syncGroupButtons();
form.addEventListener("submit",event => {
  event.preventDefault();
  updateFilters("pushState");
});
form.addEventListener("change",event => {
  if (event.target.matches("select")) updateFilters("pushState");
});
function scheduleSearch() {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => updateFilters("replaceState"),220);
}
form.elements.q.addEventListener("input",event => {
  if (!event.isComposing) scheduleSearch();
});
form.elements.q.addEventListener("compositionstart",() => clearTimeout(searchTimeout));
form.elements.q.addEventListener("compositionend",scheduleSearch);
window.addEventListener("popstate",restoreFilters);

async function display() {
  if (refreshInProgress || playing) return;
  refreshInProgress = true;
  try {
    let data;
    let fallback = false;
    try {
      const response = await fetch(liveCatalog,{cache:"no-store",signal:AbortSignal.timeout(8000)});
      if (!response.ok) throw new Error();
      data = await response.json();
      if (data.schema !== 3 || (songView && !Array.isArray(data.unmapped))) throw new Error();
    } catch {
      if (shownRevision !== null) return;
      fallback = true;
      const response = await fetch("./catalog.json");
      if (!response.ok) throw new Error();
      data = await response.json();
    }
    const {updated,maps,unmapped} = data;
    if (!Array.isArray(maps) || !updated || (songView && !Array.isArray(unmapped))) throw new Error();
    if (shownRevision === updated && !fallback) return;
    shownRevision = fallback ? null : updated;
    document.querySelector("#updated").textContent = t(fallback ? "snapshot" : "dataUpdated") + " · " + new Date(updated).toLocaleString(uiLocale);
    loadedCatalog = {maps,unmapped};
    renderResults(loadedCatalog);
  } catch {
    if (shownRevision === null) info.textContent = t("loadError");
  } finally { refreshInProgress = false; }
}
function renderResults({maps,unmapped}) {
  outlet.replaceChildren();
  pagination.replaceChildren();
  const eligible = diff => (status === "all" || diff.status === status) && (!mode || diff.mode === mode);
  const term = query.normalize("NFKC").toLowerCase();
  const inGroup = item => !group || item.groups?.includes(group);
  const matches = songView
    ? unmapped.filter(song => inGroup(song) && [song.title,song.artist,song.composer,...song.aliases]
      .some(value => value && value.normalize("NFKC").toLowerCase().includes(term)))
    : maps.filter(map => inGroup(map) && (!favoriteView || favoriteIds.has(map.id))
    && (status === "all" && !mode || map.difficulties.some(eligible))
    && [map.title,map.title_unicode,map.artist,map.artist_unicode,map.creator,...map.songs]
      .some(value => value && value.normalize("NFKC").toLowerCase().includes(term)))
    .map(map => {
      const difficulties = map.difficulties.filter(eligible);
      return {map,difficulties,maxStars:difficulties.reduce((max,diff) => Math.max(max,number(diff.stars)),0)};
    });
  if (!songView) matches.sort((a,b) => orderBy[sort](a,b) || a.map.id - b.map.id);
  const count = Math.max(1,Math.ceil(matches.length / 30));
  const page = Math.min(count,Math.max(1,Number.parseInt(filters.get("page"),10) || 1));
  info.textContent = songView
    ? (matches.length ? t("songCount",countFormat.format(matches.length)) : t("noSongs"))
    : (matches.length ? t("mapCount",countFormat.format(matches.length)) : t("noMaps"));
  for (const item of matches.slice((page - 1) * 30,page * 30)) {
    outlet.append(songView ? songCard(item) : card(item.map,item.difficulties));
  }
  if (matches.length) {
    const targets = Array.from({length:count},(_,index) => [index + 1,String(index + 1)]);
    if (page > 1) targets.unshift([page - 1,t("previous")]);
    if (page < count) targets.push([page + 1,t("next")]);
    for (const [target,label] of targets) {
      const href = new URLSearchParams(filters);
      href.set("page",target);
      const pageLink = link(label,"?" + href);
      if (label === String(target)) {
        pageLink.setAttribute("aria-label",t("page",label));
        if (target === page) pageLink.setAttribute("aria-current","page");
      }
      pageLink.addEventListener("click",event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        history.pushState(null,"",pageLink.href);
        restoreFilters();
        info.scrollIntoView({block:"nearest"});
      });
      pagination.append(pageLink);
    }
  }
}

display();
setInterval(() => { if (!document.hidden) display(); },60000);
document.addEventListener("visibilitychange",() => { if (!document.hidden) display(); });

const wallpapers = [
  [165,"res012_no007","rose"],[250,"res010_no009","lagoon"],
  [350,"res006_no015","orchid"],[450,"res015_no015","amber"],
  [650,"res026_no027","lagoon"],[850,"res011_no034","orchid"],
  [950,"res025_no038","rose"],[1050,"res016_no040","amber"],
];
const background = document.querySelector(".wallpaper img");
const wallpaperCredit = document.querySelector("#wallpaper-credit");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let wallpaperId = read("last-wallpaper",null);
let wallpaperPending = false;
function changeWallpaper() {
  if (wallpaperPending) return;
  wallpaperPending = true;
  const choices = wallpapers.filter(([id]) => id !== wallpaperId);
  const [id,bundle,palette] = choices[Math.floor(Math.random() * choices.length)];
  const image = new Image();
  image.referrerPolicy = "no-referrer";
  image.onload = () => {
    background.src = image.src;
    document.documentElement.dataset.palette = palette;
    wallpaperCredit.href = "https://sekai.best/card/" + id;
    wallpaperId = id;
    store("last-wallpaper",id);
    wallpaperPending = false;
  };
  image.onerror = () => { wallpaperPending = false; };
  image.src = "https://storage.sekai.best/sekai-jp-assets/character/member/" + bundle + "/card_after_training.webp";
}
document.querySelector("#shuffle-wallpaper").addEventListener("click",changeWallpaper);
changeWallpaper();
setInterval(() => { if (!document.hidden && !reducedMotion.matches) changeWallpaper(); },45000);
