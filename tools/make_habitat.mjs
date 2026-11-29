// Fill missing monster habitats in data/monnotes.json from the saved monster pages
// (tools/cache/breaks/m*.html: "出現場所 氷海（1,2[初],3[初],5[休],6,7,9）、雪山（…）").
// [初] = start area, [休] = rest (sleep) area, [食] = eat area; that source has no separate "moves through" list,
// so every listed area counts as a move area. Maps already in a monster's habitat are left as they are
// (only their eat areas are added).
// Run: node tools/make_habitat.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const notesUrl = new URL("../data/monnotes.json", import.meta.url);
const notes = JSON.parse(readFileSync(notesUrl, "utf8"));
const names = new Set(JSON.parse(readFileSync(new URL("../data/monsters.json", import.meta.url), "utf8")).map((m) => m.name));
const maps = new Set(JSON.parse(readFileSync(new URL("../data/maps.json", import.meta.url), "utf8")).map((m) => m.name));
const dir = new URL("cache/breaks/", import.meta.url);
const flat = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const added = [], unknownMaps = new Set();
for (const f of readdirSync(dir).filter((x) => /^m\d+\.html$/.test(x))) {
  const h = readFileSync(new URL(f, dir), "utf8");
  const name = (h.match(/<title>(.+?)の弱点/) || [])[1]?.replace(/[(（][^)）]*[)）]/g, "").trim();
  if (!name || !names.has(name)) continue;
  const where = (flat(h).match(/出現場所 (.*?) 弱点/) || [])[1];
  if (!where) continue;
  const hab = {};
  // maps in full-width brackets; marks after an area in [] or () : 1(初/休), 4[初,休]
  for (const m of where.matchAll(/([^、（]+)(?:（(.*?)）)?/g)) {
    const map = m[1].trim();
    if (!maps.has(map)) { unknownMaps.add(map); continue; }
    const h1 = { start: [], move: [], rest: [], eat: [] };
    for (const [, d, a = ""] of (m[2] || "").matchAll(/(\d+)(?:[[(]([^\])]*)[\])]+)?/g)) {
      const no = +d;
      if (!h1.move.includes(no)) h1.move.push(no);
      if (/初/.test(a) && !h1.start.includes(no)) h1.start.push(no);
      if (/休/.test(a) && !h1.rest.includes(no)) h1.rest.push(no);
      if (/食/.test(a) && !h1.eat.includes(no)) h1.eat.push(no);
    }
    if (!h1.move.length) continue; // listed without areas (arenas)
    if (!h1.eat.length) delete h1.eat;
    hab[map] = h1;
  }
  const cur = ((notes.mons[name] ||= {}).habitat ||= {});
  let n = 0;
  for (const [map, h1] of Object.entries(hab)) {
    if (!cur[map]) { cur[map] = h1; n++; } else if (h1.eat && !cur[map].eat) { cur[map].eat = h1.eat; n++; }
  }
  if (!Object.keys(cur).length) delete notes.mons[name].habitat;
  if (n) added.push(name);
}
writeFileSync(notesUrl, JSON.stringify(notes, null, 1));
console.log(`added ${added.length}: ${added.join(" ")}`);
if (unknownMaps.size) console.log(`maps not in maps.json: ${[...unknownMaps].join(" ")}`);
