# 前端架构文档

当前发布基线为 `3.0.0`。应用版本由 `package.json`、`package-lock.json`、`src-tauri/Cargo.toml`、`src-tauri/Cargo.lock`、`src-tauri/tauri.conf.json` 与 `js/updater.js` 共同声明，发版前必须保持一致。

## 1. 项目结构

```
A4-Memory/
├── index.html              # 持久 App Shell（学习 / 记录 / 设置视图）
├── records.html            # 学习记录深链兼容入口
├── settings.html           # 设置深链兼容入口
├── manifest.webmanifest   # PWA manifest
├── LICENSE
├── README.md
├── package.json            # Node 依赖（Vite + Tauri CLI）
├── vite.config.js          # Vite dev server 配置
├── assets/
│   ├── fonts/              # Plus Jakarta Sans 可变字体（latin / latin-ext woff2）与 OFL 许可
│   ├── icon.svg
│   └── mask-icon.svg
├── css/
│   ├── style.css          # 基础样式与组件
│   ├── theme.css          # 三种视觉风格的令牌与签名样式
│   ├── shell.css          # 响应式页面壳层与交互动画
│   ├── records.css        # 记录概览、轮次/状态卡与按需预览
│   └── settings.css       # 设置仪表盘、五分类顶栏、分段选择与响应式布局
├── data/
│   └── words.js            # 内置词书（CET4 / CET6 / 西班牙语示例）
├── js/
│   ├── core/
│   │   ├── common.js      # 跨页共享纯业务逻辑
│   │   ├── state-schema.js # 持久化偏好字段的默认值、范围与归一化
│   │   └── sanitize.js    # XSS 防护（HTML/属性转义）
│   ├── ui/
│   │   ├── announcements.js # 学习/记录视图共用的系统公告弹窗
│   │   ├── layers.js      # 共享弹层栈、滚动锁与焦点管理
│   │   ├── motion.js      # 完整文档导航的兼容动效与整页交叉淡入
│   │   ├── route-entry.js # 记录 / 设置深链入口
│   │   └── router.js      # App Shell 路由、生命周期与焦点/滚动恢复
│   ├── settings/
│   │   ├── state-normalize.js  # 状态归一化（备份导入 / 云恢复清洗规则）
│   │   ├── ai.js           # AI 提供商预设、请求构建与模型解析
│   │   ├── account.js      # 账号表单校验、错误文案与验证码冷却
│   │   ├── tts.js          # 发音测试选项与离线语音展示辅助
│   │   ├── dom.js          # 设置面板 DOM 模板与类别导航
│   │   ├── account-settings.js # 账号表单、验证码冷却与云同步子控制器
│   │   ├── voice-settings.js # 发音、TTS 模式与离线语音子控制器
│   │   ├── ai-settings.js  # AI 配置、模型获取与生成预览子控制器
│   │   └── controller.js   # 设置视图控制器 createSettingsModalController
│   ├── app/
│   │   ├── wordbook-io.js  # 词书解析、语言/名称推断与 GitHub 词书列表
│   │   ├── study-helpers.js # 纸面排版、发音文本与复习滑动辅助函数
│   │   ├── review-swipe.js # 复习卡滑动状态机
│   │   ├── paper-layout.js # A4 纸面测量、落位、限位与避让
│   │   ├── wordbook-manager.js # 词书选择、导入、在线导入与自定义词书管理
│   │   ├── review-modal.js # 复习队列、卡片渲染、翻面与状态标记
│   │   └── word-picker.js # 词池、去重与选词规则
│   ├── __cloud_stub.js    # cloud.js 占位（仅公开仓库构建时使用）
│   ├── app.js             # 学习视图控制器
│   ├── lookup.js          # 查词弹窗控制器
│   ├── records.js         # 记录视图控制器
│   ├── settings-page.js   # 设置视图状态与生命周期接线
│   ├── settings.js        # 设置模块门面（组装 js/settings/ 子模块）
│   ├── speech.js          # 语音合成封装
│   ├── storage.js         # 持久化状态读写封装（localStorage + IndexedDB 词书库）
│   ├── updater.js         # GitHub 版本更新检测、平台安装包选择与通知
│   └── utils.js           # 文件下载与清洗工具
├── scripts/
│   ├── build.mjs          # 生产构建脚本（复制文件到 dist/，按 dist 内容重算缓存版本号，Android 构建时准备原生 TTS）
│   ├── bump-version.mjs   # 一次改齐全部版本声明与发布说明中的 Android 安装包文件名
│   ├── cache-bust.mjs     # 以文件内容哈希改写 HTML 入口中的 ?v= 缓存版本号（--check 只检查）
│   ├── check-version.mjs  # 校验各处版本声明与发布说明中的 Android 安装包文件名一致
│   └── prepare-android-tts.mjs # 幂等安装 Android TTS AAR、桥接、Gradle 与 ProGuard 配置
├── eslint.config.mjs      # ESLint 代码规范配置（前端源码、工具脚本与测试各一组规则）
├── .editorconfig          # 编辑器缩进、换行与编码约定
├── src-tauri/             # Tauri 桌面端脚手架（Rust）
└── docs/
    └── ...                # 文档目录
```

**说明**：公开仓库不含 `js/cloud.js`；构建脚本会在缺失时使用 `js/__cloud_stub.js`，保证本地功能正常运行。

---

## 2. 私有可选模块

### `js/cloud.js`

可选私有模块（已列入 `.gitignore`），接入后端 API，为前端提供账号、云同步和在线发音代理兜底。

#### 职责

- 用户登录 / 邮箱验证码注册 / 重置密码
- 学习状态上传 / 下载（多设备同步）
- 系统公告接收
- 在线发音直连失败时的服务端代理兜底

#### 接入方式

1. 联系作者获取 `cloud.js`
2. 将文件放入 `js/` 目录
3. 无需修改 HTML，页面会自动加载

#### 无 cloud.js 时的行为

前端完全正常运行，所有本地功能不受影响：

- A4 学习与复习全流程
- 词书导入 / 在线词书
- 查词、发音、导出
- 设置（主题、复习、发音、AI 词书生成等）
- 本地备份导入 / 导出（JSON）

以下功能依赖 cloud.js，无此模块时按钮会显示错误提示但不崩溃：

- 设置中的"账号"区块（登录 / 注册 / 重置密码 / 登出）
- 设置中的"云备份"区块（仅登录后显示上传 / 下载）
- 系统公告弹窗（首页 / 记录页）

---

## 3. 页面与脚本加载顺序

