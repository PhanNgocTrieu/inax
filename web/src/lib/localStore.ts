/**
 * Store nhỏ dựa trên localStorage cho useSyncExternalStore:
 * - Snapshot ổn định (chỉ parse lại khi chuỗi lưu trữ đổi) ⇒ không render thừa.
 * - Đồng bộ giữa các tab qua sự kiện `storage`.
 * - Server snapshot luôn là giá trị mặc định ⇒ không lệch hydration.
 */
export function createLocalStore<T>(key: string, fallback: T) {
  let raw: string | null | undefined
  let value = fallback
  const listeners = new Set<() => void>()

  const read = (): T => {
    let r: string | null = null
    try { r = localStorage.getItem(key) } catch { /* private mode */ }
    if (r !== raw) {
      raw = r
      try { value = r ? (JSON.parse(r) as T) : fallback } catch { value = fallback }
    }
    return value
  }
  const emit = () => listeners.forEach((l) => l())
  const onStorage = (e: StorageEvent) => { if (e.key === key) emit() }

  return {
    get: read,
    getServer: () => fallback,
    set(next: T | ((prev: T) => T)) {
      const v = typeof next === 'function' ? (next as (p: T) => T)(read()) : next
      try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* đầy bộ nhớ / private mode */ }
      raw = undefined
      emit()
    },
    subscribe(l: () => void) {
      listeners.add(l)
      if (listeners.size === 1) addEventListener('storage', onStorage)
      return () => { listeners.delete(l); if (!listeners.size) removeEventListener('storage', onStorage) }
    },
  }
}

const noop = () => () => {}
/** true sau khi hydrate ở client – thay cho pattern useEffect(() => setMounted(true)) */
export const hydratedStore = { subscribe: noop, get: () => true, getServer: () => false }
