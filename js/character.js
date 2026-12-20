// キャラ個別ページ：data/charaKobetsu<id>.json を読んで、型（charaKobetsu.html）に文章を流し込む。
// 文章の直し方は data/README.md を参照。

const DEFAULT_ID = "MSD";

// URLの ?id= でキャラを切り替える。指定がなければデフォルト。
function characterId() {
  const id = new URLSearchParams(location.search).get("id") || DEFAULT_ID;
  return /^[a-z0-9_-]+$/i.test(id) ? id : DEFAULT_ID;
}

// 要素を作る小さな道具。textは文字列として入れるので、HTMLとして解釈されない。
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// 文章を流し込む。改行（\n）は <br> に、{"黒塗り": n} は黒塗り表現になる。
// 配列なら順番に並べる。
function appendRichText(parent, value) {
  if (Array.isArray(value)) {
    value.forEach((part) => appendRichText(parent, part));
    return;
  }
  if (value && typeof value === "object") {
    parent.append(el("span", "kuronuri", "　".repeat(value["黒塗り"] || 0)));
    return;
  }
  String(value ?? "").split("\n").forEach((line, index) => {
    if (index > 0) parent.append(document.createElement("br"));
    parent.append(document.createTextNode(line));
  });
}

function richText(tag, className, value) {
  const node = el(tag, className);
  appendRichText(node, value);
  return node;
}

function setImage(img, image) {
  if (!img || !image) return;
  img.src = image.src;
  img.alt = image.alt || "";
}

// B面（資料）：管理ID・写真・黒塗り行・プロフィール表・Remarks
function renderDocument(data) {
  const doc = data["資料"];
  appendRichText(document.getElementById("doc-id"), doc["管理ID"]);
  document.getElementById("doc-updated").textContent = doc["最終更新"];
  setImage(document.getElementById("doc-photo"), data["画像"]["資料写真"]);

  const redacted = document.getElementById("doc-redacted-lines");
  doc["黒塗り行"].forEach((count, index) => {
    const line = el("div", "kuronuri", "　".repeat(count));
    if (index === 0) line.append(document.createElement("br"));
    redacted.append(line);
  });

  document.querySelectorAll("[data-profile]").forEach((slot) => {
    appendRichText(slot, doc["プロフィール表"][slot.dataset.profile]);
  });

  const remarks = document.getElementById("remarks-body");
  doc["Remarks"].forEach((paragraph) => {
    remarks.append(richText("p", "", paragraph));
  });
}

// A面冒頭：名前・紹介文・画像
function renderIntro(data) {
  setImage(document.getElementById("main-image"), data["画像"]["メイン"]);
  setImage(document.getElementById("standing-image"), data["画像"]["立ち絵"]);

  const name = document.getElementById("character-name");
  name.append(el("span", "", data["読み"]), document.createTextNode(data["名前"]));

  const intro = document.getElementById("intro-text");
  appendRichText(intro, data["紹介文"]);
  intro.append(document.createElement("br"));
}

// 立ち絵をタップすると立ち絵が前へ、紹介文をタップすると紹介文が前へ出る。
function setupLayerToggle() {
  const area = document.querySelector(".chara_intro_A .chara1");
  document.getElementById("standing-image")
    .addEventListener("click", () => area.classList.add("tatie-front"));
  document.getElementById("intro-text")
    .addEventListener("click", () => area.classList.remove("tatie-front"));
}

// Favorite：見出しはHTML側の固定。データの「補足」は小さい注釈になる。
function renderFavorite(data) {
  document.querySelectorAll("[data-favorite]").forEach((slot) => {
    const item = data["Favorite"][slot.dataset.favorite];
    appendRichText(slot, item["本文"]);
    if (item["補足"]) slot.append(richText("span", "", item["補足"]));
  });
}

// Question：質問文はHTML側の固定。データは回答を上から順に並べる。
function renderQuestion(data) {
  document.querySelectorAll("[data-question]").forEach((slot, index) => {
    appendRichText(slot, data["Question"][index]);
  });
}

// とあるオフの１日：「見出し」は省略可、「強調": true で work クラスが付く。
function renderSchedule(data) {
  const list = document.getElementById("schedule-list");
  data["スケジュール"].forEach((item) => {
    const li = el("li", item["強調"] ? "work" : "");
    const dd = el("dd");
    if (item["見出し"]) dd.append(el("h3", "", item["見出し"]));
    dd.append(richText("p", "", item["本文"]));
    li.append(el("dt", "", item["時刻"]), dd);
    list.append(li);
  });
}

// みんなからのコメント：見出しの直後に並べる（CSSの nth-child 配置を保つため）。
function renderComments(data) {
  const heading = document.getElementById("comments-heading");
  const comments = data["コメント"].map((item) => {
    const comment = el("div", "comment");
    const wrapper = el("div", "img_wrapper");
    const icon = el("img");
    setImage(icon, item["アイコン"]);
    wrapper.append(icon);

    const message = el("div", "message");
    message.append(richText("p", "", item["本文"]), richText("aside", "", item["返信"]));
    comment.append(wrapper, message);
    return comment;
  });
  heading.after(...comments);
}

async function main() {
  const response = await fetch(`data/charaKobetsu${characterId()}.json`);
  if (!response.ok) throw new Error(`data/charaKobetsu${characterId()}.json: ${response.status}`);
  const data = await response.json();

  // 配色テーマはキャラIDで切り替える。
  document.documentElement.className = data.theme || "";

  renderDocument(data);
  renderIntro(data);
  setupLayerToggle();
  renderFavorite(data);
  renderQuestion(data);
  renderSchedule(data);
  renderComments(data);

  document.getElementById("load-status").remove();
}

main().catch((error) => {
  console.error(error);
  const status = document.getElementById("load-status");
  status.textContent = "資料を取り出せませんでした。再読み込みしてください。";
  status.classList.add("load-status-error");
});
