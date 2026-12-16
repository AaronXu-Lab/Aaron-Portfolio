/*
 * Editor window skeleton: header (preset, sync status, Save), structure tree, canvas (toolbar, real-component
 * preview, variable chips) and a properties panel that follows the focus. The toolbar holds icon buttons in two groups:
 * sibling adds after the focus and child adds inside it, then Group (Ungroup when one Section is selected) and Remove. Plain HTML stands in for controls:
 * replace each with the project's design-system component (Button, Menu, Dropdown, Switch, Tooltip) and keep the
 * behavior. Copy is injected; nothing here is product text.
 * 编辑器窗口骨架：顶栏（预设、同步状态、保存）、结构树、画布（工具栏、真实组件预览、变量标签）以及跟随焦点的属性面板。
 * 工具栏是两组图标按钮：同级添加放在焦点之后，子级添加放进焦点内部；之后是打组（选中一个 Section 时为解组）与删除。
 * 控件暂用原生 HTML：逐个换成项目设计系统组件（Button、Menu、Dropdown、Switch、Tooltip），保留行为。文案由外部注入，这里没有产品文案。
 */
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import {
  childPath, createNode, elementKey, findNode, findParent, groupBlock, groupSelection, isLive, isSection,
  moveNode, parseElementKey, removeSelection, shapeOf, ungroupBlock, ungroupNode, updateNode, type StageNode,
} from '../core/tree'
import { addAt, editBlock, isUnit, isWhole, presetOf, structureText, toolbarItems, type AddItem, type AddPlace, type AnyGrammar } from '../core/grammar'
import { connectEditor } from '../core/channel'
import type { StageStore } from '../core/store'
import { StageStack } from './StageStack'
import { ArrowUUpLeftIcon, CaretDownIcon } from '@phosphor-icons/react'
import { isAdditive, useEditorKeys, usePreviewDrag, useStage, useToolbarDensity } from './hooks'

export interface StageEditorProps<N extends StageNode, S> {
  stage: string
  grammar: AnyGrammar
  store: StageStore<N, string, S>
  presets: Record<string, () => N>
  /** Text for every key: items, units, block reasons, labels. Missing keys show the key itself. / 所有 key 的文案：添加项、单位、阻止原因、标签。缺失时显示 key 本身。 */
  copy: Record<string, string>
  locale: string
  renderElement: (element: string, unit: N, index: number) => ReactNode
  renderDivider: (node: N) => ReactNode
  renderLead?: (label: string, unit: N) => ReactNode
  /** Toolbar icons by item key (`section`, `divider`, unit kinds, element items, `group`, `ungroup`, `remove`); the label shows when missing. / 按添加项 key 提供的工具栏图标；缺失时显示文字。 */
  icons?: Record<string, ReactNode>
  /** Settings of the focused unit or element, as project controls; Sections and whole units usually have none. / 焦点单位或元素的设置，使用项目控件；Section 与整体单位通常没有设置。 */
  /** Runs inside the page instead of a popup: edits go straight to the store, with no opener to sync to. / 直接嵌在页面里而不是弹窗：修改直接写入 store，不需要同步给打开者。 */
  embedded?: boolean
  /** Replaces the Save button, e.g. a handoff action for the current tree. / 替换保存按钮，例如针对当前树的交付操作。 */
  actions?: (root: N) => ReactNode
  /** Replaces the read-only variable chips with project controls. / 用项目控件替换只读的变量标签。 */
  renderVariables?: (used: string[]) => ReactNode
  renderProperties: (focus: { node: N; element?: number; change: (update: (node: N) => N) => void; blocked: (update: (node: N) => N) => string | null }) => ReactNode
}

