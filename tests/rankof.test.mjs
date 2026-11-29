// node tests/rankof.test.mjs — material rank of a quest (集会所 tabs use a full-width Ｇ: "Ｇ★３")
import assert from "node:assert/strict";
import { rankOf } from "../js/unlock.js";

assert.equal(rankOf({ vendor: "集会所", tab: "Ｇ★３" }), "G級");
assert.equal(rankOf({ vendor: "集会所", tab: "★３" }), "下位");
assert.equal(rankOf({ vendor: "集会所", tab: "★４" }), "上位");
assert.equal(rankOf({ vendor: "村", tab: "★１０" }), "下位");
assert.equal(rankOf({ vendor: "集会所", tab: "ＤＬ２" }), null);
console.log("rankOf tests passed");