`index.html` 是唯一的运行时 App Shell。学习、记录、设置三个视图在首次加载时完成挂载，内部导航由 `js/ui/router.js` 通过 History API 切换，不重复加载脚本或重建底栏。设置是一级 App Shell 路由，其页面呈现不使用弹窗式标题或返回头。非活动视图同时设置 `hidden`、`inert` 与 `aria-hidden="true"`；切换时调用视图的 `leave` / `enter` 生命周期，并恢复各视图的滚动位置和主内容焦点。浏览器前进/后退走同一条路由链路。页面退出时只有活动视图接收 `exit` 生命周期，非活动控制器不会用旧的完整状态快照覆盖存储。

App Shell 按 `css/style.css → css/theme.css → css/shell.css → css/records.css → css/settings.css` 加载样式。字体文件随应用本地分发（`assets/fonts/`，`css/style.css` 中以 `@font-face` 声明并在 `index.html` 预加载），不依赖外部字体服务，CSP 的 `font-src` 只放行 `'self'`。结构令牌统一定义在 `css/style.css` 的 `:root`：三套本地字体栈 `--font-sans`（Plus Jakarta Sans）、`--font-serif`（Newsreader，中文回退宋体系）、`--font-grotesk`（Inter），由风格映射到 `--font-ui` / `--font-display` / `--font-word`；`--fs-3xs`～`--fs-6xl` 字号层级与页面大标题 `--fs-display` / `--fs-display-compact`；`--fw-regular`～`--fw-heavy` 五档字重；`--radius-*` 圆角与 `--word-*` 单词形态。颜色令牌（`--bg`、`--text`、`--surface`、`--paper`、`--ink`、`--mark`、`--glass*`、`--cta` 等）全部定义在 `css/theme.css`：未带风格类名的 `body` 使用纸本令牌，`body.theme-style-minimal` / `body.theme-style-swiss` 及其 `.theme-dark` 组合覆盖为对应风格。各样式文件只引用这些变量，仅打印、极小屏释义和动态数字字号保留局部取值。纸面单词以 `data-status`（`new` / `mastered` / `learning` / `unknown`，由 `renderStats` 按 `lastReviewedAt` 与状态写入）驱动墨色、底色与下划线：「不会」用 `--word-unknown-line` 实线，「学习中」用 `--word-learning-line` 点状线（极简风格以底色区分，两条线均为透明）。右栏进度清单与记录页的轮次卡、单词徽章按同一口径把尚未复习的词计为「新词」；记录页轮次进度条按已掌握、学习中、不会、新词分段着色。基础组件、主题变量、响应式壳层与聚焦页面样式保持单向覆盖关系；`records.css` 只负责记录概览、轮次/状态卡和按需 A4 预览，`settings.css` 只负责设置仪表盘与分类布局。学习、记录、设置共用一个 `.app-dock-shell`：移动端距视口底部 18px（另加安全区），选中态由同一个滑动胶囊承载；底栏在纸本与极简风格下为 Liquid Glass 玻璃质感，瑞士风格改为实色直角条与朱红下划线指示器（同一套拖动交互），按住浮起、横向拖动可切换视图；离开学习视图时「下一个单词」平滑收起，导航区同步扩展。动效统一使用 `--motion-ease-out` 一条减速曲线：位移类动效（视图进入、底栏/分类/分段指示块、设置分区切换）共用 `--motion-duration-move`（320ms），按压与悬停反馈使用 `--motion-duration-fast`；仅风格选中标记使用 `--motion-ease-pop` 回弹。视图切换为单段动效（路由默认退场 0ms、进场 320ms），新视图与底栏指示块同节奏到位。切换明暗或视觉风格时 `A4Motion.crossfade` 在根元素加 `a4-theme-switching` 暂停所有逐元素过渡，颜色在同一帧完成后整页交叉淡入。宽度不超过 700px 时固定与吸顶元素（底栏、页码、记录视图切换、设置分类导航）不使用背景模糊，改用近乎不透明的表面；纸面工具栏在所有宽度均为实色纸面。有方向的视图切换、分类切换、详情展开和 A4 翻页动效在 `prefers-reduced-motion: reduce` 下停用。

学习视图纸面使用 `.paper-toolbar` 承载复习与释义切换。宽度达到 701px 时，A4 纸面在视口水平居中，宽度由 `--desktop-paper-w` 按视口高度伸缩（456–600px，沉浸模式 470–680px）并为两侧工具栏预留空间；左侧词书/工具与右侧轮次进度相对纸面两侧固定排布。701–1099px 宽度下左栏固定在左侧、纸面在右侧剩余空间居中。手机端页眉为网格：眉标「当前词书」与以展示字体呈现的词书名（Android 为应用内选择按钮）在左，`#mobileRoundBadge` 以大号计数与 `--round-progress` 进度细线在右；低频工具收在 `.mobile-more-tools` 下拉菜单（与记录页 `.records-tools` 同构，菜单项带图标并依次浮现），桌面端左栏以常驻的 `#desktopToolsList` 列出新建一轮、查词、导入词书、沉浸模式与用法介绍（图标、文字与快捷键提示）。手机沉浸模式的纸面高度使用动态视口与安全区计算，纸面底部和悬浮底栏顶部保持 15px 间距；模式切换后按归一化坐标重新渲染当前页单词。查词弹窗由 `js/lookup.js` 构建为 `.lookup-modal`，采用圆形关闭钮与搜索行布局；词书选择底部面板为 `.wordbook-picker-panel`。

### App Shell（index.html）

```
index.html
  → data/words.js
  → js/core/common.js
  → js/core/state-schema.js
  → js/ui/layers.js
  → js/ui/motion.js
  → js/ui/router.js
  → js/ui/dock-glass.js
  → js/core/sanitize.js
  → js/ui/announcements.js
  → js/utils.js
  → js/storage.js
  → js/cloud.js              ← 可选私有模块
  → js/speech.js
  → js/updater.js
  → js/settings/state-normalize.js
  → js/settings/ai.js
  → js/settings/account.js
  → js/settings/tts.js
  → js/settings/dom.js
  → js/settings/account-settings.js
  → js/settings/voice-settings.js
  → js/settings/ai-settings.js
  → js/settings/controller.js
  → js/settings.js
  → js/lookup.js
  → js/app/wordbook-io.js
  → js/app/study-helpers.js
  → js/app/review-swipe.js
  → js/app/paper-layout.js
  → js/app/wordbook-manager.js
  → js/app/review-modal.js
  → js/app/word-picker.js
  → js/app.js
  → js/records.js
  → js/settings-page.js
```

`records.html` 与 `settings.html` 是 CSP 兼容的深链入口，只加载样式和 `js/ui/route-entry.js`，分别使用 `location.replace()` 进入 `index.html?view=records|settings`。App Shell 启动后通过 `replaceState` 规范化为 `records.html` 或 `settings.html` 的整洁地址；站内带 `data-a4-route` 的入口不经过该重定向。