export function StageEditor<N extends StageNode, S>(props: StageEditorProps<N, S>) {
  const { grammar, store, copy } = props
  const t = (key: string) => copy[key] ?? key
  const { variables } = useStage(store)
  const [root, setRoot] = useState<N | null>(null)
  const [history, setHistory] = useState<N[]>([])
  const [connected, setConnected] = useState(true)
  // Node ids and element keys; the last one is the focus. / 节点 id 与元素 key；最后一项为焦点。
  const [selection, setSelection] = useState<string[]>([])
  const toolbar = useToolbarDensity(props.locale)
  const drag = usePreviewDrag()
  const link = useRef<ReturnType<typeof connectEditor<N>> | null>(null)
  const sent = useRef('')
  const load = (next: N) => { setRoot(next); setSelection([next.id]) }

  // Ask the opener for the tree; without an answer, edit the shared cache and say changes cannot reach the page.
  // 向打开者请求树；没有回应时编辑共享缓存，并提示修改无法同步到原页面。
  useEffect(() => {
    if (props.embedded) { setConnected(false); load(store.get().tree); return }
    link.current = connectEditor<N>(props.stage, {
      onState: tree => { sent.current = shapeOf(tree); load(tree) },
      onOffline: () => { setConnected(false); setRoot(current => current ?? store.get().tree); setSelection(current => current.length ? current : [store.get().tree.id]) },
    })
    return () => link.current?.dispose()
  }, [props.stage, store, props.embedded])

  // Every edit syncs at once; the shape check avoids echoing back what the page just sent.
  // 每次修改立即同步；比较结构，避免把原页面刚发来的内容回传。
  useEffect(() => {
    if (!root) return
    if (!connected) return store.update(current => ({ ...current, tree: root }))
    const shape = shapeOf(root)
    if (shape === sent.current) return
    sent.current = shape
    if (!link.current?.send(root)) setConnected(false)
  }, [root, connected, store])

  const keyActions = useRef<Record<'remove' | 'undo' | 'group' | 'ungroup', () => void> | null>(null)
  const scope = useRef<HTMLElement>(null)
  useEditorKeys(keyActions, props.embedded ? scope : undefined)

  if (!root) return <main aria-busy="true" />

  /*
   * Every edit passes one gate, editBlock, so no path leaves the tree invalid (a Divider next to a unit, a whole unit
   * reordered). Controls compute their result first and disable themselves with the same reason.
   * 所有编辑都经过同一道检查 editBlock，任何路径都不会让树失效（Divider 挨着单位、整体单位被换序）。控件先算出结果，用同一原因禁用自身。
   */
  const blocked = (next: N) => editBlock(grammar, next as never)
  const commit = (next: N) => {
    if (next === root || blocked(next)) return false
    setHistory(past => [...past.slice(-49), root])
    setRoot(next)
    return true
  }
  const undo = () => { if (history.length) { setRoot(history[history.length - 1]); setHistory(history.slice(0, -1)) } }

  const keys = selection.filter(key => isLive(root, key))
  const focusKey = keys[keys.length - 1]
  const focusElement = focusKey ? parseElementKey(focusKey) : null
  // A focused element stands for its unit when adding. / 添加时，焦点元素视为其所属单位。
  const focus = (focusKey && findNode(root, focusElement ? focusElement.id : focusKey)) || root
  const up = focusElement ? focus.id : findParent(root, focus.id)?.id
  const pick = (key: string, additive: boolean) => additive
    ? setSelection(current => current.includes(key) ? current.filter(item => item !== key) : [...current.filter(item => item !== root.id), key])
    : setSelection([key])

  // A click selects the innermost node; inside an already selected unit it drills into the element.
  // 单击选中最内层节点；在已选单位中点击会深入选中元素。
  const previewKey = (target: Element, container: Element) => {
    if (!container.contains(target) || target.closest('[data-canvas-chrome]')) return null
    const element = target.closest<HTMLElement>('[data-element-key]')
    const nodeId = target.closest<HTMLElement>('[data-node-id]')?.dataset.nodeId ?? root.id
    const drill = element && keys.some(key => key === nodeId || parseElementKey(key)?.id === nodeId)
    return drill ? element.dataset.elementKey! : nodeId
  }
  const pickFromPreview = (event: MouseEvent) => {
    if (drag.suppressClick()) return
    const key = previewKey(event.target as Element, event.currentTarget)
    // Blank space selects the root alone, to review the whole. / 点击空白只选中根节点，便于查看整体。
    if (key) pick(key, isAdditive(event) && key !== root.id)
  }
  drag.handlers.current = {
    keyAt: previewKey,
    onDrop: (key, anchor, place) => { const [next, moved] = moveNode(root, key, anchor, place); if (commit(next)) setSelection([moved]) },
  }

  // Each add is computed against the focus first, so its control is disabled with the reason it would fail.
  // 每个添加操作先按焦点算出结果，控件可以用失败原因禁用。
  const addFocus = focusKey ?? root.id
  const attempt = (item: AddItem, place: AddPlace) => addAt(grammar, root as never, addFocus, item, place)
  const reasonOf = (item: AddItem, place: AddPlace) => { const result = attempt(item, place); return 'block' in result ? result.block : null }
  const add = (item: AddItem, place: AddPlace) => { const result = attempt(item, place); if (!('block' in result) && commit(result.tree as N)) setSelection([result.key]) }
  const items = toolbarItems(grammar, root, addFocus)
  const removed = up ? removeSelection(root, keys) : root
  const removeReason = up ? blocked(removed) : 'root'
  const remove = () => { if (!removeReason && commit(removed)) setSelection([up!]) }
  const groupNode = createNode(grammar.defaultProps('section')) as N
  const grouped = groupBlock(root, keys) ? null : groupSelection(root, keys, groupNode)
  const groupReason = groupBlock(root, keys) ?? (grouped && blocked(grouped))
  const group = () => { if (!groupReason && grouped && commit(grouped)) setSelection([groupNode.id]) }
  const ungroupReason = ungroupBlock(root, keys) ?? blocked(ungroupNode(root, keys[0]))
  const ungroup = () => { if (!ungroupReason && commit(ungroupNode(root, keys[0]))) setSelection(findNode(root, keys[0])!.children.map(child => child.id)) }
  // With one non-root Section selected, the group button ungroups it. / 选中一个非根 Section 时，打组按钮变为解组。
  const sectionSelected = keys.length === 1 && !focusElement && isSection(focus) && focus.id !== root.id
  keyActions.current = { remove, undo, group, ungroup }

  const preset = presetOf(props.presets, root, shapeOf)
  const used = structureText(grammar, root as never).used
  const selected = new Set(keys)

  return <main data-stage-editor ref={scope}>
    <header>
      <b>积木编辑器</b>
      <button type="button" className="ghost" disabled={!history.length} onClick={undo}><ArrowUUpLeftIcon />撤销</button>
      <label>{t('preset')}
        <span className="select"><select value={preset} onChange={event => { const make = props.presets[event.target.value]; if (make) { const next = make(); if (commit(next)) setSelection([next.id]) } }}>
          {Object.keys(props.presets).map(name => <option key={name} value={name}>{name}</option>)}
          <option value="custom" disabled>自定义</option>
        </select><CaretDownIcon /></span>
      </label>
      {/* Without the page there is nowhere to sync to, so say so instead of failing silently. / 没有原页面就无处同步，明确提示而不是静默失败。 */}
      {!connected && !props.embedded && <span role="status">{t('noOpener')}</span>}
      {props.actions ? props.actions(root) : <button type="button" className="primary" onClick={() => { if (!link.current?.send(root)) store.update(current => ({ ...current, tree: root })); window.close() }}>{t('save')}</button>}
    </header>

    {/* The tree starts at the root's contents: the root is the canvas itself. / 结构树从根的内容开始：根就是画布本身。 */}
    <aside aria-label={t('structure')}><b>结构</b><button type="button" className="ghost" aria-pressed={selected.has(root.id)} onClick={()=>pick(root.id,false)}>操作区</button>
      {root.children.map((child, index) => <TreeNode key={child.id} grammar={grammar} node={child as N} path={childPath(grammar.rootName, index, grammar.rootName)} selected={selected} onPick={pick} t={t} />)}
    </aside>

    <section ref={toolbar.canvasRef} aria-label={t('preview')} onClickCapture={pickFromPreview} onPointerDown={drag.onPointerDown}>
      <div ref={toolbar.toolbarRef} role="toolbar" data-canvas-chrome data-density={toolbar.density}>
        {/* Sibling adds, then child adds; each is an icon named in a tooltip, and the group it sits in says where it goes.
            先同级添加，再子级添加；每项都是图标，名称放在 tooltip 中，所在分组说明加在哪里。 */}
        {focus!==root && <small>同级添加</small>}{focus!==root && items.sibling.map(item => <ToolButton key={`after-${item}`} label={t(item)} place={t('addSibling')} icon={props.icons?.[item]} reason={reasonOf(item, 'after') && t(reasonOf(item, 'after')!)} onClick={() => add(item, 'after')} />)}
        {items.child.length > 0 && <span role="separator" />}
        {items.child.length>0&&<small>内部添加</small>}{items.child.map(item => <ToolButton key={`inside-${item}`} label={t(item)} place={t('addChild')} icon={props.icons?.[item]} reason={reasonOf(item, 'inside') && t(reasonOf(item, 'inside')!)} onClick={() => add(item, 'inside')} />)}
        <span role="separator" />
        {sectionSelected
          ? <ToolButton key="ungroup" label={`${t('ungroup')} ⇧⌘G`} icon={props.icons?.ungroup} reason={ungroupReason && t(ungroupReason)} onClick={ungroup} />
          : <ToolButton key="group" label={`${t('group')} ⌘G`} icon={props.icons?.group} reason={groupReason && t(groupReason)} onClick={group} />}
        <ToolButton label={`${t('remove')} ⌫`} icon={props.icons?.remove} reason={removeReason && removeReason !== 'root' ? t(removeReason) : null} disabled={Boolean(removeReason)} onClick={remove} />
      </div>
      <StageStack grammar={grammar} root={root} values={variables} selected={selected} emptyLabel={<p>{t('empty')}</p>}
        renderElement={props.renderElement} renderDivider={props.renderDivider} renderLead={props.renderLead} />
      {/* Each variable in use once, with its value; explain its rule in a tooltip. / 每个用到的变量列一次并附取值；在提示中说明规则。 */}
      {props.renderVariables ? props.renderVariables(Object.keys(grammar.variables).filter(name => used.has(name))) : <ul data-canvas-chrome>{Object.keys(grammar.variables).filter(name => used.has(name)).map(name => <li key={name} title={t(name)}>{name} <b>{variables[name]}</b></li>)}</ul>}
    </section>

    <aside aria-label={t('properties')}><b>属性</b>
      {focus === root && !focusElement ? <p>{t('selectHint')}</p> : props.renderProperties({
        node: focus as N, element: focusElement?.index,
        change: update => commit(updateNode(root, focus.id, update)),
        blocked: update => blocked(updateNode(root, focus.id, update)),
      })}
    </aside>
  </main>
}

