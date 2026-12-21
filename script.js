// ===== 1. 데이터와 성장 곡선 =====
// 출처: 전주현·손영모·강진택 (2017), 한국임학회지 106(2), Table 7 (지위지수 12)
const TABLE = [
  [20, 8.1], [25, 9.1], [30, 9.9], [35, 10.5], [40, 10.9], [45, 11.2], [50, 11.4],
  [55, 11.6], [60, 11.7], [65, 11.8], [70, 11.9], [75, 11.9], [80, 11.9],
];

// 표에 맞춘 Chapman-Richards 성장 곡선: 키 = a × (1 − e^(−k·나이))^m
const A = 12.0, K = 0.065, M = 1.24;
function pineHeight(age) {
  if (age <= 0) return 0;
  return A * Math.pow(1 - Math.exp(-K * age), M);
}

const PERSON = 1.7;   // 사람 키 (m)
const FLOOR = 2.8;    // 아파트 한 층 높이 (m)
const SVG_NS = "http://www.w3.org/2000/svg";

// ===== 2. 작은 도우미들 =====
function el(name, attrs = {}, text) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) {
    // CSS 변수(var(--...))는 SVG 속성에선 안 먹을 수 있어서 style로 넣는다
    if (typeof v === "string" && v.startsWith("var(")) node.style.setProperty(k, v);
    else node.setAttribute(k, v);
  }
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatHeight(h) {
  if (h < 1) return { num: Math.round(h * 100).toString(), unit: "cm" };
  return { num: h.toFixed(1), unit: "m" };
}

function yearsBetween(from, to) {
  return (to - from) / (365.2425 * 24 * 60 * 60 * 1000);
}

function ageLabel(from, to) {
  let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  if (to.getDate() < from.getDate()) months -= 1;
  const y = Math.floor(months / 12), m = months % 12;
  if (y === 0 && m === 0) return "심은 지 한 달이 안 됐어요";
  if (y === 0) return `심은 지 ${m}개월`;
  return m === 0 ? `심은 지 ${y}년` : `심은 지 ${y}년 ${m}개월`;
}