`cloud.js` 只在 App Shell 中固定引用；缺失时浏览器会 404，但不影响其他脚本加载。

各 HTML 入口引用的 CSS/JS 均带 `?v=<内容哈希前 10 位>` 缓存版本号，由 `npm run cache-bust` 生成；`cloud.js` 不在公开仓库中，其版本号手动维护。

---

## 4. 模块职责

### `js/core/common.js`
跨页共享的纯逻辑模块，以业务规则为主；`setModalVisible` 负责把既有调用转交给 `A4UI`，在共享弹层模块缺失时只切换显隐与 `aria-hidden`。
- UUID / 随机 ID 生成（`makeUuid`，含 `crypto.randomUUID` 降级）
- 数值约束（`clamp`）
- 状态/轮次类型归一化（mastered / learning / unknown）
- `term + meaning + language` 级别的 key 计算
- 全局最新状态聚合与首次出现轮次聚合
- A4 分页、页数、页内计数、整轮去重
- 当前轮次缺失时保留历史轮次并追加新轮次（`ensureCurrentRoundState`）
- 查词匹配评分与去重排序
- 时间格式化、日期 key、统计计算
- 通用 normalize（单字段规则）
- 系统主题偏好缓存与活动视图应用判定（`syncSystemThemePreference`）
- 词库/单词归一化（`getWordsFromGlobal`、`getWordbooksFromGlobal`、`normalizeWordObject`）

### `js/core/state-schema.js`
持久化状态的唯一规则来源，暴露 `window.A4State`。学习视图（`restore` / 持久化）、记录视图（`normalizeState`）、设置视图（`loadSettingsState`）以及备份导入/云恢复（`normalizeImportedState`）都通过它读写偏好字段；新增偏好只需在这里登记一次。
```javascript
window.A4State = {
  STATE_VERSION,           // 2
  PREFERENCE_DEFAULTS,     // 全部偏好字段及默认值
  PREFERENCE_KEYS,         // 偏好字段名清单
  DATA_KEYS,               // 学习数据字段名清单（轮次、词书、待办意图等，持久化时原样写回）
  normalizePreferences(raw),             // 任意来源 → 完整、合法的偏好对象；不修改入参，aiConfig.apiKey 恒为空
  buildPersistedState(source, extra),    // 归一化偏好 + 学习数据字段 + 视图派生字段（darkMode、currentCount）
  normalizeReviewIntervals(raw),
  normalizePendingKind(value),
  normalizeAiConfig(raw),
  normalizeLookupOnlineSource(value),
  normalizeLookupLangMode(value),
  normalizeLookupCacheDays(value),
}
```

### `js/ui/layers.js`
共享弹层控制器，暴露 `window.A4UI`。标准入口为 `setLayerVisible(layer, visible, { trigger, motion })`：`trigger` 保存实际触发元素与可用矩形；`motion: "origin"` 从来源控件展开并在关闭时按同一路径返回，`"sheet"` 自面板高度方向滑入（用于词书选择等底部面板，不从顶部触发点飞入），`"neutral"` 用于没有用户来源的自动弹层。它维护可嵌套的弹层栈，只允许最上层响应 `Escape` 和焦点循环；首个弹层打开时冻结并隔离页面，最后一个弹层关闭时恢复原滚动位置与触发控件焦点。动画可被快速反向、中断或立即清理，并在来源消失、Web Animations API 不可用或系统要求减少动态效果时安全降级。首页弹窗、查词、设置页内确认/预览、确认框、公告和 Android 下拉面板均通过该入口管理。视口宽度不超过 700px 时，除页面式设置根节点与 `.modal-centered`（复习弹窗）外的弹层由 CSS 呈现为带拖拽指示条的贴底面板，`setLayerVisible` 同时把动效统一改为 `sheet`；`.modal-centered` 在所有宽度均为略高于中心的浮起卡片。学习页手机「更多工具」与记录页工具菜单使用页面内 `details` 下拉，不进入弹层栈。可见入口把点击转发给隐藏的功能按钮时，通过 `withTriggerProxy(target, proxy, run)` 让弹层以可见入口作为来源控件。关闭最后一个弹层时先解除页面 `inert` 再恢复焦点（`preventScroll`），确保焦点回到触发控件。路由切换按从顶层到底层的顺序向弹层所有者发送 `a4-layer-dismiss`，由所有者执行取消、请求中止、Promise 收敛和 DOM 清理，再同步收尾所有已打开或正在退出的共享弹层；批量收尾不恢复旧焦点，由目标视图独占最终焦点。

### `js/ui/router.js`
持久 App Shell 路由器，暴露 `window.A4Router`。默认路由在 `DOMContentLoaded` 后经 `startAfter(A4Storage.ready)` 启动：等待期间只挂载初始视图的 DOM，不触发生命周期、不安装文档退出监听，也不接受导航，视图不会在状态读全之前保存。它负责学习、记录、设置三个视图的 History API 地址、单一底栏状态、过渡方向、焦点/滚动恢复和视图生命周期。`isActive(view)` 是常驻控制器处理主题媒体查询、鉴权事件和异步结果时的活动所有权判断；`exit` 只在文档退出时分派给当前视图。动画执行期间到达的 `popstate` 会排队到当前切换结束，避免快速返回导致地址与可见视图不一致。

### `js/ui/dock-glass.js`
悬浮底栏 Liquid Glass 交互层，暴露 `window.A4DockGlass`。按住底栏任意位置时胶囊浮起（放大、上浮、高光增强并附带轻微色差投影），整条底栏经 `--a4-dock-press` 轻微下沉贴合按压；横向拖动时胶囊跟手滑动且整条底栏按拖动方向小幅偏移，并以 `--a4-dock-sweep` / `--a4-dock-dir` / `--a4-dock-motion` 暴露拖动的高光位移、方向与幅度，驱动 shell.css 与 settings.css 中镜面高光扫过、拖动前缘厚度与边缘色散装饰层。拖动边界按当前选中项到首末项的距离计算；超出边界的位移经渐进阻力衰减，弹性余量最多 8px，`is-clamped` 状态增亮接触边缘。已处于端点时向外拖动，松手回到原端点；从其他项拖到边界外时，松手选中对应端点。松手后按位移与甩动速度决定切换相邻视图或阻尼回弹；甩动时底栏产生速度形变并快速复位。拖动产生的点击由捕获阶段拦截，避免与 `data-a4-route` 链接默认导航冲突；`prefers-reduced-motion: reduce` 下不做速度形变并隐藏装饰光学层，直接拖动与点击仍可用。

```javascript
window.A4Router = {
  createRouter(options),
  navigate(view, options),
  register(view, { enter, leave, exit }),
  isActive(view),
  resolveView(value),
  hrefForView(view),
  getCurrentView(),
  start(),
}
```