function TreeNode({ grammar, node, path, selected, onPick, t }: { grammar: AnyGrammar; node: StageNode; path: string; selected: ReadonlySet<string>; onPick: (key: string, additive: boolean) => void; t: (key: string) => string }) {
  return <div>
    <button type="button" className="ghost" aria-pressed={selected.has(node.id)} title={t(node.kind)} onClick={event => onPick(node.id, isAdditive(event))}>{t(node.kind)} <span>{path}</span></button>
    {isSection(node) && node.children.map((child, index) => <TreeNode key={child.id} grammar={grammar} node={child} path={childPath(path, index, grammar.rootName)} selected={selected} onPick={onPick} t={t} />)}
    {/* A whole unit lists no element rows: it is picked only as a whole. / 整体单位不列元素行：只能整体选中。 */}
    {isUnit(grammar, node) && !isWhole(grammar, node) && <ElementRows node={node} selected={selected} onPick={onPick} t={t} />}
  </div>
}

function ElementRows({ node, selected, onPick, t }: { node: StageNode; selected: ReadonlySet<string>; onPick: (key: string, additive: boolean) => void; t: (key: string) => string }) {
  return <>{node.elements.map((element, index) => { const key = elementKey(node.id, index); return <button key={key} type="button" className="ghost" aria-pressed={selected.has(key)} onClick={event => onPick(key, isAdditive(event))}>{t(element)} {index + 1}</button> })}</>
}

