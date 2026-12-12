;(function () {
  const STORAGE_KEY = "a4-memory:v1"

  // 自定义词书的体积远大于其余状态，单独存放在 IndexedDB，localStorage 只保留学习记录与偏好。
  // 对外仍是同步的 loadState / saveState：启动时把词书读入内存，之后的读写都经过这份内存副本。
  const WORDBOOKS_DB_NAME = "a4-memory"
  const WORDBOOKS_STORE = "state"
  const WORDBOOKS_RECORD_KEY = "customWordbooks"
  const WORDBOOKS_READY_TIMEOUT_MS = 1500
  const EMPTY_WORDBOOKS_JSON = "[]"

  // 词书库就绪后非空；为空时词书仍随主状态存放在 localStorage（IndexedDB 不可用时的降级方式）
  let wordbooksDb = null
  let wordbooksJson = EMPTY_WORDBOOKS_JSON
  // 活动视图看到的快照和跨标签页合并后的结果可能不同，不能把未见过的词书当作删除。
  let viewWordbooksJson = EMPTY_WORDBOOKS_JSON
  const pendingChanges = new Map()
  let pendingWrite = Promise.resolve(true)
  let restoring = false
  let writesInFlight = 0
  const BOOKS_CHANGED = "a4-memory:books-revision"

  function stripSensitive(state) {
    if (!state || typeof state !== "object") return state
    if (state.aiConfig && typeof state.aiConfig === "object") {
      state.aiConfig.apiKey = ""
    }
    return state
  }

  function parseWordbooks(json) {
    try {
      const parsed = JSON.parse(json)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }

  function readMainState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return null
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed === "object" ? parsed : null
    } catch {
      return null
    }
  }

  function loadState({ forView = false } = {}) {
    const parsed = readMainState()
    if (forView) viewWordbooksJson = wordbooksDb ? wordbooksJson : JSON.stringify(parsed?.customWordbooks || [])
    if (!wordbooksDb) {
      // Clean up API key that may have been persisted by older versions
      return parsed ? stripSensitive(parsed) : null
    }
    // 每次返回独立副本，视图各自修改互不影响
    const wordbooks = parseWordbooks(wordbooksJson)
    if (!parsed) return wordbooks.length ? { customWordbooks: wordbooks } : null
    parsed.customWordbooks = wordbooks
    return stripSensitive(parsed)
  }

  const SAVE_FAILURE_NOTICE_INTERVAL_MS = 60 * 1000
  let lastSaveFailureNoticeAt = 0

  // 写入失败（通常是本机存储空间已满）时提示用户，同一分钟内只提示一次。
  function notifySaveFailure() {
    const now = Date.now()
    if (now - lastSaveFailureNoticeAt < SAVE_FAILURE_NOTICE_INTERVAL_MS) return
    lastSaveFailureNoticeAt = now
    window.A4Utils?.showToast?.({
      message: "保存失败：本机存储空间不足，最新进度尚未保存。请在「设置 · 账号」导出备份，并删除不用的词书或旧记录。",
      kind: "error",
      duration: 8000,
    })
  }

  function requestToPromise(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error || new Error("IndexedDB request failed"))
    })
  }

  function openWordbooksDb(factory) {
    return new Promise((resolve, reject) => {
      const request = factory.open(WORDBOOKS_DB_NAME, 1)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(WORDBOOKS_STORE)) db.createObjectStore(WORDBOOKS_STORE)
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error || new Error("IndexedDB open failed"))
      request.onblocked = () => reject(new Error("IndexedDB open blocked"))
    })
  }

  function readWordbooksRecord(db) {
    return requestToPromise(db.transaction(WORDBOOKS_STORE, "readonly").objectStore(WORDBOOKS_STORE).get(WORDBOOKS_RECORD_KEY))
  }

  // 同一读写事务内读取最新列表并应用本页变更，跨标签页的写入由 IndexedDB 串行化。
  function writeWordbooksRecord(db, update, writeMain) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(WORDBOOKS_STORE, "readwrite")
      const store = tx.objectStore(WORDBOOKS_STORE)
      const read = store.get(WORDBOOKS_RECORD_KEY)
      let json
      read.onsuccess = () => {
        try {
          json = update(read.result || EMPTY_WORDBOOKS_JSON)
          const put = store.put(json, WORDBOOKS_RECORD_KEY)
          if (writeMain) put.onsuccess = () => {
            try {
              writeMain()
            } catch (error) {
              tx.abort()
              reject(error)
            }
          }
        } catch (error) {
          tx.abort()
          reject(error)
        }
      }
      tx.oncomplete = () => resolve(json)
      tx.onerror = tx.onabort = () => reject(tx.error || new Error("IndexedDB write failed"))
    })
  }

  function diffBooks(before, after) {
    const previous = new Map(parseWordbooks(before).map((book) => [book.id, book]))
    const changes = new Map()
    for (const book of parseWordbooks(after)) {
      const old = previous.get(book.id)
      if (!old || JSON.stringify(old) !== JSON.stringify(book)) changes.set(book.id, { book, added: !old })
      previous.delete(book.id)
    }
    for (const id of previous.keys()) changes.set(id, { book: null })
    return changes
  }

  function applyChanges(json, changes) {
    const books = new Map(parseWordbooks(json).map((book) => [book.id, book]))
    for (const [id, { book, added }] of changes) {
      if (!book) books.delete(id)
      else if (added || books.has(id)) books.set(id, book)
    }
    return JSON.stringify([...books.values()])
  }

  function announceBooksChanged() {
    try {
      localStorage.setItem(BOOKS_CHANGED, window.A4Common.makeUuid())
    } catch { /* 通知失败不影响已提交的事务 */ }
  }

  window.addEventListener?.("storage", async (event) => {
    if (event.key !== BOOKS_CHANGED || !wordbooksDb || restoring) return
    try {
      const json = await readWordbooksRecord(wordbooksDb) || EMPTY_WORDBOOKS_JSON
      if (!restoring) wordbooksJson = pendingChanges.size ? applyChanges(json, pendingChanges) : json
    } catch { /* 保留内存副本，下一次写入时仍会在事务内重新读取 */ }
  })

  function persistWordbooks(changes) {
    if (!changes.size && writesInFlight) return
    for (const [id, change] of changes) {
      if (change.book && pendingChanges.get(id)?.added) change.added = true
      pendingChanges.set(id, change)
    }
    if (!pendingChanges.size) {
      pendingWrite = Promise.resolve(true)
      return
    }
    const batch = new Map(pendingChanges)
    wordbooksJson = applyChanges(wordbooksJson, batch)
    writesInFlight++
    pendingWrite = writeWordbooksRecord(wordbooksDb, (json) => applyChanges(json, batch)).then(
      (json) => {
        for (const [id, change] of batch) {
          if (pendingChanges.get(id) === change) pendingChanges.delete(id)
        }
        wordbooksJson = pendingChanges.size ? applyChanges(json, pendingChanges) : json
        announceBooksChanged()
        return true
      },
      () => {
        notifySaveFailure()
        return false
      }
    ).finally(() => { writesInFlight-- })
  }

  function serializeMain(state) {
    const main = stripSensitive({ ...state, aiConfig: state.aiConfig && { ...state.aiConfig } })
    if (wordbooksDb) delete main.customWordbooks
    return JSON.stringify(main)
  }

  function saveState(state, { editBooks = true, replace = false } = {}) {
    if (restoring) return false
    if (replace) {
      pendingWrite = restoreState(state, pendingWrite)
      return true
    }
    try {
      const json = editBooks && Array.isArray(state.customWordbooks) ? JSON.stringify(state.customWordbooks) : viewWordbooksJson
      const changes = json === viewWordbooksJson ? new Map() : diffBooks(viewWordbooksJson, json)
      if (wordbooksDb) {
        localStorage.setItem(STORAGE_KEY, serializeMain(state))
        persistWordbooks(changes)
      } else {
        pendingWrite = Promise.resolve(true)
        const stored = readMainState()?.customWordbooks || []
        const books = changes.size ? JSON.parse(applyChanges(JSON.stringify(stored), changes)) : stored
        localStorage.setItem(STORAGE_KEY, serializeMain({ ...state, customWordbooks: books }))
      }
      viewWordbooksJson = json
      return true
    } catch {
      notifySaveFailure()
      return false
    }
  }

  // 整体恢复不做增量合并。主状态写入失败时中止词书事务，事务回滚时还原主状态。
  async function restoreState(state, previousWrite) {
    restoring = true
    let previous
    let serialized
    let wroteMain = false
    try {
      await previousWrite
      serialized = serializeMain(state)
      const writeMain = () => {
        previous = localStorage.getItem(STORAGE_KEY)
        localStorage.setItem(STORAGE_KEY, serialized)
        wroteMain = true
      }
      const json = JSON.stringify(state.customWordbooks || [])
      if (wordbooksDb) await writeWordbooksRecord(wordbooksDb, () => json, writeMain)
      else writeMain()
      pendingChanges.clear()
      viewWordbooksJson = wordbooksJson = json
      announceBooksChanged()
      return true
    } catch {
      try {
        if (wroteMain && localStorage.getItem(STORAGE_KEY) === serialized) {
          if (previous === null) localStorage.removeItem(STORAGE_KEY)
          else localStorage.setItem(STORAGE_KEY, previous)
        }
      } catch { /* 主存储仍不可用，统一报告恢复失败 */ }
      notifySaveFailure()
      return false
    } finally {
      restoring = false
    }
  }

  // 已在词书库中的词书与仍留在 localStorage 的词书按 id 合并，后者覆盖同 id 条目。
  function mergeWordbooks(stored, inline) {
    const merged = stored.slice()
    for (const book of inline) {
      const id = String(book?.id || "")
      const index = id ? merged.findIndex((item) => String(item?.id || "") === id) : -1
      if (index >= 0) merged[index] = book
      else merged.push(book)
    }
    return merged
  }

  function removeInlineWordbooks() {
    try {
      const parsed = readMainState()
      if (!parsed || !("customWordbooks" in parsed)) return
      delete parsed.customWordbooks
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stripSensitive(parsed)))
    } catch { /* 词书已写入词书库，主状态里的旧副本留到下次保存时清除 */ }
  }

  // 打开词书库并把词书读入内存；主状态里仍带有词书时先迁移过去，写入成功后才从 localStorage 移除。
  async function activateWordbookStorage(factory) {
    const db = await openWordbooksDb(factory)
    const main = readMainState()
    const inline = Array.isArray(main?.customWordbooks) ? main.customWordbooks : []
    const json = inline.length
      ? await writeWordbooksRecord(db, (current) => JSON.stringify(mergeWordbooks(parseWordbooks(current), inline)))
      : await readWordbooksRecord(db) || EMPTY_WORDBOOKS_JSON
    return { db, json }
  }

  function initWordbookStorage() {
    let factory = null
    try {
      factory = window.indexedDB || null
    } catch { /* 部分隐私模式下访问即抛错 */ }
    if (!factory) return Promise.resolve(false)

    return new Promise((resolve) => {
      let settled = false
      const finish = (result) => {
        if (settled) return
        settled = true
        if (timer) window.clearTimeout?.(timer)
        if (result) {
          wordbooksDb = result.db
          viewWordbooksJson = wordbooksJson = result.json
          removeInlineWordbooks()
        }
        resolve(!!result)
      }
      // 词书库迟迟打不开时不阻塞启动，本次运行沿用 localStorage 存放词书
      const timer = window.setTimeout?.(() => finish(null), WORDBOOKS_READY_TIMEOUT_MS)
      activateWordbookStorage(factory).then(finish, () => finish(null))
    })
  }

  function readStateRaw() {
    return loadState()
  }

  function writeStateRaw(state) {
    return saveState(state)
  }

  window.A4Storage = {
    STORAGE_KEY,
    // 存储层就绪后兑现；首个视图进入前由路由等待，就绪前不应读写完整状态
    ready: initWordbookStorage(),
    loadState,
    saveState,
    whenSaved: () => pendingWrite,
    readStateRaw,
    writeStateRaw,
  }
})()
