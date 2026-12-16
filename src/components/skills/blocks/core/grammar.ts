/*
 * The grammar is the only project-specific part of the logic: which units exist, which element items each takes,
 * which units are whole, where a Divider may stand, and which spacing variable each gap uses. Everything else (add,
 * group, move, validation, layout, handoff) is derived here from it, so a rule is written once and the same function
 * disables a control, explains why, and validates an imported or cached tree.
 * 语法是逻辑中唯一与项目相关的部分：有哪些单位、每种单位接受哪些元素、哪些单位是整体、Divider 能放在哪里、每个间距用哪个变量。
 * 添加、打组、移动、校验、排版与交接都在这里由它推导，因此每条规则只写一次，同一个函数既禁用控件、说明原因，也校验导入或缓存的树。
 */
import { createNode, elementKey, findNode, insertAfter, insertInside, isDivider, isSection, parseElementKey, updateNode, type StageNode } from './tree'

/** A gap is a named spacing variable, read at render time, or a per-unit setting value. / 间距是渲染时读取的命名变量，或单位级设置值。 */
export type Gap<V extends string> = { variable: V } | { value: number }

export interface UnitSpec<E extends string, P, I extends string> {
  /** Element items added inside this unit; may be empty, as for a media slot switched only in properties. / 可添加到该单位中的元素项；可以为空，例如只在属性中切换的媒体槽位。 */
  accepts: readonly I[]
  /** A whole unit, such as a quick input, keeps exactly its initial elements and is selected only as a whole. / 整体单位（如快速输入）始终只有初始元素，只能整体选中。 */
  whole?: boolean
  /** Elements a new unit starts with. / 新单位的初始元素。 */
  initial(root: StageNode<E, P>): E[]
  /** Whether an element belongs here, in any variant a property can switch it to. / 元素是否属于该单位，包括属性可切换出的任何变体。 */
  allows(element: E): boolean
  /** Whether the elements form a valid unit, such as "starts with one title"; all valid when omitted. / 元素是否构成合法的单位，如「以唯一标题开头」；省略时都合法。 */
  valid?(elements: readonly E[]): boolean
}

export interface Grammar<E extends string, P, U extends string, V extends string, I extends string> {
  /** Name of the root in paths and the handoff, such as `Actions`. / 根在路径与交接中的名称，如 `Actions`。 */
  rootName: string
  defaultProps(kind: 'section' | 'divider' | U): P
  /** Units in toolbar order. / 单位，按工具栏顺序。 */
  units: Record<U, UnitSpec<E, P, I>>
  /** The element an item creates in `unit`, such as Fill for the card's first button and Ghost after it. / 添加项在 `unit` 中生成的元素，如整张卡第一个按钮为 Fill、之后为 Ghost。 */
  createElement(item: I, unit: StageNode<E, P>, root: StageNode<E, P>): E
  innerGap(unit: StageNode<E, P>): Gap<V>
  /** A row drawn above a unit's elements, such as a consent checkbox. / 画在单位元素上方的一行，如勾选协议。 */
  lead?(unit: StageNode<E, P>): { label: string; gap: Gap<V> } | null
  /** Gap between two visible siblings inside `parent`, such as block-gap between two units. / `parent` 中两个可见同级之间的间距，如两个单位之间的 block-gap。 */
  siblingGap(above: StageNode<E, P>, below: StageNode<E, P>, parent: StageNode<E, P>): V
  /** Whether a Divider may sit next to `neighbor`; by default only Sections may. / Divider 能否与 `neighbor` 相邻；默认只能与 Section 相邻。 */
  dividerNeighbor?(neighbor: StageNode<E, P>): boolean
  /** Direction a Section stacks in; column when omitted. / Section 的排列方向；省略时为纵向。 */
  axis?(section: StageNode<E, P>): 'column' | 'row'
  elementLabel(element: E): string
  /** Canonical order and default values of the spacing variables. / 间距变量的规范顺序与默认值。 */
  variables: Record<V, number>
}
// A grammar with its type parameters erased, for the generic helpers. / 擦除类型参数的语法，供通用函数使用。
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGrammar = Grammar<any, any, any, any, any>
type NodeOf<G> = G extends Grammar<infer E, infer P, string, string, string> ? StageNode<E, P> : never

