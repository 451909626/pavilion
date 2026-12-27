# Pavilion · 兰亭

A local-first browser start page for home and private networks.

把家里的路由器、文件中心和私域中的开发环境放在同一张浏览器主页上。按 `/` 搜索服务、设备或地址，按回车打开。无需注册、部署服务器或安装 Tailscale。

## 下载与使用

| 使用方式 | 下载 | 第一次打开 |
| --- | --- | --- |
| 独立主页 | [pavilion.html](https://github.com/451909626/pavilion/releases/download/v0.1.0/pavilion.html) | 用浏览器打开。添加入口后点「另存个人主页」，再把下载的 `pavilion-home.html` 设为主页。 |
| Chrome 新标签页 | [pavilion-extension.zip](https://github.com/451909626/pavilion/releases/download/v0.1.0/pavilion-extension.zip) | 解压，在 `chrome://extensions` 开启开发者模式，点「加载已解压的扩展程序」，选择含 `manifest.json` 的文件夹并保留它。 |

[v0.1.0 发布说明](https://github.com/451909626/pavilion/releases/tag/v0.1.0) · [SHA-256 校验清单](https://github.com/451909626/pavilion/releases/download/v0.1.0/SHA256SUMS) · [安装与备份](docs/distribution.md) · [隐私说明](docs/privacy.md)

两个版本都从空白主页开始。点「添加入口」填写名称和地址，也可以导入[示例配置](examples/pavilion.json)体验两个虚构入口。导入会替换已有配置，请先备份。扩展会自动在当前浏览器保存入口。

- **主页**可以标星常用服务，也可以按局域网和私域筛选。
- **地址簿**可以检索并复制设备和服务的地址。
- **静态拓扑**根据导入的设备、主机关联或路径绘制。首版只提供浏览器端和本地构建工具，不采集实时网络状态。
- **诗词**默认每天从[诗泉](https://poetry.palemoky.com/)获取，首次打开时即会发出请求。可以在「外观」中关闭。取不到诗时不影响搜索和打开入口。

## 从源码构建

使用 Python 3.10 或更高版本。打包扩展还需要 ImageMagick 7 提供的 `magick` 命令。在项目根目录运行以下命令，两个安装包和校验文件会写入 `dist/poetry/`。

```sh
python3 -B -m pavilion package --poetry --extension
```

只需要单文件版时可去掉 `--extension`。下载页面或扩展后，日常使用无需安装构建工具。

### 离线演示

```sh
python3 -B -m pavilion build
```

用浏览器打开生成的 `dist/index.html`。其中的站点、设备、地址和活动快照均为虚构数据。点击服务只会打开详情。

- **首页**支持搜索、星标、局域网与私域筛选。按 `/` 聚焦搜索，按 ↓ 选中首个匹配项，或直接按 Enter 打开它。按 Esc 清除搜索。
- **拓扑**提供设备、服务和访问路径三个视图。图上的箭头描述建连方向，曲线描述活动连接。设备图和服务图均支持导出 SVG。
- **活动**按设备对合并多个观测点的报告，可隐藏含采集流量的链路。
- **地址簿**按逻辑站点整理设备，区分局域网地址、设备地址和服务虚拟地址。

## 布置自己的兰亭

### 诗词版

本次发布的两个下载包都使用诗词版。用 `python3 -B -m pavilion build --poetry` 可以生成带示例入口的 `dist/poetry/index.html`。对已有个人配置执行 `build --site 路径 --poetry` 时，默认在配置旁写入 `poetry.html`。

右上角的设置可分别开关竹影、远亭和曲水，调整每幅画的浓淡。开启诗词时，主页从[诗泉](https://poetry.palemoky.com/)取诗，默认每天换一首，也可按小时间隔或每次刷新换诗。取不到诗时，诗句和署名自动隐藏，入口和搜索照常使用。点击诗句可读全篇，字体默认用[霞鹜文楷](https://github.com/lxgw/LxgwWenKai)，也可从下拉列表选择本机字体。详见[诗词与背景](docs/poetry.md)。

### 画卷版

从源码运行 `python3 -B -m pavilion package` 生成 `dist/pavilion.html`。画卷版无需联网取诗。

点页头的画笔打开“外观与动态”。可以选晨、昼、暮、夜，或让画卷跟随系统明暗或当地时间。节令、墨色、纸纹、画幅和卡片密度均可调整。想一打开就看到更多入口，可以试试“小品”和“紧凑”。选“素笺”可收起画卷，选“静”可停下动效。系统开启减少动态效果时，页面自动保持静止。

点朱印或水上流觞可换一句《兰亭集序》，点日月能切换时辰。开启动效后还可以点亭子亮灯、点水面泛起涟漪。外观偏好保存在当前浏览器，单文件版“另存个人主页”会一并带走当前外观。详见[外观与配置说明](docs/configuration.md)。

## 备份和迁移主页

在“管理入口”中选择“导出配置”，将入口、星标、可选网络资料和外观偏好保存到 `site.json`。单文件版和扩展都可以导入。旧版配置仍可直接使用，新导出采用 [兰亭主页配置 v1](docs/configuration.md)。[JSON Schema](pavilion/site-v1.schema.json) 可用于编辑器校验。

## 从配置文件构建只读主页

在仓库之外创建 `../my-network/site.json`，把下方示例里的地址换成自己的入口。

```json
{
  "version": 1,
  "id": "my-home",
  "title": "我的网络",
  "services": [
    {"id": "files", "name": "文件中心", "scope": "lan", "url": "https://files.lan.example/", "icon": "folder", "pinned": true}
  ]
}
```

```sh
python3 -B -m pavilion build --site ../my-network/site.json
```

生成的 `index.html` 与个人配置放在同一目录。把它设成浏览器主页即可。自定义配置不会混入演示数据。可复制 [v1 示例](examples/pavilion.json)，更换 `id` 和示例地址。`examples/site.json` 是单独的只读演示。星标按 `id` 保存在本机浏览器中。

需要静态快照时，可以再加 `--status ../my-network/status.json`。本版仅在本地读取静态文件。

## 目录与开发

| 位置 | 职责 |
| --- | --- |
| [pavilion/static/](pavilion/static/) | 主页框架、共用数据模型、交互和样式 |
| [pavilion/static/views/](pavilion/static/views/) | 首页、拓扑、活动、地址簿 |
| [pavilion/page.py](pavilion/page.py) 和 [config.py](pavilion/config.py) | 单文件生成、配置与状态校验 |
| [examples/](examples/) | 可公开的演示配置与快照 |
| [tests/](tests/) 和 [tools/](tools/) | 回归测试与发布前隐私检查 |

```sh
python3 -B -m unittest discover -s tests
python3 -B tools/check_public.py
python3 -B tests/browser_smoke.py
```

最后一条是可选的离线浏览器测试，使用普通用户和本地 Chrome 或 Chromium。构建示例和运行测试都不需要真实账户、网络设备或 SSH 密钥。

[配置与数据模型](docs/configuration.md) · [隐私说明](docs/privacy.md) · [发布前检查](docs/release.md)

## 隐私与反馈

个人配置、快照、导出图片和生成的个人网页均包含网络信息。请放在源码目录之外。项目不加载外部字体、脚本或站点图标，不自动访问已登记的业务服务。

欢迎使用 [GitHub Issues](https://github.com/451909626/pavilion/issues) 反馈问题。请使用虚构数据复现，避免公开真实域名、内网地址、个人主页或凭据。

## 许可

[MIT License](LICENSE) · Copyright (c) 2026 Cloud Yip

字体保留各自的许可。详见[素材与许可](THIRD_PARTY_NOTICES.md)。
