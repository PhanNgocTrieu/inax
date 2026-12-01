'use client'
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react'
import { usePathname } from 'next/navigation'
import type { PublicSettings } from '@/lib/settings'
import { createLocalStore, hydratedStore } from '@/lib/localStore'
import { normalizeQty } from '@/features/checkout/pricing'
import type { TexSpec } from '@/lib/texture'
import { CartDrawer } from '@/features/cart/CartDrawer'
import { QuoteModal, type QuoteCtx } from '@/features/leads/QuoteModal'
import { Icon } from '@/components/ui/Sprite'

export type CartLine = {
    key: string
    id: number
    slug: string
    name: string
    catName: string
    price: number
    unit: string
    boxM2: number | null
    size: string
    finish: string
    qty: number
    img: string | null
    tex: TexSpec | null
}
export type AddInput = Omit<CartLine, 'key' | 'qty' | 'size' | 'finish'> & {
    size?: string
    finish?: string
    qty?: number
    sizes?: string[]
    finishes?: string[]
}

type Ctx = {
    settings: PublicSettings
    lines: CartLine[]
    count: number
    subtotal: number
    ready: boolean
    add: (p: AddInput) => void
    step: (key: string, dir: 1 | -1) => void
    setQty: (key: string, qty: number) => void
    remove: (key: string) => void
    clear: () => void
    cartOpen: boolean
    setCartOpen: (v: boolean) => void
    toast: (msg: string) => void
    openQuote: (ctx: QuoteCtx) => void
    favs: number[]
    toggleFav: (id: number) => void
}
const C = createContext<Ctx | null>(null)
export const useShop = () => {
    const c = useContext(C)
    if (!c) throw new Error('useShop outside provider')
    return c
}

const EMPTY: never[] = []
const cartStore = createLocalStore<CartLine[]>('gh_cart_v2', EMPTY)
const favStore = createLocalStore<number[]>('gh_favs', EMPTY)
const qtyFor = (l: Pick<CartLine, 'unit' | 'boxM2'>, q: number) => normalizeQty(q, l)

