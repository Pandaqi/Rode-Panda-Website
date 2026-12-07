// Image guard for the content page bundles.
// Run with: node scripts/check-images.mjs  (or: bun scripts/check-images.mjs)
//
// Hard limits keep the repository and the deployed site small. Warnings point at
// artwork that will be upscaled on the page but are not build-breaking.

import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, basename, relative, sep } from "node:path";

const CONTENT = "content";
const ENGLISH = join(CONTENT, "english");
const MAX_WIDTH = 1600;
const MAX_HEIGHT = 1800;
const MAX_BYTES = 512 * 1024;
const MIN_THUMB = 128;

function readWebpSize(buffer) {
  if (buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WEBP") return null;
  const chunk = buffer.toString("ascii", 12, 16);
  if (chunk === "VP8X") {
    return { width: buffer.readUIntLE(24, 3) + 1, height: buffer.readUIntLE(27, 3) + 1 };
  }
  if (chunk === "VP8 ") {
    return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === "VP8L") {
    const b = buffer.subarray(21, 25);
    return {
      width: 1 + (((b[1] & 0x3f) << 8) | b[0]),
      height: 1 + (((b[3] & 0x0f) << 10) | (b[2] << 2) | ((b[1] & 0xc0) >> 6)),
    };
  }
  return null;
}

function walk(dir, predicate, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, predicate, out);
    else if (predicate(entry.name)) out.push(path);
  }
  return out;
}

function frontMatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return match ? match[1] : "";
}

function value(fm, key) {
  const match = fm.match(new RegExp(`^${key}:\\s*(.+)$`, "m"));
  return match ? match[1].trim().replace(/^['"]|['"]$/g, "") : "";
}

const errors = [];
const warnings = [];
const images = walk(CONTENT, (name) => /\.webp$/i.test(name));

for (const file of images) {
  const size = readWebpSize(readFileSync(file));
  const bytes = statSync(file).size;
  const label = relative(CONTENT, file).split(sep).join("/");
  if (!size) {
    errors.push(`${label}: not a readable WebP file`);
    continue;
  }
  if (size.width > MAX_WIDTH || size.height > MAX_HEIGHT) {
    errors.push(`${label}: ${size.width}x${size.height} exceeds ${MAX_WIDTH}x${MAX_HEIGHT}`);
  }
  if (bytes > MAX_BYTES) {
    errors.push(`${label}: ${Math.round(bytes / 1024)}KB exceeds ${MAX_BYTES / 1024}KB`);
  }
}

const pages = walk(ENGLISH, (name) => name === "index.md");
for (const page of pages) {
  const dir = join(page, "..");
  const section = relative(ENGLISH, dir).split(sep)[0];
  if (section === "info") continue;

  const fm = frontMatter(readFileSync(page, "utf8"));
  const thumb = value(fm, "thumb");
  const imagesInBundle = readdirSync(dir).filter((name) => /\.webp$/i.test(name));
  const thumbFile = thumb && existsSync(join(dir, thumb)) ? thumb : imagesInBundle.find((name) => name.endsWith("-favicon.webp"));
  const slug = basename(dir);

  if (!thumbFile) {
    errors.push(`${slug}: no thumb or favicon in the page bundle`);
  } else {
    const size = readWebpSize(readFileSync(join(dir, thumbFile)));
    if (size) {
      if (Math.abs(size.width - size.height) > 2) {
        errors.push(`${slug}/${thumbFile}: thumb should be square, found ${size.width}x${size.height}`);
      } else if (size.width < MIN_THUMB) {
        errors.push(`${slug}/${thumbFile}: thumb is ${size.width}px, minimum is ${MIN_THUMB}px`);
      } else if (size.width < 256) {
        warnings.push(`${slug}/${thumbFile}: thumb is ${size.width}px and will look soft on large screens`);
      }
    }
  }

  const header = imagesInBundle.find((name) => name.endsWith("-header.webp"));
  if (!header && value(fm, "thumbasheader") !== "true") {
    errors.push(`${slug}: no -header.webp banner in the page bundle`);
  }
  if (header) {
    const size = readWebpSize(readFileSync(join(dir, header)));
    if (size && size.width < 800) {
      warnings.push(`${slug}/${header}: banner is only ${size.width}px wide`);
    }
  }
}

for (const warning of warnings) console.log(`warning  ${warning}`);
for (const error of errors) console.log(`error    ${error}`);
console.log(`\n${images.length} images checked, ${errors.length} errors, ${warnings.length} warnings`);

if (errors.length > 0) process.exit(1);