### `js/ui/route-entry.js`
记录与设置深链兼容入口。它只读取 `body[data-a4-entry-view]`，将 `records.html` / `settings.html` 原地址替换为 App Shell 的 `?view=` 启动地址，不承载业务状态或页面控制器。

### `js/ui/announcements.js`
学习视图与记录视图共用的系统公告弹窗，暴露 `window.A4Announcements.createAnnouncementController({ route, idPrefix })`，返回 `check`、`schedule`、`dismiss`、`handleAuthChanged`。只在所属路由处于活动状态且已登录时拉取未读公告，以 `neutral` 动效打开；关闭时把未读 id 标记为已读；退出登录时直接收起且不标记已读。公告标题、日期与正文均经 `A4Sanitize.escapeHtml` 转义。

### `js/ui/motion.js`
完整文档导航的兼容动效与整页交叉淡入。App Shell 内部路由由 `A4Router` 处理；仅在路由器不可用且控制器退回普通页面地址时使用 `navigate`。`crossfade(update)` 通过 View Transitions API 执行一次界面更新（设置页切换明暗/视觉风格、学习页 `D` 快捷键），在 API 不可用、页面隐藏或要求减少动态效果时直接更新，并吸收过渡被跳过时的 Promise 拒绝。

### `js/core/sanitize.js`
输出安全模块，提供 HTML、属性转义和 CSV 公式前缀中和。记录页 CSV 导出对所有单元格调用 `escapeCsvFormula`，避免导入词书中的公式前缀被电子表格软件执行。
```javascript
window.A4Sanitize = {
  escapeHtml(value),   // HTML 转义（& < > " '）
  escapeAttr(value),   // 属性转义（" '）
  escapeCsvFormula(value), // 中和 = + - @ 公式前缀（含前导空白）
}
```

### `js/storage.js`
持久化状态读写封装，暴露 `window.A4Storage`。学习记录与偏好存放在 `localStorage` 的主状态键，自定义词书（`customWordbooks`）单独存放在 IndexedDB（库 `a4-memory`、对象仓库 `state`、记录 `customWordbooks`，值为 JSON 字符串）。`loadState` / `saveState` 对外保持同步：启动时把词书读入内存，`loadState` 把内存中的词书合并进返回值（每次返回独立副本），`saveState` 把词书从主状态中剥离，仅在词书内容变化时写入 IndexedDB。视图、备份导入导出与云同步都通过这两个函数读写完整状态，不直接访问底层存储。

- `ready`：存储层就绪后兑现的 Promise，结果为 `true` 表示词书已由 IndexedDB 承载。路由在首个视图进入前等待它；就绪前不读写完整状态。
- 迁移：主状态里仍带有 `customWordbooks` 时，启动阶段按 `id` 合并进 IndexedDB（主状态中的条目覆盖同 `id` 条目），写入成功后才从 `localStorage` 移除。
- 降级：IndexedDB 不可用、打开失败或 1.5 秒内未就绪时，本次运行的词书随主状态存放在 `localStorage`，`ready` 兑现为 `false`。
- 敏感字段：读写时清除 `aiConfig.apiKey`，防止旧版本数据或导入数据中的 API Key 被持久化。
- 写入失败：`localStorage` 写入失败时 `saveState` 返回 `false`；任一存储写入失败都会通过 `A4Utils.showToast` 提示用户导出备份、清理词书或旧记录，同一分钟内只提示一次。词书写入失败后，下一次保存会重试。
- 多标签页：学习和设置视图进入时用 `loadState({ forView: true })` 记录本视图的词书快照。保存时按词书 ID 计算本视图的增删改，在同一个读写事务中合并到最新词书列表。记录视图用 `{ editBooks: false }` 保存。事务提交后通过 `storage` 事件通知其他标签页更新内存副本，重新进入视图时读取。
- 恢复：本地 JSON 备份显示轮次和词书数量，用户确认后才覆盖。文件超过 64 MiB 时，读取前还需确认内存开销。备份导入和云恢复调用 `saveState(state, { replace: true })`，先检查同步返回值，再等待 `whenSaved()` 返回成功，重新载入设置状态后才显示成功提示。

```javascript
window.A4Storage = {
  STORAGE_KEY,         // "a4-memory:v1"
  ready,               // Promise<boolean>：存储层就绪
  loadState(),         // 返回合并词书后的完整状态或 null；读取时清除 apiKey
  saveState(state),    // 返回是否成功提交写入请求，写入时强制清除 apiKey
  whenSaved(),         // Promise<boolean>，对应最近提交的写入结果
  readStateRaw(),      // alias for loadState
  writeStateRaw(state) // alias for saveState
}
```

### `js/utils.js`
```javascript
window.A4Utils = {
  sanitizeFilename(value),
  downloadTextFile({ filename, mime, content }),
  downloadJsonFile({ filename, data }),
  downloadBlob({ filename, blob }),
  showConfirmDialog(messageOrOpts),   // 自定义二次确认弹窗，替代原生 confirm
  showNoticeDialog(messageOrOpts),    // 应用内提示弹窗
  showChoiceDialog(options),          // 应用内单选底部面板
  showToast(messageOrOpts),           // 全局轻提示
  createTimeoutSignal(ms),            // 网络请求超时信号；环境不支持 AbortSignal.timeout 时返回 undefined
  isTimeoutError(error),              // 判断请求是否因超时或中止而失败
  getTauriInvoke(),                   // 统一获取 Tauri invoke 函数
  installMobileTapGuard(el),          // 移动端 300ms 延迟兼容
  installAndroidSelectPicker(root, selector),
  refreshAndroidSelectPickers(root),
}
```
文件导出在 Web/桌面端使用浏览器下载；Android Tauri 端通过 `a4_android_save_text_file` 将文本类导出写入下载目录，结果反馈由前端共享 toast 呈现。应用拥有的通知、选择列表和删除/清空确认分别使用 `showNoticeDialog` / `showToast`、`showChoiceDialog` / `installAndroidSelectPicker` 和 `showConfirmDialog`，不调用 WebView 原生 `alert` / `confirm` / `prompt`。Android 下的词书、在线导入、查词语言和设置选项均使用应用内底部面板，原 `<select>` 保留为状态源；AI 实时模型结果使用带本地搜索的应用内选择面板，同时保留自由输入。系统打印、系统文件选择、外部浏览器、OAuth 和软键盘属于平台能力，继续使用系统界面。

