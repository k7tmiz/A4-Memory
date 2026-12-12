/**
 * 主流程端到端测试：在真实浏览器中驱动 App Shell。
 * 运行：npm run test:e2e（找不到 Chrome / Chromium 时整体跳过）
 */
const { describe, it, before, after } = require("node:test")
const assert = require("node:assert/strict")
const { launchBrowser, findChrome } = require("./helpers/browser")

const isVisible = (id) => `!document.getElementById(${JSON.stringify(id)}).classList.contains("hidden")`
const isHidden = (id) => `document.getElementById(${JSON.stringify(id)}).classList.contains("hidden")`
const wordCount = `document.querySelectorAll("#paperInner .word-item").length`
const wordsOutsidePaper = `(() => {
  const paper = document.getElementById("paperInner").getBoundingClientRect()
  return [...document.querySelectorAll("#paperInner .word-item")].filter((el) => {
    const r = el.getBoundingClientRect()
    return r.left < paper.left - 0.5 || r.top < paper.top - 0.5 || r.right > paper.right + 0.5 || r.bottom > paper.bottom + 0.5
  }).length
})()`

describe("A4 Memory end-to-end", { skip: findChrome() ? false : "未找到 Chrome / Chromium" }, () => {
  let browser
  let page

  before(async () => {
    browser = await launchBrowser()
    page = await browser.newPage()
  })

  after(async () => {
    await browser?.close()
  })

  async function addWordAndCloseReview() {
    const before = await page.evaluate(wordCount)
    await page.click("#dockNextBtn")
    await page.waitFor(`${wordCount} === ${before + 1}`)
    await page.waitFor(isVisible("reviewModal"))
    await page.click("#closeReviewBtn")
    await page.waitFor(isHidden("reviewModal"))
  }

  it("starts on the paper and keeps the full introduction available on demand", async () => {
    await browser.freshApp(page, { width: 390, height: 844 })
    await page.evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))")
    assert.equal(await page.evaluate(isHidden("introModal")), true)
    assert.equal(await page.evaluate("paperHint.offsetHeight < 30 && wordbookSelect.selectedOptions[0].text.includes('英语四级')"), true)
    await page.click("#mobileMoreBtn")
    await page.click('#mobileMoreMenu [data-action-target="introBtn"]')
    await page.waitFor(isVisible("introModal"))
    assert.equal(await page.evaluate(`document.activeElement?.id`), "closeIntroBtn")
    assert.equal(await page.evaluate(`document.querySelector("#introModal .modal-body").scrollTop`), 0)
    await page.click("#closeIntroBtn")
    await page.waitFor(isHidden("introModal"))
    assert.deepEqual(page.errors, [])
  })

  it("adds a word, auto-reviews it and keeps the status after reload", async () => {
    await browser.freshApp(page)
    await page.click("#dockNextBtn")
    await page.waitFor(`${wordCount} === 1`)
    await page.waitFor(isVisible("reviewModal"))
    await page.click("#reviewKnownBtn")
    await page.waitFor(isHidden("reviewModal"))
    await page.waitFor(`document.getElementById("roundStatusCounts").textContent.includes("已掌握 1")`)

    await page.goto(`${browser.origin}/index.html`)
    await page.waitFor(`${wordCount} === 1`)
    assert.match(await page.evaluate(`document.getElementById("roundStatusCounts").textContent`), /已掌握 1/)
    assert.deepEqual(page.errors, [])
  })

  it("marks a word as mastered by swiping the review card right", async () => {
    await browser.freshApp(page)
    await page.click("#dockNextBtn")
    await page.waitFor(isVisible("reviewModal"))
    await page.drag("#reviewCard", 220)
    await page.waitFor(isHidden("reviewModal"))
    await page.waitFor(`document.getElementById("roundStatusCounts").textContent.includes("已掌握 1")`)
    assert.deepEqual(page.errors, [])
  })

  it("adds words from the desktop progress rail and marks review cards from the keyboard", async () => {
    await browser.freshApp(page)
    assert.equal(await page.evaluate(`getComputedStyle(document.getElementById("dockNextBtn")).display`), "none")
    await page.click("#desktopNextBtn")
    await page.waitFor(`${wordCount} === 1`)
    await page.waitFor(isVisible("reviewModal"))
    await page.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }))`)
    await page.waitFor(isHidden("reviewModal"))
    await page.waitFor(`document.getElementById("roundStatusCounts").textContent.includes("已掌握 1")`)
    assert.deepEqual(page.errors, [])
  })

  it("returns focus to the visible tool that opened a dialog", async () => {
    await browser.freshApp(page)
    const tool = `document.querySelector('#desktopToolsList [data-action-target="introBtn"]')`
    await page.evaluate(`${tool}.focus()`)
    await page.evaluate(`${tool}.click()`)
    await page.waitFor(isVisible("introModal"))
    await page.click("#closeIntroBtn")
    await page.waitFor(isHidden("introModal"))
    await page.waitFor(`document.activeElement === ${tool}`)
    assert.deepEqual(page.errors, [])
  })

  it("speaks the review term on tap without flipping or closing the card", async () => {
    await browser.freshApp(page, { state: { version: 2, pronunciationEnabled: true, reviewCardFlipEnabled: true } })
    await page.click("#dockNextBtn")
    await page.waitFor(isVisible("reviewModal"))
    await page.evaluate(`(() => {
      window.__spoken = []
      window.A4Speech = {
        resolveVoice: () => ({}),
        getCurrentLanguageBase: () => "en",
        speak: (options) => window.__spoken.push(options.text),
      }
    })()`)
    const term = await page.evaluate(`document.getElementById("reviewCardTerm").textContent.trim()`)
    await page.tap("#reviewCardTerm")
    await page.waitFor(`window.__spoken.length === 1`)
    assert.equal(await page.evaluate(`window.__spoken[0]`), term)
    assert.equal(await page.evaluate(isVisible("reviewModal")), true)
    assert.equal(await page.evaluate(`document.getElementById("reviewCard").classList.contains("is-flipped")`), false)
    assert.deepEqual(page.errors, [])
  })

  it("keeps words inside the paper on a phone without horizontal overflow", async () => {
    await browser.freshApp(page, { width: 390, height: 844 })
    for (let i = 0; i < 12; i++) await addWordAndCloseReview()
    await page.click("#paperMeaningBtn")
    await page.waitFor(`document.querySelector(".paper").classList.contains("show-meaning")`)
    assert.equal(await page.evaluate(wordsOutsidePaper), 0)
    assert.equal(await page.evaluate(`document.documentElement.scrollWidth <= window.innerWidth`), true)
    assert.deepEqual(page.errors, [])
  })

  it("imports a CSV wordbook and selects it", async () => {
    await browser.freshApp(page)
    await page.evaluate(`(() => {
      const input = document.getElementById("importFile")
      const transfer = new DataTransfer()
      transfer.items.add(new File(["apple,n. 苹果\\nbanana,n. 香蕉\\ncherry,n. 樱桃"], "fruits.csv", { type: "text/csv" }))
      input.files = transfer.files
      input.dispatchEvent(new Event("change", { bubbles: true }))
    })()`)
    await page.waitFor(`document.getElementById("wordbookSelect").selectedOptions[0]?.textContent.includes("fruits")`)
    await page.click("#dockNextBtn")
    await page.waitFor(`["apple", "banana", "cherry"].includes(document.querySelector("#paperInner .word-item")?.dataset.term)`)
    assert.deepEqual(page.errors, [])
  })

  it("switches views through the dock and browser history", async () => {
    await browser.freshApp(page)
    const currentView = `document.body.dataset.a4CurrentView`
    await page.click('.app-dock-item[data-a4-route="records"]')
    await page.waitFor(`${currentView} === "records" && location.pathname.endsWith("/records.html")`)
    await page.click("#dockSettingsNav")
    await page.waitFor(`${currentView} === "settings" && location.pathname.endsWith("/settings.html")`)
    await page.evaluate(`history.back()`)
    await page.waitFor(`${currentView} === "records"`)
    await page.evaluate(`history.back()`)
    await page.waitFor(`${currentView} === "study"`)
    assert.equal(await page.evaluate(`document.querySelectorAll('[data-a4-view]:not([hidden])').length`), 1)
    assert.deepEqual(page.errors, [])
  })

  it("starts a round review from the records view", async () => {
    await browser.freshApp(page)
    await addWordAndCloseReview()
    await addWordAndCloseReview()
    await page.click('.app-dock-item[data-a4-route="records"]')
    await page.waitFor(`!!document.querySelector(".round-review-action")`)
    await page.click(".round-review-action")
    await page.waitFor(`document.body.dataset.a4CurrentView === "study"`)
    await page.waitFor(isVisible("reviewModal"))
    assert.deepEqual(page.errors, [])
  })

  it("keeps a settings preference after the study view saves its own state", async () => {
    await browser.freshApp(page, { query: "?view=settings" })
    await page.waitFor(`!!document.getElementById("dailyGoalRoundsInput")`)
    await page.evaluate(`(() => {
      const select = document.getElementById("dailyGoalRoundsInput")
      select.value = "5"
      select.dispatchEvent(new Event("change", { bubbles: true }))
    })()`)
    await page.click("#dockStudyNav")
    await page.waitFor(`document.body.dataset.a4CurrentView === "study"`)
    await addWordAndCloseReview()
    await page.click("#dockSettingsNav")
    await page.waitFor(`document.body.dataset.a4CurrentView === "settings"`)
    await page.waitFor(`document.getElementById("dailyGoalRoundsInput").value === "5"`)
    assert.equal(await page.evaluate(`JSON.parse(localStorage.getItem("a4-memory:v1")).dailyGoalRounds`), 5)
    assert.deepEqual(page.errors, [])
  })

  it("persists the theme from settings and keeps the Google entry hidden", async () => {
    await browser.freshApp(page, { query: "?view=settings" })
    await page.waitFor(`!!document.querySelector('[data-theme-mode="dark"]')`)
    assert.equal(await page.evaluate(`document.getElementById("accountOauthEntry").offsetParent === null`), true)
    await page.click("#settingsTabAppearance")
    await page.click('[data-theme-mode="dark"]')
    assert.equal(await page.evaluate(`document.querySelector('[data-theme-mode="dark"]').getAttribute("aria-checked")`), "true")
    await page.waitFor(`document.body.classList.contains("theme-dark")`)
    await page.goto(`${browser.origin}/index.html`)
    await page.waitFor(`document.readyState === "complete" && document.body.classList.contains("theme-dark")`)
    assert.deepEqual(page.errors, [])
  })

  async function press(key) {
    for (const type of ["keyDown", "keyUp"]) {
      await page.send("Input.dispatchKeyEvent", {
        type, key, code: key, windowsVirtualKeyCode: { Enter: 13, Tab: 9, PageUp: 33, PageDown: 34 }[key],
        text: key === "Enter" && type === "keyDown" ? "\r" : "",
      })
    }
  }

  function reviewState(term, meaning) {
    const item = { word: { term, meaning }, pos: { x: 0.43, y: 0.918 }, pageIndex: 0, fontSize: "18px" }
    return { version: 2, rounds: [{ id: "r", items: [item], roundCap: 30, language: "en" }], currentRoundId: "r" }
  }

  it("keeps the bottom word reachable above navigation on short screens", async () => {
    await browser.freshApp(page, { width: 1280, height: 720, state: reviewState("harbor", "港口") })
    await page.click("#paperMeaningBtn")
    for (const [width, height] of [[1280, 720], [844, 390], [390, 844]]) {
      await page.setViewport(width, height)
      await page.waitFor(`(() => {
        window.scrollTo(0, document.documentElement.scrollHeight)
        const meaning = document.querySelector("#paperInner .word-meaning")
        const rect = meaning.getBoundingClientRect()
        return rect.top > 0 && rect.bottom < document.querySelector(".app-dock-shell").getBoundingClientRect().top &&
          parseFloat(getComputedStyle(meaning).fontSize) >= 12 &&
          document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === meaning
      })()`)
    }
    assert.deepEqual(page.errors, [])
  })

  it("wraps a long review term and flips a scrollable card using only the keyboard", async () => {
    const state = reviewState("internationalization", "国际化。".repeat(90))
    await browser.freshApp(page, { width: 320, height: 568, state })
    await page.click("#paperReviewBtn")
    await page.waitFor(isVisible("reviewModal"))
    assert.equal(await page.evaluate("reviewCard.scrollWidth <= reviewCard.clientWidth && reviewCardTerm.scrollWidth <= reviewCardTerm.clientWidth"), true)
    await browser.freshApp(page, { width: 390, height: 844, state: { ...state, reviewCardFlipEnabled: true } })
    await page.evaluate("paperReviewBtn.focus()")
    await press("Enter")
    await page.waitFor('document.activeElement === reviewCard')
    await press("Tab")
    await press("Tab")
    await page.waitFor('document.activeElement === reviewFlipBtn')
    await press("Enter")
    await page.waitFor('reviewCard.classList.contains("is-flipped")')
    assert.equal(await page.evaluate('reviewCardTerm.getAttribute("aria-hidden")'), "true")
    assert.equal(await page.evaluate('reviewCardMeaning.getAttribute("aria-hidden")'), "false")
    await press("PageDown")
    await page.waitFor(`(() => {
      const area = reviewCardMeaning.parentElement
      const box = area.getBoundingClientRect()
      return area.scrollTop > 0 && box.top >= reviewCardProgress.getBoundingClientRect().bottom &&
        box.bottom <= reviewFlipBtn.getBoundingClientRect().top && reviewKnownBtn.getBoundingClientRect().bottom < innerHeight
    })()`)
    await press("PageUp")
    await page.waitFor("reviewCardMeaning.parentElement.scrollTop === 0")
    await press("Enter")
    await page.waitFor('!reviewCard.classList.contains("is-flipped")')
    await page.click("#closeReviewBtn")
    await page.waitFor(isHidden("reviewModal"))
    await page.evaluate('document.querySelector("#paperInner .word-item").focus()')
    await press("Enter")
    await page.waitFor('document.querySelector("#paperInner .word-meaning").offsetHeight > 0')
    assert.deepEqual(page.errors, [])
  })

  it("preserves imports from two tabs even if the second tab started with an empty library", async () => {
    await browser.freshApp(page)
    const other = await browser.newPage()
    await other.goto(browser.origin + "/index.html")
    await other.waitFor("A4Router.getCurrentView() === 'study'")
    for (const [tab, name] of [[page, "alpha"], [other, "beta"]]) {
      await tab.evaluate(`(() => {
        const files = new DataTransfer()
        files.items.add(new File(["password,密码\\nharbor,港口"], "${name}.csv"))
        importFile.files = files.files
        importFile.dispatchEvent(new Event("change", { bubbles: true }))
      })()`)
      await tab.waitFor(`A4Storage.loadState()?.customWordbooks.some(b => b.name === "${name}")`)
      assert.equal(await tab.evaluate("A4Storage.whenSaved()"), true)
    }
    await other.goto("about:blank")
    await page.goto(browser.origin + "/index.html")
    await page.waitFor("A4Router.getCurrentView() === 'study'")
    assert.deepEqual(await page.evaluate("A4Storage.loadState().customWordbooks.map(b => b.name).sort()"), ["alpha", "beta"])
    assert.deepEqual(page.errors, [])
  })

  it("restores a backup larger than 10 MiB and retains it after the success dialog reloads", async () => {
    await browser.freshApp(page, { query: "?view=settings", state: { version: 2, rounds: [], roundCap: 30 } })
    await page.click("#settingsTabAccount")
    await page.evaluate(`(() => {
      const books = Array.from({ length: 12 }, (_, i) => ({
        id: "import-" + i, name: "词书" + i, language: "en",
        words: Array.from({ length: 500 }, (_, j) => ({ term: "term" + j, meaning: "义".repeat(600) }))
      }))
      const state = { version: 2, rounds: [{ id: "r", items: [] }], roundCap: 25, customWordbooks: books }
      const files = new DataTransfer()
      files.items.add(new File([JSON.stringify({ state })], "backup.json"))
      importBackupFile.files = files.files
      importBackupFile.dispatchEvent(new Event("change", { bubbles: true }))
    })()`)
    await page.waitFor('document.body.innerText.includes("覆盖并恢复")')
    await page.click(".records-confirm-danger")
    await page.waitFor('document.body.innerText.includes("导入成功")')
    await page.evaluate("window.beforeBackupReload = true")
    await page.click(".modal:not(.hidden) .records-confirm-actions button.primary")
    await page.waitFor("!window.beforeBackupReload && window.A4Router?.getCurrentView() === 'settings'", { timeout: 10000 })
    assert.deepEqual(await page.evaluate(`(() => {
      const s = A4Storage.loadState()
      return [s.roundCap, s.rounds[0].id, s.customWordbooks.length, s.customWordbooks[11].words.length]
    })()`), [25, "r", 12, 500])
    assert.deepEqual(page.errors, [])
  })

  it("shows failed settings writes and clears the error after a successful retry", async () => {
    await browser.freshApp(page, { query: "?view=settings" })
    await page.click("#settingsTabAppearance")
    await page.evaluate(`window.originalWrite = Storage.prototype.setItem
      Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError") }
      true`)
    await page.click('[data-theme-mode="dark"]')
    await page.waitFor('settingsPageStatusText.textContent.includes("未保存")')
    await page.evaluate("Storage.prototype.setItem = window.originalWrite; true")
    await page.click('[data-theme-mode="light"]')
    await page.waitFor('settingsPageStatusText.textContent === "已保存"')
    assert.equal(await page.evaluate("A4Storage.loadState().themeMode"), "light")
    assert.deepEqual(page.errors, [])
  })

  it("moves custom wordbooks out of localStorage and keeps them across reloads", async () => {
    const readStoredWordbooks = `new Promise((resolve, reject) => {
      const open = indexedDB.open("a4-memory")
      open.onerror = () => reject(open.error)
      open.onsuccess = () => {
        const get = open.result.transaction("state").objectStore("state").get("customWordbooks")
        get.onerror = () => reject(get.error)
        get.onsuccess = () => resolve(JSON.parse(get.result || "[]").map((book) => book.name))
      }
    })`
    const hasWordbookOption = `[...document.getElementById("wordbookSelect").options].some((option) => option.textContent.includes("E2E 词书"))`
    const mainStateHasWordbooks = `"customWordbooks" in JSON.parse(localStorage.getItem("a4-memory:v1"))`

    await browser.freshApp(page, {
      state: {
        version: 2,
        roundCap: 25,
        customWordbooks: [{
          id: "import-e2e",
          name: "E2E 词书",
          language: "en",
          words: [{ term: "lantern", meaning: "灯笼" }, { term: "harbor", meaning: "港口" }],
        }],
      },
    })
    await page.waitFor(hasWordbookOption)
    assert.equal(await page.evaluate(mainStateHasWordbooks), false, "the migrated main state carries no wordbooks")
    assert.deepEqual(await page.evaluate(readStoredWordbooks), ["E2E 词书"])

    await addWordAndCloseReview()
    assert.equal(await page.evaluate(mainStateHasWordbooks), false, "saving progress keeps wordbooks out of localStorage")

    await page.goto(`${browser.origin}/index.html`)
    await page.waitFor(`!!window.A4Router?.getCurrentView?.()`)
    await page.waitFor(hasWordbookOption)
    await page.waitFor(`${wordCount} === 1`)
    assert.equal(await page.evaluate(`window.A4Storage.loadState().customWordbooks.length`), 1)
    assert.equal(await page.evaluate(`window.A4Storage.loadState().roundCap`), 25)
    assert.deepEqual(page.errors, [])
  })
})
