/*
 * The editor is a separate popup window, so the stage page keeps its own layout and the editor gets a full
 * workspace. The two talk through same-origin postMessage: the editor asks for the tree, the page answers,
 * and every edit is sent back at once. Without an opener (opened directly or the page was closed) the editor
 * falls back to the shared cache and says it cannot sync.
 * 编辑器是独立的弹出窗口：舞台页面保持自身布局，编辑器获得完整工作区。两者通过同源 postMessage 通信：编辑器请求树，页面回应，
 * 每次修改立即回传。没有打开者（直接打开或原页面已关闭）时，编辑器回退到共享缓存，并提示无法同步。
 */

export const editorMessages = (stage: string) => ({ request: `${stage}:request`, state: `${stage}:state`, save: `${stage}:save` }) as const

export type EditorMessage<N> =
  | { type: string; tree?: undefined }
  | { type: string; tree: N }

/** Opens (or refocuses) the editor popup for `stage` on the current route with `?editor=<stage>`. / 在当前路由以 `?editor=<stage>` 打开（或重新聚焦）编辑器弹窗。 */
export function openEditor(stage: string, size = { width: 1280, height: 820 }) {
  const url = new URL(window.location.href)
  url.search = ''
  url.hash = ''
  url.searchParams.set('editor', stage)
  // A fixed window name reuses one editor instead of stacking popups. / 固定窗口名，复用同一个编辑器而不是叠加弹窗。
  window.open(url.href, `${stage}-editor`, `popup=yes,width=${size.width},height=${size.height},resizable=yes,scrollbars=yes`)
}

/** Host side: answers requests with the current tree and applies saves. Returns the unsubscribe. / 页面侧：以当前树回应请求，并应用保存。返回取消订阅函数。 */
export function serveEditor<N>(stage: string, getTree: () => N, onSave: (tree: N) => void) {
  const types = editorMessages(stage)
  const onMessage = (event: MessageEvent<EditorMessage<N>>) => {
    if (event.origin !== window.location.origin) return
    if (event.data?.type === types.request) (event.source as Window | null)?.postMessage({ type: types.state, tree: getTree() }, window.location.origin)
    if (event.data?.type === types.save && event.data.tree) onSave(event.data.tree)
  }
  window.addEventListener('message', onMessage)
  return () => window.removeEventListener('message', onMessage)
}

/**
 * Editor side: requests the tree; `onOffline` runs when no answer arrives within `timeout`.
 * `send` posts a tree back and returns false when the opener is gone.
 * 编辑器侧：请求树；`timeout` 内没有回应时调用 `onOffline`。`send` 回传树，打开者不存在时返回 false。
 */
export function connectEditor<N>(stage: string, handlers: { onState: (tree: N) => void; onOffline: () => void }, timeout = 800) {
  const types = editorMessages(stage)
  let answered = false
  const onMessage = (event: MessageEvent<EditorMessage<N>>) => {
    if (event.origin !== window.location.origin || event.data?.type !== types.state || !event.data.tree) return
    answered = true
    handlers.onState(event.data.tree)
  }
  window.addEventListener('message', onMessage)
  const opener = window.opener as Window | null
  opener?.postMessage({ type: types.request }, window.location.origin)
  const timer = window.setTimeout(() => { if (!answered) handlers.onOffline() }, timeout)
  return {
    send(tree: N) {
      const target = window.opener as Window | null
      if (!target || target.closed) return false
      target.postMessage({ type: types.save, tree }, window.location.origin)
      return true
    },
    dispose() { window.removeEventListener('message', onMessage); window.clearTimeout(timer) },
  }
}
