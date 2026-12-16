/*
 * Block tree. A Section is a container: it holds, in any order, child Sections, Dividers and units. A unit (such as
 * Form or Buttons) holds elements; a whole unit (such as a quick input) keeps fixed content and takes nothing inside.
 * Kinds are stored, not inferred, so a node is what it was added as, and every rule reads one node or two neighbors.
 * 积木树。Section 是容器，可按任意顺序容纳子 Section、Divider 与单位。单位（如 Form、Buttons）容纳元素；整体单位（如快速输入）
 * 内容固定，不能再放入任何东西。种类直接保存而非推断，节点添加时是什么就是什么，每条规则只看一个节点或相邻两项。
 *
 * Pure functions only: no React, no DOM, so the rules run in node tests and in import validation alike.
 * 只有纯函数：不依赖 React 与 DOM，规则在 node 测试和导入校验中同样可用。
 */

/** `section`, `divider`, or a unit kind the grammar declares. / `section`、`divider`，或语法声明的单位种类。 */
export type NodeKind = string

/** `E` is the element token (for example `field-bare` or `button-fill`); `P` holds per-node settings. / `E` 是元素标记（如 `field-bare`、`button-fill`）；`P` 是节点级设置。 */
export interface StageNode<E extends string = string, P = Record<string, unknown>> {
  id: string
  kind: NodeKind
  props: P
  /** Sections only. / 仅 Section。 */
  children: StageNode<E, P>[]
  /** Units only. / 仅单位。 */
  elements: E[]
}

export const isSection = (node: StageNode) => node.kind === 'section'
export const isDivider = (node: StageNode) => node.kind === 'divider'

// Ids must stay unique across the host page and the editor window, which build trees independently.
// 原页面与编辑器窗口各自建树，id 需在两者之间保持唯一。
export const newId = () => `node-${Math.random().toString(36).slice(2, 10)}`

export function createNode<E extends string, P>(props: P, patch: Partial<StageNode<E, P>> = {}): StageNode<E, P> {
  return { id: newId(), kind: 'section', props, children: [], elements: [], ...patch }
}

/** An element is addressed as `unitId#index`; its key follows its position. / 元素以 `unitId#index` 寻址，key 随位置变化。 */
export const elementKey = (unitId: string, index: number) => `${unitId}#${index}`
export const parseElementKey = (key: string) => {
  const [id, index] = key.split('#')
  return index === undefined ? null : { id, index: Number(index) }
}

/** Shape without ids, to compare a tree with presets or skip echoing an unchanged tree. / 去掉 id 的结构，用于与预设比较，或跳过未变化的回传。 */
export const shapeOf = (node: StageNode): string =>
  JSON.stringify([node.kind, node.props, node.elements, node.children.map(shapeOf)])

export function findNode<N extends StageNode>(root: N, id: string): N | undefined {
  if (root.id === id) return root
  for (const child of root.children as N[]) { const found = findNode(child, id); if (found) return found }
}
export function findParent<N extends StageNode>(root: N, id: string): N | undefined {
  if (root.children.some(child => child.id === id)) return root
  for (const child of root.children as N[]) { const found = findParent(child, id); if (found) return found }
}
/** Whether a selection key still points at a node or an element. / 选择 key 是否仍指向节点或元素。 */
export function isLive(root: StageNode, key: string) {
  const element = parseElementKey(key)
  return element ? findNode(root, element.id)?.elements[element.index] !== undefined : findNode(root, key) !== undefined
}

/** Applies `update` to the node with `id`; returning null removes it (the root cannot be removed). / 对指定节点应用更新；返回 null 即删除（根节点不可删除）。 */
export function updateNode<N extends StageNode>(root: N, id: string, update: (node: N) => N | null): N {
  if (root.id === id) return update(root) ?? root
  return { ...root, children: (root.children as N[]).flatMap(child => {
    if (child.id !== id) return [updateNode(child, id, update)]
    const next = update(child)
    return next ? [next] : []
  }) }
}

/** Inserts right after the target at the same level; the root receives it as its last child. / 插在目标之后的同级；目标为根时追加为最后一个子项。 */
export function insertAfter<N extends StageNode>(root: N, targetId: string, node: N): N {
  const parent = findParent(root, targetId)
  if (!parent) return { ...root, children: [...root.children, node] }
  return updateNode(root, parent.id, section => {
    const index = section.children.findIndex(child => child.id === targetId)
    return { ...section, children: [...section.children.slice(0, index + 1), node, ...section.children.slice(index + 1)] }
  })
}
export function insertInside<N extends StageNode>(root: N, targetId: string, node: N): N {
  return updateNode(root, targetId, section => ({ ...section, children: [...section.children, node] }))
}

