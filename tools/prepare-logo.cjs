const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

// Preserve the approved artwork at its original resolution; remove only transparent canvas padding.
const source = PNG.sync.read(fs.readFileSync(path.join(__dirname, 'branding/hugzy-horizontal-source.png')));
let left = source.width, top = source.height, right = 0, bottom = 0;
for (let y = 0; y < source.height; y++) {
  for (let x = 0; x < source.width; x++) {
    if (source.data[(y * source.width + x) * 4 + 3] < 8) continue;
    left = Math.min(left, x); top = Math.min(top, y);
    right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
}
if (left > right || top > bottom) throw new Error('The approved logo has no visible artwork.');
const padding = 10;
left = Math.max(0, left - padding); top = Math.max(0, top - padding);
right = Math.min(source.width - 1, right + padding); bottom = Math.min(source.height - 1, bottom + padding);
const logo = new PNG({ width: right - left + 1, height: bottom - top + 1 });
PNG.bitblt(source, logo, left, top, logo.width, logo.height, 0, 0);
const destination = path.join(__dirname, '../public/assets/images/logo/hugzy-horizontal.png');
fs.mkdirSync(path.dirname(destination), { recursive: true });
fs.writeFileSync(destination, PNG.sync.write(logo));
console.log(`Prepared HUGZY logo: ${logo.width} × ${logo.height} transparent PNG.`);
