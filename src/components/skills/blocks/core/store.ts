/*
 * One shared state per stage: the host page (Overview, Spacing, handoff) and the editor window read the same
 * store, so a change anywhere shows everywhere. It persists to localStorage so a refresh keeps the work, and
 * follows `storage` events so two windows of the same page stay in step.
 * 每个舞台共享一份状态：原页面（Overview、Spacing、交接）与编辑器窗口读同一个 store，任一处修改处处可见。
 * 状态写入 localStorage，刷新后保留；并跟随 `storage` 事件，同一页面的两个窗口保持一致。
 */

export interface StageState<N, V extends string, S> {
  tree: N
  variables: Record<V, number>
  settings: S
}

type CacheStorage = Pick<Storage, 'getItem' | 'setItem'>

export interface StageStoreOptions<N, V extends string, S> {
  /** Bump the version in the key when the cached shape changes incompatibly. / 缓存结构发生不兼容变化时提升 key 中的版本。 */
  key: string
  /** Older keys whose content is still readable; their variables are dropped (see below). / 内容仍可读取的旧 key；其中的变量会被丢弃（见下文）。 */
  legacyKeys?: string[]
  initial: () => StageState<N, V, S>
  /** The values a spacing variable may take; a cached value outside them falls back to the default. / 间距变量的可选值；不在其中的缓存值回退为默认值。 */
  variableOptions: readonly number[]
  /** Structural check plus grammar validation; a cached tree that fails it is ignored, not trusted. / 结构检查加语法校验；不通过的缓存树被忽略，而不是被信任。 */
  isTree: (value: unknown) => value is N
  /** Narrows cached settings, migrating retired option values. / 收窄缓存的设置，并迁移已废弃的选项值。 */
  parseSettings?: (cached: unknown, fallback: S) => S
  /** Injected for tests; defaults to localStorage in a browser. / 测试时注入；浏览器中默认为 localStorage。 */
  storage?: CacheStorage | null
}

export interface StageStore<N, V extends string, S> {
  get(): StageState<N, V, S>
  update(change: (current: StageState<N, V, S>) => StageState<N, V, S>): void
  subscribe(listener: () => void): () => void
  /** Re-reads the cache, as after another window wrote it. / 重新读取缓存，例如另一个窗口写入之后。 */
  reload(): void
  defaults: Record<V, number>
}

export function createStageStore<N, V extends string, S>(options: StageStoreOptions<N, V, S>): StageStore<N, V, S> {
  const storage = options.storage !== undefined ? options.storage : typeof window === 'undefined' ? null : window.localStorage
  const defaults = options.initial().variables

  const read = (): StageState<N, V, S> => {
    const initial = options.initial()
    try {
      const current = storage?.getItem(options.key) ?? null
      const legacy = (options.legacyKeys ?? []).map(key => storage?.getItem(key) ?? null).find(value => value != null) ?? null
      const cached = JSON.parse(current ?? legacy ?? 'null') as Partial<StageState<N, V, S>> | null
      if (!cached || !options.isTree(cached.tree)) return initial
      /*
       * Only variables that differ from the defaults are stored, so a changed default reaches users who never
       * touched it. Legacy caches stored every value, defaults included, so their variables are not trusted.
       * 只保存与默认值不同的变量，修改默认值后，未动过它的用户也能看到新值。旧缓存保存了全部取值（含默认值），因此不沿用其中的变量。
       */
      const stored = (current == null ? {} : cached.variables ?? {}) as Partial<Record<V, number>>
      const variables = Object.fromEntries((Object.keys(defaults) as V[]).map(name => {
        const value = stored[name]
        return [name, typeof value === 'number' && options.variableOptions.includes(value) ? value : defaults[name]]
      })) as Record<V, number>
      const settings = options.parseSettings ? options.parseSettings(cached.settings, initial.settings) : { ...initial.settings, ...cached.settings }
      return { tree: cached.tree, variables, settings }
    } catch { return initial }
  }

  const write = (next: StageState<N, V, S>) => {
    const changed = Object.fromEntries(Object.entries(next.variables).filter(([name, value]) => value !== defaults[name as V]))
    // Private mode or a full quota keeps the state for this session only. / 隐私模式或空间已满时只在本次会话中保留。
    try { storage?.setItem(options.key, JSON.stringify({ ...next, variables: changed })) } catch { /* noop */ }
  }

  let state = read()
  const listeners = new Set<() => void>()
  const emit = () => listeners.forEach(listener => listener())
  const store: StageStore<N, V, S> = {
    get: () => state,
    update(change) { state = change(state); write(state); emit() },
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener) } },
    reload() { state = read(); emit() },
    defaults,
  }
  // Another window of this page writes the same key; follow it. / 同一页面的另一个窗口写入同一个 key 时跟随它。
  if (typeof window !== 'undefined' && storage === window.localStorage) {
    window.addEventListener('storage', event => { if (event.key === options.key) store.reload() })
  }
  return store
}
