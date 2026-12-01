/**
 * Small localStorage-backed store for useSyncExternalStore:
 * - Stable snapshot (re-parsed only when the stored string changes) ⇒ no extra renders.
 * - Syncs across tabs via the `storage` event.
 * - The server snapshot is always the default value ⇒ no hydration mismatch.
 */
export function createLocalStore<T>(key: string, fallback: T) {
    let raw: string | null | undefined
    let value = fallback
    const listeners = new Set<() => void>()

    const read = (): T => {
        let r: string | null = null
        try {
            r = localStorage.getItem(key)
        } catch {
            /* private mode */
        }
        if (r !== raw) {
            raw = r
            try {
                value = r ? (JSON.parse(r) as T) : fallback
            } catch {
                value = fallback
            }
        }
        return value
    }
    const emit = () => listeners.forEach((l) => l())
    const onStorage = (e: StorageEvent) => {
        if (e.key === key) emit()
    }

    return {
        get: read,
        getServer: () => fallback,
        set(next: T | ((prev: T) => T)) {
            const v = typeof next === 'function' ? (next as (p: T) => T)(read()) : next
            try {
                localStorage.setItem(key, JSON.stringify(v))
            } catch {
                /* storage full / private mode */
            }
            raw = undefined
            emit()
        },
        subscribe(l: () => void) {
            listeners.add(l)
            if (listeners.size === 1) addEventListener('storage', onStorage)
            return () => {
                listeners.delete(l)
                if (!listeners.size) removeEventListener('storage', onStorage)
            }
        },
    }
}

const noop = () => () => {}
/** true once hydrated on the client – replaces the useEffect(() => setMounted(true)) pattern */
export const hydratedStore = { subscribe: noop, get: () => true, getServer: () => false }