export const isUnit = (grammar: AnyGrammar, node: StageNode) => node.kind in grammar.units
export const isWhole = (grammar: AnyGrammar, node: StageNode) => isUnit(grammar, node) && Boolean(grammar.units[node.kind].whole)
/** The first unit that takes `item`, for a reason such as "Select a Form first". / 第一个接受 `item` 的单位，用于「先选中一个 Form」这类原因。 */
export const unitFor = (grammar: AnyGrammar, item: string) => Object.keys(grammar.units).find(kind => grammar.units[kind].accepts.includes(item))
const dividerNeighbor = (grammar: AnyGrammar, node: StageNode) => grammar.dividerNeighbor ? grammar.dividerNeighbor(node) : isSection(node)

/*
 * Every way a tree can break the grammar. One function serves the editor's controls, imported trees and the cache,
 * so the same rule never exists twice.
 * 树违反语法的所有方式。同一个函数服务编辑器控件、导入的树与缓存，因此同一条规则不会出现两份。
 */
export type Issue = 'root' | 'kind' | 'sectionElements' | 'leafChildren' | 'elements' | 'whole' | 'unitInvalid' | 'dividerPlace'
export function validate<G extends AnyGrammar>(grammar: G, root: NodeOf<G>): { id: string; reason: Issue }[] {
  const issues: { id: string; reason: Issue }[] = []
  const add = (node: StageNode, reason: Issue) => issues.push({ id: node.id, reason })
  if (!isSection(root)) add(root, 'root')
  const walk = (node: StageNode) => {
    if (isSection(node)) {
      if (node.elements.length) add(node, 'sectionElements')
      node.children.forEach((child, index) => {
        if (isDivider(child) && [node.children[index - 1], node.children[index + 1]].some(next => next && !dividerNeighbor(grammar, next))) add(child, 'dividerPlace')
        walk(child)
      })
      return
    }
    if (node.children.length) add(node, 'leafChildren')
    if (isDivider(node)) { if (node.elements.length) add(node, 'elements'); return }
    const spec = grammar.units[node.kind]
    if (!spec) return add(node, 'kind')
    // A whole unit keeps its fixed content: nothing added, removed or reordered. / 整体单位保持固定内容：不增、不删、不换序。
    if (spec.whole) { if (JSON.stringify(node.elements) !== JSON.stringify(spec.initial(root))) add(node, 'whole'); return }
    if (node.elements.some(element => !spec.allows(element))) add(node, 'elements')
    if (spec.valid && !spec.valid(node.elements)) add(node, 'unitInvalid')
  }
  walk(root)
  return issues
}

/** The first issue an edited tree would have, or null; every edit passes this one gate. / 编辑后的树的第一个问题，没有时为 null；所有编辑都经过这道检查。 */
export const editBlock = <G extends AnyGrammar>(grammar: G, next: NodeOf<G>): Issue | null => validate(grammar, next)[0]?.reason ?? null

/** `needs-<unit>` asks for a unit to be selected first, such as `needs-form`. / `needs-<unit>` 表示需要先选中某种单位，如 `needs-form`。 */
export type AddBlock = `needs-${string}` | 'rootSibling' | 'notSection' | Issue
export type AddItem = 'section' | 'divider' | string
export type AddPlace = 'after' | 'inside'

/*
 * The toolbar has two groups, and both follow the focus:
 * - sibling adds (`after`) put a block right after the focused node; the root has no siblings;
 * - child adds (`inside`) put a block into a focused Section, or an element into a focused unit that takes it.
 * A focused element has no children: its siblings are the items its unit takes, inserted right after it.
 * Whole units, Dividers and elements take no child adds.
 * 工具栏分两组，都跟随焦点：
 * - 同级添加（`after`）把积木放在焦点节点之后；根没有同级；
 * - 子级添加（`inside`）把积木放进焦点 Section，或把元素放进接受它的焦点单位。
 * 焦点为元素时没有子级：它的同级是所属单位接受的元素项，插在它之后。整体单位、Divider 与元素没有子级添加。
 */
