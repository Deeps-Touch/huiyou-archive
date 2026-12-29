// 本地只读体检。按偏移读取 ZIP 索引及 db/ 文件头，不展开附件或读取消息。
(() => {
  'use strict';
  const invalid = '备份目录不完整、偏移无效或不是支持的 ZIP 文件。';
  const split = '暂不支持分卷备份，请选择单个完整的备份文件。';
  const protectedDb = '数据库条目已压缩或受保护，无法直接核对文件头。';
  const sqlite = new TextEncoder().encode('SQLite format 3\x00');
  const decoder = new TextDecoder();
  const check = (test, message = invalid) => { if (!test) throw new Error(message); };
  const u16 = (v, p) => v.getUint16(p, true);
  const u32 = (v, p) => v.getUint32(p, true);
  function u64(v, p) {
    const n = u32(v, p) + 4294967296 * u32(v, p + 4);
    check(Number.isSafeInteger(n));
    return n;
  }
  function modified(ms) {
    const d = new Date(ms);
    if (!Number.isFinite(d.getTime())) return '未知';
    const pad = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
      + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  // EOCD 带可选注释。常见无注释文件仅读最后 22 字节即可定位。
  async function directory(read, size) {
    let end = size - 22;
    let record = await read(end, 22);
    if (u32(record, 0) !== 0x06054b50 || u16(record, 20) !== 0) {
      const start = Math.max(0, end - 65535);
      const tail = await read(start, size - start);
      let p = tail.byteLength - 22;
      while (p >= 0 && !(u32(tail, p) === 0x06054b50 && p + 22 + u16(tail, p + 20) === tail.byteLength)) p--;
      check(p >= 0);
      record = new DataView(tail.buffer, p, 22);
      end = start + p;
    }
    check(!u16(record, 4) && !u16(record, 6) && u16(record, 8) === u16(record, 10), split);
    let count = u16(record, 10), length = u32(record, 12), offset = u32(record, 16);
    const locator = end >= 20 ? await read(end - 20, 20) : null;
    const zip64 = locator && u32(locator, 0) === 0x07064b50;
    if (zip64) {
      check(!u32(locator, 4) && u32(locator, 16) === 1, split);
      const point = u64(locator, 8);
      const full = await read(point, 56);
      check(u32(full, 0) === 0x06064b50 && u64(full, 4) >= 44 && point + 12 + u64(full, 4) === end - 20);
      check(!u32(full, 16) && !u32(full, 20) && u64(full, 24) === u64(full, 32), split);
      count = u64(full, 32);
      length = u64(full, 40);
      offset = u64(full, 48);
      end = point;
    }
    check(offset + length <= end && count <= length / 46);
    check(length <= 64 * 1024 * 1024, '备份中央目录超过 64 MiB，请使用工程中的本地检查脚本。');
    return { count, offset, length, format: zip64 ? 'ZIP64' : 'ZIP' };
  }

  // ZIP64 扩展字段只为对应的 32 位占位值提供数值，按规范顺序解读。
  function detail(view, pos, start, end) {
    const values = [u32(view, pos + 24), u32(view, pos + 20), u32(view, pos + 42)];
    if (!values.includes(0xffffffff)) return values;
    while (start + 4 <= end) {
      const tag = u16(view, start);
      const next = start + 4 + u16(view, start + 2);
      check(next <= end);
      if (tag === 1) {
        let cursor = start + 4;
        return values.map(n => {
          if (n !== 0xffffffff) return n;
          check(cursor + 8 <= next);
          cursor += 8;
          return u64(view, cursor - 8);
        });
      }
      start = next;
    }
    throw new Error(invalid);
  }

  async function database(read, at, bytes, boundary) {
    const header = await read(at, 30);
    check(u32(header, 0) === 0x04034b50);
    check(!(u16(header, 6) & 1) && !u16(header, 8), protectedDb);
    const start = at + 30 + u16(header, 26) + u16(header, 28);
    check(start + bytes <= boundary);
    const prefix = await read(start, Math.min(bytes, 64));
    const standard = bytes >= sqlite.length && sqlite.every((v, i) => v === prefix.getUint8(i));
    return { bytes, standard };
  }

  window.inspectBak = async function inspectBak(file) {
    check(file && typeof file.slice === 'function' && Number.isSafeInteger(file.size) && file.size >= 22);
    const read = async (at, length) => {
      check(at >= 0 && length >= 0 && at + length <= file.size);
      const raw = await file.slice(at, at + length).arrayBuffer();
      check(raw.byteLength === length);
      return new DataView(raw);
    };
    const info = await directory(read, file.size);
    const view = await read(info.offset, info.length);
    const db = [], groups = new Map();
    let entries = 0, pos = 0;
    for (let i = 0; i < info.count; i++) {
      check(pos + 46 <= info.length && u32(view, pos) === 0x02014b50);
      check(u16(view, pos + 34) === 0, split);
      const nameLength = u16(view, pos + 28);
      const extra = pos + 46 + nameLength;
      const end = extra + u16(view, pos + 30);
      const next = end + u16(view, pos + 32);
      check(nameLength && next <= info.length);
      const name = decoder.decode(new Uint8Array(view.buffer, pos + 46, nameLength));
      if (!name.endsWith('/')) {
        const [bytes, packed, at] = detail(view, pos, extra, end);
        check(at + 30 + packed <= info.offset);
        if (name.startsWith('db/')) {
          check(!(u16(view, pos + 8) & 1) && !u16(view, pos + 10) && packed === bytes, protectedDb);
          check(db.length < 1024, '数据库文件超过 1024 个，请使用本地检查脚本。');
          db.push(await database(read, at, bytes, info.offset));
        } else if (name.startsWith('files/')) {
          const folder = /^files\/([0-9])\//.exec(name)?.[1] || '其他';
          const row = groups.get(folder) || { folder, count: 0, bytes: 0 };
          row.count++;
          row.bytes += bytes;
          check(Number.isSafeInteger(row.bytes));
          groups.set(folder, row);
        } else throw new Error('此 ZIP 的目录结构与 QQ 备份不一致。');
        entries++;
      }
      pos = next;
    }
    check(db.length, '未找到 db/ 数据库条目，无法识别为该类 QQ 备份。');
    const files = [...groups.keys()].sort().map(key => groups.get(key));
    return { bytes: file.size, entries, db, files, modified: modified(file.lastModified), format: info.format };
  };
})();
