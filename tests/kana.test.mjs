// node tests/kana.test.mjs — readings shown above names (ruby)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { reading } from "../js/kana.js";

const R = JSON.parse(readFileSync(new URL("../data/readings.json", import.meta.url), "utf8"));
assert.equal(reading("クール！ ザボアザギル！", R), "くーる！ ざぼあざぎる！");
assert.equal(reading("ワイルドバレット", R), "わいるどばれっと");
assert.equal(reading("ぽかぽかタケノコ納品", {}), ""); // kanji without a hand-written reading
assert.equal(reading("燃えたぎれ！ 火山の熱闘！！", R), "もえたぎれ！ かざんのねっとう！！");
assert.equal(reading("３頭寄れば獰猛蛙", R), "３とうよればどうもうがえる");
console.log("kana tests passed");
