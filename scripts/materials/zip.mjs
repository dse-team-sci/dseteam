// 不压缩（store）的 ZIP 写入，与线上后台导出的格式一致；文件名统一使用 UTF-8 标志。
import { createWriteStream } from "node:fs";
import { once } from "node:events";

const LOCAL_SIGNATURE = 0x04034b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const EOCD_SIGNATURE = 0x06054b50;
const STORE_METHOD = 0;
const MAX_ENTRIES = 0xffff;
const MAX_OFFSET = 0xffffffff;
const encoder = new TextEncoder();

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index++) {
    let value = index;
    for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    table[index] = value >>> 0;
  }
  return table;
})();

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index++) crc = crcTable[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function dosTimestamp(at) {
  const year = Math.min(Math.max(at.getUTCFullYear(), 1980), 2107);
  return {
    time: (at.getUTCHours() << 11) | (at.getUTCMinutes() << 5) | (at.getUTCSeconds() >> 1),
    date: ((year - 1980) << 9) | ((at.getUTCMonth() + 1) << 5) | at.getUTCDate(),
  };
}

function utf8Flag(name) {
  return /[^\x00-\x7f]/.test(name) ? 0x0800 : 0;
}

function localHeader(name, crc, size, stamp) {
  const nameBytes = encoder.encode(name);
  const header = new Uint8Array(30 + nameBytes.length);
  const view = new DataView(header.buffer);
  view.setUint32(0, LOCAL_SIGNATURE, true);
  view.setUint16(4, 20, true);
  view.setUint16(6, utf8Flag(name), true);
  view.setUint16(8, STORE_METHOD, true);
  view.setUint16(10, stamp.time, true);
  view.setUint16(12, stamp.date, true);
  view.setUint32(14, crc, true);
  view.setUint32(18, size, true);
  view.setUint32(22, size, true);
  view.setUint16(26, nameBytes.length, true);
  view.setUint16(28, 0, true);
  header.set(nameBytes, 30);
  return header;
}

function centralHeader(name, crc, size, offset, stamp) {
  const nameBytes = encoder.encode(name);
  const header = new Uint8Array(46 + nameBytes.length);
  const view = new DataView(header.buffer);
  view.setUint32(0, CENTRAL_SIGNATURE, true);
  view.setUint16(4, 20, true);
  view.setUint16(6, 20, true);
  view.setUint16(8, utf8Flag(name), true);
  view.setUint16(10, STORE_METHOD, true);
  view.setUint16(12, stamp.time, true);
  view.setUint16(14, stamp.date, true);
  view.setUint32(16, crc, true);
  view.setUint32(20, size, true);
  view.setUint32(24, size, true);
  view.setUint16(28, nameBytes.length, true);
  view.setUint32(42, offset, true);
  header.set(nameBytes, 46);
  return header;
}

function endOfDirectory(entries, size, offset) {
  const record = new Uint8Array(22);
  const view = new DataView(record.buffer);
  view.setUint32(0, EOCD_SIGNATURE, true);
  view.setUint16(8, entries, true);
  view.setUint16(10, entries, true);
  view.setUint32(12, size, true);
  view.setUint32(16, offset, true);
  return record;
}

/** 预估 ZIP 大小，与写出结果一致。 */
export function zipSize(entries) {
  return entries.reduce((total, entry) => total + 76 + 2 * encoder.encode(entry.name).length + entry.size, 22);
}

/** 在内存中生成小型 ZIP，用于 XLSX。entries: [{ name, bytes }] */
export function writeZip(entries, exportedAt = new Date()) {
  const stamp = dosTimestamp(exportedAt);
  const parts = [];
  const central = [];
  let offset = 0;
  for (const entry of entries) {
    const crc = crc32(entry.bytes);
    const header = localHeader(entry.name, crc, entry.bytes.length, stamp);
    parts.push(header, entry.bytes);
    central.push(centralHeader(entry.name, crc, entry.bytes.length, offset, stamp));
    offset += header.length + entry.bytes.length;
  }
  const centralSize = central.reduce((total, record) => total + record.length, 0);
  parts.push(...central, endOfDirectory(central.length, centralSize, offset));
  return Buffer.concat(parts);
}

/** 逐条写入磁盘，内存中只保留当前文件和中央目录。entries 为异步可迭代的 { name, bytes }。 */
export async function writeZipFile(path, entries, exportedAt = new Date()) {
  const stamp = dosTimestamp(exportedAt);
  const stream = createWriteStream(path, { flags: "wx" });
  const failed = once(stream, "error").then(([error]) => { throw error; });
  failed.catch(() => {});
  async function write(chunk) {
    if (!stream.write(chunk)) await Promise.race([once(stream, "drain"), failed]);
  }
  const central = [];
  let offset = 0;
  try {
    for await (const entry of entries) {
      if (central.length >= MAX_ENTRIES) throw new Error("资料包文件数超过 65535，无法生成 ZIP。");
      const crc = crc32(entry.bytes);
      const header = localHeader(entry.name, crc, entry.bytes.length, stamp);
      central.push(centralHeader(entry.name, crc, entry.bytes.length, offset, stamp));
      await write(header);
      await write(entry.bytes);
      offset += header.length + entry.bytes.length;
      if (offset > MAX_OFFSET) throw new Error("资料包超过 4 GB，无法生成 ZIP。");
    }
    const centralSize = central.reduce((total, record) => total + record.length, 0);
    for (const record of central) await write(record);
    await write(endOfDirectory(central.length, centralSize, offset));
    stream.end();
    await Promise.race([once(stream, "finish"), failed]);
  } catch (error) {
    stream.destroy();
    throw error;
  }
  return offset;
}