export function toolbarItems(grammar: AnyGrammar, root: StageNode, focusKey: string): { sibling: string[]; child: string[] } {
  const element = parseElementKey(focusKey)
  const focus = findNode(root, element ? element.id : focusKey) ?? root
  const accepts = isUnit(grammar, focus) ? [...grammar.units[focus.kind].accepts] : []
  if (element) return { sibling: accepts, child: [] }
  const blocks = Object.keys(grammar.units)
  return { sibling: ['section', 'divider', ...blocks], child: isSection(focus) ? ['section', ...blocks] : accepts }
}

/*
 * The result of an add at `place`, or why it cannot happen. `key` is what to select next: the new node, the new
 * sibling element, or the unit an element was added into. The result passes the same gate as every other edit, so a
 * Divider next to a unit is refused with `dividerPlace`.
 * 在 `place` 处添加的结果，或不能添加的原因。`key` 是之后要选中的项：新节点、新的同级元素，或被添加元素的单位。
 * 结果与其他编辑一样经过同一道检查，因此 Divider 挨着单位时以 `dividerPlace` 拒绝。
 */
export function addAt<G extends AnyGrammar>(grammar: G, root: NodeOf<G>, focusKey: string, item: AddItem, place: AddPlace): { tree: NodeOf<G>; key: string } | { block: AddBlock } {
  const element = parseElementKey(focusKey)
  const focus = findNode(root, element ? element.id : focusKey) ?? root
  const block = (tree: NodeOf<G>, key: string) => { const reason = editBlock(grammar, tree); return reason ? { block: reason } : { tree, key } }
  if (item !== 'section' && item !== 'divider' && !(item in grammar.units)) {
    // An element item: after a focused element, or inside a focused unit. / 元素项：放在焦点元素之后，或放进焦点单位。
    if (!isUnit(grammar, focus) || !grammar.units[focus.kind].accepts.includes(item) || (place === 'after') !== Boolean(element)) return { block: `needs-${unitFor(grammar, item) ?? 'unit'}` }
    const index = element ? element.index + 1 : focus.elements.length
    const tree = updateNode(root, focus.id, unit => ({ ...unit, elements: [...unit.elements.slice(0, index), grammar.createElement(item, unit, root), ...unit.elements.slice(index)] }))
    return block(tree, element ? elementKey(focus.id, index) : focus.id)
  }
  const node = createNode(grammar.defaultProps(item), { kind: item, elements: item in grammar.units ? grammar.units[item].initial(root) : [] }) as NodeOf<G>
  if (place === 'after') return focus.id === root.id ? { block: 'rootSibling' } : block(insertAfter(root, focus.id, node), node.id)
  return isSection(focus) && !element ? block(insertInside(root, focus.id, node), node.id) : { block: 'notSection' }
}
export const gapPx = <V extends string>(gap: Gap<V>, values: Record<V, number>) => 'variable' in gap ? values[gap.variable] : gap.value
const gapName = <V extends string>(gap: Gap<V>, use: (name: V) => V) => 'variable' in gap ? use(gap.variable) : String(gap.value)

export const hasContent = (grammar: AnyGrammar, node: StageNode): boolean =>
  isDivider(node) ? false : isSection(node) ? node.children.some(child => hasContent(grammar, child)) : node.elements.length > 0
/** Outside the editor, empty Sections and units disappear, and a Divider shows only where the grammar allows it with both neighbors present. / 编辑器外，空 Section 与空单位不显示；Divider 只在两侧都有内容且语法允许时显示。 */
export function visibleChildren<N extends StageNode>(grammar: AnyGrammar, section: N): N[] {
  const children = (section.children as N[]).filter(child => isDivider(child) || hasContent(grammar, child))
  return children.filter((child, index) => !isDivider(child) || [children[index - 1], children[index + 1]].every(next => next && !isDivider(next) && dividerNeighbor(grammar, next)))
}

