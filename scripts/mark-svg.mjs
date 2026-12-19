// Writes assets/favicon.svg from the same geometry as PackMark in
// src/PackScene.tsx, so the browser tab matches the header mark.
// Run: node scripts/mark-svg.mjs (then scripts/icons.mjs for the PNGs).
import { writeFileSync } from "node:fs";

const crimp = (y) =>
  Array.from({ length: 15 }, (_, i) => {
    const x = 113 + i * 9;
    return `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 12}" stroke="rgba(244,246,249,0.28)" stroke-width="2"/>`;
  }).join("");

export const markBody = `<defs>
<linearGradient id="foil" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#9b62cf"/><stop offset="0.35" stop-color="#542981"/><stop offset="0.7" stop-color="#271540"/><stop offset="1" stop-color="#aa306b"/></linearGradient>
<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.09"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>
<g transform="rotate(-7 180 215)">
<rect x="112" y="118" width="140" height="192" rx="8" fill="rgba(0,0,0,0.45)"/>
<rect x="108" y="112" width="140" height="192" rx="8" fill="url(#foil)"/>
<rect x="108" y="112" width="140" height="192" rx="8" fill="none" stroke="#b894ea" stroke-width="5"/>
${crimp(114)}${crimp(290)}
<line x1="108" y1="132" x2="248" y2="132" stroke="rgba(244,246,249,0.18)"/>
<line x1="108" y1="286" x2="248" y2="286" stroke="rgba(244,246,249,0.18)"/>
<polygon points="140,112 172,112 136,304 108,304 108,230" fill="url(#sheen)"/>
<path d="M108 185 Q128 224 248 145 L248 158 Q150 234 108 206Z" fill="#db75cf" opacity="0.38"/>
<g transform="translate(178 172) scale(1.45) translate(-178 -172)">
<circle cx="178" cy="172" r="27" fill="#dac3ff"/>
<path d="M162 164h26l-7-7M194 180h-26l7 7" stroke="#361653" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
</g>
<rect x="108" y="222" width="140" height="42" fill="#fff4e4"/>
<rect x="108" y="222" width="140" height="3" fill="#dac3ff"/>
<text x="178" y="250" font-family="Arial, Helvetica, sans-serif" font-size="16" font-weight="800" fill="#0f1b2e" text-anchor="middle" letter-spacing="4">STICKERS</text>
</g>`;

if (process.argv[1]?.endsWith("mark-svg.mjs")) {
  writeFileSync(
    "assets/favicon.svg",
    `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="68 98 220 220">\n${markBody}\n</svg>\n`,
  );
}
