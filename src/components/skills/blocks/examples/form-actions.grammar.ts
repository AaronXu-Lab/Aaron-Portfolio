/*
 * Example grammar: the action area of a form-like card (sign-in, sign-up, settings). Sections are containers; the
 * units are Form (fields and selects), Buttons (buttons, with a gap tier and an optional consent row), and two whole
 * units: a quick input (one unlabeled field bound to one Fill CTA) and a custom placeholder. A Divider stands only
 * between Sections. Replace the gap rules and defaults with the project's own design rules; these values are samples.
 * 示例语法：表单类卡片（登录、注册、设置）的操作区。Section 是容器；单位有 Form（输入与下拉）、Buttons（按钮，带间距档位与可选的勾选协议行），
 * 以及两个整体单位：快速输入（一个无 Label 输入绑定一个 Fill CTA）与自定义占位。Divider 只位于 Section 之间。
 * 间距规则与默认值需换成项目自己的设计规则；这里的数值只是样例。
 */
import { createNode, type StageNode } from '../core/tree'
import type { Grammar } from '../core/grammar'

export const BUTTON_VARIANTS = ['fill', 'ghost', 'outline'] as const
export type ButtonVariant = typeof BUTTON_VARIANTS[number]
/** `-bare` marks a control without a Label; copy is always placeholder text, so only layout is compared. / `-bare` 表示无 Label 的控件；文案一律为占位文字，只比较排版。 */
export type FormElement = 'field' | 'field-bare' | 'select' | 'select-bare' | `button-${ButtonVariant}` | 'placeholder'
export type FormProps = {
  /** Buttons only: a consent row above the buttons. / 仅 Buttons：按钮上方的勾选协议行。 */
  consent: boolean
  /** Buttons only: a per-unit tier, not a variable. / 仅 Buttons：每个单位的档位，不是变量。 */
  buttonGap: 4 | 8
}
export type FormUnit = 'form' | 'buttons' | 'quick' | 'custom'
export type FormVariable = 'form-gap' | 'form-gap-compact' | 'quick-input-gap' | 'consent-gap' | 'section-gap' | 'block-gap' | 'divider-gap'
export type FormItem = 'field' | 'select' | 'button'
export type FormNode = StageNode<FormElement, FormProps>

export const isButton = (element: FormElement) => element.startsWith('button-')
export const isLabeled = (element: FormElement) => element === 'field' || element === 'select'
const isControl = (element: FormElement) => element !== 'placeholder' && !isButton(element)
/** Fill buttons on the whole card; a quick input's CTA counts as one. / 整张卡的 Fill 按钮数；快速输入的 CTA 也算一个。 */
export const countFills = (node: FormNode): number => node.elements.filter(element => element === 'button-fill').length + node.children.reduce((sum, child) => sum + countFills(child), 0)

export const formActions: Grammar<FormElement, FormProps, FormUnit, FormVariable, FormItem> = {
  rootName: 'Actions',
  defaultProps: () => ({ consent: false, buttonGap: 4 }),
  units: {
    form: { accepts: ['field', 'select'], initial: () => ['field'], allows: isControl },
    // A new Buttons unit starts with Fill when the card has none, otherwise with Ghost. / 整张卡还没有 Fill 时，新 Buttons 以 Fill 开始，否则以 Ghost 开始。
    buttons: { accepts: ['button'], initial: root => [countFills(root) ? 'button-ghost' : 'button-fill'], allows: isButton },
    quick: { accepts: [], whole: true, initial: () => ['field-bare', 'button-fill'], allows: () => true },
    custom: { accepts: [], whole: true, initial: () => ['placeholder'], allows: () => true },
  },
  createElement: (item, _unit, root) => item === 'button' ? (countFills(root) ? 'button-ghost' : 'button-fill') : item,
  innerGap: unit => unit.kind === 'form'
    ? { variable: unit.elements.some(isLabeled) ? 'form-gap' : 'form-gap-compact' }
    : unit.kind === 'quick' ? { variable: 'quick-input-gap' } : { value: unit.props.buttonGap },
  lead: unit => unit.kind === 'buttons' && unit.props.consent ? { label: 'consent', gap: { variable: 'consent-gap' } } : null,
  // Two units are block-gap apart; anything next to a Section is section-gap apart. / 两个单位之间为 block-gap；与 Section 相邻为 section-gap。
  siblingGap: (above, below) => above.kind === 'divider' || below.kind === 'divider' ? 'divider-gap'
    : above.kind !== 'section' && below.kind !== 'section' ? 'block-gap' : 'section-gap',
  elementLabel: element => element === 'placeholder' ? 'placeholder' : isButton(element) ? `button(${element.slice(7)})` : `${element.startsWith('select') ? 'select' : 'input'}${isLabeled(element) ? '+Label' : ''}`,
  variables: { 'form-gap': 20, 'form-gap-compact': 16, 'quick-input-gap': 12, 'consent-gap': 12, 'section-gap': 24, 'block-gap': 24, 'divider-gap': 20 },
}

const node = (kind: string, patch: Partial<FormNode> = {}): FormNode => createNode<FormElement, FormProps>(formActions.defaultProps('section'), { kind, ...patch })
export const createSection = (...children: FormNode[]) => node('section', { children })
export const createDivider = () => node('divider')
export const createUnit = (kind: FormUnit, elements: FormElement[], props?: Partial<FormProps>) => node(kind, { elements, props: { ...formActions.defaultProps(kind), ...props } })

/** Whole-tree presets; any tree that matches none is `custom` and edited in the editor window. / 整棵树的预设；不匹配任何预设即为 `custom`，在编辑器窗口中编辑。 */
export const formPresets = {
  single: () => createSection(createUnit('form', ['field', 'field']), createUnit('buttons', ['button-fill', 'button-ghost'], { consent: true })),
  quick: () => createSection(createSection(createUnit('quick', ['field-bare', 'button-fill'])), createDivider(), createSection(createUnit('buttons', ['button-outline', 'button-outline']))),
  blank: () => createSection(),
}
