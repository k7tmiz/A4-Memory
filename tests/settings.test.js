const fs = require("node:fs")
const path = require("node:path")
const vm = require("node:vm")
const { describe, it } = require("node:test")
const assert = require("node:assert/strict")

const ROOT = path.join(__dirname, "..")
const commonCode = fs.readFileSync(path.join(ROOT, "js", "core", "common.js"), "utf8")
const stateSchemaCode = fs.readFileSync(path.join(ROOT, "js", "core", "state-schema.js"), "utf8")
const { readSettingsBundle } = require("./helpers/settings-source")
const settingsCode = readSettingsBundle()
const lookupCode = fs.readFileSync(path.join(ROOT, "js", "lookup.js"), "utf8")
const settingsStylePath = path.join(ROOT, "css", "settings.css")
const settingsStyle = fs.existsSync(settingsStylePath) ? fs.readFileSync(settingsStylePath, "utf8") : ""

function loadSettingsHelpers({ wordbooks = [] } = {}) {
  const document = {
    body: {
      appendChild() {},
      classList: { add() {}, remove() {} },
      style: {},
    },
    getElementById() { return {} },
  }
  const window = {
    A4Speech: {},
    A4Storage: {},
    A4Utils: {},
    WORDBOOKS: wordbooks,
    WORDS: [],
    scrollY: 0,
    scrollTo() {},
    document,
  }
  window.window = window
  const sandbox = { console, document, window, URL }
  vm.createContext(sandbox)
  vm.runInContext(commonCode, sandbox)
  vm.runInContext(stateSchemaCode, sandbox)
  vm.runInContext(settingsCode, sandbox)
  return window.A4Settings
}

function createInteractiveElement(id) {
  const attributes = new Map()
  const classes = new Set()
  const listeners = new Map()
  const styleValues = new Map()
  return {
    id,
    hidden: false,
    tabIndex: -1,
    focusCount: 0,
    dataset: {},
    offsetLeft: 0,
    offsetTop: 0,
    offsetWidth: 0,
    offsetHeight: 0,
    style: {
      setProperty(name, value) { styleValues.set(name, String(value)) },
      getPropertyValue(name) { return styleValues.get(name) || "" },
    },
    classList: {
      add(...names) { for (const name of names) classes.add(name) },
      remove(...names) { for (const name of names) classes.delete(name) },
      contains(name) { return classes.has(name) },
      toggle(name, force) {
        const enabled = force === undefined ? !classes.has(name) : !!force
        if (enabled) classes.add(name)
        else classes.delete(name)
        return enabled
      },
    },
    setAttribute(name, value) { attributes.set(name, String(value)) },
    getAttribute(name) { return attributes.get(name) ?? null },
    removeAttribute(name) { attributes.delete(name) },
    addEventListener(type, listener) { listeners.set(type, listener) },
    dispatch(type, event = {}) { listeners.get(type)?.(event) },
    focus() { this.focusCount += 1 },
  }
}

function createSettingsPresentationFixture() {
  const panel = createInteractiveElement("panel")
  panel.setAttribute("role", "dialog")
  panel.setAttribute("aria-modal", "true")
  panel.setAttribute("aria-labelledby", "settingsTitle")
  const backdrop = createInteractiveElement("settingsBackdrop")
  const header = {
    removed: false,
    remove() { this.removed = true },
  }
  const nodes = new Map([
    [".modal-panel", panel],
    ["#settingsBackdrop", backdrop],
    [".modal-header", header],
  ])
  const modal = createInteractiveElement("settingsModal")
  modal.classList.add("modal")
  modal.querySelector = (selector) => nodes.get(selector) || null
  return { modal, panel, backdrop, header }
}

function getCategoryPanelMarkup(panelId, nextPanelId) {
  const startToken = `<section class="settings-category-panel" id="${panelId}"`
  const start = settingsCode.indexOf(startToken)
  assert.notEqual(start, -1, `${panelId} should exist`)
  if (!nextPanelId) return settingsCode.slice(start)
  const end = settingsCode.indexOf(
    `<section class="settings-category-panel" id="${nextPanelId}"`,
    start + startToken.length
  )
  assert.notEqual(end, -1, `${nextPanelId} should follow ${panelId}`)
  return settingsCode.slice(start, end)
}

