"""在本脚本旁创建仅含网站、虚构示例及通用说明的 huiyou-source.zip。"""
from io import BytesIO
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent
PREFIX = "huiyou-archive/"
OUTPUT = ROOT / "huiyou-source.zip"

# 不遍历目录。新增站点依赖时，需在此明确加入文件名。
SOURCES = (
    "index.html", "style.css", "icons.js", "demo.js", "harbor.js", "avatars.js",
    "bak.js", "import.js", "model.js", "art.js", "app.js", "sample.jsonl",
    "server.cjs", "启动档案馆.cmd", "LICENSE", "首页预览.png",
    "inspect_bak.py", "sample_headers.py", "package-source.py",
    "parser.test.cjs", "analysis.test.cjs", "AGENTS.md", "ARCHITECTURE.md", "ANALYSIS.md",
)
README = """# 洄游档案 · QQ 聊天时光馆

一座在自己电脑上运行的聊天档案馆。用记得的半句话寻找上下文，在关系图里查看两个人的往来，把散落在不同会话的原话整理成事件。每个统计都尽量提供返回原文的入口。

![洄游档案的虚构示例首页](首页预览.png)

## 给开发者和下一位 AI

| 想知道什么 | 从哪里读起 |
| --- | --- |
| 聊天怎样清洗、去重、分段、建图和复算 | [聊天分析方法](ANALYSIS.md) |
| 网站怎么制作，页面如何跳回原文，怎样增加新指标 | [网站架构与制作步骤](ARCHITECTURE.md) |
| 交给 AI 接着做时，应先看哪些代码、如何测试 | [AI 开发指南](AGENTS.md) |

第一次接手可以先读 AGENTS.md，然后用 sample.jsonl 重现“下雨 车站”示例。仓库中只有虚构聊天。可以在数据管理中导入自己的 QQ 文本、JSON 和 JSONL，单批最多 16 MiB、50,000 条。目前只保留一个导入批次。BAK 工具仅检查目录和文件头，不能恢复聊天正文。

## 快速体验

需要 Node.js 18 或更高版本及现代浏览器，无需安装 npm 依赖。

~~~sh
git clone https://github.com/Deeps-Touch/huiyou-archive.git
cd huiyou-archive
node server.cjs
~~~

打开 [本地档案馆](http://127.0.0.1:5329/)。也可以下载 ZIP 解压后进入项目目录。

## 启动与停止

- Windows 用户双击「启动档案馆.cmd」，等待默认浏览器打开首页。
- 也可以在工程目录打开终端，运行 node server.cjs，再访问 http://127.0.0.1:5329/ 。
- 服务仅监听本机地址。请保留终端窗口，退出时按 Ctrl+C 或关闭启动窗口。
- 若提示找不到 Node.js，请确认终端可运行 node --version。若端口被占用，请先关闭占用该端口的服务。

## 第一次使用

打开示例库，搜索「大肥鱼」，从人物档案或关系图谱查看往来记录。进入事件簿可回看关联的原话。
在「数据管理」中可选择 sample.jsonl 验证导入，本人账号填 me。该文件是独立的小样本。
网站数据保存在当前浏览器的本地站点存储中。请使用同一浏览器配置和地址再次访问。
清除站点数据前，请先保留需要的资料。源码压缩包不会备份浏览器中的导入库和补记。

## 备份检查与开发

- BAK 检查用于识别支持的 ZIP 目录和数据库文件头，不能直接还原聊天正文。
- 可选的 Python 3 脚本 inspect_bak.py 接受单个备份文件路径，并将统计写入同目录的 backup.js。
  sample_headers.py 对指定备份进行抽样识别。日常浏览不需要运行这些脚本。
- 在工程目录运行 node parser.test.cjs 和 node analysis.test.cjs 可检查导入和分析逻辑。
- 如需重新打包，请运行 python package-source.py。脚本只收录列明的源码、示例和预览，
  并重新生成通用说明及空白备份状态。请保持示例和预览仅含虚构数据。
- LICENSE 为 Lucide 与 Feather 图标的许可说明。
"""
IGNORE = """# 本机数据、检查报告与导出
backup.js
*.bak
*.db
*.db-*
*.sqlite*
*.zip
*.log
*.csv
*.json
*.jsonl
!sample.jsonl
*.txt
data/
private/
exports/
__pycache__/
node_modules/
.env*
"""


def contents():
    """从固定文件名单读取源码，三个本地配置文件均由常量替代。"""
    files = {}
    for name in SOURCES:
        path = ROOT / name
        if path.is_symlink() or not path.is_file() or path.resolve().parent != ROOT:
            raise ValueError(f"缺少源码或文件指向工程之外：{name}")
        data = path.read_bytes()
        if name.endswith(".cmd"):
            lines = data.decode("utf-8-sig").splitlines()
            # 仅保留当前用户目录和 PATH 回退，不携带固定盘符下的用户目录。
            lines = [line for line in lines if not re.search(r"(?i)[a-z]:[\\/]+users[\\/]", line)]
            data = ("\r\n".join(lines) + "\r\n").encode("utf-8")
        files[name] = data
    files["backup.js"] = b"window.BACKUP=null;\n"
    files["README.md"] = README.encode("utf-8")
    files[".gitignore"] = IGNORE.encode("utf-8")
    return files


def main():
    files = contents()
    buffer = BytesIO()
    with ZipFile(buffer, "w", compression=ZIP_DEFLATED, compresslevel=9) as archive:
        for name, data in files.items():
            archive.writestr(PREFIX + name, data)
    with ZipFile(buffer, "r") as archive:
        if archive.namelist() != [PREFIX + name for name in files] or archive.testzip() is not None:
            raise ValueError("压缩包校验失败。")
    size = OUTPUT.write_bytes(buffer.getvalue())
    print(f"{OUTPUT.name} · {len(files)} 个文件 · {size} 字节")


if __name__ == "__main__":
    main()
