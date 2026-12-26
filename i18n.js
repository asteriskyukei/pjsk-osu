"use strict";
const uiStrings = {
  spectrum:["Spectrum · Share tab audio","스펙트럼 · 탭 오디오 공유","スペクトラム · タブ音声を共有","频谱 · 共享标签页音频"],
  shareHint:["Select this tab with audio","현재 탭 선택 후 오디오 공유","このタブと音声を選択","请选择此标签页并共享音频"],
  endShare:["Stop sharing","공유 중지","共有を停止","停止共享"],
  maps:["Beatmaps","비트맵","ビートマップ","谱面"],
  unmapped:["Unmapped songs","미매핑 수록곡","未マッピングの楽曲","未匹配歌曲"],
  favorites:["Favorites","즐겨찾기","お気に入り","收藏"],
  fan:["Unofficial fan archive","비공식 팬 아카이브","非公式ファンアーカイブ","非官方粉丝档案"],
  mainNav:["Main navigation","주 메뉴","メインメニュー","主菜单"],
  language:["Language","언어","言語","语言"],
  wallpaper:["Artwork · Sekai Viewer","배경 출처 · Sekai Viewer","イラスト · Sekai Viewer","背景来源 · Sekai Viewer"],
  shuffle:["Change background","배경 바꾸기","背景を変更","更换背景"],
  theme:["Toggle theme","테마 전환","テーマを切り替え","切换主题"],
  mapDescription:["osu! beatmaps with Project SEKAI as their source","osu! 출처가 프로젝트 세카이인 비트맵","出典がプロジェクトセカイの osu! ビートマップ","来源标为世界计划的 osu! 谱面"],
  unmappedDescription:["Project SEKAI songs without a linked beatmap in this archive","현재 아카이브에서 연결된 비트맵이 없는 프로젝트 세카이 수록곡","このアーカイブにビートマップが紐付けられていないプロセカ収録曲","本档案中尚未关联谱面的世界计划歌曲"],
  jackets:["· Jackets","· 재킷 출처","· ジャケット出典","· 封面来源"],
  group:["Group","그룹","ユニット","组合"],
  allGroups:["All groups","전체 그룹","すべてのユニット","全部组合"],
  vs:["Virtual Singer","버추얼 싱어","バーチャル・シンガー","虚拟歌手"],
  leo:["Leo/need","레오니드","Leo/need","Leo/need"],
  mmj:["MORE MORE JUMP!","모어모어점프","MORE MORE JUMP！","MORE MORE JUMP！"],
  vbs:["Vivid BAD SQUAD","비비드배드스쿼드","Vivid BAD SQUAD","Vivid BAD SQUAD"],
  wxs:["Wonderlands×Showtime","원더랜즈 쇼타임","ワンダーランズ×ショウタイム","Wonderlands×Showtime"],
  n25:["Nightcord at 25:00","25시 나이트코드에서","25時、ナイトコードで。","25时，在夜间电台。"],
  search:["Search","검색","検索","搜索"],
  mapQuery:["Title, artist, mapper","곡명, 아티스트, 매퍼","曲名、アーティスト、マッパー","曲名、艺人、谱师"],
  songQuery:["Title, artist, composer","곡명, 아티스트, 작곡가","曲名、アーティスト、作曲者","曲名、艺人、作曲者"],
  ranked:["Ranked","Ranked","ランク済み","已入榜"],
  approved:["Approved","Approved","承認済み","已批准"],
  qualified:["Qualified","Qualified","資格取得","资格通过"],
  loved:["Loved","Loved","Loved","社区喜爱"],
  pending:["Pending","Pending","保留中","待定"],
  wip:["WIP","WIP","制作中","制作中"],
  graveyard:["Graveyard","Graveyard","グレイブヤード","墓地"],
  status:["Status","상태","ステータス","状态"],
  all:["All","전체","すべて","全部"],
  mode:["Mode","모드","モード","模式"],
  osu:["Standard","오스","スタンダード","标准"],
  taiko:["Taiko","태고","太鼓","太鼓"],
  fruits:["Catch","캐치","キャッチ","接水果"],
  mania:["Mania","매니아","マニア","键盘"],
  sort:["Sort","정렬","並び替え","排序"],
  popular:["Popularity","인기순","人気順","人气"],
  popularHelp:["Popularity = plays + 10 × osu! favorites","인기순 = 플레이 횟수 + osu! 즐겨찾기 수 × 10","人気順 = プレイ回数 + osu! お気に入り数 × 10","人气 = 游玩次数 + osu! 收藏数 × 10"],
  plays:["Plays","플레이 횟수","プレイ回数","游玩次数"],
  recent:["Newest","최신 등록순","新着順","最新发布"],
  updated:["Recently updated","최근 수정순","更新順","最近更新"],
  stars:["Highest difficulty","높은 난이도순","難易度順","难度从高到低"],
  title:["Title","곡명순","曲名順","曲名"],
  loading:["Loading beatmaps…","비트맵을 불러오는 중…","読み込み中…","正在加载谱面…"],
  pagination:["Pages","페이지","ページ","分页"],
  fanProject:["Unofficial fan project","비공식 팬 프로젝트","非公式ファンプロジェクト","非官方粉丝项目"],
  preview:["Preview","미리듣기","試聴","试听"],
  previewVolume:["Preview volume","미리듣기 볼륨","試聴音量","试听音量"],
  volume:["Volume","볼륨","音量","音量"],
  stop:["Stop","중지","停止","停止"],
  audioError:["Could not play audio. Please try again.","음원을 재생하지 못했습니다. 다시 시도해 주세요.","再生できませんでした。もう一度お試しください。","无法播放音频，请重试。"],
  mapper:["Mapper","매퍼","マッパー","谱师"],
  osuFavorites:["osu! favorites","osu! 즐겨찾기","osu! お気に入り","osu! 收藏"],
  rankPotential:["Rank potential","랭크 가능성","ランク入り候補","有望入榜"],
  rankHelp:["Pending. Ranked status is not confirmed.","Pending 상태입니다. 랭크 여부는 아직 확정되지 않았습니다.","Pending 状態です。Ranked は未確定です。","待定状态，尚未确认是否入榜。"],
  osuPage:["osu! page","osu! 페이지","osu! ページ","osu! 页面"],
  download:["Download","다운로드","ダウンロード","下载"],
  favoriteToggle:["Toggle favorite","즐겨찾기 전환","お気に入りを切り替え","切换收藏"],
  snapshot:["Published snapshot","배포본 데이터","公開済みデータ","已发布快照"],
  dataUpdated:["Catalog updated","공개 데이터 갱신","データ更新","数据更新"],
  loadError:["Could not load the catalog.","공개 데이터를 불러오지 못했습니다.","データを読み込めませんでした。","无法加载档案。"],
  noSongs:["No unmapped songs match your filters.","조건에 맞는 미매핑 수록곡이 없습니다.","条件に一致する未マッピングの楽曲がありません。","没有符合条件的未匹配歌曲。"],
  noMaps:["No beatmaps match your filters.","조건에 맞는 비트맵이 없습니다.","条件に一致するビートマップがありません。","没有符合条件的谱面。"],
  songCount:["{n} songs","{n}곡","{n}曲","{n} 首歌曲"],
  mapCount:["{n} beatmap sets","{n}개 비트맵 세트","{n} ビートマップセット","{n} 个谱面集"],
  diffCount:["{n} difficulties","{n}개","{n}譜面","{n} 张谱面"],
  previous:["← Previous","← 이전","← 前へ","← 上一页"],
  next:["Next →","다음 →","次へ →","下一页 →"],
  page:["Page {n}","{n} 페이지","{n}ページ","第 {n} 页"],
};
const languages = ["en","ko","ja","zh-Hans"];
const storedLanguage = read("pages-language","en");
const uiLocale = languages.includes(storedLanguage) ? storedLanguage : "en";
const languageIndex = languages.indexOf(uiLocale);
const t = (key,n) => (uiStrings[key]?.[languageIndex] || key).replace("{n}",n ?? "");
document.documentElement.lang = uiLocale;
for (const node of document.querySelectorAll("[data-text]")) node.textContent = t(node.dataset.text);
for (const [attribute,name] of [["aria-label","label"],["placeholder","placeholder"],["title","title"]]) {
  for (const node of document.querySelectorAll("[data-" + name + "]")) node.setAttribute(attribute,t(node.dataset[name]));
}
for (const button of document.querySelectorAll(".language-menu button")) {
  button.setAttribute("aria-pressed",String(button.dataset.language === uiLocale));
  button.addEventListener("click",() => {
    if (button.dataset.language === uiLocale) return;
    store("pages-language",button.dataset.language);
    location.reload();
  });
}