function assertAccordionGroups(markup, expectedLabels) {
  const groups = [...markup.matchAll(/<section class="settings-accordion-card[^"]*"[^>]*>\s*<header class="settings-card-header">([^<]+)<\/header>/g)]
  assert.deepEqual(groups.map((match) => match[1]), expectedLabels)
}

describe("A4Settings compact account summary", () => {
  it("keeps three key statistics visible and groups secondary statistics behind a collapsed control", () => {
    const keyStatsStart = settingsCode.indexOf('class="account-summary-key-stats"')
    const detailsToggle = settingsCode.indexOf('id="accountStatsToggleBtn"')
    const detailsPanel = settingsCode.indexOf('id="accountStatsDetails"')

    assert.notEqual(keyStatsStart, -1)
    assert.notEqual(detailsToggle, -1)
    assert.notEqual(detailsPanel, -1)
    assert.ok(keyStatsStart < detailsToggle)
    assert.ok(detailsToggle < detailsPanel)

    for (const id of ["cloudWordsText", "cloudStreakText", "cloudCurrentRoundText"]) {
      const index = settingsCode.indexOf(`id="${id}"`)
      assert.ok(index > keyStatsStart && index < detailsToggle, `${id} should stay visible`)
    }

    for (const id of ["cloudRoundsText", "cloudTodayWordsText", "cloudTodayRoundsText", "cloudSessionText"]) {
      const index = settingsCode.indexOf(`id="${id}"`)
      assert.ok(index > detailsPanel, `${id} should be inside the secondary details panel`)
    }

    assert.match(
      settingsCode,
      /id="accountStatsToggleBtn"[^>]*aria-expanded="false"[^>]*aria-controls="accountStatsDetails"[^>]*>更多学习统计/
    )
    assert.match(settingsCode, /id="accountStatsDetails"[^>]*class="account-summary-details hidden"/)
  })

  it("toggles secondary statistics accessibly and chooses the default state from screen width", () => {
    assert.match(settingsCode, /accountStatsToggleBtn:\s*modal\.querySelector\("#accountStatsToggleBtn"\)/)
    assert.match(settingsCode, /accountStatsDetails:\s*modal\.querySelector\("#accountStatsDetails"\)/)
    assert.match(
      settingsCode,
      /function setAccountStatsExpanded\(expanded\)\s*\{[\s\S]*?setAttribute\("aria-expanded",\s*isExpanded \? "true" : "false"\)[\s\S]*?classList\.toggle\("hidden",\s*!isExpanded\)[\s\S]*?\}/
    )
    assert.match(
      settingsCode,
      /accountStatsToggleBtn\?\.addEventListener\("click",[\s\S]*?setAccountStatsExpanded\(!expanded\)[\s\S]*?\}/
    )
    assert.match(settingsCode, /matchMedia\("\(min-width:\s*431px\)"\)/)
    assert.match(settingsCode, /function open\([^)]*\)\s*\{[\s\S]*?resetAccountStatsExpanded\(\)\n\s*render\(\)/)
    assert.match(
      settingsCode,
      /function resetAccountStatsExpanded\(\)\s*\{\s*setAccountStatsExpanded\(shouldExpandAccountStatsByDefault\(accountStatsWideQuery\)\)/
    )
  })

  it("keeps secondary statistics expanded when matchMedia is unavailable", () => {
    const settings = loadSettingsHelpers()
    assert.equal(typeof settings.shouldExpandAccountStatsByDefault, "function")
    assert.equal(settings.shouldExpandAccountStatsByDefault({ matches: false }), false)
    assert.equal(settings.shouldExpandAccountStatsByDefault({ matches: true }), true)
    assert.equal(settings.shouldExpandAccountStatsByDefault(null), true)
    assert.equal(settings.shouldExpandAccountStatsByDefault(undefined), true)
  })

  it("uses a compact three-column mobile summary and exposes all details on larger screens", () => {
    assert.match(
      settingsStyle,
      /\.account-summary-sync\s*\{[^}]*display:\s*grid[^}]*grid-template-columns:\s*auto\s+minmax\(0,\s*1fr\)/s
    )
    assert.match(
      settingsStyle,
      /\.account-summary-key-stats,\s*\.account-summary-secondary-stats\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/s
    )
    assert.match(
      settingsStyle,
      /\.account-summary-details-toggle\s*\{[^}]*width:\s*100%[^}]*justify-content:\s*space-between/s
    )
    assert.match(
      settingsStyle,
      /@media \(min-width:\s*431px\)[\s\S]*?\.account-summary-details-toggle\s*\{[^}]*display:\s*none/s
    )
    assert.match(
      settingsStyle,
      /\.account-logout-action\s*\{[^}]*border-color:\s*transparent/s
    )
  })

  it("updates the expanded state when the viewport crosses the phone breakpoint", () => {
    const settings = loadSettingsHelpers()
    assert.equal(typeof settings.listenForAccountStatsBreakpoint, "function")

    let listener = null
    let removedListener = null
    const mediaQuery = {
      addEventListener(type, callback) {
        assert.equal(type, "change")
        listener = callback
      },
      removeEventListener(type, callback) {
        assert.equal(type, "change")
        removedListener = callback
      },
    }
    const states = []
    const stopListening = settings.listenForAccountStatsBreakpoint(mediaQuery, (expanded) => {
      states.push(expanded)
    })

    listener({ matches: true })
    listener({ matches: false })
    assert.deepEqual(states, [true, false])

    stopListening()
    assert.equal(removedListener, listener)
  })
})

