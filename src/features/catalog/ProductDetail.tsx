'use client'
import dynamic from 'next/dynamic'
import { useState } from 'react'
import type { ProductView } from './queries'
import { normalizeQty } from '@/features/checkout/pricing'
import { fixtureKindOf, parseTileSize } from '@/features/viewer-3d/surface'
import { texture } from '@/lib/texture'
import { fmt, num } from '@/lib/format'
import { toAdd } from './ProductCard'
import { useShop } from '@/components/layout/Providers'
import { Icon } from '@/components/ui/Sprite'

// three.js (~600 KB) only loads when the customer opens the 3D tab
const Viewer3D = dynamic(() => import('@/features/viewer-3d/Viewer3D'), {
    ssr: false,
    loading: () => <div className="v3d v3d__loading">Đang tải trình xem 3D…</div>,
})

export function Gallery({ p }: { p: ProductView }) {
    const has3D = Boolean(
        p.model3d ||
        parseTileSize(p.sizes) ||
        fixtureKindOf(p.name, (p.tex as { kind?: string } | null)?.kind),
    )
    const t = texture(p.tex)
    const views: { label: string; style: React.CSSProperties }[] = p.images.length
        ? p.images.map((u, i) => ({
              label: `Ảnh ${i + 1}`,
              style: { backgroundImage: `url('${u}')` },
          }))
        : [
              { label: 'Bề mặt', style: { backgroundImage: t } },
              {
                  label: 'Chi tiết',
                  style: {
                      backgroundImage: t,
                      backgroundSize: '220%',
                      backgroundPosition: '30% 40%',
                  },
              },
              {
                  label: 'Cận cảnh',
                  style: {
                      backgroundImage: t,
                      backgroundSize: '420%',
                      backgroundPosition: '70% 60%',
                  },
              },
              ...(p.tex?.t !== 'illus'
                  ? [
                        {
                            label: 'Phối cảnh',
                            style: {
                                backgroundImage: `linear-gradient(rgba(0,0,0,.05),rgba(0,0,0,.25)),${t}`,
                                backgroundSize: 'cover,70px',
                            },
                        },
                    ]
                  : []),
          ]
    const [i, setI] = useState(0)
    const [zoom, setZoom] = useState(false)
    const is3D = i === -1
    return (
        <div className="gallery">
            <div className="gallery__thumbs">
                {views.map((v, k) => (
                    <button
                        key={k}
                        className={k === i ? 'is-active' : ''}
                        style={v.style}
                        onClick={() => setI(k)}
                        aria-label={v.label}
                    />
                ))}
                {has3D && (
                    <button
                        className={`gallery__3d ${is3D ? 'is-active' : ''}`}
                        onClick={() => setI(-1)}
                        aria-label="Xem 3D và phối cảnh"
                    >
                        <b>3D</b>
                        <small>{p.model3d ? 'AR' : 'Phối cảnh'}</small>
                    </button>
                )}
            </div>
            {is3D ? (
                <div className="gallery__main gallery__main--3d">
                    <Viewer3D p={p} />
                </div>
            ) : (
                <div
                    className="gallery__main"
                    style={{ ...views[i].style, ...(zoom ? { backgroundSize: '250%' } : {}) }}
                    onClick={() => setZoom(!zoom)}
                    role="img"
                    aria-label={p.name}
                >
                    <div className="p-card__badges">
                        {p.badges.map((b) => (
                            <span key={b} className="badge">
                                {b}
                            </span>
                        ))}
                    </div>
                    <div className="tools">
                        <span>
                            <Icon name="search" /> {zoom ? 'Thu nhỏ' : 'Phóng to'}
                        </span>
                        {!p.images.length && (
                            <span>
                                <Icon name="swatch" /> Ảnh minh họa
                            </span>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}

function Opt({
    label,
    list,
    val,
    set,
}: {
    label: string
    list: string[]
    val: string
    set: (v: string) => void
}) {
    if (!list.length) return null
    return (
        <div className="opt" role="radiogroup" aria-label={label}>
            <div className="opt__label">
                {label} <span>{val}</span>
            </div>
            <div className="opt__list">
                {list.map((s) => (
                    <button
                        key={s}
                        role="radio"
                        aria-checked={s === val}
                        className={`opt__btn ${s === val ? 'is-active' : ''}`}
                        onClick={() => set(s)}
                    >
                        {s}
                    </button>
                ))}
            </div>
        </div>
    )
}

export function BuyBox({ p, warranty }: { p: ProductView; warranty?: string }) {
    const { add, openQuote, settings } = useShop()
    const byBox = Boolean(p.boxM2 && p.unit === 'm²')
    const step = byBox ? p.boxM2! : 1
    const norm = (q: number) => normalizeQty(q, p) || step
    const [size, setSize] = useState(p.sizes[0] || '')
    const [finish, setFinish] = useState(p.finishes[0] || '')
    const [qty, setQty] = useState(step)
    const [area, setArea] = useState('')
    const [waste, setWaste] = useState(5)
    const isArea = byBox
    const a = Number(area)
    const boxes = isArea && a > 0 ? Math.ceil((a * (1 + waste / 100)) / p.boxM2!) : 0
    const m2 = Math.round(boxes * (p.boxM2 || 0) * 100) / 100
    const calc = (v: string, w = waste) => {
        setArea(v)
        const n = Number(v)
        if (isArea && n > 0)
            setQty(Math.round(Math.ceil((n * (1 + w / 100)) / p.boxM2!) * p.boxM2! * 100) / 100)
    }

    return (
        <>
            <Opt label="Kích thước" list={p.sizes} val={size} set={setSize} />
            <Opt label="Bề mặt / Màu hoàn thiện" list={p.finishes} val={finish} set={setFinish} />
            {isArea && (
                <div className="calc">
                    <div className="calc__head">
                        <Icon name="ruler" /> Tính số lượng cần mua
                    </div>
                    <div className="calc__row">
                        <label className="field">
                            Diện tích cần ốp/lát
                            <div className="suffix">
                                <input
                                    type="number"
                                    min="0"
                                    step="0.5"
                                    placeholder="VD: 25"
                                    value={area}
                                    onChange={(e) => calc(e.target.value)}
                                />
                                <span>m²</span>
                            </div>
                        </label>
                        <label className="field">
                            Hao hụt dự phòng
                            <select
                                value={waste}
                                onChange={(e) => {
                                    setWaste(+e.target.value)
                                    calc(area, +e.target.value)
                                }}
                            >
                                <option value={5}>5% – lát thẳng</option>
                                <option value={10}>10% – lát chéo / xương cá</option>
                                <option value={15}>15% – nhiều góc cắt</option>
                            </select>
                        </label>
                    </div>
                    <div className="calc__out">
                        <div>
                            Số hộp<b>{boxes ? `${boxes} hộp` : '–'}</b>
                        </div>
                        <div>
                            Tổng diện tích<b>{boxes ? `${num(m2)} m²` : '–'}</b>
                        </div>
                        <div>
                            Tạm tính<b>{boxes ? fmt(m2 * p.price) : '–'}</b>
                        </div>
                    </div>
                </div>
            )}
            <div className="buy">
                <div className="qty">
                    <button
                        onClick={() => setQty(norm(Math.max(step, qty - step)))}
                        aria-label="Giảm"
                    >
                        <Icon name="minus" className="" />
                    </button>
                    <input
                        type="number"
                        value={qty}
                        min={step}
                        step={step}
                        inputMode="decimal"
                        onChange={(e) => setQty(Math.max(0, +e.target.value))}
                        onBlur={() => setQty(norm(qty))}
                        aria-label={`Số lượng (${p.unit})`}
                    />
                    <button onClick={() => setQty(norm(qty + step))} aria-label="Tăng">
                        <Icon name="plus" className="" />
                    </button>
                </div>
                <button
                    className="btn btn--primary"
                    onClick={() => {
                        const q = norm(qty)
                        setQty(q)
                        add({ ...toAdd(p), size, finish, qty: q })
                    }}
                >
                    <Icon name="bag" /> Thêm vào giỏ hàng
                </button>
            </div>
            {byBox && (
                <p className="muted buy__hint">
                    = {Math.ceil(qty / step - 1e-9)} hộp × {step} m² · Bán nguyên hộp, số lượng được
                    làm tròn lên
                </p>
            )}
            <div className="pdp__secondary">
                <button
                    className="btn btn--outline"
                    onClick={() =>
                        openQuote({
                            mode: 'sample',
                            product: p.name,
                            productIds: [p.id],
                            tex: p.tex,
                            img: p.img,
                        })
                    }
                >
                    <Icon name="swatch" /> Đặt mẫu miễn phí
                </button>
                <button
                    className="btn btn--outline"
                    onClick={() =>
                        openQuote({
                            mode: 'quote',
                            product: `${p.name} – ${size} ${finish}`,
                            productIds: [p.id],
                            tex: p.tex,
                            img: p.img,
                        })
                    }
                >
                    <Icon name="chat" /> Báo giá số lượng lớn
                </button>
            </div>
            <ul className="perks">
                <li>
                    <Icon name="truck" /> Giao trong 24h nội thành Đà Nẵng · Miễn phí cho đơn từ{' '}
                    {fmt(settings.freeShipThreshold ?? 5000000)}
                </li>
                <li>
                    <Icon name="shield" /> Hàng chính hãng, đầy đủ CO/CQ
                    {warranty ? ` · Bảo hành ${warranty}` : ''}
                </li>
                <li>
                    <Icon name="check" /> Đổi trả trong 7 ngày với sản phẩm còn nguyên đai kiện
                </li>
            </ul>
        </>
    )
}

export function Accordion({
    title,
    children,
    open = false,
}: {
    title: string
    children: React.ReactNode
    open?: boolean
}) {
    const [o, setO] = useState(open)
    return (
        <div className={`acc ${o ? 'is-open' : ''}`}>
            <button onClick={() => setO(!o)} aria-expanded={o}>
                {title} <Icon name="chev" />
            </button>
            <div className="acc__body">{children}</div>
        </div>
    )
}
