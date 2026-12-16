// Adapted from AaronXu-Lab/Design-Agent@3a0a227, aw-blocks/stage-kit.
import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  formActions as grammar,
  formPresets,
  type FormNode,
  type FormElement,
  isButton,
} from './examples/form-actions.grammar'
import { validate, structureText, handoffMarkdown, presetOf } from './core/grammar'
import { shapeOf } from './core/tree'
import { createStageStore } from './core/store'
import { StageEditor } from './react/StageEditor.example'
import { useStage } from './react/hooks'
import { ArrowCounterClockwiseIcon, CaretDownIcon, CheckIcon, CopyIcon } from '@phosphor-icons/react'

const stage = 'form-actions'
const presets = { 账号登录: formPresets.single, 快捷登录: formPresets.quick, 空白: formPresets.blank }
const sizes = [4, 8, 12, 16, 20, 24, 32, 40]
const names: Record<string, string> = {
  preset: '布局预设',
  structure: '结构',
  preview: '预览',
  properties: '属性',
  save: '完成',
  noOpener: '使用本地缓存',
  empty: '选中容器后添加积木',
  section: '分组',
  divider: '分隔线',
  form: '表单',
  buttons: '按钮组',
  quick: '快捷输入',
  custom: '占位块',
  field: '输入框',
  select: '下拉框',
  button: '按钮',
  'button-fill': '主按钮',
  'button-ghost': '文字按钮',
  'button-outline': '描边按钮',
  'field-bare': '无标签输入框',
  'select-bare': '无标签下拉框',
  placeholder: '占位',
  addChild: '添加子级',
  addSibling: '添加同级',
  group: '打组',
  ungroup: '解组',
  remove: '删除',
  root: '不能操作根容器',
  parents: '只能组合同级积木',
  elements: '请选中整个单元',
  dividerPlace: '分隔线只能放在两组之间',
  rootSibling: '根容器没有同级',
  notSection: '请选择分组',
  whole: '整体积木不可拆分',
  selectHint: '在左侧选中积木，或点击预览。按住 Shift 多选，拖动同级积木排序。',
  'form-gap': '字段',
  'form-gap-compact': '紧凑字段',
  'block-gap': '积木',
  'section-gap': '分组',
  'quick-input-gap': '快捷输入',
  'consent-gap': '协议',
  'divider-gap': '分隔线',
}
function valid(value: unknown): value is FormNode {
  const node = value as FormNode
  return !!node && node.kind === 'section' && !validate(grammar, node).length
}
const store = createStageStore<FormNode, string, {}>({
  key: 'guide:blocks:v1',
  variableOptions: sizes,
  isTree: valid,
  initial: () => ({ tree: formPresets.single(), variables: { ...grammar.variables }, settings: {} }),
})
const renderers = {
  renderDivider: () => <hr />,
  renderLead: () => (
    <label>
      <input type="checkbox" /> 我已阅读并同意使用条款
    </label>
  ),
  renderElement: (element: string, unit: FormNode, index: number) => {
    if (element === 'placeholder') return <div className="placeholder">自定义内容</div>
    if (isButton(element as FormElement))
      return (
        <button type="button" className={element === 'button-fill' ? 'primary' : element}>
          {element === 'button-fill' ? '继续' : element === 'button-outline' ? '其他方式登录' : '忘记密码'}
        </button>
      )
    const select = element.startsWith('select')
    const title = select
      ? '工作区'
      : unit.kind === 'quick'
        ? '验证码'
        : index === 0
          ? '账号'
          : index === 1
            ? '密码'
            : '字段 ' + (index + 1)
    return (
      <label>
        {!element.endsWith('bare') && title}
        {select ? (
          <span className="select">
            <select aria-label={title}>
              <option>个人空间</option>
              <option>团队空间</option>
            </select>
            <CaretDownIcon />
          </span>
        ) : (
          <input
            aria-label={title}
            type={title === '密码' ? 'password' : 'text'}
            autoComplete="off"
            placeholder={'示例' + title}
          />
        )}
      </label>
    )
  },
}
function Editor() {
  const { variables } = useStage(store)
  const [status, setStatus] = useState('')
  const [fallback, setFallback] = useState('')
  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(''), 2000)
    return () => window.clearTimeout(timer)
  }, [status])
  async function copy(tree: FormNode) {
    const { text, used } = structureText(grammar, tree)
    const md = handoffMarkdown({
      title: '登录卡片操作区',
      reference: { label: '参考：', url: location.origin + location.pathname + '#block-stage' },
      notes: ['按结构复用组件，间距引用对应变量。'],
      settings: { preset: presetOf(presets, tree, shapeOf) },
      variables,
      used,
      structure: text,
    })
    try {
      await navigator.clipboard.writeText(md)
      setFallback('')
      setStatus('已复制')
    } catch {
      setFallback(md)
    }
  }
  return (
    <>
    <StageEditor
      embedded
      stage={stage}
      store={store}
      grammar={grammar}
      presets={presets}
      locale="zh"
      copy={names}
      {...renderers}
      actions={(root) => (
        <button type="button" className="primary" onClick={() => copy(root)}>
          {status ? <CheckIcon /> : <CopyIcon />}
          {status || '复制给 AI'}
        </button>
      )}
      renderVariables={(used) => (
        <div className="variables" data-canvas-chrome>
          {used.map((key) => (
            <label key={key} title={key}>
              {names[key]}
              <span className="select">
                <select
                  value={variables[key]}
                  onChange={(e) => {
                    const value = Number(e.target.value)
                    store.update((s) => ({ ...s, variables: { ...s.variables, [key]: value } }))
                  }}
                >
                  {sizes.map((v) => (
                    <option key={v} value={v}>
                      {v} px
                    </option>
                  ))}
                </select>
                <CaretDownIcon />
              </span>
            </label>
          ))}
          <button
            type="button"
            className="ghost"
            onClick={() => store.update((s) => ({ ...s, variables: { ...store.defaults } }))}
          >
            <ArrowCounterClockwiseIcon />
            重置间距
          </button>
        </div>
      )}
      renderProperties={({ node, element, change }) => {
        if (element !== undefined) {
          const current = node.elements[element]
          const options: FormElement[] = isButton(current)
            ? ['button-fill', 'button-outline', 'button-ghost']
            : ['field', 'field-bare', 'select', 'select-bare']
          return (
            <label>
              元素类型
              <span className="select">
                <select
                  value={current}
                  onChange={(e) =>
                    change((n) => ({
                      ...n,
                      elements: n.elements.map((item, i) =>
                        i === element ? (e.target.value as FormElement) : item,
                      ),
                    }))
                  }
                >
                  {options.map((v) => (
                    <option key={v} value={v}>
                      {names[v]}
                    </option>
                  ))}
                </select>
                <CaretDownIcon />
              </span>
            </label>
          )
        }
        return (
          <>
            <b>{names[node.kind]}</b>
            {node.kind === 'buttons' ? (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={node.props.consent}
                    onChange={() => change((n) => ({ ...n, props: { ...n.props, consent: !n.props.consent } }))}
                  />
                  显示使用条款
                </label>
                <label>
                  按钮间距
                  <span className="select">
                    <select
                      value={node.props.buttonGap}
                      onChange={(e) =>
                        change((n) => ({ ...n, props: { ...n.props, buttonGap: Number(e.target.value) as 4 | 8 } }))
                      }
                    >
                      <option>4</option>
                      <option>8</option>
                    </select>
                    <CaretDownIcon />
                  </span>
                </label>
              </>
            ) : (
              <p>
                {node.kind === 'form' ? '选中字段调整类型，拖动可以排序。' : '在画布上选择元素查看可调整的属性。'}
              </p>
            )}
          </>
        )
      }}
    />
    {fallback && (
      <textarea className="fallback" readOnly value={fallback} onFocus={(e) => e.target.select()} aria-label="手动复制配置" />
    )}
    </>
  )
}
export function mountBlocks() {
  const host = document.querySelector<HTMLElement>('[data-blocks]')!
  createRoot(host).render(<Editor />)
}
