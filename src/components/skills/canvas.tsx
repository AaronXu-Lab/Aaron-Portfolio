import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Handle,
  Position,
  MarkerType,
  useNodesState,
  useReactFlow,
  useViewport,
  type Node,
  type NodeProps,
  type Edge,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import './canvas.css'
import { readViewport, saveViewport, MAX_VIEWPORT_ZOOM, MIN_VIEWPORT_ZOOM } from './viewport-storage'
import {
  ArrowSquareOutIcon,
  ArrowsOutSimpleIcon,
  ArrowsInSimpleIcon,
  SidebarSimpleIcon,
  PlusIcon,
  MinusIcon,
  ArrowCounterClockwiseIcon,
  PlayIcon,
  XIcon,
  CaretDownIcon,
} from '@phosphor-icons/react'

const titles = { member: '邀请成员', access: '分配权限', success: '邀请成功', failure: '发送失败' }
type Screen = keyof typeof titles
const ids = Object.keys(titles) as Screen[]
type Mode = 'flow' | 'tiles'
type Card = Node<{ screen: Screen; mode: Mode; preview: (id: Screen) => void }, 'card'>
const positions = { member: [0, 0], access: [364, 0], success: [728, 0], failure: [728, 410] }
const padding = { top: '86px', bottom: '98px', x: '22px' } as const
const key = (m: Mode) => 'skills:invite:v2:' + m
function makeCards(mode: Mode, preview: (id: Screen) => void, reset = false): Card[] {
  let saved: Record<string, { x: number; y: number }> = {}
  try {
    if (!reset) saved = JSON.parse(localStorage.getItem(key(mode)) || '{}')
  } catch {}
  return ids.map((id, i) => {
    const [x, y] = mode === 'flow' ? positions[id] : [(i % 2) * 310, Math.floor(i / 2) * 410]
    const offset = saved?.[id]
    return {
      id,
      type: 'card',
      position: offset && Number.isFinite(offset.x) && Number.isFinite(offset.y) ? offset : { x, y },
      dragHandle: '.drag-title',
      data: { screen: id, mode, preview },
      ariaLabel: titles[id],
    }
  })
}
const paths: Edge[] = [
  ['member', 'access', '下一步'],
  ['access', 'success', '发送成功'],
  ['access', 'failure', '超时'],
  ['failure', 'success', '重试成功'],
].map(([source, target, label], i) => {
  const color = i === 2 ? 'var(--danger)' : 'var(--text-2)'
  return {
    id: source + target,
    source,
    target,
    label,
    type: 'smoothstep',
    sourceHandle: i === 2 ? 'bottom' : i === 3 ? 'top' : 'right',
    targetHandle: i === 3 ? 'bottom' : 'left',
    style: { stroke: color, strokeWidth: 2, strokeDasharray: i === 2 ? '6 4' : undefined },
    markerEnd: { type: MarkerType.ArrowClosed, color },
    labelStyle: { fontSize: 13, fontWeight: 500, fill: color },
    labelBgStyle: { fill: 'var(--bg)' },
    labelBgPadding: [6, 4] as [number, number],
  }
})

// The same invite UI runs in every card and in the isolated task preview.
function Invite({ initial }: { initial: Screen }) {
  const [step, setStep] = useState(initial)
  const [member, setMember] = useState('Alex')
  const [role, setRole] = useState('可查看')
  const [fail, setFail] = useState(false)
  return (
    <div className="invite-ui nodrag nopan">
      <strong>{titles[step]}</strong>
      {step === 'member' ? (
        <label>
          成员
          <span className="select">
            <select value={member} onChange={(e) => setMember(e.target.value)}>
              <option>Alex</option>
              <option>Mia</option>
            </select>
            <CaretDownIcon />
          </span>
        </label>
      ) : (
        <span>
          {member} · {step === 'access' ? '项目空间' : role}
        </span>
      )}
      {step === 'access' && (
        <>
          <label>
            权限
            <span className="select">
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option>可查看</option>
                <option>可编辑</option>
              </select>
              <CaretDownIcon />
            </span>
          </label>
          <label>
            <input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} /> 模拟超时
          </label>
        </>
      )}
      {step === 'failure' && <span>连接超时，邀请未送达。</span>}
      {step === 'success' && <span>等待对方接受邀请。</span>}
      <button
        className="primary"
        onClick={() =>
          setStep(
            step === 'member'
              ? 'access'
              : step === 'access' && fail
                ? 'failure'
                : step === 'success'
                  ? 'member'
                  : 'success',
          )
        }
      >
        {{ member: '下一步', access: '发送邀请', failure: '重试', success: '再次邀请' }[step]}
      </button>
    </div>
  )
}

