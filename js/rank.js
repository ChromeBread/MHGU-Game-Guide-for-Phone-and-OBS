// Weapon ranking: expected damage per hit against a chosen monster's softest part.
// Community values: class multipliers to remove displayed-attack bloat,
// sharpness multipliers, affinity as +-25% on crits. Motion values are a typical
// average per weapon type so raw and element can be compared on one scale.
import { canMake } from "./unlock.js?v=1.0.13";
import { match } from "./kana.js?v=1.0.13";
import { isEn, t, nm } from "./i18n.js?v=1.0.13";

const CLASS = { 大剣: 4.8, 太刀: 3.3, 片手剣: 1.4, 双剣: 1.4, ハンマー: 5.2, 狩猟笛: 4.2, ランス: 2.3, ガンランス: 2.3,
  スラッシュアックス: 3.5, チャージアックス: 3.6, 操虫棍: 3.1, ライトボウガン: 1.3, ヘビィボウガン: 1.5, 弓: 1.2 };
// shortcut: one average motion value per type; upgrade to per-move values if users want exact numbers
const MV = { 大剣: 0.48, 太刀: 0.28, 片手剣: 0.2, 双剣: 0.12, ハンマー: 0.42, 狩猟笛: 0.33, ランス: 0.27, ガンランス: 0.25,
  スラッシュアックス: 0.3, チャージアックス: 0.25, 操虫棍: 0.2, ライトボウガン: 0.1, ヘビィボウガン: 0.12, 弓: 0.12 };
const SHARP_RAW = [0.5, 0.75, 1.0, 1.05, 1.2, 1.32, 1.39];
const SHARP_ELEM = [0.25, 0.5, 0.75, 1.0, 1.0625, 1.125, 1.2];
const SHARP_NAME = ["赤", "橙", "黄", "緑", "青", "白", "紫"];
const IMPACT = new Set(["ハンマー", "狩猟笛"]);
const GUN = new Set(["ライトボウガン", "ヘビィボウガン", "弓"]);
const ELEM_COL = { 火: 4, 水: 5, 雷: 6, 氷: 7, 龍: 8 }; // index in hitzone row [name, 切, 打, 弾, 火, 水, 雷, 氷, 龍, ...]

export function score(w, lv, mon, takumi) {
  const raw = lv.atk / CLASS[w.type];
  const bar = lv.sharp ? lv.sharp[Math.min(takumi, lv.sharp.length - 1)] : null;
  const color = bar ? bar.reduce((best, v, i) => (v > 0 ? i : best), 0) : 2;
  const aff = 1 + 0.25 * (lv.aff / 100);
  const hzCol = GUN.has(w.type) ? 3 : IMPACT.has(w.type) ? 2 : 1;
  const parts = mon?.hitzones[0]?.parts || [];
  const hzRow = parts.length ? parts.reduce((a, p) => (p[hzCol] > a[hzCol] ? p : a)) : null;
  const hz = hzRow ? hzRow[hzCol] / 100 : 1;
  const sRaw = GUN.has(w.type) ? 1 : SHARP_RAW[color];
  const physical = raw * sRaw * aff * MV[w.type] * hz;
  let element = 0, sElem = 1, ehz = 0, ePart = null;
  if (lv.elem && ELEM_COL[lv.elem[0]] && parts.length) {
    const er = parts.reduce((a, p) => (p[ELEM_COL[lv.elem[0]]] > a[ELEM_COL[lv.elem[0]]] ? p : a));
    ehz = er[ELEM_COL[lv.elem[0]]] / 100; ePart = er[0];
    sElem = GUN.has(w.type) ? 1 : SHARP_ELEM[color];
    element = lv.elem[1] * sElem * ehz;
  }
  // the factors, for the "内訳" (breakdown) shown under each row
  const parts1 = { raw, cls: CLASS[w.type], sRaw, aff, mv: MV[w.type], hz, hzPart: hzRow?.[0] ?? null, hzKind: ["", "切", "打", "弾"][hzCol], sElem, ehz, ePart };
  return { total: physical + element, physical, element, color, parts: parts1 };
}