describe("A4Settings imported state normalization", () => {
  it("rejects unrelated JSON and malformed collections before replacing local data", () => {
    const settings = loadSettingsHelpers()
    for (const raw of [[], {}, { words: [] }, { rounds: "bad" }, { rounds: [null] }, { rounds: [], customWordbooks: [{}] }]) {
      assert.equal(settings.normalizeImportedState(raw), null)
    }
  })

  it("keeps an empty pending generation intent empty", () => {
    const settings = loadSettingsHelpers()
    const state = settings.normalizeImportedState({
      version: 2,
      rounds: [],
      pendingGenerateStatusKind: "",
    })

    assert.equal(state.pendingGenerateStatusKind, "")
  })

  it("preserves a valid built-in wordbook selection", () => {
    const settings = loadSettingsHelpers({
      wordbooks: [{ id: "cet4", name: "CET4", language: "en", words: [] }],
    })
    const state = settings.normalizeImportedState({
      version: 2,
      rounds: [],
      selectedWordbookId: "cet4",
      customWordbooks: [],
    })

    assert.equal(state.selectedWordbookId, "cet4")
  })

  it("preserves supported visual styles and falls back legacy palettes to paper", () => {
    const settings = loadSettingsHelpers()
    assert.equal(settings.normalizeImportedState({ version: 2, rounds: [], themePalette: "minimal" }).themePalette, "minimal")
    assert.equal(settings.normalizeImportedState({ version: 2, rounds: [], themePalette: "swiss" }).themePalette, "swiss")
    assert.equal(settings.normalizeImportedState({ version: 2, rounds: [], themePalette: "ocean" }).themePalette, "paper")
    assert.equal(settings.normalizeImportedState({ version: 2, rounds: [], themePalette: "classic" }).themePalette, "paper")
  })

  it("migrates removed SiliconCloud configs to custom without losing endpoint or model", () => {
    const settings = loadSettingsHelpers()
    const state = settings.normalizeImportedState({
      version: 2,
      rounds: [],
      aiConfig: {
        provider: "siliconcloud",
        baseUrl: "https://api.siliconflow.cn/v1",
        apiKey: "must-not-survive",
        model: "deepseek-ai/DeepSeek-V3",
      },
    })

    assert.equal(state.aiConfig.provider, "custom")
    assert.equal(state.aiConfig.baseUrl, "https://api.siliconflow.cn/v1")
    assert.equal(state.aiConfig.model, "deepseek-ai/DeepSeek-V3")
    assert.equal(state.aiConfig.apiKey, "")
  })
})

