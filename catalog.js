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
function stopCatalogPreview(switching = false) {
  spectrum.stop(switching);
  if (playing) playing.setAttribute("aria-label",t("preview"));
  stopPreview();
  player = null;
  if (!switching) restoreWallpaper();
  if (visibleVolume) visibleVolume.hidden = true;
  visibleVolume = null;
}
function makePreview(url,artwork,label = "▶") {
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
    stopCatalogPreview(true);
    preview.dataset.label = label;
    feedback.textContent = "";
    playing = preview;
    const audio = new Audio();
    spectrum.prepare(audio,volumeControl);
    audio.src = url;
    player = audio;
    audio.volume = previewVolume / 100;
    slider.value = previewVolume;
    value.textContent = previewVolume + "%";
    visibleVolume = volumeControl;
    volumeControl.hidden = false;
    preview.textContent = "■ " + t("stop");
    preview.setAttribute("aria-label",t("stop"));
    audio.onplaying = () => {
      audio.onplaying = null;
      if (player !== audio) return;
      if (!artwork) return restoreWallpaper();
      const image = new Image();
      image.alt = "";
      image.onload = () => {
        if (player !== audio) return;
        previewBackground = image;
        showWallpaper(image);
        wallpaperCredit.hidden = true;
      };
      image.onerror = () => { if (player === audio) restoreWallpaper(); };
      image.src = artwork;
    };
    audio.onended = () => { if (player === audio) stopCatalogPreview(); };
    function playbackFailed() {
      if (player === audio && playing === preview) {
        stopCatalogPreview();
        feedback.textContent = t("audioError");
      }
    }
    try {
      await audio.play();
    } catch {
      if (player !== audio) return;
      if (!audio.crossOrigin) return playbackFailed();
      audio.removeAttribute("crossorigin");
      spectrum.offer(audio,volumeControl);
      audio.src = url;
      try { await audio.play(); } catch { return playbackFailed(); }
    }
    audio.onerror = playbackFailed;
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
  const previewControls = map.preview ? makePreview(map.preview,map.cover) : null;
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
    const preview = makePreview(song.preview,art.querySelector("img")?.src,"▶ " + t("preview"));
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

// Four trained 4-star cards per character, grouped by character ID.
const wallpapers = [
  [279,"res001_no010","rose"],[535,"res001_no020","lagoon"],[961,"res001_no035","orchid"],[1375,"res001_no050","amber"],
  [244,"res002_no011","rose"],[577,"res002_no022","lagoon"],[962,"res002_no038","orchid"],[1334,"res002_no052","amber"],
  [259,"res003_no011","rose"],[536,"res003_no024","lagoon"],[963,"res003_no037","orchid"],[1291,"res003_no050","amber"],
  [246,"res004_no009","rose"],[578,"res004_no024","lagoon"],[910,"res004_no036","orchid"],[1307,"res004_no052","amber"],
  [291,"res005_no011","rose"],[590,"res005_no021","lagoon"],[933,"res005_no037","orchid"],[1351,"res005_no051","amber"],
  [350,"res006_no015","orchid"],[631,"res006_no024","lagoon"],[938,"res006_no036","orchid"],[1300,"res006_no051","amber"],
  [243,"res007_no010","rose"],[630,"res007_no024","lagoon"],[1007,"res007_no038","orchid"],[1400,"res007_no052","amber"],
  [274,"res008_no010","rose"],[632,"res008_no025","lagoon"],[1029,"res008_no038","orchid"],[1406,"res008_no054","amber"],
  [292,"res009_no011","rose"],[670,"res009_no026","lagoon"],[1017,"res009_no038","orchid"],[1346,"res009_no053","amber"],
  [250,"res010_no009","lagoon"],[596,"res010_no022","lagoon"],[975,"res010_no037","orchid"],[1368,"res010_no051","amber"],
  [254,"res011_no009","rose"],[671,"res011_no026","lagoon"],[850,"res011_no034","orchid"],[1387,"res011_no055","amber"],
  [165,"res012_no007","rose"],[660,"res012_no025","lagoon"],[1065,"res012_no041","orchid"],[1415,"res012_no055","amber"],
  [232,"res013_no011","rose"],[606,"res013_no022","lagoon"],[956,"res013_no037","orchid"],[1397,"res013_no055","amber"],
  [261,"res014_no011","rose"],[607,"res014_no023","lagoon"],[987,"res014_no038","orchid"],[1339,"res014_no053","amber"],
  [269,"res015_no010","rose"],[450,"res015_no015","amber"],[1005,"res015_no038","orchid"],[1364,"res015_no051","amber"],
  [270,"res016_no011","rose"],[601,"res016_no022","lagoon"],[1050,"res016_no040","amber"],[1412,"res016_no055","amber"],
  [237,"res017_no010","rose"],[612,"res017_no025","lagoon"],[949,"res017_no037","orchid"],[1357,"res017_no052","amber"],
  [239,"res018_no010","rose"],[542,"res018_no021","lagoon"],[904,"res018_no035","orchid"],[1362,"res018_no053","amber"],
  [217,"res019_no009","rose"],[613,"res019_no024","lagoon"],[1012,"res019_no039","orchid"],[1345,"res019_no051","amber"],
  [285,"res020_no012","rose"],[564,"res020_no022","lagoon"],[944,"res020_no035","orchid"],[1329,"res020_no051","amber"],
  [145,"res021_no011","rose"],[509,"res021_no028","lagoon"],[979,"res021_no048","orchid"],[1358,"res021_no062","amber"],
  [245,"res022_no009","rose"],[661,"res022_no026","lagoon"],[1030,"res022_no040","orchid"],[1392,"res022_no053","amber"],
  [256,"res023_no009","rose"],[618,"res023_no025","lagoon"],[1000,"res023_no040","orchid"],[1347,"res023_no053","amber"],
  [238,"res024_no011","rose"],[638,"res024_no026","lagoon"],[1052,"res024_no042","orchid"],[1404,"res024_no055","amber"],
  [251,"res025_no011","rose"],[702,"res025_no026","lagoon"],[950,"res025_no038","rose"],[1424,"res025_no055","amber"],
  [280,"res026_no011","rose"],[650,"res026_no027","lagoon"],[984,"res026_no041","orchid"],[1401,"res026_no057","amber"],
];
let previewBackground;
const wallpaper = document.querySelector(".wallpaper");
let background = wallpaper.querySelector("img");
let displayed = background;
function showWallpaper(image) {
  if (displayed === image) return;
  const old = displayed;
  displayed = image;
  image.classList.add("fading");
  wallpaper.append(image);
  image.getBoundingClientRect();
  old.classList.add("fading");
  image.classList.remove("fading");
  setTimeout(() => { if (old !== displayed) old.remove(); },700);
}
function restoreWallpaper() {
  previewBackground = null;
  wallpaperCredit.hidden = false;
  showWallpaper(background);
}
const wallpaperCredit = document.querySelector("#wallpaper-credit");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const savedHistory = read("wallpaper-history", [read("last-wallpaper",null)]);
const recentWallpapers = Array.isArray(savedHistory) ? savedHistory.slice(-20) : [];
let wallpaperPending = false;
function changeWallpaper() {
  if (wallpaperPending) return;
  wallpaperPending = true;
  const choices = wallpapers.filter(([id]) => !recentWallpapers.includes(id));
  tryWallpaper(choices, 3);
}
function tryWallpaper(choices, attemptsLeft) {
  const index = Math.floor(Math.random() * choices.length);
  const [id,bundle,palette] = choices.splice(index,1)[0];
  const image = new Image();
  image.referrerPolicy = "no-referrer";
  image.onload = () => {
    image.alt = "";
    background = image;
    if (!previewBackground) showWallpaper(image);
    document.documentElement.dataset.palette = palette;
    wallpaperCredit.href = "https://sekai.best/card/" + id;
    recentWallpapers.push(id);
    if (recentWallpapers.length > 20) recentWallpapers.shift();
    store("wallpaper-history",recentWallpapers);
    wallpaperPending = false;
  };
  image.onerror = () => {
    if (attemptsLeft > 1) tryWallpaper(choices, attemptsLeft - 1);
    else wallpaperPending = false;
  };
  image.src = "https://storage.sekai.best/sekai-jp-assets/character/member/" + bundle + "/card_after_training.webp";
}
document.querySelector("#shuffle-wallpaper").addEventListener("click",changeWallpaper);
changeWallpaper();
setInterval(() => { if (!player && !document.hidden && !reducedMotion.matches) changeWallpaper(); },45000);
