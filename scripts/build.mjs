// Reads profile.json, writes every SVG in assets/ and README.md.
// Same input always gives the same output. Run: npm install && npm run build
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import opentype from "opentype.js";

const root = new URL("../", import.meta.url);
const require = createRequire(import.meta.url);
const read = (path, enc) => readFileSync(new URL(path, root), enc);
const write = (path, content) => writeFileSync(new URL(path, root), content);
const profile = JSON.parse(read("profile.json", "utf8"));

const ACCENT = "#3443e0", INK = "#0f1220", BODY = "#3b4252", MUTED = "#57606a", BORDER = "#e1e4ea";
const SYSTEM = `-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Headings are drawn as outlines: an SVG inside an image tag cannot load web fonts.
const loadFont = (weight) => {
  const b = readFileSync(require.resolve(`@fontsource/space-grotesk/files/space-grotesk-latin-${weight}-normal.woff`));
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const fonts = { 600: loadFont(600), 700: loadFont(700) };
const heading = (s, x, y, size, weight, fill, letterSpacing) =>
  `<path fill="${fill}" d="${fonts[weight].getPath(s, x, y, size, { letterSpacing }).toPathData(2)}"/>`;
const text = (s, x, y, size, fill, extra = "") =>
  `<text x="${x}" y="${y}" font-family="${SYSTEM}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
const svg = (w, h, label, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>\n`;

const headerAlt = `${profile.name}. ${profile.tagline} Now: ${profile.now}. ${profile.button.label}.`;
const tileAlt = (i) => `${i.title}: ${i.line}${i.action ? ` ${i.action}.` : ""}` +
  (i.bars ? ` Example: $1 became ${i.bars.map((b) => `$${b.value.toFixed(2)} (${b.label})`).join(" vs ")}.` : "");

// White panel like the tiles: invisible on GitHub's light theme, readable on its dark one.
function header(phone) {
  const s = phone
    ? { w: 343, h: 214, x: 18, name: 44, nameY: 58, tag: 18, tagY: 91, bx: 18, by: 110, nowY: 190 }
    : { w: 832, h: 172, x: 24, name: 60, nameY: 70, tag: 21, tagY: 108, bx: 692, by: 46, nowY: 150 };
  const inset = phone ? 0 : 6;
  return svg(s.w, s.h, headerAlt, [
    `<rect x="${inset}" width="${s.w - inset * 2}" height="${s.h}" rx="16" fill="#fff"/>`,
    heading(profile.name, s.x - 2, s.nameY, s.name, 700, INK, -0.035),
    text(profile.tagline, s.x, s.tagY, s.tag, BODY),
    `<rect x="${s.bx}" y="${s.by}" width="116" height="44" rx="22" fill="${ACCENT}"/>`,
    text(profile.button.label, s.bx + 58, s.by + 27.5, 15, "#fff", `font-weight="600" text-anchor="middle"`),
    `<circle cx="${s.x + 5}" cy="${s.nowY - 5}" r="4.5" fill="#22a565"/>`,
    text("Now", s.x + 18, s.nowY, 15, INK, `font-weight="700"`),
    text(profile.now, s.x + 57, s.nowY, 15, BODY),
  ].join(""));
}

function art(item, x, w, h) {
  if (item.bars) {
    const max = Math.max(...item.bars.map((b) => b.value));
    return item.bars.map((b, i) => {
      const height = +((b.value / max) * 78).toFixed(1), cx = x + w / 2 + (i ? 34 : -34), top = +(103 - height).toFixed(1);
      return `<rect x="${cx - 20}" y="${top}" width="40" height="${height}" rx="4" fill="${i ? ACCENT : "#a9b5d6"}"/>` +
        text("$" + b.value.toFixed(2), cx, +(top - 6).toFixed(1), 12, INK, `font-weight="600" text-anchor="middle"`) +
        text(b.label, cx, 118, 10.5, MUTED, `text-anchor="middle"`);
    }).join("");
  }
  if (item.art.endsWith(".svg")) {
    const size = h * (item.zoom ?? 1);
    return read(`assets/src/${item.art}`, "utf8").trim()
      .replace(/^<svg /, `<svg x="${x + (w - size) / 2}" y="${(h - size) / 2}" width="${size}" height="${size}" `);
  }
  const data = read(`assets/src/${item.art}`).toString("base64");
  return `<image x="${x}" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" href="data:image/jpeg;base64,${data}"/>`;
}

function tile(item, big) {
  const W = big ? 414 : 274, x = 6, w = W - 12, artH = big ? 222 : 126, capH = big ? 76 : 68, h = artH + capH;
  const [from, to = from] = [item.background ?? "#fff"].flat();
  const pad = x + (big ? 18 : 16);
  return svg(W, h + 10, tileAlt(item), [
    `<defs><clipPath id="card"><rect x="${x}" y="0.5" width="${w}" height="${h - 1}" rx="16"/></clipPath><linearGradient id="bg" x2="0" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>`,
    `<g clip-path="url(#card)"><rect x="${x}" width="${w}" height="${h}" fill="#fff"/>`,
    `<rect x="${x}" width="${w}" height="${artH}" fill="url(#bg)"/>${art(item, x, w, artH)}`,
    `<rect x="${x}" y="${artH}" width="${w}" height="${capH}" fill="#fff"/></g>`,
    heading(item.title, pad, artH + (big ? 33 : 29), big ? 19.5 : 16.5, 600, INK, -0.01),
    text(item.line, pad, artH + (big ? 56 : 50), big ? 15 : 14, MUTED),
    item.action ? text(`${item.action} →`, x + w - 18, artH + 44, 14, ACCENT, `font-weight="600" text-anchor="end"`) : "",
    `<rect x="${x + 0.5}" y="0.5" width="${w - 1}" height="${h - 1}" rx="16" fill="none" stroke="${BORDER}"/>`,
  ].join(""));
}

write("assets/header.svg", header(false));
write("assets/header-phone.svg", header(true));
for (const i of profile.featured) write(`assets/${i.id}.svg`, tile(i, true));
for (const i of profile.plugins) write(`assets/${i.id}.svg`, tile(i, false));

// Fixed pixel widths let the tiles wrap to one column on a phone.
const link = (w) => (i) => `<a href="${esc(i.link)}"><img src="assets/${i.id}.svg" width="${w}" alt="${esc(tileAlt(i))}"></a>`;

write("README.md", `<!-- Generated by scripts/build.mjs. Edit profile.json, then run: npm install && npm run build -->
<p align="center">
<a href="${esc(profile.button.link)}"><picture>
<source media="(max-width: 767px)" srcset="assets/header-phone.svg">
<img src="assets/header.svg" alt="${esc(headerAlt)}">
</picture></a>
</p>

<p align="center">
${[...profile.featured.map(link(414)), ...profile.plugins.map(link(274))].join("\n")}
</p>

<p align="center"><sub>${esc(profile.footer)}</sub></p>
`);
