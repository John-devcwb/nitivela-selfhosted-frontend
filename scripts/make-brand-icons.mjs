#!/usr/bin/env node
/**
 * Gera favicon, ícones do PWA e imagem de compartilhamento da Nitivela.
 * Marca: fita contínua aprovada em 17/12/2026, mesma geometria do NitivelaMark.
 * Roda em predev e prebuild para o ícone nunca ficar atrás da marca.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const PETROL = [11, 61, 66];
const TEAL = [21, 145, 123];
const MINT = [143, 203, 128];
const AMBER = [233, 169, 74];
const OFF_WHITE = [247, 245, 240];
const STOPS = [[0, TEAL], [0.45, [94, 184, 145]], [0.78, MINT], [1, AMBER]];
const STOPS_LIGHT = [[0, PETROL], [0.42, TEAL], [0.76, MINT], [1, AMBER]];
const SEGMENTS = [
  [[24, 84], [18, 50], [30, 20], [52, 20]],
  [[52, 20], [72, 20], [78, 38], [64, 52]],
  [[64, 52], [50, 66], [34, 70], [36, 84]],
  [[36, 84], [38, 94], [58, 92], [68, 78]],
  [[68, 78], [78, 64], [80, 42], [88, 24]],
];

function ribbonPoints() {
  const points = [];
  for (const [p0, p1, p2, p3] of SEGMENTS) {
    for (let i = points.length ? 1 : 0; i <= 90; i++) {
      const t = i / 90;
      const u = 1 - t;
      points.push([
        u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0],
        u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1],
      ]);
    }
  }
  return points;
}

function colorAt(t, stops) {
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (t <= t1) {
      const k = (t - t0) / (t1 - t0);
      return c0.map((c, j) => Math.round(c + (c1[j] - c) * k));
    }
  }
  return stops.at(-1)[1];
}

function canvas(width, height, bg) {
  const data = new Uint8Array(width * height * 3);
  for (let i = 0; i < width * height; i++) data.set(bg, i * 3);
  return { width, height, data };
}

function circle(img, cx, cy, r, color) {
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(img.width - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(img.height - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) img.data.set(color, (y * img.width + x) * 3);
    }
  }
}

function drawRibbon(img, x, y, side, stops = STOPS) {
  const points = ribbonPoints();
  const r = (side * 0.19) / 2;
  points.forEach(([px, py], i) => {
    circle(
      img,
      x + ((px - 6) / 94) * side,
      y + ((py - 4) / 96) * side,
      r,
      colorAt(i / (points.length - 1), stops),
    );
  });
}

function downsample(img, width, height) {
  const out = canvas(width, height, PETROL);
  const sx = img.width / width;
  const sy = img.height / height;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sum = [0, 0, 0];
      let n = 0;
      for (let yy = Math.floor(y * sy); yy < Math.floor((y + 1) * sy); yy++) {
        for (let xx = Math.floor(x * sx); xx < Math.floor((x + 1) * sx); xx++) {
          const i = (yy * img.width + xx) * 3;
          sum[0] += img.data[i]; sum[1] += img.data[i + 1]; sum[2] += img.data[i + 2]; n++;
        }
      }
      out.data.set(sum.map((v) => Math.round(v / n)), (y * width + x) * 3);
    }
  }
  return out;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(img) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.width, 0);
  ihdr.writeUInt32BE(img.height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const raw = Buffer.alloc((img.width * 3 + 1) * img.height);
  for (let y = 0; y < img.height; y++) {
    raw[y * (img.width * 3 + 1)] = 0;
    raw.set(img.data.subarray(y * img.width * 3, (y + 1) * img.width * 3), y * (img.width * 3 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function icon(size, scale = 1) {
  const ss = 4;
  const img = canvas(size * ss, size * ss, PETROL);
  const side = size * ss * 0.72 * scale;
  const offset = (size * ss - side) / 2;
  drawRibbon(img, offset, offset, side);
  return png(downsample(img, size, size));
}

function ico() {
  const images = [16, 32, 48].map((size) => icon(size));
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach((image, i) => {
    const size = [16, 32, 48][i];
    const at = 6 + i * 16;
    header[at] = size;
    header[at + 1] = size;
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(image.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += image.length;
  });
  return Buffer.concat([header, ...images]);
}

function og() {
  const ss = 2;
  const img = canvas(1200 * ss, 630 * ss, OFF_WHITE);
  drawRibbon(img, 390 * ss, 105 * ss, 420 * ss, STOPS_LIGHT);
  return png(downsample(img, 1200, 630));
}

writeFileSync(join(PUBLIC, 'favicon-16x16.png'), icon(16));
writeFileSync(join(PUBLIC, 'favicon-32x32.png'), icon(32));
writeFileSync(join(PUBLIC, 'apple-touch-icon.png'), icon(180));
writeFileSync(join(PUBLIC, 'android-chrome-192x192.png'), icon(192, 0.82));
writeFileSync(join(PUBLIC, 'android-chrome-512x512.png'), icon(512, 0.82));
writeFileSync(join(PUBLIC, 'favicon.ico'), ico());
writeFileSync(join(PUBLIC, 'og.png'), og());
console.log('ok');
