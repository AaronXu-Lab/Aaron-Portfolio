/*
 * React glue for the stage: subscribe to the store, drag to reorder on the preview, fold the toolbar by measured
 * width, and the editor's keyboard commands. Design-system neutral: no component imports.
 * 舞台的 React 连接层：订阅 store、在预览上拖动排序、按实测宽度收起工具栏、编辑器快捷键。与设计系统无关，不导入任何组件。
 */
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from 'react'
import type { StageStore } from '../core/store'

export function useStage<N, V extends string, S>(store: StageStore<N, V, S>) {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}

/** Shift or Cmd/Ctrl adds to or removes from the selection. / 按住 Shift 或 Cmd/Ctrl 加选或取消。 */
export const isAdditive = (event: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean }) => event.shiftKey || event.metaKey || event.ctrlKey

/*
 * Drag on the preview reorders a Section or an element among its siblings. A 4px threshold keeps a plain click a
 * selection; the drop target is the sibling whose midpoint the pointer passed, marked by `data-drop` for a line.
 * The renderer must mark nodes with `data-node-id`, elements with `data-element-key`, and each stacked wrapper
 * with `data-stage-item`.
 * 在预览上拖动，可在同级之间排序 Section 或元素。4px 阈值让普通点击仍是选择；落点是指针越过中线的同级，用 `data-drop` 标出以画线。
 * 渲染器需要给节点加 `data-node-id`、给元素加 `data-element-key`、给每个堆叠包裹层加 `data-stage-item`。
 */
export type DragHandlers = { keyAt: (target: Element, container: Element) => string | null; onDrop: (key: string, anchor: string, place: 'before' | 'after') => void }
// The renderer writes `data-axis` on Sections of Sections; element stacks are columns. / 渲染器在包含子 Section 的节点上写 `data-axis`；元素堆叠为纵向。
export function usePreviewDrag(axisOf: (stack: HTMLElement) => 'column' | 'row' = stack => stack.dataset.axis === 'row' ? 'row' : 'column') {
  const justDragged = useRef(false)
  const latest = useRef<DragHandlers>({ keyAt: () => null, onDrop: () => {} })
  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 || isAdditive(event)) return
    const canvas = event.currentTarget
    const key = latest.current.keyAt(event.target as Element, canvas)
    const isElement = key?.includes('#')
    const node = key && canvas.querySelector<HTMLElement>(isElement ? `[data-element-key="${key}"]` : `[data-node-id="${key}"]`)
    // The root has no siblings to move among. / 根节点没有可交换的同级。
    if (!key || !node || !node.closest('[data-stage-item]')?.parentElement?.closest('[data-node-id]')) return
    const item = node.closest<HTMLElement>('[data-stage-item]')!
    const row = axisOf(item.parentElement!) === 'row'
    const siblings = [...item.parentElement!.children].filter((child): child is HTMLElement => child !== item && child instanceof HTMLElement && child.hasAttribute('data-stage-item'))
    const siblingKey = (child: HTMLElement) => (isElement ? child.dataset.elementKey : child.querySelector<HTMLElement>(':scope > [data-node-id]')?.dataset.nodeId) ?? ''
    const start = row ? event.clientX : event.clientY
    const startIndex = siblings.filter(child => child.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING).length
    let dragging = false
    let drop: { anchor: HTMLElement; place: 'before' | 'after' } | null = null
    const mark = (next: typeof drop) => { drop?.anchor.removeAttribute('data-drop'); drop = next; drop?.anchor.setAttribute('data-drop', drop.place) }
    const move = (moveEvent: PointerEvent) => {
      const at = row ? moveEvent.clientX : moveEvent.clientY
      if (!dragging && Math.abs(at - start) < 4) return
      if (!dragging) { dragging = true; item.setAttribute('data-dragging', ''); canvas.setPointerCapture(event.pointerId) }
      const index = siblings.filter(child => { const box = child.getBoundingClientRect(); return at > (row ? box.left + box.width / 2 : box.top + box.height / 2) }).length
      mark(index === startIndex ? null : index < siblings.length ? { anchor: siblings[index], place: 'before' } : { anchor: siblings[index - 1], place: 'after' })
    }
    const end = (endEvent: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      if (!dragging) return
      item.removeAttribute('data-dragging')
      justDragged.current = true
      const target = drop
      mark(null)
      if (target && endEvent.type === 'pointerup') latest.current.onDrop(key, siblingKey(target.anchor), target.place)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
  // The click that ends a drag must not also change the selection. / 结束拖动的那次点击不应再改变选择。
  const suppressClick = () => { const was = justDragged.current; justDragged.current = false; return was }
  return { onPointerDown, suppressClick, handlers: latest }
}

/*
 * The toolbar steps down as the canvas narrows (0 = every label, higher = more folded). Each level's natural width
 * is measured once per locale, so the choice is the widest level that fits rather than a guessed breakpoint.
 * 画布变窄时工具栏逐级收起（0 显示全部文字，数字越大收得越多）。每级的自然宽度按语言各测一次，选能放下的最宽一级，而不是猜断点。
 */
export function useToolbarDensity(locale: string, levels = 3) {
  const [canvas, canvasRef] = useState<HTMLElement | null>(null)
  const toolbarRef = useRef<HTMLDivElement>(null)
  const widths = useRef<Record<string, number[]>>({})
  const [available, setAvailable] = useState(Infinity)
  const [density, setDensity] = useState(0)
  useEffect(() => {
    if (!canvas) return
    const observer = new ResizeObserver(() => {
      const style = getComputedStyle(canvas)
      setAvailable(canvas.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight))
    })
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [canvas])
  useLayoutEffect(() => {
    const measured = (widths.current[locale] ??= [])
    if (toolbarRef.current) measured[density] = toolbarRef.current.scrollWidth
    const fit = Array.from({ length: levels }, (_, level) => level).find(level => measured[level] === undefined || measured[level] <= available) ?? levels - 1
    if (fit !== density) setDensity(fit)
  })
  return { canvasRef, toolbarRef, density }
}

/** Delete removes, Cmd/Ctrl+Z undoes, Cmd/Ctrl+G groups and Shift+Cmd/Ctrl+G ungroups, unless focus is in a form control. / 焦点不在表单控件时：Delete 移除、⌘Z 撤销、⌘G 打组、⇧⌘G 解组。 */
/* With `scope` (an editor embedded in a longer page) the keys act only after the last click landed inside it. / 传入 `scope`（编辑器嵌在更长的页面里）时，只有最后一次点击落在其中才响应快捷键。 */
export function useEditorKeys(actions: { current: Record<'remove' | 'undo' | 'group' | 'ungroup', () => void> | null }, scope?: { current: HTMLElement | null }) {
  useEffect(() => {
    let inside = !scope
    const onPointer = (event: PointerEvent) => { if (scope) inside = !!scope.current?.contains(event.target as Node) }
    window.addEventListener('pointerdown', onPointer)
    const onKey = (event: KeyboardEvent) => {
      const current = actions.current
      if (!current || !inside || (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"], [role="listbox"]'))) return
      const command = event.metaKey || event.ctrlKey
      const action = (event.key === 'Delete' || event.key === 'Backspace') && !event.metaKey ? current.remove
        : command && event.key.toLowerCase() === 'z' && !event.shiftKey ? current.undo
        : command && event.key.toLowerCase() === 'g' ? (event.shiftKey ? current.ungroup : current.group)
        : null
      if (action) { event.preventDefault(); action() }
    }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onPointer) }
  }, [actions, scope])
}
