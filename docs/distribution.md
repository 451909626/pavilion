# 交付方式

首版的两个交付物是独立 HTML 和 Chromium 新标签页扩展，均从空白配置启动。v0.1.0 使用带诗词的简约首页。运行 `python3 -B -m pavilion package --poetry --extension` 即可生成两份文件和校验清单，输出目录为 `dist/poetry/`。命令只写本地文件。

这两个包都不包含实时采集客户端或诗集。默认开启诗词，首次打开主页时浏览器会从[诗泉](https://poetry.palemoky.com/)取诗。关闭诗词即可停止请求。取诗失败不影响添加入口、搜索或地址簿。导入的设备、关联主机或路径可以在本地生成拓扑。“活动”可通过源码中的虚构快照示例体验。离线示例、快照和实时服务不随首版安装包分发。

## 本地打包

```sh
python3 -B -m pavilion package
python3 -B -m pavilion package --extension
```

第一条命令只需要 Python，生成空白的 `dist/pavilion.html`。第二条命令还需要 ImageMagick 7 的 `magick` 命令，用于生成浏览器图标。它会生成同一份 HTML 以及 `dist/pavilion-extension.zip`。`dist/SHA256SUMS` 只列出本次打包的文件，便于在 `dist/` 中使用 `sha256sum --check SHA256SUMS` 核对。

打包命令不接受个人配置参数，不会扫描整个输出目录。发布前仅挑选校验清单中的目标文件，切勿直接上传整个 `dist/` 或个人导出的网页。

## 单文件版

如需[诗词版](poetry.md)，在上述命令中加入 `--poetry`。产物和对应的校验清单写入独立的 `dist/poetry/`。默认画卷版沿用原目录。

从 [GitHub Releases](https://github.com/451909626/pavilion/releases/tag/v0.1.0) 下载。打开 `pavilion.html`，选择“添加入口”或者“导入配置”。编辑后选择“另存个人主页”，浏览器会下载 `pavilion-home.html`，再把这个新文件设为主页。

[浏览器对本地文件的存储行为可能不同](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)。个人版使用显式下载保存入口，原文件不会被覆盖。升级时先导出 `site.json`，再用新版导入。新版接受无版本号的旧文件，导出的 [v1 配置](configuration.md) 包含外观和网络地址。旧版无法读取新版文件，请保留原备份。共享演示应使用 `python3 -B -m pavilion build` 生成的虚构示例。

## Chrome 和 Edge

扩展包使用 Manifest V3，单一用途是将新标签页替换为个人网络导航。脚本、样式和图标随扩展一起分发。仅申请 `storage` 权限。配置保存在 `chrome.storage.local` 中，建议升级或卸载前导出备份。搜索范围限于已配置的服务、设备和地址。

1. 从发布页下载扩展 ZIP，解压到一个方便长期保留的目录。
2. 在 Chrome 打开 `chrome://extensions`，启用开发者模式。点击「加载已解压的扩展程序」，选择其中含 `manifest.json` 的目录。
3. 新建标签页，添加入口或导入配置。升级和卸载前，请先导出配置。
4. 需要移除时，在浏览器的扩展管理页找到「Pavilion · 兰亭」并点击移除。

本次只发布手动安装包。已在 Chrome 验证解压加载。Edge 用户可以通过 `edge://extensions` 试用，尚未进行 Edge 实机验证。

## 许可与隐私

两种分发文件均带有 [MIT 许可](../LICENSE)和内嵌字体的许可。参阅[素材与许可](../THIRD_PARTY_NOTICES.md)及[隐私说明](privacy.md)。