function toInputValue(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ===== 3. 사람과 소나무 그림 =====
const scene = document.getElementById("scene");
const GROUND = 310, TOP_M = 13, PX = 280 / TOP_M; // 1m = PX 픽셀

function drawScene() {
  scene.replaceChildren();
  scene.append(el("rect", { x: 0, y: 0, width: 300, height: GROUND, fill: "var(--sky)", rx: 14 }));

  // 3m마다 눈금
  for (let m = 3; m <= 12; m += 3) {
    const y = GROUND - m * PX;
    scene.append(el("line", { x1: 36, x2: 292, y1: y, y2: y, stroke: "var(--line)", "stroke-dasharray": "3 4" }));
    scene.append(el("text", { x: 10, y: y + 4, "font-size": 11, fill: "var(--ink-soft)" }, `${m}m`));
  }
  scene.append(el("rect", { x: 0, y: GROUND, width: 300, height: 30, fill: "var(--ground)", rx: 6 }));

  // 사람 (1.7m)
  const ph = PERSON * PX, px = 80;
  const person = el("g", { fill: "var(--person)" });
  person.append(el("circle", { cx: px, cy: GROUND - ph + 5, r: 5 }));
  person.append(el("rect", { x: px - 6, y: GROUND - ph + 11, width: 12, height: ph - 11, rx: 5 }));
  scene.append(person);

  // 소나무: 12m 크기로 그려 두고 scale로 줄였다 키운다
  const cx = 190, top = GROUND - A * PX;
  const tree = el("g", { id: "tree" });
  tree.style.transform = "scale(0.001)";
  tree.append(el("rect", { x: cx - 6, y: GROUND - 90, width: 12, height: 90, rx: 3, fill: "var(--bark)" }));
  const layers = [
    [top + 85, GROUND - 70, 66],
    [top + 40, GROUND - 120, 54],
    [top, GROUND - 175, 40],
  ];
  for (const [apex, base, half] of layers) {
    tree.append(el("path", {
      d: `M${cx} ${apex} L${cx + half} ${base} Q${cx} ${base + 10} ${cx - half} ${base} Z`,
      fill: "var(--pine)", stroke: "var(--pine-dark)", "stroke-width": 2, "stroke-linejoin": "round",
    }));
  }
  scene.append(tree);
  return tree;
}

// ===== 4. 성장 곡선 그래프 =====
const curve = document.getElementById("curve");
const tooltip = document.getElementById("tooltip");
const W = 640, H = 300, MG = { l: 48, r: 20, t: 20, b: 54 };
const X_MAX = 100, Y_MAX = 13;
const sx = (age) => MG.l + (age / X_MAX) * (W - MG.l - MG.r);
const sy = (h) => H - MG.b - (h / Y_MAX) * (H - MG.t - MG.b);
let meLayer;

function drawCurve() {
  curve.replaceChildren();

  // 20살 미만: 추정 구간
  curve.append(el("rect", { class: "estimate-band", x: sx(0), y: MG.t, width: sx(20) - sx(0), height: sy(0) - MG.t }));
  curve.append(el("text", { class: "estimate-label", x: sx(10), y: MG.t + 16, "text-anchor": "middle" }, "추정 구간"));

  const grid = el("g", { class: "grid" });
  const axis = el("g", { class: "axis" });
  for (let h = 0; h <= 12; h += 3) {
    grid.append(el("line", { x1: MG.l, x2: W - MG.r, y1: sy(h), y2: sy(h) }));
    axis.append(el("text", { x: MG.l - 8, y: sy(h) + 4, "text-anchor": "end" }, `${h}m`));
  }
  for (let a = 0; a <= X_MAX; a += 20) {
    axis.append(el("text", { x: sx(a), y: H - MG.b + 20, "text-anchor": "middle" }, `${a}`));
  }
  axis.append(el("text", { class: "axis-title", x: (MG.l + W - MG.r) / 2, y: H - 4, "text-anchor": "middle" }, "나이 (년)"));
  curve.append(grid, axis);

  // 곡선
  let d = "";
  for (let a = 0; a <= X_MAX; a += 0.5) d += `${a === 0 ? "M" : "L"}${sx(a).toFixed(1)} ${sy(pineHeight(a)).toFixed(1)}`;
  curve.append(el("path", { class: "curve-line", d }));

  // 논문 표의 실제 값
  for (const [a, h] of TABLE) curve.append(el("circle", { class: "data-dot", cx: sx(a), cy: sy(h), r: 4 }));

  // 마우스 올렸을 때 보이는 것들
  const hover = el("g", { visibility: "hidden" });
  const cross = el("line", { class: "crosshair", y1: MG.t, y2: sy(0) });
  const hdot = el("circle", { class: "hover-dot", r: 5 });
  hover.append(cross, hdot);

  meLayer = el("g");
  curve.append(meLayer, hover);

  // 마우스, 터치 모두 처리
  function showAt(clientX) {
    const rect = curve.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const age = Math.max(0, Math.min(X_MAX, ((x - MG.l) / (W - MG.l - MG.r)) * X_MAX));
    const h = pineHeight(age);
    const px = sx(age), py = sy(h);
    cross.setAttribute("x1", px); cross.setAttribute("x2", px);
    hdot.setAttribute("cx", px); hdot.setAttribute("cy", py);
    hover.setAttribute("visibility", "visible");
    const f = formatHeight(h);
    tooltip.textContent = `${Math.round(age)}살 · ${f.num}${f.unit}`;
    tooltip.style.left = `${(px / W) * rect.width}px`;
    tooltip.style.top = `${(py / H) * rect.height}px`;
    tooltip.hidden = false;
  }
  curve.addEventListener("pointermove", (e) => showAt(e.clientX));
  curve.addEventListener("pointerdown", (e) => showAt(e.clientX));
  curve.addEventListener("pointerleave", () => { hover.setAttribute("visibility", "hidden"); tooltip.hidden = true; });
}

function markMe(age) {
  meLayer.replaceChildren();
  const a = Math.min(age, X_MAX);
  const x = sx(a), y = sy(pineHeight(a));
  const right = x > W - 140;
  meLayer.append(el("circle", { class: "me-dot", cx: x, cy: y, r: 7 }));
  meLayer.append(el("text", { class: "me-label", x: right ? x - 12 : x + 12, y: y + 22, "text-anchor": right ? "end" : "start" }, "🌲 내 소나무"));
}

// ===== 5. 표 채우기 =====
document.getElementById("data-table").innerHTML =
  TABLE.map(([a, h]) => `<tr><td>${a}</td><td>${h.toFixed(1)}</td></tr>`).join("");

// ===== 6. 계산하고 보여 주기 =====
const form = document.getElementById("pine-form");
const input = document.getElementById("plant-date");
const result = document.getElementById("result");
input.max = toInputValue(new Date());

function sentenceFor(age) {
  if (age < 1) return "갓 심은 아기 소나무예요.";
  if (age < 10) return "한창 키를 키우는 어린 소나무예요.";
  if (age < 30) return "쑥쑥 크는 청년 소나무예요.";
  if (age < 60) return "제법 의젓한 숲의 어른이에요.";
  return "키는 거의 다 큰 숲의 어르신이에요.";
}

function show(dateStr) {
  const planted = new Date(dateStr + "T00:00:00");
  const now = new Date();
  const age = yearsBetween(planted, now);
  result.hidden = false;

  if (Number.isNaN(age) || age < 0) {
    document.getElementById("age-text").textContent = "아직 오지 않은 날이에요";
    document.getElementById("height-num").textContent = "0";
    document.getElementById("height-unit").textContent = "cm";
    document.getElementById("sentence").textContent = "그날이 오면 꼭 심어 주세요 🌱";
    document.getElementById("compare").replaceChildren();
    document.getElementById("note").textContent = "";
    drawScene();
    meLayer.replaceChildren();
    return;
  }

  const h = pineHeight(age);
  const f = formatHeight(h);
  document.getElementById("age-text").textContent = ageLabel(planted, now);
  document.getElementById("height-num").textContent = f.num;
  document.getElementById("height-unit").textContent = f.unit;
  document.getElementById("sentence").textContent = sentenceFor(age);

  const growNext = (pineHeight(age + 1) - h) * 100;
  const items = [
    h < PERSON
      ? `🧍 사람 키의 약 ${Math.round((h / PERSON) * 100)}%`
      : `🧍 사람 키의 약 ${(h / PERSON).toFixed(1)}배`,
    h < FLOOR ? "🏠 아직 아파트 1층 천장보다 낮아요" : `🏢 아파트 약 ${Math.floor(h / FLOOR)}층 높이`,
    growNext >= 1 ? `📈 앞으로 1년 동안 약 ${Math.round(growNext)}cm 더 자라요` : "📈 이제는 1년에 1cm도 잘 안 자라요",
  ];
  document.getElementById("compare").innerHTML = items.map((t) => `<li>${t}</li>`).join("");

  let note = "";
  if (age < 20) note = "20살 미만은 논문 표에 없는 구간이라 성장 곡선으로 추정한 값이에요.";
  else if (age > 80) note = "논문 표는 80살까지예요. 그 뒤로는 거의 자라지 않는다고 보고 계산했어요.";
  document.getElementById("note").textContent = note;

  const tree = drawScene();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    tree.style.transform = `scale(${Math.max(h / A, 0.002)})`;
  }));
  markMe(age);
}

// 주소창에 ?date=YYYY-MM-DD 를 남겨서 링크로 공유할 수 있게 한다
function showAndRemember(dateStr) {
  show(dateStr);
  const url = new URL(location.href);
  url.searchParams.set("date", dateStr);
  history.replaceState(null, "", url);
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (input.value) showAndRemember(input.value);
});

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - Number(chip.dataset.years));
    input.value = toInputValue(d);
    showAndRemember(input.value);
  });
});

drawCurve();

const shared = new URLSearchParams(location.search).get("date");
if (shared && /^\d{4}-\d{2}-\d{2}$/.test(shared)) {
  input.value = shared;
  show(shared);
}