// Highest level reachable per lineage block. A level is reachable when it can be
// made from scratch, or the level below is reachable and the upgrade materials are
// obtainable (for LV1, the weapon it is upgraded from must be reachable).
export function reachableLevels(weapons, have) {
  const byBlock = {};
  for (const w of weapons) for (const l of w.levels) (byBlock[w.id] ||= []).push(l);
  for (const lvs of Object.values(byBlock)) lvs.sort((a, b) => a.lv - b.lv);
  const out = {};
  for (let pass = 0; pass < 100; pass++) { // repeat until upgrade chains across blocks settle
    let changed = false;
    for (const [id, lvs] of Object.entries(byBlock)) {
      let max = 0;
      for (const l of lvs) {
        const prevOk = l.lv === 1 ? (l.from ? (out[l.from] || 0) > 0 : false) : max === l.lv - 1;
        if (canMake(l.make, have) || (prevOk && canMake(l.up, have))) max = l.lv; else break;
      }
      if ((out[id] || 0) !== max) { out[id] = max; changed = true; }
    }
    if (!changed) break;
  }
  return out;
}

// How a score was made, step by step (shown when a row is opened)
export function breakdown(w, lv, s, esc) {
  const f = (n, d = 2) => Number(n).toFixed(d), P = s.parts, en = isEn(), el = lv.elem ? t(lv.elem[0]) : "";
  const part = (x) => esc(nm(x));
  if (en) return `<div class="muted rkwhy">
    <div>Raw <b>${f(s.physical, 1)}</b> = attack ${lv.atk} ÷ class multiplier ${P.cls} (=${f(P.raw, 1)}) × sharpness ${GUN.has(w.type) ? "(none for bowguns and bows)" : `${t(SHARP_NAME[s.color])} ${P.sRaw}`} × affinity ${lv.aff || 0}% (${f(P.aff, 3)}) × average motion value ${P.mv} × hitzone ${t(P.hzKind)} ${Math.round(P.hz * 100)}${P.hzPart ? ` (${part(P.hzPart)})` : " (no monster: 100)"}</div>
    ${lv.elem ? `<div>Element <b>${f(s.element, 1)}</b> = ${esc(el)} ${lv.elem[1]} × sharpness ${P.sElem} × element hitzone ${Math.round(P.ehz * 100)}${P.ePart ? ` (${part(P.ePart)})` : " (pick a monster)"}</div>` : ""}
    <div>Total <b>${f(s.total, 1)}</b> (raw + element: a rough damage of one hit, not the game's exact damage)</div></div>`;
  return `<div class="muted rkwhy">
    <div>物理 <b>${f(s.physical, 1)}</b> = 攻撃${lv.atk} ÷ 武器倍率${P.cls}（=${f(P.raw, 1)}）× 斬れ味${GUN.has(w.type) ? "（ボウガン・弓はなし）" : `${SHARP_NAME[s.color]} ${P.sRaw}`} × 会心${lv.aff || 0}%（${f(P.aff, 3)}）× 平均モーション値${P.mv} × 肉質${P.hzKind}${Math.round(P.hz * 100)}${P.hzPart ? `（${esc(P.hzPart)}）` : "（相手なし: 100）"}</div>
    ${lv.elem ? `<div>属性 <b>${f(s.element, 1)}</b> = ${esc(lv.elem[0])}${lv.elem[1]} × 斬れ味補正${P.sElem} × 属性肉質${Math.round(P.ehz * 100)}${P.ePart ? `（${esc(P.ePart)}）` : "（相手を選ぶと計算）"}</div>` : ""}
    <div>合計 <b>${f(s.total, 1)}</b>（物理＋属性。1回攻撃したときのダメージのめやすで、ゲームのダメージそのものではありません）</div></div>`;
}

