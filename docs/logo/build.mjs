// Makes every icon and splash image from the logo: node docs/logo/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const root = new URL('../../', import.meta.url);
const file = (path) => new URL(path, root).pathname;
const buddy = readFileSync(file('docs/logo/buddy.svg'), 'utf8').replace(/<\/?svg[^>]*>|<title>.*<\/title>/g, '');
const tabIcon = readFileSync(file('public/icon.svg'));

/** The buddy on a square. `scale` 1 fills the square as in the logo; `radius` is out of 256. */
function square(size, { background = '#F2DEDA', scale = 1, radius = 0 } = {}) {
  const move = 128 * (1 - scale);
  return sharp(Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 256 256">
      <rect width="256" height="256" rx="${radius}" fill="${background}"/>
      <g transform="translate(${move} ${move}) scale(${scale})">${buddy}</g>
    </svg>`,
  ));
}
const save = (image, path) => image.png().toFile(file(path));

for (const size of [64, 192, 512]) {
  await save(square(size, { radius: 57 }), `public/pwa-${size}x${size}.png`);
}
// Android may cut this one to a circle, so the buddy stays inside the middle 80%.
await save(square(512, { scale: 0.8 }).removeAlpha(), 'public/maskable-icon-512x512.png');
// iOS rounds the corners itself and wants no transparency.
await save(square(180).removeAlpha(), 'public/apple-touch-icon-180x180.png');
const assets = 'ios/App/App/Assets.xcassets';
await save(square(1024).removeAlpha(), `${assets}/AppIcon.appiconset/AppIcon-512@2x.png`);
for (const suffix of ['', '-1', '-2']) {
  await save(
    square(2732, { background: '#FFFFFF', scale: 0.18 }).removeAlpha(),
    `${assets}/Splash.imageset/splash-2732x2732${suffix}.png`,
  );
}

// favicon.ico: a header, one 16-byte entry per size, then the PNG files.
const sizes = [16, 32, 48];
const pngs = await Promise.all(sizes.map((s) => sharp(tabIcon, { density: (72 * s) / 16 }).resize(s, s).png().toBuffer()));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((size, i) => {
  const entry = 6 + 16 * i;
  header.writeUInt8(size, entry);
  header.writeUInt8(size, entry + 1);
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(pngs[i].length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += pngs[i].length;
});
writeFileSync(file('public/favicon.ico'), Buffer.concat([header, ...pngs]));