/*
 * Toolbar buttons are icons named in a tooltip; `title` stands in for the design system's Tooltip here. Two pitfalls
 * when porting: a disabled button gets no pointer or focus events, so a focusable wrapper must carry the tooltip and
 * add the reason; and switching between the button and that wrapper changes the trigger element, so key the tooltip
 * root by the disabled state to remount it, or a button enabled after loading never opens its tooltip. The accessible
 * name adds the place, so the two Section buttons stay distinct for screen readers.
 * 工具栏按钮是图标，名称放在 tooltip 中；这里暂用 `title` 代替设计系统的 Tooltip。移植时有两个坑：禁用按钮收不到指针与焦点事件，
 * 必须由可聚焦的外层承载 tooltip 并补充原因；在按钮与外层之间切换会更换触发元素，需要按禁用状态给 tooltip 根节点设 key 以重新挂载，
 * 否则加载后才启用的按钮永远打不开 tooltip。无障碍名称附带位置，读屏时两个 Section 按钮仍可区分。
 */
function ToolButton({ label, place, icon, reason, disabled, onClick }: { label: string; place?: string; icon?: ReactNode; reason?: string | null | false; disabled?: boolean; onClick: () => void }) {
  const name = place ? `${label} · ${place}` : label
  const button = <button type="button" className="ghost" aria-label={name} disabled={Boolean(reason) || disabled} onClick={onClick}>{icon ?? label}</button>
  return reason
    ? <span key="disabled" tabIndex={0} aria-disabled="true" aria-label={`${name}: ${reason}`} title={`${label}\n${reason}`} style={{ display: 'inline-flex' }}>
        <span style={{ display: 'contents', pointerEvents: 'none' }}>{button}</span>
      </span>
    : <span key="enabled" title={label} style={{ display: 'inline-flex' }}>{button}</span>
}