/*
 * Drag reorders among siblings only: a node within its Section, an element within its unit. Returns the new tree
 * and the moved item's key (element keys follow their index). Callers still validate the result, since a move can
 * put a Divider next to a unit or break a unit's element order.
 * 拖动只在同级之间排序：节点在所属 Section 内，元素在所属单位内。返回新树与移动后该项的 key（元素 key 随序号变化）。
 * 调用方仍需校验结果，因为移动可能让 Divider 挨着单位，或破坏单位内元素的顺序规则。
 */
export function moveNode<N extends StageNode>(root: N, key: string, anchor: string, place: 'before' | 'after'): [N, string] {
  const from = parseElementKey(key), to = parseElementKey(anchor)
  if (from && to) {
    if (from.id !== to.id || from.index === to.index) return [root, key]
    const target = to.index - (to.index > from.index ? 1 : 0) + (place === 'after' ? 1 : 0)
    return [updateNode(root, from.id, unit => {
      const elements = [...unit.elements]
      const [item] = elements.splice(from.index, 1)
      elements.splice(target, 0, item)
      return { ...unit, elements }
    }), elementKey(from.id, target)]
  }
  const parent = findParent(root, key)
  const dragged = parent?.children.find(child => child.id === key)
  if (from || to || !parent || !dragged || key === anchor || !parent.children.some(child => child.id === anchor)) return [root, key]
  return [updateNode(root, parent.id, section => {
    const children = section.children.filter(child => child.id !== key)
    children.splice(children.findIndex(child => child.id === anchor) + (place === 'after' ? 1 : 0), 0, dragged)
    return { ...section, children }
  }), key]
}

/*
 * Grouping wraps the selected sibling nodes in a new Section at the first one's position. Elements stay in their
 * unit: a unit is the smallest thing that can be grouped.
 * 打组把选中的同级节点包进一个新 Section，放在第一个节点的位置。元素留在所属单位中：单位是能打组的最小单元。
 */
export type GroupBlock = 'empty' | 'elements' | 'root' | 'parents' | null
export function groupBlock(root: StageNode, keys: readonly string[]): GroupBlock {
  if (!keys.length) return 'empty'
  if (keys.some(key => parseElementKey(key))) return 'elements'
  if (keys.includes(root.id)) return 'root'
  return new Set(keys.map(key => findParent(root, key)?.id)).size > 1 ? 'parents' : null
}
export function groupSelection<N extends StageNode>(root: N, keys: readonly string[], group: N): N {
  const parent = findParent(root, keys[0])
  if (!parent) return root
  return updateNode(root, parent.id, current => {
    const picked = current.children.filter(child => keys.includes(child.id))
    const at = current.children.findIndex(child => keys.includes(child.id))
    const rest = current.children.filter(child => !keys.includes(child.id))
    const insertAt = current.children.slice(0, at).filter(child => !keys.includes(child.id)).length
    return { ...current, children: [...rest.slice(0, insertAt), { ...group, children: picked }, ...rest.slice(insertAt)] }
  })
}

/** Ungrouping lifts a non-root Section's children into its place. / 解组把非根 Section 的子项提升到它的位置。 */
export type UngroupBlock = 'single' | 'root' | 'notSection' | null
export function ungroupBlock(root: StageNode, keys: readonly string[]): UngroupBlock {
  if (keys.length !== 1 || parseElementKey(keys[0])) return 'single'
  if (keys[0] === root.id) return 'root'
  const node = findNode(root, keys[0])
  return node && isSection(node) ? null : 'notSection'
}
export function ungroupNode<N extends StageNode>(root: N, id: string): N {
  const parent = findParent(root, id), target = findNode(root, id)
  if (!parent || !target) return root
  return updateNode(root, parent.id, current => ({ ...current, children: current.children.flatMap(child => child.id === id ? target.children : [child]) }))
}

/** Removes nodes and elements together; element indexes are removed from the end first. / 同时移除节点与元素；元素从后往前删除。 */
export function removeSelection<N extends StageNode>(root: N, keys: readonly string[]): N {
  let next = root
  const elements = keys.map(parseElementKey).filter(Boolean).sort((a, b) => b!.index - a!.index)
  for (const item of elements) next = updateNode(next, item!.id, unit => ({ ...unit, elements: unit.elements.filter((_, i) => i !== item!.index) }))
  for (const key of keys) if (!parseElementKey(key) && key !== root.id) next = updateNode(next, key, () => null)
  return next
}

/** Path labels such as `1.2`, used by the structure tree and the handoff. / `1.2` 这样的路径，用于结构树与交接内容。 */
export const childPath = (path: string, index: number, rootName: string) => path === rootName ? `${index + 1}` : `${path}.${index + 1}`
