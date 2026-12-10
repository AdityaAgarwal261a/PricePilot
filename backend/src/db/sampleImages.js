const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function createSimplePng(bgRgb, accentRgb) {
  const width = 160;
  const height = 160;
  const raw = Buffer.alloc((width * 4 + 1) * height);

  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x += 1) {
      const px = rowStart + 1 + x * 4;
      const inCard = x >= 24 && x < 136 && y >= 24 && y < 136;
      const inBadge = x >= 44 && x < 116 && y >= 56 && y < 104;
      const [r, g, b] = inBadge ? accentRgb : inCard ? [255, 255, 255] : bgRgb;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = zlib.deflateSync(raw);

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const IMAGE_PALETTES = {
  'laptop-lenovo-16.png': [[219, 234, 254], [37, 99, 235]],
  'laptop-lenovo-8.png': [[224, 231, 255], [79, 70, 229]],
  'laptop-macbook-m2.png': [[226, 232, 240], [51, 65, 85]],
  'laptop-hp-pavilion.png': [[207, 250, 254], [8, 145, 178]],
  'phone-iphone15-128.png': [[243, 232, 255], [147, 51, 234]],
  'phone-iphone15-256.png': [[219, 234, 254], [29, 78, 216]],
  'phone-s24.png': [[220, 252, 231], [22, 163, 74]],
  'phone-oneplus-12r.png': [[254, 226, 226], [220, 38, 38]],
  'headphone-sony-xm5.png': [[254, 243, 199], [217, 119, 6]],
  'headphone-jbl-770nc.png': [[255, 237, 213], [234, 88, 12]],
  'tv-lg-c3-oled.png': [[241, 245, 249], [15, 23, 42]],
  'tv-samsung-crystal.png': [[224, 242, 254], [2, 132, 199]],
  'watch-apple-s9.png': [[252, 231, 243], [219, 39, 119]],
  'watch-galaxy-w6.png': [[209, 250, 229], [5, 150, 105]],
};

function ensureSampleImages(imagesDir = path.resolve(process.cwd(), 'public/images')) {
  fs.mkdirSync(imagesDir, { recursive: true });
  for (const [filename, [bg, accent]] of Object.entries(IMAGE_PALETTES)) {
    const target = path.join(imagesDir, filename);
    if (!fs.existsSync(target)) {
      fs.writeFileSync(target, createSimplePng(bg, accent));
    }
  }
}

module.exports = {
  ensureSampleImages,
};
