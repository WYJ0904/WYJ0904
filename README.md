# TheWYJ

## 开源项目 · Open source

**应用**　[Aeris](https://github.com/WYJ0904/thewyj.uk) · [DS](https://github.com/WYJ0904/DS) · [Aeris × DS](https://github.com/WYJ0904/thewyj.uk/tree/main/extensions/aeris-ds) · [Steam 选购助手](https://github.com/WYJ0904/steam-helper)

**游戏与互动**　[裂痕档案](https://github.com/WYJ0904/game1) · [下课见 · 引擎](https://github.com/WYJ0904/after-the-bell-engine) · [互动实验室](https://github.com/WYJ0904/interactive-lab)

**Minecraft**　[Littoral](https://github.com/WYJ0904/littoral) · [Littoral World](https://github.com/WYJ0904/littoral-world) · [Aerolith](https://github.com/WYJ0904/aerolith) · [Dynamics](https://github.com/WYJ0904/dynamics) · [Tempest](https://github.com/WYJ0904/tempest) · [Terra](https://github.com/WYJ0904/terra) · [Surface](https://github.com/WYJ0904/surface)

**工具与网站**　[Code Clock](https://github.com/WYJ0904/code-clock) · [Base64 Tools](https://github.com/WYJ0904/base64-tools) · [TheWYJ](https://github.com/WYJ0904/WYJ0904)

## 导航站 · Portfolio V4.0

TheWYJ 中英文作品集、开源项目与软件发行中心。

Bilingual portfolio, open-source directory and software releases. [Browse releases](https://www.thewyj.uk/#releases).

Use Node.js 22+ and run `node preview.mjs` to preview locally. The public edition uses placeholder media and links to the hosted games. Code in this repository is distributed separately from film, artwork and game assets.

[开源与下载](https://www.thewyj.uk/#releases) · [11 款互动作品源码](https://github.com/WYJ0904/interactive-lab)

[官网](https://www.thewyj.uk/) · [GitHub](https://github.com/WYJ0904/WYJ0904) · [MIT](LICENSE) · [第三方致谢](THIRD_PARTY_NOTICES.md)

## 使用与验证

Node.js 22+，无需安装 npm 包。运行 `node preview.mjs`，打开 http://127.0.0.1:4321/ 。`node build.mjs` 根据 content.json 生成 public 页面。使用 `node --test tests/download.test.mjs` 在模拟绑定上测试下载流程。

开源版基于 V4.0 首页，媒体采用占位图。更换 public/assets 下的素材并更新 content.json。WUHAN 视频和原始图像不随仓库分发。互动作品链接指向官网。两套下载接口在 functions/api 下。整合包的测试需先将 LW_RELEASE_ZIP 设为官网提供的原始 Littoral World 3.0 完整 ZIP 路径。自建时按有权分发的文件设置对象路径、分片长度与校验值。

在独立 Pages 项目上部署时，从根目录运行 `wrangler pages deploy public --project-name YOUR_PROJECT`，保留同级 functions。自建下载服务需准备 DOWNLOAD_DB (D1，空库使用 migrations)、DOWNLOAD_BUCKET (R2，自备有权分发的文件)、Turnstile 和 .env.example 中的配置。用平台密钥管理功能提供私密值。direct-upload-worker.mjs 与 direct-upload-routes.json 是同一套接口的直接上传版本，改动接口时应同步维护。不要用此快照覆盖现网。

## 更新目录

在 `content.json` 中，`projects` 保存主作品及对应的 `en` 译文，`catalog` 管理分类与项目入口。`project` 引用已有作品，`repo` 是 WYJ0904 名下的仓库或真实子目录。`release` 必须对应已发布的 v 标签，`version` 仅显示已确认的版本。源码发行与 Android 安装包分开标注，浏览器商店通过审核之前仅提供扩展源码。构建后检查中英文、深浅主题及下载弹窗。

## 维护

当前公开源码按需维护。请先阅读 [贡献说明](CONTRIBUTING.md)，安全问题请[私下报告](SECURITY.md)。
