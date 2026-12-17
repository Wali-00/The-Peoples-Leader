// Converts self-contained .gltf JSON (base64 buffers/images) into binary .glb files.
// Usage: node scripts/gltfjson-to-glb.mjs <input.gltf.json> <output.glb>
import { readFileSync, writeFileSync } from 'node:fs';

const [, , inPath, outPath] = process.argv;
const json = JSON.parse(readFileSync(inPath, 'utf8'));
const pad4 = (n) => (n + 3) & ~3;
const fromDataUri = (uri) => Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64');

const chunks = [];
let offset = 0;
const push = (bytes) => {
  const at = offset;
  chunks.push(bytes);
  const padded = pad4(bytes.length);
  if (padded > bytes.length) chunks.push(Buffer.alloc(padded - bytes.length));
  offset += padded;
  return at;
};

const starts = (json.buffers ?? []).map((b) => push(fromDataUri(b.uri)));
for (const bv of json.bufferViews ?? []) {
  bv.byteOffset = (bv.byteOffset ?? 0) + starts[bv.buffer];
  bv.buffer = 0;
}
json.bufferViews ??= [];
for (const img of json.images ?? []) {
  if (!img.uri?.startsWith('data:')) continue;
  img.mimeType ??= img.uri.slice(5, img.uri.indexOf(';'));
  const bytes = fromDataUri(img.uri);
  json.bufferViews.push({ buffer: 0, byteOffset: push(bytes), byteLength: bytes.length });
  img.bufferView = json.bufferViews.length - 1;
  delete img.uri;
}
json.buffers = [{ byteLength: offset }];

const text = Buffer.from(JSON.stringify(json));
const jsonLen = pad4(text.length);
const jsonChunk = Buffer.concat([text, Buffer.alloc(jsonLen - text.length, 0x20)]);
const bin = Buffer.concat(chunks);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + jsonLen + 8 + bin.length, 8);
const jh = Buffer.alloc(8);
jh.writeUInt32LE(jsonLen, 0);
jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8);
bh.writeUInt32LE(bin.length, 0);
bh.writeUInt32LE(0x004e4942, 4);
writeFileSync(outPath, Buffer.concat([header, jh, jsonChunk, bh, bin]));
console.log(`${outPath}: ${(12 + 8 + jsonLen + 8 + bin.length) / 1024 | 0} KB`);
