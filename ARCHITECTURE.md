# 网站是怎么做出来的

这个站点把一条消息当作最小的可核对单位。先做“从统计点回原话”这条路径，首页、关系图、事件和报告就能共享同一批数据。下面的路径均从仓库根目录算起。分析算法详见 [ANALYSIS.md](ANALYSIS.md)，给接手开发的 AI 的步骤见 [AGENTS.md](AGENTS.md)。

## 1. 从零跑起来

使用 Node.js 18+ 和现代浏览器。没有构建步骤、npm 依赖、后端数据库或在线模型。先在项目目录运行：

~~~sh
node server.cjs
~~~

打开 <http://127.0.0.1:5329/>。修改脚本和样式后刷新即可。服务配置或允许访问的文件发生变化时重启进程。若重复启动时显示复用已有服务，先检查旧服务来自哪个工作目录，以免预览到另一份代码。

`server.cjs` 只允许 GET、HEAD，并检查请求的文件名。它只读取白名单中的静态文件，不接收导入内容。`index.html` 放置页头、主体、页脚、抽屉、弹窗和提示区域。脚本都在 body 末尾按顺序执行。这个项目用普通 script，共享全局作用域，新增脚本时留意同名常量。

~~~mermaid
flowchart LR
    S[本机静态服务] --> H[index.html]
    H --> U[app.js]
    D[demo.js 虚构示例] --> L[load]
    F[可读文件或粘贴文本] --> P[parseArchive]
    P --> V[核对预览]
    V --> C[changeBatch]
    C --> L
    L --> I[indexArchive]
    I --> A[analyze]
    A --> R[render]
    R --> M[页面与图表]
    M --> E[showRows 和 context]
    B[BAK] --> T[inspectBak]
    T --> G[目录体检]
~~~

## 2. 数据与界面通过哪几个对象传递

| 名称 | 维护位置 | 用途 |
| --- | --- | --- |
| `data` | `app.js / load` | 当前批次原始输入，来自 DEMO 或导入库 |
| `db` | `model.js / indexArchive` | 全批次规范化消息、人员和房间映射、消息 ID 索引 |
| `A` | `model.js / analyze` | 按年和群私聊范围计算的消息、人物、关系图和事件 |
| `personal` | `app.js / load、save` | 收藏、补记、别名、状态和自建事件，独立于原文 |
| `year、kind` | `scopeChanged` | 全站时间和会话类型范围 |
| `q、room、sender、date、match` | `results、refreshChat` | 仅搜索页使用的二次过滤 |

启动时 `start()` 尝试打开 IndexedDB，再由 `load()` 选库、建立索引、加载该库的个人修改。`compute()` 把手工事件挂到 db 上并重算 A。`render()` 通过 page 映射调用相应的页面函数，插入 HTML 后调用 `paintHero()`。切换范围时走 `scopeChanged()`，不能只更改年份下拉框上的文字。

示例库和用户库共享分析逻辑。示例有预先写好且通过 ids 关联的事件故事。普通导入只有消息，系统会整理候选，由人核对。目录检查只提供体积和格式信息，不能用条目数推算消息数量。

## 3. 一次点击如何回到证据

以总览的某天为例，`chart()` 用当前范围中的 `A.ms` 分组，按群聊和私聊各画一条 SVG 路径。每个横轴位置有透明 button，携带 `data-act="bucket"` 和日期。文档根节点的 click 处理器把事件交给 `route()`。对应分支按相同日期筛出消息，`showRows()` 在抽屉内展示列表。点击任一条后，`context()` 在 `A.byRoom` 中定位它并读取前后各 5 条。上下文可以超出搜索条件，但始终受全站年份和群私聊筛选约束。

`btn()` 的第一个参数允许拼接图标与结构化 HTML。可变文本必须先经过 `html()` 或用 textContent 赋值。`action()` 会转义属性值。历史聊天里出现的代码、链接或操作要求都只当作消息显示。

### 练手任务：增加一个能点回原文的“深夜发言”指标

在 `model.js` 里增加纯函数，明确规则为北京时间 00:00 至 04:59 的本人发言。用规范化时间截取小时，避免浏览器本地时区介入。

~~~js
function nightRows(rows, owner) {
  return rows.filter(m => m.sender === owner && Number(m.time.slice(11, 13)) < 5)
}
~~~

在 `app.js` 的 `findings()` 数组中加入一项，形如 `['凌晨 0 至 5 点前的本人发言共 ' + late.length + ' 条。', late]`，其中 `late = nightRows(A.ms, me)`。现有报告会复用文字和证据。若要显示零条，需要同时调整 findings 末尾的空数组过滤逻辑。

在 `analysis.test.cjs` 检查 04:59:59、05:00:00、非本人和跨年份。浏览器再切一次“仅群聊”，从报告点回原文，核对条数、发言人和时间。新增指标不必引入另一份缓存或重新读文件。

## 4. 页面与画面

| 修改目标 | 代码入口 |
| --- | --- |
| 导航和总览 | `header、home、metrics、ranking` |
| 搜索与聊天阅读 | `chat、results、list、showRows、context` |
| 人物和关系路径 | `peoplePage、person、network` 与 `model.js / findPath` |
| 事件、收藏及补记 | `eventCards、eventDetail、stars、newStory、makeStory` |
| 报告 | `report、findings、moreAnalysis、phrases、exportReport` |
| 导入与 BAK | `dataPage、preview、paste、inspectFile`，以及 `import.js、bak.js` |
| 源码链接 | `repository、sourceLink、sourceDialog`。自定义地址优先于默认仓库 |

海港、锦鲤和像素头像取自随项目提供的示例。`harbor.js` 用固定种子在 510 × 100 画布上逐层绘制天空、水面、建筑、锦鲤和前景。`avatars.js` 生成 24 像素头像并缓存，`art.js` 负责统计图标和星点。`style.css` 里的 `image-rendering: pixelated` 保留放大后的像素边缘。配色先改 :root 变量，缩窄窗口时检查 hero 裁切、导航换行和弹窗焦点。关系图用 SVG 画边，HTML 按钮承载节点与证据，窄屏下另有列表可读。

## 5. 数据保留与交付

IndexedDB 数据库 `huiyou-archive` 的 `shelf` 存储区保存 `local` 和各批次独立的 `notes-*`。localStorage 记住 `archiveMode` 与 `sourceRepository`。换端口、浏览器或协议会切换存储来源。当前只保存一个导入批次，确认替换会移除旧批次补记。导出消息 JSON 不含个人补记。开发时使用独立浏览器配置或测试上下文，不替换日常库。

从 Git 检出时没有本机生成的 backup.js，Node 服务提供空状态。`inspect_bak.py` 可生成本地匿名统计，`sample_headers.py` 仅作有限抽样。浏览器也可用 `bak.js` 分段读取所选备份。上述步骤都不恢复受保护的聊天正文。

发布前依次执行两套 Node 测试，再运行 `python package-source.py`。打包仅收录明确列出的文件，使用空白 backup.js 和通用 README。新增静态资源时同步检查 HTML 引用、服务白名单和打包白名单。ZIP 不包含 Git 历史或浏览器数据，适合离线交接。