/*
 * The handoff structure: one indented outline with every gap written in place as a variable name, so the reader
 * gets layout and spacing together. Empty Sections and units are left out. Notation: `(gap …)` is the gap inside a
 * unit, `↕ name` / `↔ name` the gap between neighbors in a stacked / side-by-side Section.
 * 交接结构：一份缩进大纲，每个间距在原位写成变量名，读者一次拿到排版与间距。空 Section 与空单位不输出。
 * 记法：`(gap …)` 是单位内部间距，`↕ name` / `↔ name` 是纵向 / 横向排列的 Section 中相邻项之间的间距。
 */
export function structureText<G extends AnyGrammar>(grammar: G, root: NodeOf<G>): { text: string; used: Set<string> } {
  const lines: string[] = []
  const used = new Set<string>()
  const use = (name: string) => { used.add(name); return name }
  const walk = (node: NodeOf<G>, depth: number) => {
    const indent = '  '.repeat(depth)
    if (isDivider(node)) return void lines.push(`${indent}divider`)
    if (isSection(node)) {
      const row = grammar.axis?.(node) === 'row'
      lines.push(`${indent}${depth ? 'section' : grammar.rootName}${row ? ' row' : ''}`)
      const children = visibleChildren(grammar, node)
      children.forEach((child, index) => {
        if (index > 0) lines.push(`${indent}  ${row ? '↔' : '↕'} ${use(grammar.siblingGap(children[index - 1], child, node))}`)
        walk(child, depth + 1)
      })
      return
    }
    const lead = grammar.lead?.(node)
    const notes = [
      ...(node.elements.length > 1 ? [`gap ${gapName(grammar.innerGap(node), use)}`] : []),
      ...(lead ? [`${lead.label} ${gapName(lead.gap, use)} above`] : []),
    ]
    lines.push(`${indent}${node.kind}${notes.length ? ` (${notes.join(', ')})` : ''}: ${node.elements.map(element => grammar.elementLabel(element)).join(', ')}`)
  }
  if (hasContent(grammar, root)) walk(root, 0)
  return { text: lines.join('\n'), used }
}

/** The preset a tree matches by id-free shape, or `custom`. / 按去掉 id 的结构匹配预设；不匹配时为 `custom`。 */
export function presetOf<K extends string>(presets: Record<K, () => StageNode>, root: StageNode, shape: (node: StageNode) => string): K | 'custom' {
  const target = shape(root)
  return (Object.keys(presets) as K[]).find(name => shape(presets[name]()) === target) ?? 'custom'
}

export interface HandoffInput {
  title: string
  /** Label and URL of the page the stage lives on. / 舞台所在页面的标签与网址。 */
  reference: { label: string; url: string }
  /** Notes such as the notation legend, safe areas, and the variable reuse rule. / 记法说明、安全区域、变量复用规则等说明。 */
  notes: string[]
  /** Design properties by canonical name. / 使用规范名称的设计属性。 */
  settings: Record<string, string | number | boolean>
  /** Current values in canonical order; only `used` ones are written. / 按规范顺序的当前取值；只输出 `used` 中的变量。 */
  variables: Record<string, number>
  used: ReadonlySet<string>
  structure: string
}

/*
 * Markdown handoff: title, a quote with the reference and notes, a rule, then one text block in three parts:
 * properties, the variables in use (each value stated once), and the structure written in variable names.
 * Markdown 交接：标题、含参考网址与说明的引用块、分隔线，然后一个文本块分三部分：属性、用到的变量（每个取值只出现一次）、用变量名书写的结构。
 */
export function handoffMarkdown(input: HandoffInput) {
  const lines = (entries: [string, unknown][]) => entries.map(([name, value]) => `${name}: ${value}`).join('\n')
  const parts = [
    lines(Object.entries(input.settings)),
    lines(Object.entries(input.variables).filter(([name]) => input.used.has(name))),
    input.structure,
  ].filter(Boolean)
  return [
    `# ${input.title}`,
    [`${input.reference.label}${input.reference.url}`, ...input.notes].map(line => `> ${line}`).join('\n'),
    '---',
    `\`\`\`text\n${parts.join('\n\n')}\n\`\`\``,
  ].join('\n\n')
}