describe("A4Settings visual styles", () => {
  it("offers Paper, Minimal and Swiss as accessible style choices", () => {
    assert.match(settingsCode, /id="themePaletteGroup"[^>]*role="radiogroup"/)
    assert.match(settingsCode, /data-theme-palette="paper"[^>]*>[\s\S]*?纸本/)
    assert.match(settingsCode, /data-theme-palette="minimal"[^>]*>[\s\S]*?极简/)
    assert.match(settingsCode, /data-theme-palette="swiss"[^>]*>[\s\S]*?瑞士/)
    assert.doesNotMatch(settingsCode, /data-theme-palette="(?:classic|ocean)"/)
  })

  it("defines light and dark tokens for every style with paper as the unclassed default", () => {
    const themeCode = fs.readFileSync(path.join(ROOT, "css", "theme.css"), "utf8")
    assert.match(themeCode, /body,\s*body\.theme-style-paper\s*\{/)
    assert.match(themeCode, /body\.theme-dark,\s*body\.theme-dark\.theme-style-paper\s*\{/)
    for (const style of ["minimal", "swiss"]) {
      assert.match(themeCode, new RegExp(`body\\.theme-style-${style}\\s*\\{`))
      assert.match(themeCode, new RegExp(`body\\.theme-dark\\.theme-style-${style}\\s*\\{`))
    }
    assert.doesNotMatch(themeCode, /theme-palette-(?:paper|ocean|plum)\b/)
  })
})

describe("A4Settings offline voice manager visibility", () => {
  it("keeps offline models manageable for every speech mode", () => {
    assert.match(settingsCode, /<section class="settings-accordion-card settings-accordion-wide" id="offlineTtsCard">/)
    assert.match(settingsCode, /class="form-row offline-tts-section" id="offlineTtsSection"/)
    assert.doesNotMatch(settingsCode, /offlineTtsSection\.classList\.toggle\("hidden",\s*ttsMode !== "offline"\)/)
    assert.match(settingsCode, /dom\.offlineTtsSection\.classList\.remove\("hidden"\)/)
    assert.match(settingsCode, /dom\.offlineTtsSection\.classList\.toggle\("is-secondary",\s*ttsMode !== "offline"\)/)
    assert.match(settingsCode, /renderOfflineVoiceList\(\)/)
  })

  it("explains why models remain relevant while online speech is selected", () => {
    assert.match(settingsCode, /在线发音不可用时，会按已安装离线语音包.*系统语音兜底/)
  })
})

describe("A4Settings AI provider changes", () => {
  it("clears an in-memory API key before changing provider origins", () => {
    const settings = loadSettingsHelpers()
    const next = settings.computeAiConfigOnProviderChange({
      prevConfig: {
        provider: "openai",
        baseUrl: "https://api.openai.com/v1",
        apiKey: "secret-in-memory-only",
        model: "gpt-4o-mini",
      },
      nextProvider: "deepseek",
    })

    assert.equal(next.provider, "deepseek")
    assert.equal(next.baseUrl, "https://api.deepseek.com/v1")
    assert.equal(next.apiKey, "")
    assert.equal(next.model, "")
  })

  it("preserves a config when the normalized provider does not change", () => {
    const settings = loadSettingsHelpers()
    const next = settings.computeAiConfigOnProviderChange({
      prevConfig: {
        provider: "custom",
        baseUrl: "https://example.com/v1",
        apiKey: "session-key",
        model: "vendor-model",
      },
      nextProvider: "custom",
    })

    assert.equal(next.baseUrl, "https://example.com/v1")
    assert.equal(next.apiKey, "session-key")
    assert.equal(next.model, "vendor-model")
  })

  it("detects a custom endpoint origin change before reusing a key", () => {
    const settings = loadSettingsHelpers()

    assert.equal(
      settings.shouldResetAiApiKey({
        prevConfig: { provider: "custom", baseUrl: "https://old.example/v1" },
        nextProvider: "custom",
        nextBaseUrl: "https://new.example/v1",
      }),
      true
    )
    assert.equal(
      settings.shouldResetAiApiKey({
        prevConfig: { provider: "custom", baseUrl: "https://old.example/v1" },
        nextProvider: "custom",
        nextBaseUrl: "https://old.example/openai/v1",
      }),
      false
    )
  })
})

describe("A4Settings live AI model discovery", () => {
  it("builds standard model-list endpoints from supported base URL shapes", () => {
    const settings = loadSettingsHelpers()

    assert.equal(settings.buildModelsUrl("https://api.openai.com/v1"), "https://api.openai.com/v1/models")
    assert.equal(
      settings.buildModelsUrl("https://api.siliconflow.cn/v1/chat/completions"),
      "https://api.siliconflow.cn/v1/models"
    )
    assert.equal(settings.buildModelsUrl("https://api.deepseek.com/v1/models/"), "https://api.deepseek.com/v1/models")
    assert.equal(settings.buildModelsUrl("http://api.openai.com/v1"), "")
    assert.equal(settings.buildModelsUrl("https://example.com/v1"), "")
    assert.equal(settings.describeAiEndpoint("https://example.com/v1").code, "blocked")
    assert.match(settings.describeAiEndpoint("https://example.com/v1").reason, /允许的连接范围/)
    for (const origin of settings.AI_ALLOWED_ORIGINS) {
      assert.equal(settings.describeAiEndpoint(`${origin}/v1`).ok, true)
    }
  })

  it("parses, trims, deduplicates, and sorts standard model IDs", () => {
    const settings = loadSettingsHelpers()
    const models = settings.parseModelIds({
      data: [{ id: "zeta" }, { id: " alpha " }, { id: "zeta" }, { id: "" }, null],
    })

    assert.deepEqual(Array.from(models), ["alpha", "zeta"])
    assert.deepEqual(Array.from(settings.parseModelIds({ models: [] })), [])
  })

  it("contains no built-in model catalog or removed provider UI", () => {
    assert.doesNotMatch(settingsCode, /defaultModel/)
    assert.doesNotMatch(settingsCode, /SiliconCloud/)
    assert.doesNotMatch(settingsCode, />常用模型</)
    assert.match(settingsCode, />获取模型</)
  })

  it("omits fixed temperature from both AI request entry points", () => {
    assert.doesNotMatch(settingsCode, /temperature:\s*0\.2/)
    assert.doesNotMatch(lookupCode, /temperature:\s*0\.2/)
  })
})

describe("A4Settings responsive category navigation", () => {
  it("removes modal chrome and exposes named region semantics only for page presentation", () => {
    const settings = loadSettingsHelpers()
    const page = createSettingsPresentationFixture()

    assert.equal(settings.configureSettingsPresentation(page.modal, "page"), true)
    assert.equal(page.modal.classList.contains("settings-page-root"), true)
    assert.equal(page.modal.classList.contains("modal"), false)
    assert.equal(page.backdrop.getAttribute("hidden"), "")
    assert.equal(page.panel.getAttribute("role"), "region")
    assert.equal(page.panel.getAttribute("aria-modal"), null)
    assert.equal(page.panel.getAttribute("aria-labelledby"), null)
    assert.equal(page.panel.getAttribute("aria-label"), "设置")
    assert.equal(page.header.removed, true)

    const dialog = createSettingsPresentationFixture()
    assert.equal(settings.configureSettingsPresentation(dialog.modal, "modal"), false)
    assert.equal(dialog.modal.classList.contains("modal"), true)
    assert.equal(dialog.panel.getAttribute("role"), "dialog")
    assert.equal(dialog.panel.getAttribute("aria-modal"), "true")
    assert.equal(dialog.panel.getAttribute("aria-labelledby"), "settingsTitle")
    assert.equal(dialog.header.removed, false)
  })

  it("renders a page introduction and two matched cloud actions without modal navigation chrome", () => {
    assert.match(settingsCode, /class="settings-page-intro"/)
    assert.match(settingsCode, /class="settings-page-kicker">偏好与同步</)
    assert.match(settingsCode, /id="settingsPageStatusText">设置会自动保存在本机</)
    assert.match(settingsCode, /class="account-cloud-actions"/)
    assert.match(settingsCode, /class="account-cloud-action account-cloud-action-upload"/)
    assert.match(settingsCode, /class="account-cloud-action account-cloud-action-restore"/)
    assert.match(settingsCode, /id="cloudUploadLabel">上传云端</)
    assert.match(settingsCode, /id="cloudDownloadLabel">恢复本机</)
    assert.match(settingsCode, /cloudUploadLabel\.textContent = accountBusy\.uploadState/)
    assert.match(settingsCode, /cloudDownloadLabel\.textContent = accountBusy\.downloadState/)
    assert.doesNotMatch(settingsCode, /cloud(?:Upload|Download)Btn\.textContent/)
    assert.doesNotMatch(settingsCode, /id="cloudUploadBtn"[^>]*class="primary/)
    assert.doesNotMatch(settingsCode, /settings-page-(?:back|return)/)
  })

  it("renders five accessible top-level categories in the approved order", () => {
    const navigation = settingsCode.match(
      /<div class="settings-category-tabs" role="tablist" aria-label="设置类别">([\s\S]*?)<\/div>\s*<div class="modal-body">/
    )
    assert.ok(navigation)
    assert.equal(
      (navigation[1].match(/<span class="settings-category-indicator" aria-hidden="true"><\/span>/g) || []).length,
      1
    )

    const tabs = [...navigation[1].matchAll(
      /<button class="settings-category-tab" id="([^"]+)" type="button" role="tab" aria-controls="([^"]+)" aria-selected="(true|false)" tabindex="(-?\d+)">([^<]+)<\/button>/g
    )]
    assert.deepEqual(tabs.map((match) => match[5]), ["学习", "外观", "发音", "AI", "账号"])
    assert.deepEqual(tabs.map((match) => match[1]), [
      "settingsTabLearning",
      "settingsTabAppearance",
      "settingsTabPronunciation",
      "settingsTabAi",
      "settingsTabAccount",
    ])
    assert.deepEqual(tabs.map((match) => match[2]), [
      "settingsPanelLearning",
      "settingsPanelAppearance",
      "settingsPanelPronunciation",
      "settingsPanelAi",
      "settingsPanelAccount",
    ])
    assert.deepEqual(tabs.map((match) => match[3]), ["true", "false", "false", "false", "false"])
    assert.deepEqual(tabs.map((match) => match[4]), ["0", "-1", "-1", "-1", "-1"])

    const panels = [...settingsCode.matchAll(
      /<section class="settings-category-panel" id="([^"]+)" role="tabpanel" aria-labelledby="([^"]+)"( hidden)?>/g
    )]
    assert.deepEqual(panels.map((match) => match[1]), tabs.map((match) => match[2]))
    assert.deepEqual(panels.map((match) => match[2]), tabs.map((match) => match[1]))
    assert.deepEqual(panels.map((match) => !!match[3]), [false, true, true, true, true])
  })

  it("maps every settings group into permanent open bento cards", () => {
    const learning = getCategoryPanelMarkup("settingsPanelLearning", "settingsPanelAppearance")
    const appearance = getCategoryPanelMarkup("settingsPanelAppearance", "settingsPanelPronunciation")
    const pronunciation = getCategoryPanelMarkup("settingsPanelPronunciation", "settingsPanelAi")
    const ai = getCategoryPanelMarkup("settingsPanelAi", "settingsPanelAccount")
    const account = getCategoryPanelMarkup("settingsPanelAccount")

    assert.match(account, /<section class="panel account-panel" id="accountPanel">/)
    assertAccordionGroups(learning, ["每日目标", "复习节奏", "学习体验"])
    assertAccordionGroups(appearance, ["视觉风格", "明暗模式"])
    assertAccordionGroups(pronunciation, ["发音方式", "离线语音包", "系统语音"])
    assertAccordionGroups(ai, ["模型配置", "生成参数", "查词补充"])
    assertAccordionGroups(account, ["数据管理", "版本信息"])

    for (const id of ["themePaletteGroup", "themeModeGroup"]) {
      assert.match(appearance, new RegExp(`id="${id}"`), `${id} should be in 外观`)
    }
    for (const mode of ["auto", "light", "dark"]) {
      assert.match(appearance, new RegExp(`role="radio" data-theme-mode="${mode}"`))
    }

    for (const id of [
      "dailyGoalRoundsInput", "dailyGoalWordsInput", "roundCapInput",
      "reviewSystemToggleBtn", "reviewIntervalsPanel", "reviewUnknownDaysInput",
      "reviewLearningDaysInput", "reviewMasteredDaysInput", "continuousStudyModeToggleBtn",
      "reviewCardFlipToggleBtn",
    ]) assert.match(learning, new RegExp(`id="${id}"`), `${id} should be in 学习`)

    for (const id of [
      "pronounceToggleBtn", "ttsModeSelect", "onlineTtsProviderRow", "onlineTtsProviderSelect",
      "onlineTtsPrivacyHint", "onlineTtsToggleBtn", "offlineTtsSection", "offlineTtsRefreshBtn",
      "offlineTtsList", "offlineTtsStatus", "accentSelect", "pronunciationLangSelect",
      "voiceModeSelect", "voiceManualRow", "voiceSelect", "currentVoiceText", "voiceHint", "testVoiceBtn",
    ]) assert.match(pronunciation, new RegExp(`id="${id}"`), `${id} should be in 发音`)

    for (const id of [
      "aiCustomConfigPanel", "aiProviderSelect", "aiBaseUrlInput", "aiApiKeyInput", "aiModelInput",
      "aiModelPickerBtn", "aiTypeSelect", "aiCustomTopicInput", "aiCountInput", "aiGenerateBtn", "aiStatus",
    ]) assert.match(ai, new RegExp(`id="${id}"`), `${id} should be in AI`)

    for (const id of [
      "lookupOnlineToggleBtn", "lookupOnlineSourceSelect", "lookupSpanishToggleBtn",
      "lookupCacheToggleBtn", "lookupCacheDaysInput",
    ]) assert.match(ai, new RegExp(`id="${id}"`), `${id} should be in AI`)

    for (const id of [
      "exportBackupBtn", "importBackupBtn", "importBackupFile", "versionPanel", "versionText",
      "checkUpdateBtn", "updateStatus",
    ]) assert.match(account, new RegExp(`id="${id}"`), `${id} should be in 账号`)
  })

  it("activates categories on click and with wrapping arrow, Home, and End keys", () => {
    const settings = loadSettingsHelpers()
    assert.equal(typeof settings.installSettingsCategoryNavigation, "function")

    const panelIds = [
      "settingsPanelAccount",
      "settingsPanelLearning",
      "settingsPanelPronunciation",
      "settingsPanelAi",
      "settingsPanelMore",
    ]
    const tabs = panelIds.map((panelId, index) => {
      const tab = createInteractiveElement(`tab-${index}`)
      tab.setAttribute("aria-controls", panelId)
      return tab
    })
    const panels = panelIds.map((id) => createInteractiveElement(id))
    const scrollContainer = { scrollTop: 120 }
    const navigation = settings.installSettingsCategoryNavigation({ tabs, panels, scrollContainer })

    navigation.activate(0, { resetScroll: false })
    tabs[2].dispatch("click")
    assert.equal(scrollContainer.scrollTop, 0)
    assert.deepEqual(tabs.map((tab) => tab.getAttribute("aria-selected")), ["false", "false", "true", "false", "false"])
    assert.deepEqual(tabs.map((tab) => tab.tabIndex), [-1, -1, 0, -1, -1])
    assert.deepEqual(panels.map((panel) => panel.hidden), [true, true, false, true, true])

    const press = (index, key, expectedIndex) => {
      let prevented = false
      scrollContainer.scrollTop = 50
      tabs[index].dispatch("keydown", { key, preventDefault() { prevented = true } })
      assert.equal(prevented, true, `${key} should prevent native scrolling`)
      assert.equal(tabs[expectedIndex].getAttribute("aria-selected"), "true")
      assert.equal(tabs[expectedIndex].focusCount > 0, true)
      assert.equal(scrollContainer.scrollTop, 0)
    }

    press(2, "ArrowLeft", 1)
    press(1, "ArrowUp", 0)
    press(0, "ArrowRight", 1)
    press(1, "ArrowDown", 2)
    press(2, "End", 4)
    press(4, "ArrowRight", 0)
    press(0, "ArrowLeft", 4)
    press(4, "Home", 0)
  })

  it("moves one shared indicator and leaves only the latest directional panel active", () => {
    const settings = loadSettingsHelpers()
    const tablist = createInteractiveElement("settingsTabs")
    const indicator = createInteractiveElement("settingsIndicator")
    const panelIds = ["account", "learning", "pronunciation", "ai", "more"]
    const tabs = panelIds.map((panelId, index) => {
      const tab = createInteractiveElement(`tab-${index}`)
      tab.setAttribute("aria-controls", panelId)
      return tab
    })
    const panels = panelIds.map((id) => createInteractiveElement(id))
    const navigation = settings.installSettingsCategoryNavigation({
      tabs,
      panels,
      scrollContainer: { scrollTop: 0 },
      tablist,
      indicator,
    })

    navigation.activate(0)
    assert.equal(panels[0].classList.contains("settings-panel-enter-initial"), true)
    assert.equal(tablist.style.getPropertyValue("--settings-tab-index"), "0")

    navigation.activate(3)
    assert.equal(panels[3].classList.contains("settings-panel-enter-forward"), true)
    assert.equal(tablist.style.getPropertyValue("--settings-tab-index"), "3")
    navigation.activate(1)
    assert.equal(panels[1].classList.contains("settings-panel-enter-back"), true)

    navigation.activate(4)
    assert.equal(tablist.style.getPropertyValue("--settings-tab-index"), "4")
    assert.equal(tablist.classList.contains("is-indicator-ready"), true)

    navigation.activate(2)
    assert.deepEqual(panels.map((panel) => panel.hidden), [true, true, false, true, true])
    assert.deepEqual(tabs.map((tab) => tab.getAttribute("aria-selected")), ["false", "false", "true", "false", "false"])
  })

  it("resets to Account every time the dialog opens without runtime panel reordering", () => {
    assert.match(
      settingsCode,
      /function open\([^)]*\)\s*\{[\s\S]*?settingsNavigation\.activate\(0\)[\s\S]*?setModalVisible\(dom\.modal, true,\s*\{ trigger, motion: "origin" \}\)/
    )
    assert.doesNotMatch(settingsCode, /insertBefore\(accountPanel,\s*modalBody\.firstElementChild\)/)
  })

  it("uses a shared liquid-glass category switch on every width", () => {
    assert.match(
      settingsStyle,
      /body\.settings-page \.settings-page-main\s*\{[^}]*width:\s*min\(100%,\s*1120px\)[^}]*margin:\s*0 auto/s
    )
    assert.match(
      settingsStyle,
      /#settingsModal \.settings-category-tabs\s*\{[^}]*position:\s*relative[^}]*isolation:\s*isolate[^}]*display:\s*grid[^}]*grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)[^}]*backdrop-filter:\s*blur\(/s
    )
    assert.match(settingsStyle, /#settingsModal \.settings-category-indicator\s*\{[^}]*width:\s*calc\(\(100% - 8px\) \/ 5\)[^}]*transform:\s*translate3d\(calc\(var\(--settings-tab-index,\s*0\) \* 100% \+ var\(--a4-dock-drag, 0px\)\),\s*var\(--a4-dock-float, 0px\),\s*0\) scale\(var\(--a4-dock-lift/s)
    assert.match(settingsStyle, /#settingsModal \.settings-category-tab\s*\{[^}]*position:\s*relative[^}]*z-index:\s*2[^}]*white-space:\s*nowrap/s)

    const selectedRule = settingsStyle.match(
      /#settingsModal \.settings-category-tab\[aria-selected="true"\]\s*\{([^}]*)\}/s
    )
    assert.ok(selectedRule)
    assert.match(selectedRule[1], /background:\s*transparent/)
    assert.doesNotMatch(selectedRule[1], /(?:#fff(?:fff)?|\bwhite\b)/i)

    const focusRule = settingsStyle.match(
      /#settingsModal \.settings-category-tab:focus-visible\s*\{([^}]*)\}/s
    )
    assert.ok(focusRule)
    assert.match(focusRule[1], /outline:\s*2px\s+solid\s+var\(--text\)/)
    assert.match(focusRule[1], /outline-offset:\s*2px/)
    assert.doesNotMatch(focusRule[1], /box-shadow|(?:#fff(?:fff)?|\bwhite\b)/i)

    assert.match(
      settingsStyle,
      /@media \(min-width:\s*760px\)[\s\S]*?#settingsModal \.settings-shell\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)[^}]*\}[\s\S]*?#settingsModal \.settings-category-tabs\s*\{[^}]*display:\s*grid[^}]*grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/s
    )
    assert.match(settingsStyle, /#settingsModal \.settings-category-tabs\.is-lifting \.settings-category-indicator/s)
    assert.match(settingsCode, /A4DockGlass\?\.attachSlider/)
    assert.doesNotMatch(
      settingsStyle,
      /#settingsModal \.settings-category-tabs\s*\{[^}]*flex-direction:\s*column/s
    )
    assert.match(settingsStyle, /\.account-cloud-action\s*\{[^}]*background:\s*color-mix\([^;]*var\(--card\)[^;]*\)[^}]*border:\s*1px solid var\(--border\)/s)
    assert.match(settingsStyle, /\.account-cloud-action-upload\s*\{[^}]*color:\s*var\(--primary\)/s)
  })

  it("renders boolean settings as liquid-glass sliding switches", () => {
    const settings = loadSettingsHelpers()
    assert.equal(typeof settings.setSwitchChecked, "function")
    assert.match(settingsCode, /id="dailyGoalRoundsInput"[^>]*class="settings-compact-select"/)
    assert.match(settingsStyle, /#settingsModal select\.settings-compact-select\s*\{[^}]*min-width:\s*5\.6em/s)
    assert.match(
      settingsCode,
      /id="reviewSystemToggleBtn"[^>]*role="switch"[^>]*aria-checked="true"[^>]*>[\s\S]*?class="settings-switch-knob"/
    )
    assert.match(settingsStyle, /\.settings-switch-knob\s*\{[^}]*border-radius:\s*999px/s)
    assert.match(settingsStyle, /\.settings-switch\[aria-checked="true"\] \.settings-switch-knob\s*\{[^}]*translateX\(20px\)/s)
    const button = createInteractiveElement("reviewSystemToggleBtn")
    settings.setSwitchChecked(button, true)
    assert.equal(button.getAttribute("aria-checked"), "true")
    settings.setSwitchChecked(button, false)
    assert.equal(button.getAttribute("aria-checked"), "false")
    assert.doesNotMatch(settingsCode, /复习：\$\{/)
  })

  it("clears inherited modal glass filters on the page surface", () => {
    assert.match(
      settingsStyle,
      /body\.settings-page #settingsModal \.modal-panel\s*\{[^}]*backdrop-filter:\s*none[^}]*-webkit-backdrop-filter:\s*none/s
    )
    assert.match(
      settingsStyle,
      /#settingsModal \.settings-category-panel > \.panel\s*\{[^}]*background:\s*transparent[^}]*backdrop-filter:\s*none[^}]*-webkit-backdrop-filter:\s*none/s
    )
  })
})

describe("A4Settings Google sign-in placeholder", () => {
  it("keeps the Google entry hidden and presentation-only until the private auth release is approved", () => {
    assert.match(settingsCode, /<div class="account-oauth hidden" id="accountOauthEntry">/)
    assert.match(settingsCode, /<div class="account-auth-divider hidden" id="accountOauthDivider"/)
    assert.match(settingsCode, /id="cloudGoogleLoginBtn"[^>]*type="button"/)
    assert.match(settingsStyle, /\.account-oauth-btn\s*\{[^}]*width:\s*100%[^}]*min-height:\s*46px/s)
    assert.match(
      settingsCode,
      /cloudGoogleLoginBtn\?\.addEventListener\("click",\s*\(\)\s*=>\s*\{[^}]*setAccountStatus\("Google 登录暂未接入，后续版本开放",\s*"info"\)/s
    )
    assert.doesNotMatch(settingsCode, /A4Cloud\??\.loginWithGoogle|loginWithGoogle\s*\(/)
  })
})