export function render({ view, D, have, state, save, esc, rareTag }) {
  const p = state.prefs;
  p.rankType ||= "太刀"; p.rankTakumi ??= 0; p.rankOnlyMake ??= false;
  const types = [...new Set(D.weapons.map((w) => w.type))];
  if (!types.includes(p.rankType)) p.rankType = "太刀"; // GU before 1.0.2 could save the English label here
  const mons = D.monsters.filter((m) => m.hitzones.length);
  const hasMats = D.weapons.some((w) => w.levels.some((l) => l.make || l.up));
  view.innerHTML = `
    <div class="card">
      <div class="row">
        <select id="type">${types.map((t) => `<option value="${esc(t)}" ${t === p.rankType ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
        <select id="mon"><option value="">相手を選ばない（物理だけ）</option>${mons.map((m) => `<option value="${m.id}" ${m.id === p.rankMon ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select>
      </div>
      <div class="row">
        <label>匠 <select id="tk">${[0, 1, 2].map((n) => `<option value="${n}" ${n === p.rankTakumi ? "selected" : ""}>${n ? "+" + n : "なし"}</option>`).join("")}</select></label>
        <label class="check"><input type="checkbox" id="mk" ${p.rankOnlyMake && hasMats ? "checked" : ""} ${hasMats ? "" : "disabled"}>進行チェックで作れる武器だけ${hasMats ? "" : "（素材データ準備中）"}</label>
      </div>
      <input type="search" id="q" placeholder="武器名で絞り込み（ひらがな可）">
    </div>
    <div id="out"></div>
    <p class="muted">右の数字を押すと内訳が出ます。武器のページには「この武器で狩りやすいモンスター」の順位もあります。</p>
    <p class="muted">順位の目安: 物理（表示攻撃力÷武器倍率×斬れ味×会心率×平均モーション値×いちばん柔らかい部位の肉質）＋属性（属性値×斬れ味補正×属性肉質）。倍率はコミュニティ調べの値で、ボウガンと弓は弾・矢の種類を考えていません。状態異常（毒・麻痺・睡眠・爆破）はダメージに入れていません。</p>`;
  const $ = (s) => view.querySelector(s);
  let lastRows = [];
  const draw = () => {
    p.rankType = $("#type").value; p.rankMon = $("#mon").value; p.rankTakumi = +$("#tk").value; p.rankOnlyMake = $("#mk").checked;
    save();
    const mon = D.monById[p.rankMon];
    const q = $("#q").value;
    const rows = [];
    const reach = reachableLevels(D.weapons, have);
    for (const w of D.weapons) {
      // GU: the English name matches too
      if (w.type !== p.rankType || !(match(q, w.name, D.readings) || (isEn() && nm(w.name).toLowerCase().includes(q.trim().toLowerCase())))) continue;
      const lvs = p.rankOnlyMake ? w.levels.filter((l) => l.lv <= (reach[w.id] || 0)) : w.levels;
      if (!lvs.length) continue;
      const lv = lvs[lvs.length - 1];
      rows.push({ w, lv, s: score(w, lv, mon, p.rankTakumi) });
    }
    rows.sort((a, b) => b.s.total - a.s.total);
    lastRows = rows;
    const top = rows[0]?.s.total || 1;
    $("#out").innerHTML = rows.length ? `<ol class="list">${rows.slice(0, 50).map((r, i) => `<li><div class="item">
      <b style="width:2em">${i + 1}</b>
      <span class="grow"><a href="#find/weapon/${r.w.id}/${encodeURIComponent(r.w.name)}">${esc(r.w.name)}</a> <span class="muted">LV${r.lv.lv}</span> ${rareTag(r.lv.rare)}
        <span class="ruby">攻撃${r.lv.atk}${r.lv.aff ? ` 会心${r.lv.aff > 0 ? "+" : ""}${r.lv.aff}%` : ""}${r.lv.elem ? ` <span class="el-${r.lv.elem[0]}">${r.lv.elem[0]}${r.lv.elem[1]}</span>` : ""}${r.lv.sharp ? ` 斬れ味${SHARP_NAME[r.s.color]}` : ""} ${"◯".repeat(r.lv.slots)}</span>
        <span class="bar"><i style="width:${(100 * r.s.total) / top}%"></i></span></span>
      <button class="mini rkopen" data-rk="${i}" aria-expanded="false" title="数字の内訳">${r.s.total.toFixed(1)} ▾</button></div><div class="rkdet" hidden></div></li>`).join("")}</ol>` : `<p class="muted">条件に合う武器がありません。</p>`;
  };
  for (const s of ["#type", "#mon", "#tk", "#mk"]) $(s).onchange = draw;
  // right-hand number: open its breakdown
  $("#out").onclick = (e) => {
    const b = e.target.closest("[data-rk]");
    if (!b) return;
    const det = b.closest("li").querySelector(".rkdet"), r = lastRows[+b.dataset.rk];
    det.hidden = !det.hidden; b.setAttribute("aria-expanded", String(!det.hidden));
    if (!det.hidden && r) det.innerHTML = breakdown(r.w, r.lv, r.s, esc);
  };
  $("#q").oninput = draw;
  draw();
}

// The other way round: large monsters ranked by this weapon level's score against them (softest part).
export function monsterRanking(w, lv, monsters, takumi = 0) {
  return monsters.filter((m) => m.hitzones.length).map((m) => ({ m, s: score(w, lv, m, takumi) })).sort((a, b) => b.s.total - a.s.total);
}