### `js/speech.js`
语音合成封装。Web/桌面端使用 SpeechSynthesis；Android Tauri 端通过全局 Tauri invoke 调用原生 `a4_android_speak`。在线模式支持 Microsoft Edge TTS / Google Translate TTS，由 `ttsMode` / `onlineTtsProvider` 控制；浏览器优先直连首选在线源，未及时开始播放时尝试同源私有桥接层代理，再依次尝试另一在线源、已安装离线语音和系统语音。桌面端与 Android 均支持「离线 TTS」模式（Sherpa-ONNX，模型按需下载到 `app_data_dir()/voices/<id>/`），通过 `a4_offline_speak` 命令合成 WAV 后用 HTMLAudioElement 播放；离线模式失败时只回退系统语音，不调用在线源。同一 voice ID 的合成、替换和删除覆盖完整生命周期串行执行；桌面端在文件替换或删除前释放引擎缓存，模型安装使用同级 staging/backup 原子切换并恢复未完成事务。Android 的模型加载和推理在 Kotlin 单线程执行器中运行，Rust 命令通过短 JNI 调用轮询结果，不阻塞 WebView 线程；超时请求会取消并清理结果/WAV，模型替换或删除会等待旧原生引擎释放。朗读文本不写入学习状态、备份或云同步数据。Tauri CSP 需放行 `wss:` 与 `media-src blob: https:`。
```javascript
window.A4Speech = {
  installSpeech({ onVoicesChanged }),
  getVoicesSorted(),
  getNativeSpeechLang({ pronunciationLang, wordbookLanguage, accent }),
  isAndroidTauriSpeech(),
  speak({ text, pronunciationEnabled, pronunciationLang, wordbookLanguage, accent, voiceMode, voiceURI, onlineTtsEnabled, onlineTtsProvider, ttsMode, offlineVoiceId }),
  speakOnline(text, langTag, provider),    // 直接调用在线 TTS
  getLastSpeakResult(),                    // 最近一次实际使用的发音方式与在线源
  // ...
}
```

### `js/settings/` 与 `js/settings.js`
设置模块由 `js/settings/` 下的子模块与门面 `js/settings.js` 组成：子模块按 `index.html` 的顺序加载，各自把导出挂到统一的 `window.A4SettingsInternal`；门面读取这些导出、组装并暴露 `window.A4Settings`，同时保留原有的顶层面板挂载时序。

| 文件 | 职责 |
|------|------|
| `js/settings/state-normalize.js` | 备份导入 / 云恢复清洗：偏好字段交给 `A4State.normalizePreferences`，自身负责轮次、词书、`pageIndex` 按 `roundCap` 补分与待办意图清理 |
| `js/settings/ai.js` | AI 提供商预设、Base URL / origin 归一化、允许连接的官方源校验、请求构建与模型列表解析 |
| `js/settings/account.js` | 账号表单校验、错误文案映射、验证码冷却读写与 429 退避解析 |
| `js/settings/tts.js` | 发音测试选项构造与离线语音展示辅助 |
| `js/settings/dom.js` | 设置面板 DOM 模板、类别导航与数值下拉辅助 |
| `js/settings/account-settings.js` | `accountSettings.createAccountSettings({ dom, getStateSafe })`：注册/登录/重置密码表单校验提示与验证码冷却、账号状态与学习统计、云端上传/恢复（互斥 busy 与覆盖确认）；`renderAccount()` 在设置视图渲染时同步账号区 |
| `js/settings/voice-settings.js` | `voiceSettings.createVoiceSettings({ dom, getStateSafe, setStateSafe, persistSafe, afterChange, render, getWordbookLanguage })`：注册系统语音变化监听、发音开关/口音/语言、系统语音选择、在线/离线/系统 TTS 模式、离线语音模型下载与删除、发音测试 |
| `js/settings/ai-settings.js` | `aiSettings.createAiSettings({ dom, getStateSafe, setStateSafe, persistSafe, afterChange, render, close })`：AI 提供商配置、模型列表获取、流式生成预览弹窗与保存为本地词书 |
| `js/settings/controller.js` | `createSettingsModalController`：设置面板挂载与分类导航、主题/目标/复习/查词/备份/版本检查等通用设置，并在构造末尾创建账号、发音与 AI 子控制器 |

设置视图以 `presentation: "page"` 创建控制器，页面呈现不带弹窗式标题或返回头。分类轨道拥有一个测量位置的 `aria-hidden` 指示器，在手机上水平显示、在桌面上垂直显示；分类内容按索引方向进入，`prefers-reduced-motion: reduce` 下立即切换状态。`presentation: "modal"` 保留对话框标题和关闭语义；视图内需要确认或预览的操作仍使用标准弹层。账号区的 Google 登录入口与「或使用邮箱」分隔线默认隐藏，正式接入前不对用户显示，也不调用私有登录桥接。AI 模型输入支持自由填写；“获取模型”使用当前 Base URL 和内存态 API Key 请求标准 `/models` 接口，成功结果通过带本地搜索的应用内选择面板填入。模型列表不内置、不缓存、不回退，获取失败不打开选择面板：
```javascript
window.A4Settings = {
  createSettingsModalController({ getState, setState, persist, applyTheme, onAfterChange, getWordbookLanguage, presentation }),
  // AI 词书生成、备份导入导出、normalize 函数等
}
```

### `js/settings-page.js`
设置视图控制器。它从 `A4Storage` 读取完整状态并经 `A4State.normalizePreferences` 归一化偏好、应用主题、连接 `createSettingsModalController({ presentation: "page" })`，并通过路由生命周期在每次进入时刷新状态、离开时持久化；它只负责设置状态、主题和路由生命周期接线，不记录返回来源或发起导航。设置状态继续写入同一个 `a4-memory:v1`，AI API Key 仍只保留在当前页面内存中。

### `js/lookup.js`
查词弹窗控制器，暴露 `window.A4Lookup`：
```javascript
window.A4Lookup = {
  createLookupModalController({ getState, setState, persist, getWordbookLanguage, addWordToCurrentRound }),
}
```
App Shell 中所有视图共享一个底层控制器和一套 DOM 事件；每个视图获得一个打开句柄，打开时切换到该视图的状态、持久化与词书语言上下文。学习视图的查词上下文提供“加入当前轮”能力，记录视图的查词上下文不提供该操作。查词面板在视口中心基础上略向上偏移，Android 的查词语言选择使用应用内底部面板。功能包括本地词书检索、在线补充（MyMemory + dictionaryapi.dev）、西语动词变位、AI 补充和查词缓存。

### `js/app/` 与 `js/app.js`
`js/app/` 下的学习视图子模块先于 `js/app.js` 加载，各自把导出挂到 `window.A4AppInternal`，由 `js/app.js` 解构使用：

