# A4 Memory（A4 纸记忆法背单词）

[English](./docs/README.en.md)

> **开源说明**：本仓库为前端开源项目，核心代码（`js/`、`css/`、`index.html` 等）完全开源。
> 后端服务（用户注册登录、云同步、管理后台）为私有闭源。
> `js/cloud.js` 云同步模块为私有模块，**不在公开仓库中**。
>
> **关于云同步**：公开仓库不含 `cloud.js`，源码构建无云同步功能。
> [GitHub Releases](https://github.com/k7tmiz/A4-Memory/releases) 中的桌面版和 Android 版通过 CI 注入了 cloud.js，**包含完整云同步功能**。

Demo：https://k7tmiz.com/words

[下载最新稳定版](https://github.com/k7tmiz/A4-Memory/releases/latest)

一个纯前端背单词工具：把单词随机排在 A4 纸上作为学习载体，核心目标是打破列表式的背书模式。每新增 1 个单词都会自动打开复习弹窗；普通学习轮在多页时默认只复习当前页，只有主动点击"复习本轮"时才复习整轮全部页。项目支持学习记录、状态聚合、词书导入、查词、发音、导出与 AI 生成词书。

## 功能概览

- A4 随机排版：单词随机落点，尽量避免重叠
- 多页 A4：普通学习轮默认从 1 页开始，写满后可在同一轮追加第 2/3/... 页
- 复习弹窗：自动复习（新增单词后立即打开，新词固定在第一张）/ 手动复习（复习整轮所有页），支持滑动标记、点击翻面；用户触发的弹层从实际控件展开并在关闭时回到来源
- 状态系统：已掌握 / 学习中 / 不会；尚未复习的词在纸面、进度清单与记录页单独显示为新词
- 轻量复习：按状态计算复习时间，记录页可聚合"待复习"
- 轮次类型：普通学习轮 / 已掌握复习 / 学习中复习 / 不会复习 / 待复习
- 学习记录：任务优先的今日复习与目标进度、紧凑轮次视图、状态视图、导出 CSV/PDF、生成复习轮；轮次详情和 A4 排版按需展开，桌面端和 Android 端会调用系统打印/保存为 PDF，Android JSON/CSV 导出会保存到下载目录
- 词书：内置 CET4 / CET6 / 西班牙语示例，支持 TXT/CSV/JSON 导入、JSON 导出和 GitHub 在线导入。单本不超过 1 MB、5000 个词，自定义词书最多 200 本
- 查词：本地优先、联网补充（MyMemory + dictionaryapi.dev）、西语动词变位、AI 补充
- 发音：Web 端使用 SpeechSynthesis；Android Tauri 端通过原生 TextToSpeech 桥接发音，支持 en/es/ja/ko/pt/fr/de/it/eo；在线模式支持 Microsoft Edge / Google 翻译，浏览器直连优先，未及时开始播放时尝试同源代理、另一在线源、已安装离线语音和系统语音；设置页始终展示离线语音包管理，桌面端和 Android 应用可按需下载英语/西语模型（Sherpa-ONNX），Web 端会明确提示平台限制
- 外观：学习、记录、设置常驻同一个无顶栏 App Shell，通过 History API 按底栏顺序横向切换；悬浮底栏使用滑动选中胶囊，离开学习视图时平滑收起「下一个单词」；设置采用学习、外观、发音、AI、账号五分类顶栏仪表盘（单一居中阅读栏与分组卡片；外观含视觉风格预览与明暗分段选择，账号含云同步、数据备份与版本信息；写入成功后提示「已保存」，失败时保留「未保存」提示），分类切换与记录页「轮次 / 状态」同为 Liquid Glass 滑动胶囊；记录突出今日任务与学习进度；桌面学习页 A4 水平居中，左栏为词书与常驻学习工具（带快捷键提示），右栏为本轮进度与「下一个单词」（底栏只保留导航）；复习可用方向键 ← ↓ → 标记，按钮标记与滑动共用飞出动画；切换明暗与视觉风格时整页交叉淡入，按钮、开关与分段选择带回弹过渡；平板宽度左栏固定、纸面右移；手机使用排版式页眉（词书名可点按切换，右侧为本轮计数与进度细线）、纸面操作与下拉「更多工具」菜单（与记录页工具菜单同构），底栏为 56px 图标加文字导航，弹窗以贴底面板滑入（复习弹窗为略高于中心的浮起卡片），复习按钮「不会 / 学习中 / 已掌握」与左右滑动方向一致，沉浸模式下纸面动态延伸至底栏上方；支持释义显示/隐藏、沉浸模式、减少动态效果、auto/light/dark 主题，以及三种视觉风格：纸本（暖白纸张与衬线墨字，默认）、极简（中性冷灰与柔和色块）、瑞士（网格、直角与朱红强调），每种风格均有浅色与深色；纸面单词按复习状态区分：已掌握淡化，不会以批注色标出
- 交互与平台 UI：学习页纸面和背景只接受纵向页面手势，禁止页面横向偏移、双击和双指缩放，复习卡仍支持横向标记；沉浸模式可从纸面工具栏直接退出；应用拥有的提示、选择器和实时模型列表使用统一应用内 UI，打印、文件选择、外部浏览器、OAuth 和软键盘保留系统界面
- 学习操作：首次打开直接进入纸面，可在工具菜单查看「用法介绍」。短屏或横屏可纵向滚动查看纸张底部。用 Tab 选中纸面单词，按 Enter 切换释义，按空格发音。开启复习翻面后，可在卡片上按 Enter 翻面，也可点「查看释义」。按 Page Up 和 Page Down 可上下滚动长释义。
- 备份：导出完整 JSON。恢复前会显示轮次和自定义词书数量，确认后覆盖本机数据。超过 64 MiB 的文件会在读取前提示内存用量。
- AI 生成词书：OpenAI / Gemini / DeepSeek / Custom。自定义 Base URL 只能使用 OpenAI、Gemini、DeepSeek、Anthropic、SiliconFlow 的官方接口；模型名可自由输入，也可使用当前会话内存中的 API Key 从服务商 `/models` 接口实时获取，不内置、缓存或回退模型列表
- 版本更新检测：自动检测 GitHub Release 新版本，桌面端会打开对应平台安装包，Android 端打开 Release 页面并提示点击 APK 文件

## 技术栈

| 组成部分 | 技术 |
|-----------|------|
| 前端 | 纯静态 HTML/CSS/Vanilla JS，无框架 |
| 桌面端 / Android | Tauri v2（Rust + WebView），与 Web 版共享前端代码 |
| 状态存储 | 浏览器 localStorage（学习记录与偏好）+ IndexedDB（自定义词书） |
| 云同步 | 后端 API + JWT（私有模块 `js/cloud.js`） |
| AI 接入 | OpenAI 风格 chat/completions API |

## 项目结构

```
A4-Memory/
├── index.html              # 持久 App Shell（学习 / 记录 / 设置视图）
├── records.html            # 学习记录深链兼容入口
├── settings.html           # 设置深链兼容入口
├── css/
│   ├── style.css          # 基础样式与组件
│   ├── theme.css          # 三种视觉风格的令牌与签名样式
│   ├── shell.css          # 响应式页面壳层与交互动画
│   ├── records.css        # 记录页概览、轮次与状态视图
│   └── settings.css       # 设置页仪表盘与分类布局
├── data/words.js          # 内置词书
├── js/
│   ├── core/
│   │   ├── common.js     # 跨页共享业务逻辑
│   │   └── sanitize.js   # XSS 防护（HTML/属性转义）
│   ├── ui/
│   │   ├── layers.js     # 共享弹层栈、滚动锁与焦点管理
│   │   ├── motion.js     # 完整文档导航的兼容动效
│   │   ├── route-entry.js # 记录 / 设置深链入口
│   │   └── router.js     # App Shell 路由、生命周期与焦点/滚动恢复
│   ├── app.js             # 学习视图控制器
│   ├── lookup.js          # 查词控制器
│   ├── records.js         # 记录视图控制器
│   ├── settings-page.js   # 设置视图状态与生命周期接线
│   ├── settings.js        # 设置控制器
│   ├── speech.js          # 语音合成
│   ├── storage.js         # 持久化状态封装（localStorage + IndexedDB 词书库）
│   ├── updater.js         # 版本更新检测
│   └── utils.js           # 下载工具
├── src-tauri/             # Tauri 桌面端（Rust）
├── scripts/               # 构建脚本
├── tests/                 # Node 单元测试
├── .github/workflows/     # CI / 自动发布
├── eslint.config.mjs      # ESLint 代码规范
├── package.json           # Node 依赖（Vite + Tauri CLI + ESLint）
└── docs/                  # 文档
```

## 跨平台应用（Tauri）

除 Web 版本外，本项目支持打包为 macOS / Windows / Linux 桌面应用及 Android APK（基于 Tauri v2）。

预编译安装包从 [GitHub Releases](https://github.com/k7tmiz/A4-Memory/releases) 下载，含完整云同步功能。

应用内"检查更新"会读取最新 GitHub Release，并按当前平台优先打开对应安装包：Android 打开 Release 页面并提示点击 `a4-memory-v*-android.apk`（弹窗内保留 APK 直链作为备用），macOS 打开 `.dmg`，Windows 打开 `.msi` / `.exe`，Linux 打开 `.AppImage` / `.deb`。Android 仍需按系统提示确认下载和安装。

```bash
# 安装依赖
npm install

# 开发模式（热更新）
npm run tauri dev

# 本地打包（不含 cloud.js，需自行放入 js/ 目录）
npm run tauri build

# Android 首次初始化
npm run tauri android init

# Android APK（离线 TTS 当前限定 arm64；自动校验 AAR 并安装原生桥接）
npm run tauri android build -- --apk --target aarch64
```

## 使用方式

### 直接使用

打开 Demo：https://k7tmiz.com/words

### 本地运行

```bash
cd A4-Memory
python3 -m http.server 8080
# 或使用 Vite dev server（支持热更新）：
npm run dev
# 提交前一次跑完版本、缓存、代码规范与单元测试检查（需要 Node.js 22 及以上）：
npm run check
# 也可以单独运行代码检查与单元测试：
npm run lint
npm test
# 生产构建（复制到 dist/）：
npm run build
```

打开：http://localhost:8080/ 或 http://localhost:5173/

## 数据与存储

自定义词书存放在 IndexedDB（库 `a4-memory`），不占用 localStorage 容量；IndexedDB 不可用时随主状态存放在 localStorage。备份导出与云同步包含完整状态（含词书）。

### localStorage keys

| 键名 | 内容 |
|------|------|
| `a4-memory:v1` | 主状态 JSON（version: 2） |
| `a4-memory:books-revision` | 通知其他标签页刷新自定义词书的内存副本 |
| `a4-memory:lookup-cache:v1` | 查词在线补充缓存 |

### 主状态摘要

- 轮次相关：`rounds`, `currentRoundId`, `pendingReviewRoundId`, `pendingGenerateStatusKind`
- UI：`showMeaning`, `immersiveMode`, `themeMode`, `themePalette`, `darkMode`
- 学习设置：`roundCap`, `dailyGoalRounds`, `dailyGoalWords`
- 复习设置：`reviewSystemEnabled`, `reviewIntervals`, `continuousStudyMode`, `reviewCardFlipEnabled`
- 发音设置：`pronunciationEnabled`, `pronunciationAccent`, `pronunciationLang`, `voiceMode`, `voiceURI`, `onlineTtsEnabled`, `onlineTtsProvider`, `ttsMode`, `offlineVoiceByLang`
- 词书：`selectedWordbookId`, `customWordbooks`
- AI 配置：`aiConfig = { provider, baseUrl, apiKey, model }`（`apiKey` 仅内存保留，不写入 localStorage、备份文件或云端状态；切换提供商或 Base URL 域名时自动清空）
- 查词：`lookupOnlineEnabled`, `lookupOnlineSource`, `lookupLangMode`, `lookupSpanishConjugationEnabled`, `lookupCacheEnabled`, `lookupCacheDays`

### 在线发音与隐私

- 系统语音模式在设备本地处理朗读文本。
- 离线 TTS 模式从 GitHub Release 按需下载经过 SHA256 校验的语音包，朗读文本仅在设备本地合成；模型缺失或合成失败时只回退系统语音，不会切换到在线服务。
- 在线 TTS 模式会将当前朗读文本直接发送给 Microsoft Edge 或 Google 翻译语音服务以生成音频；浏览器直连未及时开始播放时可能通过服务端代理或切换至另一在线源。
- 首选在线源不可用时，同一朗读文本可能通过服务端代理或发送给另一在线源；在线源均不可用时依次尝试已安装离线语音和系统语音。
- 应用不会把朗读文本写入学习状态、备份文件或云同步数据。

## 云同步（可选，需私有模块）

云同步功能依赖后端 API 和 `js/cloud.js` 私有模块。启用后支持：
- 用户登录与邮箱验证码注册（账号在服务端独立管理）
- 登录后显示云端备份入口，支持学习状态上传/下载（多设备同步）
- 从云端恢复会覆盖当前浏览器本地学习数据，前端会先要求确认；建议恢复前先导出完整备份
- 云端恢复会保留 A4 多页分页、轮次类型与语言；旧数据缺少页码时会按每页数量自动补分页
- 云同步只保存学习状态与非敏感设置，不上传 AI API Key
- 登录云账号后会自动接收系统公告；同一账号每条公告只会弹出一次，最新公告显示在最上方

如需使用，请联系作者获取 `cloud.js`，放入 `js/` 目录即可。无需修改 HTML，页面会自动加载。

## 文档

| 文档 | 说明 |
|------|------|
| [docs/FRONTEND_CONTEXT.md](./docs/FRONTEND_CONTEXT.md) | 前端架构、模块、设置界面详解 |
| [docs/API.md](./docs/API.md) | 用户侧 API 参考（公开接口） |

## 致谢

- 悬浮底栏的 Liquid Glass 视觉与交互设计借鉴自 [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass)（Apache-2.0），以纯 CSS / JS 实现，未包含其源码。

## 联系方式

- GitHub：https://github.com/k7tmiz/A4-Memory
- Email：kcyx01@gmail.com
