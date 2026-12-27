# 发布前检查

从拟发布的 Git 标签或提交创建干净的源码副本。只发布前端和本地构建工具，确认归档中没有私有配置、服务端实现或采集程序。

## 准备公开的内容

- 保留源码、文档、测试、工具、虚构示例。
- 真实配置、设备标识、登录名、主机密钥、快照、日志、截图、导出的 SVG 和个人网页留在仓库之外。若展示界面，使用未改动的演示数据重新生成。
- 只提交已核对的文件。`.gitignore` 无法清除已跟踪文件和过去的提交。

## 可重复检查

在独立目录中构建默认示例，关闭网络也应能浏览全部视图。打包扩展需要 ImageMagick 7。浏览器测试需要本机安装 Chrome 或 Chromium。

```sh
python3 -B -m pavilion build
python3 -B -m unittest discover -s tests
python3 -B tools/check_public.py
python3 -B tests/browser_smoke.py
python3 -B -m pavilion package --poetry --extension
(cd dist/poetry && sha256sum -c SHA256SUMS)
```

在 Git 工作树中检查将提交的内容。

```sh
git status --short
git diff --cached --stat
git diff --cached
python3 -B tools/check_public.py --index
```

默认检查源码树，跳过构建输出、依赖与常见缓存。`--index` 只读 Git 索引中的所有文件版本，也检查已跟踪的构建产物。检查包括个人域名、局域网地址、凭据特征、示例地址和意外文件。工具只输出命中类型和路径。它无法识别所有敏感描述，也不检查 Git 历史、提交作者或托管平台上的附件。

## 发布决定

1. 核对所有历史提交、分支、标签、作者邮箱和计划发布的附件。若曾泄露真实凭据，先撤销或轮换。
2. 核实代码、图标和其他素材的来源及许可，确认 HTML 和扩展内含项目及字体的许可文本。
3. 使用虚构配置完成干净环境验证，核对发布说明中的功能范围和未验证项，再决定仓库可见性及版本标签。

4. 单独上传 `dist/poetry/` 中的 `pavilion.html`、`pavilion-extension.zip` 和 `SHA256SUMS`。发布后从未登录的客户端复核源码归档、下载内容和校验值。