| 文件 | 职责 |
|------|------|
| `js/app/wordbook-io.js` | `wordbookIo`：TXT/CSV/TSV/JSON 词条解析、词书对象归一化、语言与名称推断、远程 JSON 词书结构提取、有界下载、GitHub 仓库 JSON 文件列表与排序。超过 1 MB 的文件会降权，导入时拒绝 |
| `js/app/study-helpers.js` | `studyHelpers`：洗牌、纸面碰撞检测、单词元素构建、西语阴阳性简写展开、复习滑动阈值与橡皮筋阻尼 |
| `js/app/review-swipe.js` | `reviewSwipe.createReviewSwipeController({ card, isReviewOpen, onCommit })`：复习卡指针拖动状态机，确认横向拖动后才捕获指针，轻点卡片单词仍可发音；返回 `resetToCenter`、`commit(direction)`、`isInteractionBlocked`、`destroy`；`commit` 供按钮与键盘标记复用离场动画（1 右飞已掌握、-1 左飞不会、0 下沉学习中），触屏设备提交时轻振一次，减少动态效果时直接提交。复习弹窗位于最上层时支持 ← / 1 不会、↓ / 2 学习中、→ / 3 已掌握、空格朗读，新卡片以独立的 `scale` / `translate` 属性进入而不干扰滑动变换 |
| `js/app/wordbook-manager.js` | `wordbookManager.createWordbookManager({ appState, dom, persist, ... })`：词书选择（Android 使用应用内底部面板，其余平台保留原生 `<select>`）、本地文件/链接/GitHub 仓库在线导入、自定义词书管理与删除、已保存词书的名称迁移与去重；`bindEvents()` 绑定词书相关控件 |
| `js/app/review-modal.js` | `reviewModal.createReviewModal({ appState, dom, persist, ... })`：手动复习（整轮、默认打乱）与「下一个单词」后的自动复习（新词置顶，普通轮按当前页）共用队列、卡片渲染、翻面与状态标记；状态写入 `lastReviewedAt` / `nextReviewAt` 并同步「不会」词表；`bindEvents()` 绑定标记按钮、点词发音、翻面、打乱与 `reviewSwipe` 滑动 |
| `js/app/word-picker.js` | `wordPicker.createWordPicker({ appState, getCurrentRound, ... })`：按「不会」词优先、其余随机建立按 `term + meaning + language` 去重的词池，跳过本轮已有词条，词池用尽后重新洗牌；`pickNextWordPreferUnseenFirst` 优先挑选历史轮次未出现过的词条；`buildAllRoundsWordKeySet` 的结果在轮次列表与当前轮不变时复用 |
| `js/app/paper-layout.js` | `paperLayout.createPaperLayout({ paperInner, getPlaced })`：按显示释义时的完整尺寸批量测量单词，新词在纸面边距内随机取位、纸面已满时退回重叠面积最小的位置，恢复时限位并就近避让；只调整显示位置，不改写已保存的归一化坐标；新落位的归一化坐标保留 4 位小数 |

`js/app.js` 是学习视图控制器（UI 层，不含核心业务逻辑）。负责：
- 按当前页渲染纸面：整页插入单词后交给 `paperLayout` 批量限位与避让，新词落位同样委托 `paperLayout`
- 当前轮恢复
- 状态轮与词书整轮生成共用分页排版流程
- 轮次推进与状态写回
- 创建 `paperLayout`、`wordbookManager`、`reviewModal`、`wordPicker` 与公告控制器并注入所需状态和回调

首次访问直接进入纸面，用法介绍由用户从学习工具手动打开。纸面单词可通过 Tab 聚焦，Enter 切换释义，空格发音。复习卡启用翻面时支持 Enter 和独立翻面按钮，隐藏面设置 `inert`，可见面的长文本可用手势或 Page Up、Page Down 纵向滚动。短窗口允许整页纵向滚动，多页时 `.app.has-page-nav` 为翻页控件和底栏预留空间。

宽度不超过 700px 时，学习视图使用紧凑词书状态，低频入口集中在词书行旁的 `.mobile-more-tools` 下拉菜单；宽度达到 701px 时，A4 在视口居中，词书/工具与进度卡分居两侧，低频入口常驻在左侧 `#desktopToolsList`。两种布局共用纸面复习/释义操作和悬浮底栏；沉浸模式下纸面工具栏显示独立退出操作。「下一个单词」只在学习视图可用：宽度达到 1200px 且未处于沉浸模式时位于右栏进度下方（`#desktopNextBtn`，标注 Space），底栏只保留导航；其余宽度与沉浸模式下位于底栏（`#dockNextBtn`）。页码控件仅在当前轮包含多张 A4 时显示。手机与平板宽度的页面两侧留白统一使用 `--page-gutter`（18–28px，随屏宽伸缩）。学习页根视口裁切横向溢出，页面手势仅允许纵向平移并禁用双击/双指缩放；A4 保持原始布局比例，复习卡仍独立处理横向标记手势。路由 `leave` 生命周期负责保存学习状态并收起视图工具，`enter` 生命周期重新读取存储并刷新纸面，活动路由的 `exit` 负责文档卸载前的最终保存。

### `js/records.js`
记录视图控制器（UI 层）。进入视图时重新读取存储并刷新统计与列表，离开后仍保持控制器和 DOM 挂载。负责：
- 轮次视图与状态视图切换
- 统计计算与今日复习焦点；显示今日单词、待复习、连续学习、累计进度和每日目标；没有待复习单词但每日目标未达成时提供「继续学习」入口
- 轮次摘要先通过纯展示模型计算；单词详情在首次展开时创建，A4 排版只在独立预览开关展开时创建
- 单页 A4 预览不显示分页控件，多页预览保留上一页、下一页和页码状态
- CSV/PDF 导出；PDF 会生成隐藏的 A4 打印输出层，桌面端走 Tauri WebView 打印权限，Android 端走原生打印桥接；离开记录路由会移除预览、打印输出与其窗口/键盘/触摸监听
- 轮次删除与清空记录（确认弹窗使用 `A4Utils.showConfirmDialog`，不依赖原生 `window.confirm`，避免 Tauri WKWebView 对话框委托未实现导致返回 `undefined`）
- 跳转首页触发复习轮生成

