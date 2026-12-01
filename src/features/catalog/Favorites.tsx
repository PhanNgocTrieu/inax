'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { ProductView } from './queries'
import { ProductCard } from './ProductCard'
import { useShop } from '@/components/layout/Providers'
import { Icon } from '@/components/ui/Sprite'

export function Favorites() {
    const { favs, ready, openQuote } = useShop()
    const [items, setItems] = useState<ProductView[] | null>(null)
    const key = favs.join(',')
    useEffect(() => {
        if (!ready) return
        const ctrl = new AbortController()
        const load = key
            ? fetch(`/api/shop/products?ids=${key}`, { signal: ctrl.signal })
                  .then((r) => r.json())
                  .then((d) => d.docs as ProductView[])
            : Promise.resolve([])
        load.then((docs) => setItems(docs)).catch(() => {})
        return () => ctrl.abort()
    }, [key, ready])

    if (!ready || items === null) return <div style={{ minHeight: '40vh' }} aria-busy="true" />
    // Keep the order in which items were added; hide products removed from the list without reloading
    const shown = favs.map((id) => items.find((p) => p.id === id)).filter(Boolean) as ProductView[]
    if (!shown.length)
        return (
            <div className="empty" style={{ padding: '80px 20px' }}>
                <Icon
                    name="heart"
                    style={{ width: 44, height: 44, margin: '0 auto 16px', color: 'var(--muted)' }}
                />
                <h3>Chưa có sản phẩm yêu thích</h3>
                <p>Bấm biểu tượng trái tim trên sản phẩm để lưu lại.</p>
                <p style={{ marginTop: 24 }}>
                    <Link className="btn btn--primary" href="/san-pham">
                        Khám phá sản phẩm <Icon name="arrow" />
                    </Link>
                </p>
            </div>
        )
    return (
        <>
            <div className="toolbar">
                <span className="muted">{shown.length} sản phẩm</span>
                <div
                    className="toolbar__right"
                    style={{ gap: 10, display: 'flex', flexWrap: 'wrap' }}
                >
                    <button
                        className="btn btn--outline btn--sm"
                        onClick={() =>
                            openQuote({
                                mode: 'sample',
                                product: shown
                                    .slice(0, 5)
                                    .map((p) => p.name)
                                    .join('; '),
                                productIds: shown.slice(0, 5).map((p) => p.id),
                            })
                        }
                    >
                        <Icon name="swatch" /> Đặt mẫu (tối đa 5)
                    </button>
                    <button
                        className="btn btn--primary btn--sm"
                        onClick={() =>
                            openQuote({
                                mode: 'quote',
                                product: shown.map((p) => p.name).join('; '),
                                productIds: shown.map((p) => p.id),
                            })
                        }
                    >
                        Nhận báo giá cả danh sách
                    </button>
                </div>
            </div>
            <div className="p-grid">
                {shown.map((p) => (
                    <ProductCard key={p.id} p={p} />
                ))}
            </div>
        </>
    )
}
