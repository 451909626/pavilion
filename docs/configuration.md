# 兰亭主页配置 v1

单文件主页与新标签页扩展共用 `site.json`。从“管理入口”导出即可备份，换浏览器时选择“导入配置”。[两条示例入口](../examples/pavilion.json) 可以直接导入，地址均为虚构，使用前请替换。仓库中另一个 [演示网络](../examples/site.json) 带有 `demo: true`，仅供构建只读演示。

## 一条书签就能用

```json
{
  "version": 1,
  "id": "my-home",
  "title": "我的网络",
  "services": [
    {
      "id": "files",
      "name": "文件中心",
      "scope": "lan",
      "url": "https://files.home.example:5001/",
      "icon": "folder",
      "pinned": true
    }
  ]
}
```

前三个字段是必填项。省略 `services` 就是一张空白主页。只使用书签时无需登记设备、站点或数据源。

| 顶层字段 | 含义 |
| --- | --- |
| `version` | 整数 `1`，独立于软件版本和采集接口版本 |
| `id` | 主页的稳定标识，浏览器据此区分不同主页的星标 |
| `title` | 主页标题，可修改 |
| `services` | 入口数组。先显示星标，组内保留登记顺序 |
| `appearance` | 可选外观。`garden` 用于诗词版，`scroll` 用于画卷版 |
| `network` | 可选静态拓扑。含站点、设备、连接与 DNS 后缀 |

所有 `id` 长 1 至 63 个字符，以小写英文字母或数字开头，其余位置还可用 `-` 和 `_`。保留字为 `constructor`、`prototype`。同一数组内的 ID 必须唯一。修改名称不用改 ID。名称、标题、说明等普通文本不可为空，最长 2048 个字符。

## 入口

| `services[]` 字段 | 规则 |
| --- | --- |
| `id`、`name`、`scope` | 必填。`lan` 表示局域网，`private` 表示私域 |
| `url` | 可含端口和路径的完整 HTTP(S) 地址。省略时点击只查看详情 |
| `icon`、`description` | [本地图标名称](../pavilion/static/icons.js)和说明。常用图标有 `folder`、`terminal`、`router`、`book`、`house`、`pulse` |
| `pinned` | 布尔值，初始星标。未填写时默认不标星 |
| `host` | 可选，入口所在设备的 ID |
| `steps` | 可选路径数组。每步必填 `name`，可附 `detail` 和指向设备 ID 的 `device` |
| `tracked` | 布尔值。适用于静态快照中的虚拟服务关联。单文件和扩展不启动采集 |

地址不接受登录信息、查询参数、片段、空白字符或反斜杠。请勿在路径或其他字段中保存密码、令牌和订阅密钥。配置是明文文件。导入、校验与构建不会主动访问已登记的服务。

## 外观

下例将时钟改为 12 小时制，打开曲水并将其浓淡调至 48%。要保留已有入口，请只复制 `appearance` 到原配置中。

```json
{
  "version": 1,
  "id": "my-home",
  "title": "我的网络",
  "appearance": {
    "garden": {
      "clock": "h12",
      "layers": {"stream": true},
      "levels": {"stream": 48},
      "showPoem": false
    }
  }
}
```

| `appearance.garden` 字段 | 可选值 |
| --- | --- |
| `tone`、`clock` | 明暗为 `auto`、`day` 或 `night`。时钟为 `h24`、`h12` 或 `off` |
| `layers` | `bamboo` 竹影、`pavilion` 远亭、`stream` 曲水，分别为布尔值 |
| `levels` | 同名景物的独立浓淡，整数 0 至 100。关闭景物时保留该值 |
| `showPoem` | 布尔值。开启后从诗泉获取，失败时留空。关闭后停止取诗 |
| `placement` | `side` 竖排或 `below` 横排。窄屏自动横排 |
| `frequency`、`hours` | `refresh` 每次刷新、`hourly` 按小时、`daily` 每天。间隔为 1 至 24 的整数，仅按小时时生效 |
| `font` | 字体族名称，最多 120 个字符。空字符串使用霞鹜文楷 |

画卷版用 `appearance.scroll` 保存时辰、节令、墨色、画幅、动效、时钟、密度、纸纹与各景物开关。全部选项见 [JSON Schema](../pavilion/site-v1.schema.json) 的 `scroll` 定义。配置中的另一套外观会随文件保留，不会切换当前页面的版本。

- **导入 JSON** 会先校验并请求确认。确认后替换入口、星标和网络资料，只改动当前版本中明确填写的外观字段。未提供外观时保留当前偏好。取消或校验失败后原配置不变。
- **导出 JSON** 保存当前外观和已导入的另一套外观。文件不含诗句缓存、字体列表、字体文件、实时观测、采集凭据或搜索内容。
- **另存个人主页** 将入口和外观写进 HTML。打开已保存或从配置构建的页面时，以文件为默认值，当前浏览器已保存的偏好优先。单文件版刷新前要另存或导出才能带走新增的入口。
- **新标签页扩展** 在当前浏览器本地保存。更换浏览器或卸载前请导出备份。

诗词版的默认值与请求范围详见[诗词与背景](poetry.md)。画卷版使用 `localStorage` 的 `pavilion:look`。同一存储空间内的标签页会跟随更改。“还原默认”只重置外观。

