# 依赖与致谢

网站使用原生 JavaScript 和 Node.js 内置模块。下载接口依赖 Cloudflare Pages、D1、R2 和 [Turnstile](https://developers.cloudflare.com/turnstile/) 服务，客户端按需加载官方验证脚本，仓库不提供服务凭据。多域名构建使用 [esbuild](https://github.com/evanw/esbuild)（MIT），以及 [Aeris 的网关和兼容模块](https://github.com/WYJ0904/thewyj.uk)（AGPL-3.0-only 与 NOTICE）。

互动页源自 [Interactive Lab](https://github.com/WYJ0904/interactive-lab)。感谢各项目的开发者、素材创作者和工具维护者。目录中的商标、商店、游戏和外链项目归各自权利人，具体许可见各源码仓库。Minecraft 展示与模组是非官方项目，与 Mojang 或 Microsoft 无关联。浏览器扩展和游戏的运行依赖不随导航站分发。

[素材说明](ASSETS.md) · [作者署名](ATTRIBUTION.md)

## Planck.js

- [物理实验室](public/lab/physics/game-1.js) 内嵌 Planck.js 1.3.0，Copyright © 2024 Erin Catto, Ali Shakiba。
- [无限连锁反应](public/lab/chain/game-1.js) 内嵌 Planck.js 1.4.2，Copyright © 2025 Erin Catto, Ali Shakiba。

两份脚本均内嵌对应版本的 MIT 许可全文，并保留 Microsoft 辅助代码的原始声明。另见 [1.3.0 许可摘录](LICENSES/Planck-MIT.txt)。
