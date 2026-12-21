/**
 * What an uploaded MSIX package is, read from the file itself (an MSIX is a zip): its identity and version from
 * AppxManifest.xml (AppxMetadata/AppxBundleManifest.xml in an .msixbundle), and whether it is signed
 * (AppxSignature.p7x). Shown in Admin → Downloads so the right package goes to the Microsoft Store and only signed
 * ones are offered for download — Windows refuses to install an unsigned package.
 *
 * Only the zip's central directory and one small file are read, never the whole package.
 */

import fs from 'node:fs';
import zlib from 'node:zlib';

export const MSIX_EXTENSIONS = ['.msix', '.msixbundle'];
export const isMsixName = (name) => MSIX_EXTENSIONS.some((ext) => String(name).toLowerCase().endsWith(ext));

/** The identity the GitHub build uses when the MSIX_* repository variables are missing (msix/make-msix.ps1). */
const TEST_NAME = /\.Test$/i;
const TEST_PUBLISHER = 'CN=00000000-0000-0000-0000-000000000000';
const MAX_MANIFEST = 1024 * 1024;

function readAt(fd, position, length) {
  const buf = Buffer.alloc(length);
  const n = fs.readSync(fd, buf, 0, length, position);
  return buf.subarray(0, n);
}

/** Entries of the zip's central directory: [{ name, method, compressedSize, size, offset }]. Throws when not a zip. */
function zipEntries(fd, fileSize) {
  // The end-of-central-directory record is in the last 22 + 65535 bytes.
  const tailLength = Math.min(fileSize, 22 + 65535);
  const tail = readAt(fd, fileSize - tailLength, tailLength);
  let eocd = -1;
  for (let i = tail.length - 22; i >= 0; i -= 1) {
    if (tail.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('not a zip file');
  let count = tail.readUInt16LE(eocd + 10);
  let dirSize = tail.readUInt32LE(eocd + 12);
  let dirOffset = tail.readUInt32LE(eocd + 16);
  // Zip64 (packages over 4 GB or with many files): the real values are in the zip64 end record.
  if (dirOffset === 0xffffffff || count === 0xffff) {
    const loc = eocd - 20;
    if (loc < 0 || tail.readUInt32LE(loc) !== 0x07064b50) throw new Error('zip64 locator missing');
    const rec = readAt(fd, Number(tail.readBigUInt64LE(loc + 8)), 56);
    if (rec.readUInt32LE(0) !== 0x06064b50) throw new Error('zip64 record missing');
    count = Number(rec.readBigUInt64LE(32));
    dirSize = Number(rec.readBigUInt64LE(40));
    dirOffset = Number(rec.readBigUInt64LE(48));
  }
  if (dirSize > 64 * 1024 * 1024) throw new Error('central directory too large');
  const dir = readAt(fd, dirOffset, dirSize);
  const entries = [];
  let p = 0;
  for (let i = 0; i < count && p + 46 <= dir.length; i += 1) {
    if (dir.readUInt32LE(p) !== 0x02014b50) break;
    const nameLength = dir.readUInt16LE(p + 28);
    const extraLength = dir.readUInt16LE(p + 30);
    const commentLength = dir.readUInt16LE(p + 32);
    let compressedSize = dir.readUInt32LE(p + 20);
    let size = dir.readUInt32LE(p + 24);
    let offset = dir.readUInt32LE(p + 42);
    // Zip64 sizes / offset in the extra field (id 0x0001), in this order, only for the fields set to 0xffffffff.
    let e = p + 46 + nameLength;
    const extraEnd = e + extraLength;
    while (e + 4 <= extraEnd) {
      const id = dir.readUInt16LE(e);
      const len = dir.readUInt16LE(e + 2);
      if (id === 0x0001) {
        let q = e + 4;
        if (size === 0xffffffff) [size, q] = [Number(dir.readBigUInt64LE(q)), q + 8];
        if (compressedSize === 0xffffffff) [compressedSize, q] = [Number(dir.readBigUInt64LE(q)), q + 8];
        if (offset === 0xffffffff) offset = Number(dir.readBigUInt64LE(q));
      }
      e += 4 + len;
    }
    entries.push({ name: dir.toString('utf8', p + 46, p + 46 + nameLength), method: dir.readUInt16LE(p + 10), compressedSize, size, offset });
    p = extraEnd + commentLength;
  }
  return entries;
}

function readEntry(fd, entry) {
  if (entry.size > MAX_MANIFEST || entry.compressedSize > MAX_MANIFEST) throw new Error('manifest too large');
  const local = readAt(fd, entry.offset, 30);
  if (local.readUInt32LE(0) !== 0x04034b50) throw new Error('bad local header');
  const start = entry.offset + 30 + local.readUInt16LE(26) + local.readUInt16LE(28);
  const data = readAt(fd, start, entry.compressedSize);
  if (entry.method === 0) return data;
  if (entry.method === 8) return zlib.inflateRawSync(data, { maxOutputLength: MAX_MANIFEST });
  throw new Error(`compression method ${entry.method}`);
}

const attr = (tag, name) => new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`).exec(tag)?.[1] ?? '';
const unescapeXml = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/**
 * { identityName, publisher, version, architecture, displayName, publisherDisplayName, bundle, signed, test }
 * for an .msix / .msixbundle file, or { error } when it cannot be read as one.
 */
export function readMsixInfo(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const entries = zipEntries(fd, fs.fstatSync(fd).size);
    const find = (name) => entries.find((e) => e.name.replace(/\\/g, '/').toLowerCase() === name.toLowerCase());
    const bundleManifest = find('AppxMetadata/AppxBundleManifest.xml');
    const manifest = bundleManifest || find('AppxManifest.xml');
    if (!manifest) return { error: 'This file has no AppxManifest.xml — it is not an MSIX package.' };
    let xml = readEntry(fd, manifest).toString('utf8');
    if (xml.charCodeAt(0) === 0xfeff) xml = xml.slice(1);
    xml = xml.replace(/<!--[\s\S]*?-->/g, '');
    const identity = /<Identity\b[^>]*>/.exec(xml)?.[0] || '';
    const text = (tag) => unescapeXml((new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(xml)?.[1] || '').trim());
    const identityName = unescapeXml(attr(identity, 'Name'));
    const publisher = unescapeXml(attr(identity, 'Publisher'));
    if (!identityName) return { error: 'The package manifest has no identity.' };
    return {
      identityName,
      publisher,
      version: attr(identity, 'Version'),
      architecture: attr(identity, 'ProcessorArchitecture'),
      displayName: text('DisplayName'),
      publisherDisplayName: text('PublisherDisplayName'),
      bundle: !!bundleManifest,
      signed: !!find('AppxSignature.p7x'),
      test: TEST_NAME.test(identityName) || publisher === TEST_PUBLISHER,
    };
  } catch {
    return { error: 'This file could not be read as an MSIX package.' };
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}