时钟和时辰使用本机时间。节气按 2001–2099 年的日期公式估算，其他年份按月份选择季节。农历由浏览器提供，缺少相应支持时省略农历，夜景使用满月。所有计算均在本地完成。

## 可选网络资料

下面的 `files` 入口通过 `host` 关联家中的 `nas` 设备。

```json
{
  "version": 1,
  "id": "my-home",
  "title": "我的网络",
  "services": [
    {"id": "files", "name": "文件中心", "scope": "lan", "host": "nas", "url": "https://files.home.example/"}
  ],
  "network": {
    "sites": [{"id": "home", "name": "家"}],
    "devices": [{"id": "nas", "name": "存储设备", "site": "home", "mode": "both"}]
  }
}
```

- `sites[]` 用 `id`、`name` 定义家、办公室、机房等逻辑站点。可选的 `side` 为 `left` 或 `right`。
- `devices[]` 必填 `id`、`name`。`site` 指向站点 ID，`lan` 记录地址，`access` 记录访问说明。`mode` 可为 `both`、`outbound`、`unknown`，分别表示双向发起、仅主动发起且可接收响应、尚未登记。站点与设备也可附 `icon`、`description`。
- `links[]` 的 `from` 和 `to` 必须是两个不同的已登记设备 ID。`label` 必填，说明这条静态连接。
- `suffix` 为可选 DNS 后缀。发现设备不会自动为它生成可访问的 URL。

## 校验和迁移

文件采用 UTF-8 JSON。浏览器导入上限为 1 MiB。使用 [Draft 2020-12 规范文件](../pavilion/site-v1.schema.json) 可在编辑器中检查结构。兰亭还会检查标识重复、地址格式、引用对象和自连接。内置校验无需联网或安装依赖。

旧版没有 `version`。读取时将原来的 `suffix`、`sites`、`devices`、`links` 收入 `network`，保留入口和标识。导出时统一使用 v1。只读演示的 `demo` 标记不写入个人配置。不认识的版本或字段会被拒绝，以免悄悄丢失资料。旧版兰亭看不懂 v1，升级前请保留旧文件。

也可以在源码根目录用 Python 检查文件，或另写一份升级后的副本。第一行只检查，第二行要求目标文件尚不存在。

```sh
python3 -B -m pavilion config ../my-network/site.json
python3 -B -m pavilion config ../my-network/site.json --output ../my-network/site-v1.json
```

## 状态数据

[status.json](../examples/status.json) 是完整的虚构示例。构建静态网页时通过 `--status` 读取。快照文件采用版本 1 格式。

| 字段 | 含义 |
| --- | --- |
| `version`、`sampledAt` | 固定为 1 的版本号，以及 Unix 时间戳（秒） |
| `nodes` | 以设备 ID 为键，值为 `ip`、`v6`、`os`、`tags`、`online`。未知状态用 `null` |
| `services` | 以服务 ID 为键。虚拟地址 `ip`、`v6`，主路由列表 `route4`、`route6`，状态 `state` 和主机 `owner` |
| `sources` | 以观测设备 ID 为键。值为 `{at, peers}` 或 `null`。`peers` 记录每个活动对端的连接方式 |
| `collector`、`pending` | 汇总设备和本轮尚未返回的观测点。汇总设备与其他观测点间的连接可能包含采集流量 |
| `exitOptions`、`subnetRoutes` | 当前可见的出口节点数和子网路由 |

服务状态为 `ok` 时，两个地址族须指向同一个唯一的主机。`partial` 表示单栈，`split` 表示主机不一致或不唯一，`missing` 表示未见主路由。已跟踪服务未出现在样本中时标记 `absent`。无法确认主机或主机与登记值不符时，页面会隐藏进一步的内部转发步骤。

每个观测点只报告活动对端，连接方式为 `direct`、`derp`、`peer` 或 `unknown`。两端报告冲突显示为“观测不一致”。新设备进入“待分组”。已有设备本轮不可见时状态为未知。观测点覆盖范围之外的活动无法判断。

本版只从本地文件读取静态快照。自行生成快照时，请按 [config.py](../pavilion/config.py) 的字段范围过滤数据。原始命令输出可能包含敏感信息，请勿嵌入网页。

## 增加视图

在 [views/](../pavilion/static/views/) 中实现渲染函数，在 [page.py](../pavilion/page.py) 的 `build_page` 中登记共用脚本和样式，再在 [app.js](../pavilion/static/app.js) 添加导航。两套首页各自的模块清单为 `SCROLL` 和 `GARDEN`。视图无需访问采集器。

[almanac.js](../pavilion/static/almanac.js) 处理时钟、历法和题字，[scene.js](../pavilion/static/scene.js) 绘制画卷，[studio.js](../pavilion/static/studio.js) 管理外观。相关样式见 [scene.css](../pavilion/static/styles/scene.css) 和 [studio.css](../pavilion/static/styles/studio.css)。新增模块应在启动阶段再修改页面，便于 [editor.js](../pavilion/static/editor.js) 先复制干净的单文件模板。

诗词版使用独立的[外观面板](../pavilion/static/garden/studio.js)和[面板样式](../pavilion/static/styles/garden-studio.css)。[诗词模块](../pavilion/static/garden/poetry.js)负责主页诗句、全诗与轮换计时。[字体选择](../pavilion/static/garden/fonts.js)只在用户展开下拉框并已授权时读取本机字体列表。