export function Providers({
    settings,
    children,
}: {
    settings: PublicSettings
    children: React.ReactNode
}) {
    const lines = useSyncExternalStore(cartStore.subscribe, cartStore.get, cartStore.getServer)
    const favs = useSyncExternalStore(favStore.subscribe, favStore.get, favStore.getServer)
    const ready = useSyncExternalStore(
        hydratedStore.subscribe,
        hydratedStore.get,
        hydratedStore.getServer,
    )
    const [cartOpen, setCartOpen] = useState(false)
    const [quote, setQuote] = useState<QuoteCtx | null>(null)
    const [toastMsg, setToastMsg] = useState<string | null>(null)
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

    // Page change ⇒ close cart/popups (state adjusted during render instead of an effect)
    const pathname = usePathname()
    const [lastPath, setLastPath] = useState(pathname)
    if (pathname !== lastPath) {
        setLastPath(pathname)
        setCartOpen(false)
        setQuote(null)
    }

    useEffect(() => {
        document.body.style.overflow = cartOpen || quote ? 'hidden' : ''
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setCartOpen(false)
                setQuote(null)
            }
        }
        addEventListener('keydown', onKey)
        return () => removeEventListener('keydown', onKey)
    }, [cartOpen, quote])

    const toast = useCallback((m: string) => {
        setToastMsg(m)
        clearTimeout(timer.current)
        timer.current = setTimeout(() => setToastMsg(null), 2800)
    }, [])

    // Cart prices are stored in the browser ⇒ resync with current server prices on every visit
    const synced = useRef(false)
    useEffect(() => {
        if (!ready || synced.current) return
        synced.current = true
        const current = cartStore.get()
        if (!current.length) return
        fetch('/api/shop/price', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                lines: current.map((l) => ({
                    id: l.id,
                    size: l.size,
                    finish: l.finish,
                    qty: l.qty,
                })),
            }),
        })
            .then((r) => r.json())
            .then(
                (d: {
                    items?: {
                        product: number
                        size?: string
                        finish?: string
                        unitPrice: number
                        qty: number
                    }[]
                }) => {
                    if (!d.items) return
                    let changed = false
                    const next = current.flatMap((l) => {
                        const it =
                            d.items!.find(
                                (i) =>
                                    i.product === l.id &&
                                    (i.size || '') === l.size &&
                                    (i.finish || '') === l.finish,
                            ) || d.items!.find((i) => i.product === l.id)
                        if (!it) {
                            changed = true
                            return []
                        }
                        if (it.unitPrice !== l.price || it.qty !== l.qty) changed = true
                        return [{ ...l, price: it.unitPrice, qty: it.qty }]
                    })
                    if (changed) {
                        cartStore.set(next)
                        toast('Giỏ hàng đã được cập nhật theo giá và tồn kho mới nhất')
                    }
                },
            )
            .catch(() => {
                /* offline: keep as is, checkout will recalculate */
            })
    }, [ready, toast])

    const add = useCallback((p: AddInput) => {
        const size = p.size || p.sizes?.[0] || '',
            finish = p.finish || p.finishes?.[0] || ''
        const key = `${p.id}|${size}|${finish}`
        cartStore.set((ls) => {
            const ex = ls.find((l) => l.key === key)
            const qty = qtyFor(p, (ex?.qty || 0) + (p.qty || p.boxM2 || 1))
            if (ex) return ls.map((l) => (l === ex ? { ...l, qty } : l))
            const { sizes: _s, finishes: _f, qty: _q, ...rest } = p
            return [...ls, { ...rest, key, size, finish, qty }]
        })
        setCartOpen(true)
    }, [])
    const setQty = useCallback(
        (key: string, q: number) =>
            cartStore.set((ls) =>
                ls.flatMap((l) => {
                    if (l.key !== key) return [l]
                    const qty = qtyFor(l, q)
                    return qty > 0 ? [{ ...l, qty }] : []
                }),
            ),
        [],
    )
    const step = useCallback(
        (key: string, dir: 1 | -1) =>
            cartStore.set((ls) =>
                ls.flatMap((l) => {
                    if (l.key !== key) return [l]
                    const q =
                        Math.round(
                            (l.qty + dir * (l.boxM2 && l.unit === 'm²' ? l.boxM2 : 1)) * 100,
                        ) / 100
                    return q > 0 ? [{ ...l, qty: qtyFor(l, q) }] : []
                }),
            ),
        [],
    )
    const remove = useCallback(
        (key: string) => cartStore.set((ls) => ls.filter((l) => l.key !== key)),
        [],
    )
    const clear = useCallback(() => cartStore.set([]), [])
    const toggleFav = useCallback(
        (id: number) => {
            const on = !favStore.get().includes(id)
            favStore.set((f) => (on ? [...f, id] : f.filter((x) => x !== id)))
            toast(on ? 'Đã thêm vào yêu thích' : 'Đã bỏ khỏi yêu thích')
        },
        [toast],
    )

    const value = useMemo<Ctx>(
        () => ({
            settings,
            lines,
            ready,
            count: lines.length,
            subtotal: lines.reduce((s, l) => s + Math.round(l.price * l.qty), 0),
            add,
            step,
            setQty,
            remove,
            clear,
            cartOpen,
            setCartOpen,
            toast,
            openQuote: setQuote,
            favs,
            toggleFav,
        }),
        [
            settings,
            lines,
            ready,
            add,
            step,
            setQty,
            remove,
            clear,
            cartOpen,
            toast,
            favs,
            toggleFav,
        ],
    )

    return (
        <C.Provider value={value}>
            {children}
            <div
                className={`scrim ${cartOpen ? 'is-on' : ''}`}
                onClick={() => setCartOpen(false)}
            />
            <CartDrawer />
            {quote && <QuoteModal ctx={quote} onClose={() => setQuote(null)} />}
            <div className={`toast ${toastMsg ? 'is-on' : ''}`} role="status" aria-live="polite">
                <Icon name="check" />
                {toastMsg}
            </div>
        </C.Provider>
    )
}
