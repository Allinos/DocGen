/** Test MSIX packages (a zip with AppxManifest.xml), for test/api.test.js and the website e2e. */

import zlib from 'node:zlib';

/** A minimal zip (what an .msix is): entries stored or deflated, with a central directory. */
export function makeZip(entries) {
  const locals = [];
  const central = [];
  let offset = 0;
  for (const { name, data, deflate = true } of entries) {
    const raw = Buffer.from(data);
    const body = deflate ? zlib.deflateRawSync(raw) : raw;
    const nameBuf = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(deflate ? 8 : 0, 8);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    const head = Buffer.alloc(46);
    head.writeUInt32LE(0x02014b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(20, 6);
    head.writeUInt16LE(deflate ? 8 : 0, 10);
    head.writeUInt32LE(body.length, 20);
    head.writeUInt32LE(raw.length, 24);
    head.writeUInt16LE(nameBuf.length, 28);
    head.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, body);
    central.push(head, nameBuf);
    offset += 30 + nameBuf.length + body.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, dir, end]);
}

export const appxManifest = (name, publisher, version = '3.9.0.0') =>
  `\ufeff<?xml version="1.0" encoding="utf-8"?>\n<!-- <Identity Name="NotThis" /> -->\n<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10">\n` +
  `  <Identity Name="${name}" Publisher="${publisher}" Version="${version}" ProcessorArchitecture="x64" />\n` +
  `  <Properties><DisplayName>DocGen Desktop</DisplayName><PublisherDisplayName>Reyven Technologies</PublisherDisplayName></Properties>\n</Package>\n`;