### `js/updater.js`
GitHub Release 版本更新检测，暴露 `window.A4Updater`：
```javascript
window.A4Updater = {
  checkUpdate(),  // 返回 Promise<string>： "update"/"latest"/"error"/"skipped"/"cached"/"prerelease"
  openExternalUrl(url),
  selectReleaseDownloadUrl(release),
  APP_VERSION,
  isTauri(),
}
```
行为：
- `checkUpdate()` 返回 `Promise<string>`，解析值为 `"update"`（弹窗已展示）/ `"latest"`（已是最新）/ `"error"`（网络错误或 API 不可用）/ `"skipped"`（用户跳过此版本）/ `"cached"`（缓存未过期跳过）/ `"prerelease"`（忽略预发布版）。设置页按钮通过 `await checkUpdate()` 获取检查结果。
- 自动检查最新 GitHub Release，设置页"检查更新"会清除本地跳过/缓存后强制检查一次
- 更新提示采用紧凑、跟随主题的信息卡片，显示当前版本 → 最新版本、最多 4 条通过 `textContent` 安全渲染的 Release 说明，以及与当前平台匹配的安装包文件名；界面不显示原始 URL
- 从 `release.assets[].browser_download_url` 选择当前平台安装包：Android 优先识别 `a4-memory-v*-android.apk`，macOS 识别 `.dmg`，Windows 识别 `.msi` / `.exe`，Linux 识别 `.AppImage` / `.deb`。Android 主操作打开 Release 页面，匹配 APK 的直链作为备用下载；桌面端主操作打开当前平台的匹配安装包；未知平台或无匹配安装包时打开 Release 页面
- Tauri 端通过 Rust 命令 `a4_open_external` 打开系统默认浏览器/下载处理器；Web 端使用 `window.open` / `location.href` 兜底

### Tauri 原生命令桥接

`src-tauri/src/lib.rs` 暴露最小平台能力；外部打开能力使用 `tauri-plugin-opener`：
- `a4_open_external(url)`：桌面端 / Android 打开系统默认浏览器或下载处理器。
- `a4_android_print()`：Android 端调用 WebView 原生打印接口。
- `a4_android_save_text_file(filename, mime, content)`：Android 端将文本类导出写入下载目录，用于词书、备份和 CSV 导出；原生桥接不创建 Toast，完成或失败状态由前端共享 toast 呈现。
- `a4_android_speak(text, lang)`：Android 端调用系统 TextToSpeech 引擎朗读。
- `a4_offline_voices_manifest_url()` / `a4_offline_voices_manifest_fetch()`：返回 GitHub Raw 模型清单源 URL 与经过字段校验的 JSON；网络、HTTP、解析或校验失败时返回编译进应用的 v1 清单。
- `a4_offline_voices_installed()`：列出 `app_data_dir()/voices/` 下已安装的语音包。
- `a4_offline_voices_download(voiceId, channel)`：按可信清单中的 ID 从 `k7tmiz/a4-tts-voices` GitHub Release 下载 tar.bz2 模型，校验 SHA256 和资源路径，通过 staging/backup 事务提交安装，进度通过 Tauri channel 流式推送；提交后的旧备份清理失败不回滚可用的新安装，后续同语音操作会重试清理。
- `a4_offline_voices_delete(voiceId)`：删除指定语音包并清理推理引擎缓存。
- `a4_offline_speak(text, voiceId)`：使用 Sherpa-ONNX VITS 引擎合成 16-bit mono PCM WAV 字节，前端转 Blob 后用 HTMLAudioElement 播放；桌面端通过 `sherpa-rs` 推理，Android 通过 `A4OfflineTtsBridge` + sherpa-onnx AAR 在后台推理。

Android 构建执行 `scripts/prepare-android-tts.mjs`：官方 sherpa-onnx v1.13.3 AAR 下载到用户缓存目录并校验固定 SHA256，不进入仓库；下载具有超时与大小上限，脚本幂等复制 Kotlin 桥接并配置 `arm64-v8a`、Gradle 依赖和 JNI ProGuard keep rules。Android 离线 TTS 构建使用 `--target aarch64`；`scripts/build.mjs` 在对应 Android 构建钩子中自动调用该脚本，Release workflow 在 Android init 后显式调用同一入口。

### 基础冒烟检查

`npm run test:e2e` 在真实 Chrome/Chromium 中自动执行以下主流程（CI 同步运行），其余项目手动检查：

- 词书导入：TXT、CSV、JSON 本地导入均应正常创建自定义词书并可选中。
- 学习流程：新增单词后自动复习弹窗应打开；记录页手动复习应可返回首页并打开复习弹窗。
- 学习页手势：直接左右拖动纸面或背景不得产生横向页面偏移，双击/双指操作不得缩放 A4；复习卡横向标记保持可用；沉浸模式可从纸面工具栏退出。
- 安全渲染：导入词条中的 HTML 片段只能作为文本显示，不得生成真实 DOM 标签或触发脚本。
- 路由与设置：学习、记录、设置应通过同一底栏无刷新切换；浏览器返回后地址、底栏选中态和可见视图应一致；设置视图内确认/预览弹层、AI 实时模型获取与选择、备份导入导出入口、记录视图 CSV/PDF 导出入口应可正常访问。

---

## 5. 设置界面结构

设置作为 App Shell 中的独立路由视图实现。`js/settings-page.js` 负责设置状态、主题和路由生命周期接线，不记录返回来源或发起导航；`js/settings.js` 的 `createSettingsModalController` 负责复用设置表单与行为；`settings.html` 只保留外部深链兼容职责。

### 设置分区与响应式布局

设置界面包含五个顶级类别，按使用频率排列，进入页面时显示「学习」：

1. **学习** — 每日目标（每日轮次/单词、每轮上限）、复习节奏（轻量复习与各状态间隔）和学习体验（持续背书、复习卡翻面）。
2. **外观** — 视觉风格（纸本/极简/瑞士，带迷你纸面预览与选中标记）和明暗模式（跟随系统/浅色/深色分段选择）；切换时经 `A4Motion.crossfade` 整页交叉淡入。
3. **发音** — 朗读开关、发音方式（在线 TTS / 离线 TTS / 系统语音）和在线发音源；「离线语音包」分区与当前首选发音方式相互独立，桌面端和 Android 应用可随时下载、删除、试听及选择模型，选中离线 TTS 时分区自动展开。Web 端保留该分区并明确提示不支持模型管理。
4. **AI** — OpenAI、Gemini、DeepSeek 和自定义 OpenAI 兼容 API 配置、模型选择、词书生成与查词补充（联网补充可复用同一 API 配置）。自定义 Base URL 只能指向 OpenAI、Gemini、DeepSeek、Anthropic、SiliconFlow 的官方源，其他域名在请求前被拒绝。模型名可自由输入，也可从服务商 `/models` 接口实时获取后通过应用内面板选择，不保留内置、缓存或回退列表。
5. **账号** — 云端账号（登录、注册、重置密码、登录状态卡片与云同步上传/下载）、数据管理（完整 JSON 备份导入导出）和版本信息；版本信息仅在 Tauri 桌面端与 Android 应用中显示。登录状态卡片在宽度不超过 430px 时常显单词数、连续天数和当前轮，其余统计通过「更多学习统计」展开且每次打开设置默认折叠；平板和桌面宽度默认直接展示全部统计。

