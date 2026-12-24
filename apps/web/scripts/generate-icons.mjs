import { mkdir, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const BACKGROUND = [0x12, 0x11, 0x0f];
const MARK = [0xed, 0xe5, 0xd9];
const ACCENT = [0xc9, 0xa6, 0x6b];
const SAMPLE_OFFSETS = [
  [0.25, 0.25],
  [0.75, 0.25],
  [0.25, 0.75],
  [0.75, 0.75],
];

const CRC_TABLE = new Uint32Array(256).map((_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

function encodePng(size, pixels) {
  const stride = size * 3;
  const raw = Buffer.alloc((stride + 1) * size);

  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    pixels.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 2;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    PNG_SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function sampleMark(nx, ny) {
  const radius = Math.hypot(nx, ny);

  if (Math.abs(nx) + Math.abs(ny) <= 0.11) {
    return ACCENT;
  }
  if (radius >= 0.18 && radius <= 0.25) {
    return MARK;
  }
  return BACKGROUND;
}

function renderIcon(size, scale) {
  const pixels = Buffer.alloc(size * size * 3);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let red = 0;
      let green = 0;
      let blue = 0;

      for (const [offsetX, offsetY] of SAMPLE_OFFSETS) {
        const nx = ((x + offsetX) / size - 0.5) / scale;
        const ny = ((y + offsetY) / size - 0.5) / scale;
        const [sampleRed, sampleGreen, sampleBlue] = sampleMark(nx, ny);
        red += sampleRed;
        green += sampleGreen;
        blue += sampleBlue;
      }

      const index = (y * size + x) * 3;
      pixels[index] = Math.round(red / SAMPLE_OFFSETS.length);
      pixels[index + 1] = Math.round(green / SAMPLE_OFFSETS.length);
      pixels[index + 2] = Math.round(blue / SAMPLE_OFFSETS.length);
    }
  }

  return encodePng(size, pixels);
}

const icons = [
  { name: 'icon-192.png', size: 192, scale: 1 },
  { name: 'icon-512.png', size: 512, scale: 1 },
  { name: 'icon-maskable-512.png', size: 512, scale: 1.15 },
  { name: 'apple-touch-icon.png', size: 180, scale: 1 },
];

const iconsDir = fileURLToPath(new URL('../public/icons/', import.meta.url));

await mkdir(iconsDir, { recursive: true });
await Promise.all(
  icons.map(({ name, size, scale }) =>
    writeFile(join(iconsDir, name), renderIcon(size, scale)),
  ),
);
