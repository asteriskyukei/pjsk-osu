"use strict";
const filters = new URLSearchParams(location.search);
const status = filters.get("status") ?? "ranked";
const mode = filters.get("mode") || "";
const query = filters.get("q") || "";
const sorts = ["popular","plays","favorites","recent","updated","stars","title"];
const sort = sorts.includes(filters.get("sort")) ? filters.get("sort") : "popular";
const favoriteView = filters.get("favorites") === "1";
const form = document.querySelector(".filters");
for (const [field,value] of Object.entries({status,mode,sort,q:query})) form.elements[field].value = value;
if (favoriteView) {
  const field = document.createElement("input");
  Object.assign(field,{type:"hidden", name:"favorites", value:"1"});
  form.append(field);
}
const outlet = document.querySelector("#maps");
const info = document.querySelector("#status");
const pagination = document.querySelector("#pages");
const liveCatalog = "https://raw.githubusercontent.com/asteriskyukei/pjsk-osu/catalog-data/catalog.json";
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
  ["osu","오스","◎"], ["taiko","태고","🥁"], ["fruits","캐치","🍒"], ["mania","매니아","▥"]
];
const modeBadge = (mode, label, icon, count) => {
  const badge = element("span");
  badge.className = "mode-badge";
  badge.dataset.mode = mode;
  badge.setAttribute("role","img");
  const description = count == null ? label : label + " 난이도 " + count + "개";
  badge.setAttribute("aria-label",description);
  badge.title = description;
  const mark = element("span",icon);
  mark.setAttribute("aria-hidden","true");
  badge.append(mark);
  if (count != null) {
    const text = element("span",count + "개");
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
  title:(a,b) => displayTitle(a.map).localeCompare(displayTitle(b.map),"ko",{numeric:true,sensitivity:"base"}),
};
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
  content.append(element("strong",map.title_unicode || map.title),element("span",
    [map.artist_unicode || map.artist,map.creator,map.status].filter(Boolean).join(" · ")),element("small",map.source));
  const actions = element("div");
  actions.className = "actions";
  actions.append(link("osu! 페이지",cover.href),link("다운로드",cover.href + "/download"));
  if (map.preview) {
    const preview = element("button","▶");
    preview.type = "button";
    preview.setAttribute("aria-label","미리듣기");
    preview.onclick = async () => {
      if (playing === preview) { stopPreview(); return; }
      stopPreview();
      preview.dataset.label = "▶";
      playing = preview;
      const audio = new Audio(map.preview);
      player = audio;
      preview.textContent = "■ 중지";
      audio.onended = () => { if (player === audio) stopPreview(); };
      try { await audio.play(); } catch { if (player === audio) stopPreview(); }
    };
    actions.prepend(preview);
  }
  const favorite = element("button",favoriteIds.has(map.id) ? "♥" : "♡");
  favorite.type = "button";
  favorite.setAttribute("aria-label","즐겨찾기 전환");
  favorite.onclick = () => {
    if (favoriteIds.has(map.id)) favoriteIds.delete(map.id);
    else favoriteIds.add(map.id);
    favorite.textContent = favoriteIds.has(map.id) ? "♥" : "♡";
    store("pages-favorites",[...favoriteIds]);
    if (favoriteView) article.remove();
  };
  actions.append(favorite);
  content.append(actions);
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
    } catch {
      if (shownRevision !== null) return;
      fallback = true;
      const response = await fetch("./catalog.json");
      if (!response.ok) throw new Error();
      data = await response.json();
    }
    const {updated,maps} = data;
    if (!Array.isArray(maps) || !updated) throw new Error();
    if (shownRevision === updated && !fallback) return;
    shownRevision = fallback ? null : updated;
    document.querySelector("#updated").textContent = (fallback ? "배포본 데이터 · " : "공개 데이터 갱신 · ") + new Date(updated).toLocaleString("ko-KR");
    outlet.replaceChildren();
    pagination.replaceChildren();
    const eligible = diff => (status === "all" || diff.status === status) && (!mode || diff.mode === mode);
    const term = query.normalize("NFKC").toLowerCase();
    const matches = maps.filter(map => (!favoriteView || favoriteIds.has(map.id))
      && (status === "all" && !mode || map.difficulties.some(eligible))
      && [map.title,map.title_unicode,map.artist,map.artist_unicode,map.creator,...map.songs]
        .some(value => value && value.normalize("NFKC").toLowerCase().includes(term)))
      .map(map => {
        const difficulties = map.difficulties.filter(eligible);
        return {map,difficulties,maxStars:difficulties.reduce((max,diff) => Math.max(max,number(diff.stars)),0)};
      });
    matches.sort((a,b) => orderBy[sort](a,b) || a.map.id - b.map.id);
    const count = Math.max(1,Math.ceil(matches.length / 30));
    const page = Math.min(count,Math.max(1,Number.parseInt(filters.get("page"),10) || 1));
    info.textContent = matches.length ? matches.length + "개 비트맵 세트" : "조건에 맞는 비트맵이 없습니다.";
    for (const {map,difficulties} of matches.slice((page - 1) * 30,page * 30)) outlet.append(card(map,difficulties));
    if (matches.length) {
      const targets = Array.from({length:count},(_,index) => [index + 1,String(index + 1)]);
      if (page > 1) targets.unshift([page - 1,"← 이전"]);
      if (page < count) targets.push([page + 1,"다음 →"]);
      for (const [target,label] of targets) {
        const href = new URLSearchParams(filters);
        href.set("page",target);
        const pageLink = link(label,"?" + href);
        if (label === String(target)) {
          pageLink.setAttribute("aria-label",label + " 페이지");
          if (target === page) pageLink.setAttribute("aria-current","page");
        }
        pagination.append(pageLink);
      }
    }
  } catch {
    if (shownRevision === null) info.textContent = "공개 데이터를 불러오지 못했습니다.";
  } finally { refreshInProgress = false; }
}
display();
setInterval(() => { if (!document.hidden) display(); },60000);
document.addEventListener("visibilitychange",() => { if (!document.hidden) display(); });
