"""只读检查 QQ 备份，将匿名目录统计写到脚本旁的 backup.js。

用法：python inspect_bak.py "单个 .bak 文件或只包含一个 .bak 的目录"
仅接受带 db/、files/ 的 ZIP 备份。只读取 ZIP 目录、必要的结构头和
每个未压缩、未加密的 db/ 文件前 64 字节。不会解压、打开数据库或读取附件。
"""
import argparse
from datetime import datetime
import json
from pathlib import Path
import struct
from zipfile import ZIP_STORED, ZipFile


def database_header(raw, entry):
    if entry.compress_type != ZIP_STORED or entry.flag_bits & 1:
        raise ValueError("数据库条目已压缩或受保护，无法直接读取文件头。")
    raw.seek(entry.header_offset)
    header = raw.read(30)
    if len(header) != 30 or header[:4] != b"PK\x03\x04":
        raise ValueError("ZIP 本地文件头不完整。")
    flags, method = struct.unpack_from("<HH", header, 6)
    if method != ZIP_STORED or flags & 1 or entry.file_size != entry.compress_size:
        raise ValueError("ZIP 本地文件头与目录不符。")
    name_length, extra_length = struct.unpack_from("<HH", header, 26)
    raw.seek(name_length + extra_length, 1)
    count = min(64, entry.file_size)
    prefix = raw.read(count)
    if len(prefix) != count:
        raise ValueError("数据库条目截断。")
    return prefix


def inspect_backup(source):
    before = source.stat()
    db, groups = [], {}
    with source.open("rb", buffering=0) as raw, ZipFile(raw, "r") as archive:
        # ZIP64 locator precedes the 22-byte end record and optional comment.
        raw.seek(-(42 + len(archive.comment)), 2)
        is_zip64 = raw.read(4) == b"PK\x06\x07"
        for entry in archive.infolist():
            if entry.is_dir():
                continue
            parts = entry.filename.split("/")
            if parts[0] == "db":
                prefix = database_header(raw, entry)
                db.append({"bytes": entry.file_size,
                           "standard": prefix.startswith(b"SQLite format 3\x00")})
            elif parts[0] == "files":
                # 仅保留 0–9 的分桶号，不输出路径或文件名。
                folder = parts[1] if len(parts) > 2 and parts[1] in tuple("0123456789") else "其他"
                row = groups.setdefault(folder, {"folder": folder, "count": 0, "bytes": 0})
                row["count"] += 1
                row["bytes"] += entry.file_size
            else:
                raise ValueError("目录结构与本次 QQ 备份不一致，未生成统计。")
    after = source.stat()
    if (before.st_size, before.st_mtime_ns) != (after.st_size, after.st_mtime_ns):
        raise ValueError("检查期间文件发生变化，请重试。")
    if not db:
        raise ValueError("没有找到 db/ 文件。")
    return {
        "bytes": before.st_size,
        "entries": len(db) + sum(item["count"] for item in groups.values()),
        "db": db,
        "files": [groups[group] for group in sorted(groups)],
        "modified": datetime.fromtimestamp(before.st_mtime).strftime("%Y-%m-%d %H:%M"),
        "format": "ZIP64" if is_zip64 else "ZIP",
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    source = parser.parse_args().source
    if source.is_dir():
        candidates = list(source.glob("*.bak"))
        if len(candidates) != 1:
            parser.error("目录中需要恰好一个 .bak 文件，也可直接指定文件。")
        source = candidates[0]
    if source.suffix.lower() != ".bak" or not source.is_file():
        parser.error("请选择存在的 .bak 文件。")
    data = inspect_backup(source)
    output = Path(__file__).with_name("backup.js")
    output.write_text("window.BACKUP = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n",
                      encoding="utf-8")
    print(f"{data['format']} | {data['entries']} entries | {len(data['db'])} database headers")


if __name__ == "__main__":
    main()
