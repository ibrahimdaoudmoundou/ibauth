// Génère les icônes PWA à partir du logo SVG. Usage : npm run icons
import sharp from "sharp";
import { readFileSync, mkdirSync } from "node:fs";

const mark = readFileSync("public/brand/ibauth-mark.svg");
mkdirSync("public/icons", { recursive: true });

// Icône « maskable » : fond plein (sans coins arrondis), logo dans la zone sûre (80 %).
const inner = mark
  .toString()
  .replace('<rect width="64" height="64" rx="15" fill="#1F3A5F"/>', "")
  .replace('viewBox="0 0 64 64"', 'viewBox="-10 -10 84 84"');
const maskable = Buffer.from(
  inner.replace("<svg ", '<svg style="background:#1F3A5F" ').replace(/(<svg[^>]*>)/, '$1<rect x="-10" y="-10" width="84" height="84" fill="#1F3A5F"/>'),
);

await Promise.all([
  sharp(mark).resize(192, 192).png().toFile("public/icons/icon-192.png"),
  sharp(mark).resize(512, 512).png().toFile("public/icons/icon-512.png"),
  sharp(maskable).resize(512, 512).png().toFile("public/icons/maskable-512.png"),
  // Apple : fond plein, iOS arrondit lui-même.
  sharp(maskable).resize(180, 180).png().toFile("public/icons/apple-touch-icon.png"),
  sharp(mark).resize(48, 48).png().toFile("public/icons/favicon-48.png"),
]);
console.log("Icônes générées dans public/icons");
