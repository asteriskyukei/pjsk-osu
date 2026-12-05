"use strict";
const root = document.documentElement;
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function store(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
root.dataset.theme = read("theme", matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
document.querySelector("#theme")?.addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
  store("theme", root.dataset.theme);
});

let playing;
let player;
function stopPreview() {
  if (playing) playing.textContent = playing.dataset.label;
  playing = null;
  if (player) player.pause();
}
document.querySelectorAll("[data-preview]").forEach(button => {
  button.addEventListener("click", async () => {
    if (playing === button) { stopPreview(); return; }
    stopPreview();
    button.dataset.label = button.textContent;
    playing = button;
    const audio = new Audio(button.dataset.preview);
    player = audio;
    button.textContent = "■ 중지";
    audio.addEventListener("ended", () => { if (player === audio) stopPreview(); });
    try { await audio.play(); }
    catch {
      if (player === audio) { stopPreview(); button.textContent = "재생 실패"; }
    }
  });
});

document.querySelectorAll("details[data-map]").forEach(details => {
  details.addEventListener("toggle", async () => {
    if (!details.open || details.dataset.loaded) return;
    const output = details.querySelector(".difficulty");
    output.textContent = "불러오는 중…";
    try {
      const response = await fetch("/api/maps/" + details.dataset.map + "/difficulties");
      if (!response.ok) throw new Error();
      const records = await response.json();
      output.replaceChildren();
      for (const d of records) {
        const line = document.createElement("div");
        const link = document.createElement("a");
        link.href = "https://osu.ppy.sh/beatmaps/" + d.id;
        link.textContent = [d.version, d.mode, d.stars + "★", d.keys ? d.keys + "K" : ""].filter(Boolean).join(" · ");
        line.append(link);
        output.append(line);
      }
      if (!records.length) output.textContent = "난이도 정보가 없습니다.";
      details.dataset.loaded = "1";
    } catch { output.textContent = "불러오지 못했습니다. 다시 펼쳐 시도하세요."; }
  });
});

function collection(id, key) {
  const section = document.querySelector(id);
  if (!section) return;
  const list = section.querySelector(".tools");
  list.replaceChildren();
  for (const item of read(key, [])) {
    if (!/^\/(maps(?:[/?]|$)|favorites(?:\?|$))/.test(item.url)) continue;
    const link = document.createElement("a");
    link.href = item.url;
    link.textContent = item.label;
    list.append(link);
  }
  section.hidden = !list.children.length;
}
function remember(key, url, label) {
  store(key, [{url,label}, ...read(key, []).filter(item => item.url !== url)].slice(0, 10));
}
const detail = document.querySelector("[data-recent]");
if (detail) remember("recent", "/maps/" + detail.dataset.recent, detail.dataset.title);
collection("#recent", "recent");
collection("#saved", "saved");
document.querySelector("#save-search")?.addEventListener("click", () => {
  const params = new URLSearchParams(location.search);
  params.delete("page");
  for (const [key,value] of [...params]) if (!value) params.delete(key);
  const url = location.pathname + (params.size ? "?" + params : "");
  const label = params.get("q") || ["mode","status","kind","unit","region","sort"].map(key => params.get(key)).filter(Boolean).join(" · ") || "전체 비트맵";
  remember("saved", url, label);
  collection("#saved", "saved");
});
document.querySelector("#share")?.addEventListener("click", async event => {
  try { await navigator.clipboard.writeText(location.href); event.target.textContent = "복사됨"; }
  catch { window.prompt("검색 링크", location.href); }
});

const progress = document.querySelector("#progress");
const phases = {queued:"대기",running:"수집 중",paused:"일시 정지",done:"완료",cancelled:"취소"};
const jobLabels = {catalog:"수록곡 갱신",full:"전체 수집",new:"증분 수집",status:"상태 갱신",retry:"실패 재시도",song:"특정 곡 재검색"};
const terminal = document.querySelector("#terminal-lines");
let terminalKey = "";
function renderTerminal(job, events = []) {
  if (!terminal) return;
  const badge = document.querySelector("#terminal-state");
  badge.textContent = job ? phases[job.status] || job.status : "유휴";
  badge.dataset.state = job?.status || "idle";
  const label = job ? "#" + job.id + " " + (jobLabels[job.kind] || job.kind) : "등록된 수집 작업 없음";
  document.querySelector("#terminal-command").textContent = [label,job?.current].filter(Boolean).join(" · ");
  const key = [job?.id, ...events.map(event => event.id)].join(",");
  if (key === terminalKey) return;
  const body = terminal.parentElement;
  const follow = terminalKey === "" || body.scrollHeight - body.scrollTop - body.clientHeight < 32;
  terminalKey = key;
  const records = events.map(event => {
    const line = document.createElement("li");
    const time = document.createElement("time");
    const date = new Date(event.created.replace(" ","T") + "Z");
    const message = document.createElement("span");
    time.dateTime = date.toISOString();
    time.textContent = date.toLocaleTimeString("ko-KR", {hour12:false});
    message.textContent = event.message;
    line.dataset.level = event.level;
    line.append(time, message);
    return line;
  });
  terminal.replaceChildren(...records);
  if (follow) body.scrollTop = body.scrollHeight;
}

async function updateProgress() {
  try {
    const response = await fetch("/api/progress", {cache:"no-store"});
    if (!response.ok) throw new Error();
    const {job, stats, events} = await response.json();
    renderTerminal(job,events);
    if (!job) { progress.textContent = "등록된 작업 없음 · 누적 " + stats.maps + "개"; return; }
    const state = phases[job.status] || job.status;
    const time = job.eta > 0 ? " · 약 " + Math.ceil(job.eta / 60) + "분 남음" : "";
    progress.textContent = state + " · " + job.position + "/" + job.total + " · " + job.percent + "% "
      + (job.current ? "· " + job.current + " " : "") + "· API " + job.calls + "회 · 신규 세트 " + job.added
      + "개 · 누적 난이도 " + stats.maps + "개 · 실패 " + job.failures + "건" + time;
    document.querySelector("#progress-bar").value = job.percent;
    document.querySelector("#recent-error").textContent = job.last_error || "";
  } catch {
    progress.textContent = "진행 상태를 불러오지 못했습니다.";
    if (terminal) document.querySelector("#terminal-state").textContent = "연결 끊김";
  }
}
if (progress) { updateProgress(); setInterval(updateProgress, 2500); }
