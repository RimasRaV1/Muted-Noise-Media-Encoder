import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Pure-Node generator for crisp 256x256 PNG + Windows ICO app icon (no native graphics deps required)
const SIZE = 256;
const pixels = Buffer.alloc(SIZE * SIZE * 4);

function setPixel(x, y, r, g, b, a = 255) {
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
  const idx = (y * SIZE + x) * 4;
  pixels[idx] = r;
  pixels[idx + 1] = g;
  pixels[idx + 2] = b;
  pixels[idx + 3] = a;
}

// Draw dark rounded square (#131822) with crisp #7AB7FF waveform / play emblem
const radius = 44;
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const cx = x < radius ? radius - x : x >= SIZE - radius ? x - (SIZE - radius - 1) : 0;
    const cy = y < radius ? radius - y : y >= SIZE - radius ? y - (SIZE - radius - 1) : 0;
    const dist = Math.hypot(cx, cy);
    if (dist > radius) {
      setPixel(x, y, 0, 0, 0, 0);
      continue;
    }

    // Subtle vertical dark slate gradient
    const t = y / SIZE;
    const bgR = Math.round(17 + t * 8);
    const bgG = Math.round(22 + t * 9);
    const bgB = Math.round(31 + t * 13);

    // Subtle #2D4669 border ring
    const isBorder =
      x < 6 || x >= SIZE - 6 || y < 6 || y >= SIZE - 6 || (dist > radius - 6 && dist <= radius);
    if (isBorder) {
      setPixel(x, y, 54, 86, 128, 255);
    } else {
      setPixel(x, y, bgR, bgG, bgB, 255);
    }
  }
}

// Draw 5 stylized equalizer / film-frame bars in #7AB7FF + emerald accent bar
const bars = [
  { x0: 44, x1: 68, y0: 102, y1: 184, color: [122, 183, 255] },
  { x0: 80, x1: 104, y0: 70, y1: 184, color: [122, 183, 255] },
  { x0: 116, x1: 140, y0: 54, y1: 196, color: [52, 211, 153] },
  { x0: 152, x1: 176, y0: 78, y1: 184, color: [122, 183, 255] },
  { x0: 188, x1: 212, y0: 114, y1: 184, color: [96, 165, 250] },
];

for (const bar of bars) {
  for (let y = bar.y0; y <= bar.y1; y++) {
    for (let x = bar.x0; x <= bar.x1; x++) {
      setPixel(x, y, bar.color[0], bar.color[1], bar.color[2], 255);
    }
  }
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

// Encode valid PNG
const rawRows = Buffer.alloc(SIZE * (1 + SIZE * 4));
for (let y = 0; y < SIZE; y++) {
  const rowStart = y * (1 + SIZE * 4);
  rawRows[rowStart] = 0; // filter None
  pixels.copy(rawRows, rowStart + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const pngBuf = Buffer.concat([
  pngSig,
  makeChunk('IHDR', ihdr),
  makeChunk('IDAT', zlib.deflateSync(rawRows, { level: 9 })),
  makeChunk('IEND', Buffer.alloc(0)),
]);

// Encode valid Windows ICO wrapping the 256x256 PNG (supported on Vista/7/10/11 & Tauri/rc.exe)
const icoHeader = Buffer.alloc(6);
icoHeader.writeUInt16LE(0, 0); // reserved
icoHeader.writeUInt16LE(1, 2); // type 1 = ICO
icoHeader.writeUInt16LE(1, 4); // 1 image

const icoEntry = Buffer.alloc(16);
icoEntry[0] = 0; // 0 means 256px
icoEntry[1] = 0; // 0 means 256px
icoEntry[2] = 0; // color count
icoEntry[3] = 0; // reserved
icoEntry.writeUInt16LE(1, 4); // planes
icoEntry.writeUInt16LE(32, 6); // bpp
icoEntry.writeUInt32LE(pngBuf.length, 8); // bytes in resource
icoEntry.writeUInt32LE(22, 12); // offset (6 + 16)

const icoBuf = Buffer.concat([icoHeader, icoEntry, pngBuf]);

// Encode valid macOS ICNS wrapping the 256x256 PNG in an 'ic08' chunk
const icnsChunkLen = 8 + pngBuf.length;
const icnsTotalLen = 8 + icnsChunkLen;
const icnsHeader = Buffer.alloc(16);
icnsHeader.write('icns', 0, 'ascii');
icnsHeader.writeUInt32BE(icnsTotalLen, 4);
icnsHeader.write('ic08', 8, 'ascii');
icnsHeader.writeUInt32BE(icnsChunkLen, 12);
const icnsBuf = Buffer.concat([icnsHeader, pngBuf]);

const iconsDir = path.resolve(process.cwd(), 'src-tauri', 'icons');
fs.mkdirSync(iconsDir, { recursive: true });
fs.writeFileSync(path.join(iconsDir, 'icon.png'), pngBuf);
fs.writeFileSync(path.join(iconsDir, 'icon.ico'), icoBuf);
fs.writeFileSync(path.join(iconsDir, 'icon.icns'), icnsBuf);
console.log('Generated src-tauri/icons/icon.png, icon.ico, and icon.icns');