function ScreenCard({ data: { screen, mode, preview } }: NodeProps<Card>) {
  const [version, reset] = useState(0)
  return (
    <section className="screen">
      {mode === 'flow' && screen === 'member' && <small className="start-flag mono-sm">入口 · 邀请成员</small>}
      <header className="drag-title">
        <b>{titles[screen]}</b>
        <button className="ghost nodrag nopan" aria-label={'单独预览' + titles[screen]} onClick={() => preview(screen)}>
          <ArrowSquareOutIcon />
        </button>
      </header>
      <Invite key={version} initial={screen} />
      <footer>
        <button className="ghost nodrag nopan" onClick={() => reset((v) => v + 1)}>
          重置此卡
        </button>
      </footer>
      {mode === 'flow' && (
        <>
          {screen !== 'member' && <Handle type="target" position={Position.Left} id="left" />}
          {(screen === 'member' || screen === 'access') && (
            <Handle type="source" position={Position.Right} id="right" />
          )}
          {screen === 'access' && <Handle type="source" position={Position.Bottom} id="bottom" />}
          {screen === 'failure' && <Handle type="source" position={Position.Top} id="top" />}
          {screen === 'success' && <Handle type="target" position={Position.Bottom} id="bottom" />}
        </>
      )}
    </section>
  )
}
const types = { card: ScreenCard }
const duration = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 240)
function Zoom() {
  const api = useReactFlow()
  const { zoom } = useViewport()
  return (
    <div className="zoom-tools">
      <button className="ghost icon" aria-label="缩小" onClick={() => api.zoomOut({ duration: duration() })}>
        <MinusIcon />
      </button>
      <button className="ghost" title="适应画布" onClick={() => api.fitView({ padding, duration: duration() })}>
        {Math.round(zoom * 100)}%
      </button>
      <button className="ghost icon" aria-label="放大" onClick={() => api.zoomIn({ duration: duration() })}>
        <PlusIcon />
      </button>
    </div>
  )
}
function Board({ mode, preview, large }: { mode: Mode; preview: (id: Screen) => void; large: boolean }) {
  const [initialCards] = useState(() => makeCards(mode, preview))
  const [nodes, setNodes, onNodesChange] = useNodesState(initialCards)
  const [directory, toggle] = useState(false)
  const [filter, setFilter] = useState('全部')
  const api = useReactFlow()
  const initial = useRef(readViewport(key(mode))).current
  const [focus, setFocus] = useState('')
  const previousSize = useRef(large)
  useEffect(() => {
    if (previousSize.current === large) return
    previousSize.current = large
    const frame = requestAnimationFrame(() => api.fitView({ padding, duration: duration() }))
    return () => cancelAnimationFrame(frame)
  }, [large, api])
  const edges = paths.filter(
    (edge) =>
      filter === '全部' ||
      (filter === '主路径'
        ? edge.target !== 'failure' && edge.source !== 'failure'
        : edge.target === 'failure' || edge.source === 'failure'),
  )
  const reset = () => {
    setNodes(makeCards(mode, preview, true))
    try {
      localStorage.removeItem(key(mode))
    } catch {}
    setFilter('全部')
    setFocus('')
    requestAnimationFrame(() => api.fitView({ padding, duration: duration() }))
  }
  return (
    <div className="board-area">
      <ReactFlow
        nodes={nodes}
        edges={mode === 'flow' ? edges : []}
        nodeTypes={types}
        onNodesChange={onNodesChange}
        nodesConnectable={false}
        deleteKeyCode={null}
        minZoom={MIN_VIEWPORT_ZOOM}
        maxZoom={MAX_VIEWPORT_ZOOM}
        defaultViewport={initial}
        fitView={!initial}
        fitViewOptions={{ padding }}
        zoomOnScroll={false}
        preventScrolling={false}
        onMoveEnd={(_, view) => saveViewport(key(mode), view)}
        onNodeDragStop={() => {
          try {
            localStorage.setItem(
              key(mode),
              JSON.stringify(Object.fromEntries(api.getNodes().map((n) => [n.id, n.position]))),
            )
          } catch {}
        }}
      >
        <Background gap={24} size={1.4} color="var(--border-strong)" />
      </ReactFlow>
      <div className="directory">
        <button onClick={() => toggle(!directory)} aria-expanded={directory}>
          <SidebarSimpleIcon />
          目录
        </button>
        {directory && (
          <aside>
            {ids.map((id) => (
              <button
                key={id}
                className="ghost"
                aria-pressed={focus === id}
                onClick={() => {
                  setFocus(id)
                  toggle(false)
                  api.fitView({ nodes: [{ id }], padding: 0.16, maxZoom: 1.1, duration: duration() })
                }}
              >
                {titles[id]}
              </button>
            ))}
            {mode === 'flow' && (
              <label>
                连线
                <span className="select">
                  <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                    <option>全部</option>
                    <option>主路径</option>
                    <option>仅异常分支</option>
                  </select>
                  <CaretDownIcon />
                </span>
              </label>
            )}
            <button className="ghost" onClick={reset}>
              <ArrowCounterClockwiseIcon />
              重置布局
            </button>
          </aside>
        )}
      </div>

      <Zoom />
    </div>
  )
}
function Canvas() {
  const [mode, setMode] = useState<Mode>('flow')
  const [entry, setEntry] = useState<Screen>('member')
  const [version, setVersion] = useState(0)
  const [large, enlarge] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const preview = (id: Screen) => {
    setEntry(id)
    setVersion((n) => n + 1)
    dialog.current?.showModal()
  }
  useEffect(() => {
    if (!large) return
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !dialog.current?.open) enlarge(false)
    }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [large])
  return (
    <div className={large ? 'canvas-host enlarged' : 'canvas-host'}>
      <div className="toolbar">
        <div className="seg" role="group" aria-label="画布视图">
          <button aria-pressed={mode === 'flow'} onClick={() => setMode('flow')}>
            流程
          </button>
          <button aria-pressed={mode === 'tiles'} onClick={() => setMode('tiles')}>
            平铺
          </button>
        </div>
        <div className="choices">
          <button onClick={() => preview('member')}>
            <PlayIcon />
            预览
          </button>
          <button className="icon" aria-label={large ? '退出全屏' : '全屏画布'} onClick={() => enlarge(!large)}>
            {large ? <ArrowsInSimpleIcon /> : <ArrowsOutSimpleIcon />}
          </button>
        </div>
      </div>
      <ReactFlowProvider key={mode}>
        <Board mode={mode} preview={preview} large={large} />
      </ReactFlowProvider>
      <div className="bar hint">
        {mode === 'flow' ? '拖动标题移动卡片，点右上角单独预览。' : '在各张卡片里独立操作，比较不同状态。'}
        邀请仅在本地模拟。
      </div>
      <dialog ref={dialog}>
        <header>
          独立预览
          <button className="ghost" aria-label="关闭预览" onClick={() => dialog.current?.close()}>
            <XIcon />
          </button>
        </header>
        <Invite key={version} initial={entry} />
      </dialog>
    </div>
  )
}
export function mountCanvas(host: HTMLElement) {
  createRoot(host).render(<Canvas />)
}
