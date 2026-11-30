'use client'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import type { ProductView } from '@/lib/data'
import { COLORS, PRICE_RANGES, ROOMS } from '@/lib/constants'
import { ProductCard } from './ProductCard'
import { Icon } from './Sprite'

type F = { room: string; colors: string[]; prices: string[]; finishes: string[]; origins: string[] }
const toggle = (a: string[], v: string) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v])
const PAGE = 12

function Group({ id, title, closed, onToggle, children }: { id: string; title: string; closed: string[]; onToggle: (id: string) => void; children: React.ReactNode }) {
  return (
    <div className={`f-group ${closed.includes(id) ? 'is-closed' : ''}`}>
      <button onClick={() => onToggle(id)} aria-expanded={!closed.includes(id)}>{title} <Icon name="chev" /></button>
      <div className="f-body">{children}</div>
    </div>
  )
}
function Check({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return <label className="check"><input type="checkbox" checked={checked} onChange={onChange} />{label}</label>
}

const LIST_KEYS = { colors: 'mau', prices: 'gia', finishes: 'be-mat', origins: 'xuat-xu' } as const
const readF = (sp: URLSearchParams): F => ({
  room: sp.get('room') || '',
  colors: sp.getAll(LIST_KEYS.colors), prices: sp.getAll(LIST_KEYS.prices),
  finishes: sp.getAll(LIST_KEYS.finishes), origins: sp.getAll(LIST_KEYS.origins),
})

export function Catalog({ products }: { products: ProductView[] }) {
  const router = useRouter(), pathname = usePathname(), sp = useSearchParams()
  // URL là nguồn sự thật cho bộ lọc ⇒ chia sẻ link / Back đều giữ nguyên lựa chọn
  const f = useMemo(() => readF(new URLSearchParams(sp.toString())), [sp])
  const sort = sp.get('sap-xep') || 'featured'
  const page = Math.max(1, Number(sp.get('trang')) || 1)
  const [open, setOpen] = useState(false)
  const [closed, setClosed] = useState<string[]>(['origin'])
  const finishes = useMemo(() => [...new Set(products.flatMap((p) => p.finishes))], [products])
  const origins = useMemo(() => [...new Set(products.map((p) => p.origin).filter(Boolean))], [products])

  const list = useMemo(() => {
    const l = products.filter((p) =>
      (!f.room || p.rooms.includes(f.room)) && (!f.colors.length || f.colors.includes(p.color)) &&
      (!f.prices.length || f.prices.some((id) => { const r = PRICE_RANGES.find((x) => x.id === id); return r && p.price >= r.min && p.price < r.max })) &&
      (!f.finishes.length || p.finishes.some((x) => f.finishes.includes(x))) && (!f.origins.length || f.origins.includes(p.origin)))
    if (sort === 'price-asc') l.sort((a, b) => a.price - b.price)
    if (sort === 'price-desc') l.sort((a, b) => b.price - a.price)
    if (sort === 'name') l.sort((a, b) => a.name.localeCompare(b.name, 'vi'))
    return l
  }, [products, f, sort])
  const pages = Math.max(1, Math.ceil(list.length / PAGE))
  const cur = Math.min(page, pages)
  const shown = list.slice((cur - 1) * PAGE, cur * PAGE)

  const go = (mut: (q: URLSearchParams) => void, scroll = false) => {
    const q = new URLSearchParams(sp.toString()); mut(q)
    const qs = q.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll })
  }
  const upd = (patch: Partial<F>) => go((q) => {
    if ('room' in patch) { if (patch.room) q.set('room', patch.room); else q.delete('room') }
    for (const [k, key] of Object.entries(LIST_KEYS) as [keyof typeof LIST_KEYS, string][]) {
      if (!(k in patch)) continue
      q.delete(key); for (const v of patch[k] || []) q.append(key, v)
    }
    q.delete('trang')
  })
  const setSort = (v: string) => go((q) => { if (v === 'featured') q.delete('sap-xep'); else q.set('sap-xep', v); q.delete('trang') })
  const setPage = (n: number) => { go((q) => { if (n > 1) q.set('trang', String(n)); else q.delete('trang') }); scrollTo({ top: 300, behavior: 'smooth' }) }

  const chips: [string, string, () => void][] = [
    ...(f.room ? [[ROOMS.find((r) => r.id === f.room)?.name || f.room, 'room', () => upd({ room: '' })] as [string, string, () => void]] : []),
    ...f.colors.map((c) => [COLORS.find((x) => x.id === c)?.name || c, 'c' + c, () => upd({ colors: toggle(f.colors, c) })] as [string, string, () => void]),
    ...f.prices.map((c) => [PRICE_RANGES.find((x) => x.id === c)?.name || c, 'p' + c, () => upd({ prices: toggle(f.prices, c) })] as [string, string, () => void]),
    ...f.finishes.map((c) => [c, 'f' + c, () => upd({ finishes: toggle(f.finishes, c) })] as [string, string, () => void]),
    ...f.origins.map((c) => [c, 'o' + c, () => upd({ origins: toggle(f.origins, c) })] as [string, string, () => void]),
  ]
  return (
    <div className="catalog">
      <div className={`scrim ${open ? 'is-on' : ''}`} onClick={() => setOpen(false)} style={{ zIndex: 85 }} />
      <aside className={`filters ${open ? 'is-open' : ''}`}>
        <div className="filters__head"><h3>Bộ lọc</h3><button className="icon-btn" onClick={() => setOpen(false)} aria-label="Đóng"><Icon name="close" className="" /></button></div>
        <Group closed={closed} onToggle={(x) => setClosed(toggle(closed, x))} id="room" title="Không gian">
          {ROOMS.map((r) => <label key={r.id} className="check"><input type="radio" name="room" checked={f.room === r.id} onChange={() => upd({ room: r.id })} />{r.name}</label>)}
        </Group>
        <Group closed={closed} onToggle={(x) => setClosed(toggle(closed, x))} id="color" title="Màu sắc">
          <div className="color-dots">{COLORS.map((c) => <button key={c.id} className={`color-dot ${f.colors.includes(c.id) ? 'is-active' : ''}`} title={c.name} aria-label={c.name} aria-pressed={f.colors.includes(c.id)} style={{ background: c.hex }} onClick={() => upd({ colors: toggle(f.colors, c.id) })} />)}</div>
        </Group>
        <Group closed={closed} onToggle={(x) => setClosed(toggle(closed, x))} id="price" title="Khoảng giá">{PRICE_RANGES.map((r) => <Check key={r.id} label={r.name} checked={f.prices.includes(r.id)} onChange={() => upd({ prices: toggle(f.prices, r.id) })} />)}</Group>
        <Group closed={closed} onToggle={(x) => setClosed(toggle(closed, x))} id="finish" title="Bề mặt">{finishes.map((x) => <Check key={x} label={x} checked={f.finishes.includes(x)} onChange={() => upd({ finishes: toggle(f.finishes, x) })} />)}</Group>
        <Group closed={closed} onToggle={(x) => setClosed(toggle(closed, x))} id="origin" title="Xuất xứ">{origins.map((x) => <Check key={x} label={x} checked={f.origins.includes(x)} onChange={() => upd({ origins: toggle(f.origins, x) })} />)}</Group>
        <div className="filters__foot">
          <button className="btn btn--outline btn--sm btn--block" onClick={() => upd({ room: '', colors: [], prices: [], finishes: [], origins: [] })}>Xóa bộ lọc</button>
          <button className="btn btn--primary btn--sm btn--block only-mobile" onClick={() => setOpen(false)}>Xem {list.length} sản phẩm</button>
        </div>
      </aside>
      <div>
        <div className="toolbar">
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <button className="btn btn--outline btn--sm filter-toggle" onClick={() => setOpen(true)}><Icon name="filter" /> Bộ lọc{chips.length ? ` (${chips.length})` : ''}</button>
            <span className="muted">{list.length} sản phẩm</span>
          </div>
          <div className="toolbar__right">
            <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sắp xếp">
              <option value="featured">Nổi bật</option><option value="price-asc">Giá: thấp → cao</option>
              <option value="price-desc">Giá: cao → thấp</option><option value="name">Tên A–Z</option>
            </select>
          </div>
        </div>
        {chips.length > 0 && <div className="active-filters">{chips.map(([t, k, fn]) => <button key={k} className="af" onClick={fn}>{t} <Icon name="close" /></button>)}</div>}
        <div className="p-grid p-grid--3">
          {shown.length ? shown.map((p) => <ProductCard key={p.id} p={p} />) :
            <div className="empty" style={{ gridColumn: '1/-1' }}><h3>Không tìm thấy sản phẩm phù hợp</h3><p>Thử bỏ bớt bộ lọc hoặc liên hệ để được tư vấn mẫu tương tự.</p></div>}
        </div>
        {pages > 1 && <div className="pagination">{Array.from({ length: pages }, (_, i) => (
          <button key={i} className={cur === i + 1 ? 'is-active' : ''} aria-current={cur === i + 1 ? 'page' : undefined} onClick={() => setPage(i + 1)}>{i + 1}</button>))}</div>}
      </div>
    </div>
  )
}
