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
const alt = (i) => `${i.title}: ${i.line}`;

// White panel like the cards: invisible on GitHub's light theme, readable on its dark one.
function header(phone) {
  const s = phone
    ? { w: 308, h: 150, x: 12, name: 38, nameY: 42, tag: 16, tagY: 68, bx: 12, by: 82 }
    : { w: 832, h: 88, x: 18, name: 44, nameY: 46, tag: 17, tagY: 74, bx: 706, by: 12 };
  const now = `<tspan fill="#22a565">●</tspan> <tspan font-weight="700" fill="${INK}">Now</tspan> ${esc(profile.now)}`;
  return svg(s.w, s.h, headerAlt, [
    `<rect x="${phone ? 0 : 6}" width="${phone ? s.w : s.w - 12}" height="${s.h}" rx="12" fill="#fff"/>`,
    heading(profile.name, s.x - 2, s.nameY, s.name, 700, INK, -0.035),
    text(profile.tagline, s.x, s.tagY, s.tag, BODY),
    `<rect x="${s.bx}" y="${s.by}" width="108" height="34" rx="17" fill="${ACCENT}"/>`,
    text(profile.button.label, s.bx + 54, s.by + 22, 14, "#fff", `font-weight="600" text-anchor="middle"`),
    `<text x="${phone ? s.x : 814}" y="${phone ? 138 : s.tagY}" font-family="${SYSTEM}" font-size="14" fill="${BODY}"${phone ? "" : ` text-anchor="end"`}>${now}</text>`,
  ].join(""));
}

function art(item, x, y, w, h) {
  if (item.bars) {
    const max = Math.max(...item.bars);
    return item.bars.map((v, i) => {
      const height = +((v / max) * (h - 14)).toFixed(1);
      return `<rect x="${x + w / 2 + (i ? 2 : -12)}" y="${+(y + h - 7 - height).toFixed(1)}" width="10" height="${height}" rx="2" fill="${i ? ACCENT : "#a9b5d6"}"/>`;
    }).join("");
  }
  if (item.art.endsWith(".svg"))
    return read(`assets/src/${item.art}`, "utf8").trim().replace(/^<svg /, `<svg x="${x}" y="${y}" width="${w}" height="${h}" `);
  const data = read(`assets/src/${item.art}`).toString("base64");
  return `<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" href="data:image/jpeg;base64,${data}"/>`;
}

const outline = (x, w, h) => `<rect x="${x + 0.5}" y="0.5" width="${w - 1}" height="${h - 1}" rx="12" fill="none" stroke="${BORDER}"/>`;
const clip = (x, y, w, h, rx) => `<defs><clipPath id="c"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/></clipPath></defs>`;

// Picture card. The phone version is narrower, two to a row, and shows only the title.
function card(item, phone) {
  const W = phone ? 142 : 204, x = phone ? 3 : 6, w = W - x * 2, artH = phone ? 80 : 110, h = artH + (phone ? 34 : 54);
  return svg(W, h + 8, alt(item), [
    clip(x, 0.5, w, h - 1, 12),
    `<g clip-path="url(#c)"><rect x="${x}" width="${w}" height="${h}" fill="#fff"/>${art(item, x, 0, w, artH)}</g>`,
    heading(item.title, x + (phone ? 10 : 12), artH + 22, phone ? 13.5 : 16, 600, INK, -0.01),
    phone ? "" : text(item.line, x + 12, artH + 41, 12.5, MUTED),
    outline(x, w, h),
  ].join(""));
}

// Slim strip: small icon on the left, words on the right.
function strip(item) {
  const W = 274, x = 6, w = W - 12, h = 60;
  return svg(W, h + 8, alt(item), [
    clip(x + 9, 9, 42, 42, 9),
    `<rect x="${x}" width="${w}" height="${h}" rx="12" fill="#fff"/>`,
    `<g clip-path="url(#c)"><rect x="${x + 9}" y="9" width="42" height="42" fill="${item.background}"/>${art(item, x + 9, 9, 42, 42)}</g>`,
    heading(item.title, x + 62, 27, 15, 600, INK, -0.01),
    text(item.line, x + 62, 45, 12.5, MUTED),
    outline(x, w, h),
  ].join(""));
}

write("assets/header.svg", header(false));
write("assets/header-phone.svg", header(true));
for (const i of profile.featured) {
  write(`assets/${i.id}.svg`, card(i, false));
  write(`assets/${i.id}-phone.svg`, card(i, true));
}
for (const i of profile.plugins) write(`assets/${i.id}.svg`, strip(i));

// No width attributes: each image shows at its own size, so the phone versions can be narrower.
const picture = (id, link, label) => `<a href="${esc(link)}"><picture><source media="(max-width: 767px)" srcset="assets/${id}-phone.svg"><img src="assets/${id}.svg" alt="${esc(label)}"></picture></a>`;

write("README.md", `<!-- Generated by scripts/build.mjs. Edit profile.json, then run: npm install && npm run build -->
<p align="center">
${picture("header", profile.button.link, headerAlt)}
</p>
<p align="center">
${profile.featured.map((i) => picture(i.id, i.link, alt(i))).join("\n")}
${profile.plugins.map((i) => `<a href="${esc(i.link)}"><img src="assets/${i.id}.svg" alt="${esc(alt(i))}"></a>`).join("\n")}
</p>
<p align="center"><sub>${esc(profile.footer)}</sub></p>
`);