所有宽度共用一条顶部分段导航，样式对齐记录页「轮次 / 状态」切换，并使用与底栏相同的 Liquid Glass 滑动胶囊。各分区以编号标题与细线表单行呈现，各分区以分组卡片承载；明暗模式分段选择与账号操作切换使用纯 CSS 的滑动指示块（按选中项序号定位），开关按住时滑块拉长并以回弹曲线复位。页眉、分类导航与各分区共用宽 720px 的单一居中阅读栏；每个分区的设置行收进一张分组卡片（`--card` 表面、圆角与细边框，极简风格带轻阴影，瑞士风格改为顶部粗线），分区标题位于卡片上方；写入成功后页眉短暂显示「已保存」并让状态点脉冲一次，失败时显示「未保存」及存储空间提示；分区自上而下排列、间距 40–56px，表单行最小高度 60px，说明文字限宽 36em 而分隔线保持通栏；账号区的数据管理与版本信息位于账号表单下方。所有宽度均复用 App Shell 的学习、记录、设置悬浮底栏。

类别导航采用 `tab` / `tabpanel` 语义。左、右、上、下方向键循环切换类别，`Home` / `End` 分别切换到第一个和最后一个类别。

---

## 6. 本地数据结构

### 主状态键 `a4-memory:v1`

`A4Storage.loadState()` 返回的完整状态如下；其中 `customWordbooks` 实际存放在 IndexedDB，其余字段存放在 `localStorage`。

偏好字段的默认值与合法范围以 `js/core/state-schema.js` 的 `PREFERENCE_DEFAULTS` / `normalizePreferences` 为准。

```javascript
{
  version: 2,

  // UI 状态
  showMeaning: boolean,
  immersiveMode: boolean,
  themeMode: "auto" | "light" | "dark",
  themePalette: "paper" | "minimal" | "swiss",
  darkMode: boolean,

  // 轮次
  rounds: [{
    id: string,
    startedAt: ISO8601,
    finishedAt: ISO8601 | "",
    items: [{
      word: { term, pos, meaning, example, tags, lang },
      pos: { x, y },         // 0-1 归一化位置
      fontSize: string,
      createdAt: ISO8601,
      status: "mastered" | "learning" | "unknown",
      lastReviewedAt: ISO8601 | "",
      nextReviewAt: ISO8601 | "",
      pageIndex: number       // 0-indexed
    }],
    roundCap: number,         // 20-30
    type: "normal" | "review_mastered" | "review_learning" | "review_unknown" | "review_due",
    language: string
  }],
  currentRoundId: string,
  pendingReviewRoundId: string,
  pendingGenerateStatusKind: string,

  // 词书
  selectedWordbookId: string,
  customWordbooks: [{ id, name, description, language, words: [] }],

  // 学习设置
  roundCap: number,
  dailyGoalRounds: number,
  dailyGoalWords: number,

  // 复习设置
  reviewSystemEnabled: boolean,
  reviewIntervals: { unknownDays, learningDays, masteredDays },
  reviewAutoCloseModal: true,  // 兼容旧数据，运行时固定开启
  continuousStudyMode: boolean,
  reviewCardFlipEnabled: boolean,

  // 发音设置
  pronunciationEnabled: boolean,
  pronunciationAccent: "auto" | "us" | "gb",
  pronunciationLang: "auto" | "en" | "es" | "ja" | "ko" | "pt" | "fr" | "de" | "it" | "eo",
  voiceMode: "auto" | "manual",
  voiceURI: string,
  onlineTtsEnabled: boolean,
  onlineTtsProvider: "edge" | "google",
  ttsMode: "online" | "offline" | "system",
  offlineVoiceByLang: { en: string, es: string, ... },

  // AI 配置（apiKey 仅内存保留，不写入 localStorage / 备份文件 / 云端状态）
  aiConfig: { provider, baseUrl, apiKey, model },

  // 查词设置
  lookupOnlineEnabled: boolean,
  lookupOnlineSource: "builtin" | "custom",
  lookupLangMode: "auto" | "en" | "es",
  lookupSpanishConjugationEnabled: boolean,
  lookupCacheEnabled: boolean,
  lookupCacheDays: number,

  // 杂项
  unknownTerms: string[],
  currentCount: number
}
```

### 其他 localStorage 键

| 键名 | 内容 |
|------|------|
| `a4-memory:v1` | 主状态 JSON |
| `a4-memory:books-revision` | 自定义词书写入后的跨标签页通知标识 |
| `a4-memory:lookup-cache:v1` | 查词在线补充缓存（TTL 控制） |
| `a4-memory:update-check:v1` | 版本检查缓存（`{ ts, releaseId }`） |
| `a4-memory:update-skip:v1` | 用户跳过的版本号 |
| `a4-memory:register-code-cooldown:v1` | 注册验证码发送冷却截止时间戳 |
| `a4-memory:reset-code-cooldown:v1` | 重置密码验证码发送冷却截止时间戳 |
| `a4-memory:cloud-sync-meta:v1` | 云同步元数据（最近同步时间等） |

---

## 7. 已知行为与限制

- 旧数据兼容：`item.pageIndex` 缺失时，导入/云恢复按该轮 `roundCap` 自动补分页；`round.type` 缺失时按 `normal` 处理
- `currentPageIndex` 是运行态，不写入 `localStorage`；刷新后默认回到当前轮第 1 页
- 备份导入和云恢复（`settings.js` 的 `normalizeImportedState`）会保留轮次类型、语言和页码；`aiConfig.apiKey` 始终清空
- AI 提供商或 Base URL origin 变化时清空内存中的 `aiConfig.apiKey`，避免凭据跨服务发送
- 记录页监听 `storage` 事件，支持多标签页同步刷新显示
- 所有删除/清空确认弹窗统一使用 `A4Utils.showConfirmDialog`，不依赖原生 `window.confirm`，避免 Tauri WKWebView 对话框委托未实现导致返回 `undefined`；设置页的云端恢复确认也使用自定义弹窗
- 学习与记录视图的标准弹窗、设置视图内的确认/预览弹层、Android 选择器和公告弹窗统一进入 `A4UI` 弹层栈；用户触发的弹层传递实际 `trigger` 并使用来源往返动效，没有用户来源的自动弹层使用中性动效。打开期间页面固定且背景不可滚动，嵌套弹层逐层关闭，焦点在关闭后回到触发位置。路由切换通过所有者撤销协议立即清理旧视图弹层并跳过旧焦点恢复；设置视图本身使用正常页面滚动，不进入弹层栈，也不阻断学习视图快捷键
- 学习控制器持续缓存最新系统主题偏好，但只在学习路由活动时更新页面，并在重新进入时再次读取媒体查询；其他常驻控制器只在所属路由活动时响应主题或鉴权事件。进入学习/记录视图时会使用最新持久状态刷新主题并检查未读公告
