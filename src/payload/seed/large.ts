/**
 * LARGE fake dataset for development/testing before real data exists:
 *   pnpm seed:large            (run after `pnpm seed`)
 * - Deterministic: same SEED ⇒ same data (stable tests).
 * - All personal data is fake (randomly combined names, non-existent phone numbers, @example.com emails).
 * - Refuses to run in production. Safe to re-run: skipped if "GH-L…" products already exist.
 */
import crypto from 'crypto'
import { getPayload, type Payload } from 'payload'
import config from '@payload-config'
import { normalizeQty } from '@/features/checkout/pricing'
import { type OrderStatus } from '@/features/orders/status'
import { slugify } from '@/payload/fields'

const SEED = Number(process.env.SEED || 2026)
const N = { products: 300, customers: 120, orders: 400, requests: 250, quotes: 80, projects: 14 }

function rng(seed: number) {
    // mulberry32
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) >>> 0
        let t = a
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}
const r = rng(SEED)
const pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)]
const int = (min: number, max: number) => Math.floor(min + r() * (max - min + 1))
const chance = (p: number) => r() < p
const weighted = <T extends string>(w: Record<T, number>): T => {
    const total = Object.values<number>(w).reduce((s, x) => s + x, 0)
    let x = r() * total
    for (const [k, v] of Object.entries<number>(w)) {
        x -= v
        if (x <= 0) return k as T
    }
    return Object.keys(w)[0] as T
}
const hex = (h: number, s: number, l: number) => {
    // HSL → hex
    l /= 100
    const a = (s * Math.min(l, 1 - l)) / 100
    const f = (n: number) => {
        const k = (n + h / 30) % 12
        return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
            .toString(16)
            .padStart(2, '0')
    }
    return `#${f(0)}${f(8)}${f(4)}`
}

const HO = [
    'Nguyễn',
    'Trần',
    'Lê',
    'Phạm',
    'Hoàng',
    'Huỳnh',
    'Phan',
    'Võ',
    'Đặng',
    'Bùi',
    'Đỗ',
    'Ngô',
    'Dương',
    'Lý',
]
const DEM = [
    'Văn',
    'Thị',
    'Minh',
    'Ngọc',
    'Hữu',
    'Thanh',
    'Quốc',
    'Gia',
    'Đức',
    'Thu',
    'Bảo',
    'Anh',
]
const TEN = [
    'An',
    'Bình',
    'Châu',
    'Dũng',
    'Hà',
    'Hải',
    'Hùng',
    'Khoa',
    'Lan',
    'Linh',
    'Long',
    'Mai',
    'Nam',
    'Ngân',
    'Phúc',
    'Quân',
    'Sơn',
    'Tâm',
    'Thảo',
    'Trang',
    'Trí',
    'Vy',
]
const WARDS = [
    'Hòa Xuân',
    'Hải Châu',
    'Thanh Khê',
    'Sơn Trà',
    'Ngũ Hành Sơn',
    'Liên Chiểu',
    'Cẩm Lệ',
    'Hòa Vang',
]
const PROVINCES = [
    'TP. Đà Nẵng',
    'TP. Đà Nẵng',
    'TP. Đà Nẵng',
    'TP. Huế',
    'Quảng Ngãi',
    'Quảng Trị',
    'Gia Lai',
]
const fullName = () => `${pick(HO)} ${pick(DEM)} ${pick(TEN)}`
const phone = (i: number) =>
    `09${String(10000000 + ((i * 7919 + SEED) % 89999999)).padStart(8, '0')}`

/** Product templates per category (category slugs come from `pnpm seed`) */
const CATALOG: Record<
    string,
    {
        kinds: string[]
        collections: string[]
        unit: string
        box?: number[]
        price: [number, number]
        sizes: string[][]
        finishes: string[]
        tex: string[]
        rooms: string[]
    }
> = {
    'gach-op-lat': {
        kinds: ['Gạch porcelain', 'Gạch ceramic', 'Gạch thẻ', 'Gạch terrazzo'],
        collections: [
            'Aurora',
            'Lusso',
            'Mare',
            'Sabbia',
            'Pietra',
            'Nordic',
            'Hội An',
            'Cẩm Thanh',
        ],
        unit: 'm²',
        box: [1.08, 1.44, 1.92, 2.56],
        price: [220_000, 1_400_000],
        sizes: [['60×60 cm'], ['60×120 cm'], ['80×80 cm'], ['30×60 cm', '60×60 cm'], ['7.5×30 cm']],
        finishes: ['Mờ', 'Bóng', 'Bán bóng', 'Nhám chống trơn'],
        tex: ['tile', 'marble', 'terrazzo', 'concrete'],
        rooms: ['phong-tam', 'phong-khach', 'nha-bep', 'ngoai-troi'],
    },
    'da-tu-nhien': {
        kinds: ['Đá marble', 'Đá granite', 'Đá travertine', 'Đá quartz'],
        collections: ['Bianco', 'Nero', 'Grigio', 'Crema', 'Verde', 'Ocean'],
        unit: 'm²',
        price: [900_000, 6_500_000],
        sizes: [['Slab 160×300 cm'], ['60×120 cm'], ['Theo kích thước']],
        finishes: ['Bóng', 'Mờ honed', 'Khò lửa'],
        tex: ['marble', 'travertine'],
        rooms: ['nha-bep', 'phong-khach', 'phong-tam'],
    },
    'san-go': {
        kinds: ['Sàn gỗ kỹ thuật', 'Sàn gỗ công nghiệp', 'Sàn SPC', 'Sàn gỗ tự nhiên'],
        collections: ['Oak', 'Walnut', 'Ash', 'Teak', 'Maple'],
        unit: 'm²',
        box: [1.86, 2.13, 2.4],
        price: [260_000, 1_900_000],
        sizes: [['1218×198 mm'], ['1220×180 mm'], ['1900×190 mm']],
        finishes: ['Lau dầu', 'Mờ', 'Vân sần'],
        tex: ['wood'],
        rooms: ['phong-khach'],
    },
    'thiet-bi-ve-sinh': {
        kinds: ['Lavabo', 'Bồn cầu', 'Vòi sen', 'Vòi lavabo', 'Bồn tắm'],
        collections: ['Aqua', 'Luna', 'Terra', 'Zen', 'Mono'],
        unit: 'cái',
        price: [800_000, 28_000_000],
        sizes: [['Tiêu chuẩn'], ['Cổ cao', 'Cổ thấp']],
        finishes: ['Trắng men', 'Đen mờ', 'Brushed Gold', 'Chrome'],
        tex: ['illus'],
        rooms: ['phong-tam'],
    },
    'tam-op': {
        kinds: ['Tấm ốp nano', 'Lam sóng WPC', 'Tấm PVC vân đá'],
        collections: ['Grigio', 'Walnut', 'Oak', 'Calacatta'],
        unit: 'm',
        price: [120_000, 650_000],
        sizes: [['Dài 2.9 m'], ['Dài 3 m']],
        finishes: ['Vân gỗ', 'Vân đá', 'Trơn'],
        tex: ['slats', 'marble'],
        rooms: ['phong-khach', 'ngoai-troi'],
    },
    'hoan-thien': {
        kinds: ['Microcement', 'Sơn hiệu ứng', 'Keo chà ron', 'Chống thấm'],
        collections: ['Sand', 'Stone', 'Loft', 'Clay'],
        unit: 'thùng',
        price: [180_000, 2_400_000],
        sizes: [['Thùng 5 kg'], ['Thùng 20 kg']],
        finishes: ['Mờ'],
        tex: ['concrete'],
        rooms: ['phong-khach', 'phong-tam', 'ngoai-troi'],
    },
}
const COLORS = ['trang', 'be', 'xam', 'den', 'nau', 'xanh', 'vang']
const ORIGINS = ['Việt Nam', 'Ý', 'Tây Ban Nha', 'Ấn Độ', 'Trung Quốc', 'Đức', 'Nhật Bản']
const BRANDS = [
    'Thương hiệu A',
    'Thương hiệu B',
    'Thương hiệu C',
    'Thương hiệu D',
    'Thương hiệu E',
    'Thương hiệu F',
    'Thương hiệu G',
    'Thương hiệu H',
    'Thương hiệu I',
    'Thương hiệu K',
]

function texFor(t: string, seed: number) {
    const h = int(15, 45),
        base = hex(h, int(10, 30), int(70, 90)),
        dark = hex(h, int(20, 40), int(30, 55))
    switch (t) {
        case 'marble':
            return { t, base, vein: hex(int(0, 50), 10, int(30, 75)), seed }
        case 'wood':
            return {
                t,
                base: hex(int(20, 35), int(30, 50), int(55, 75)),
                dark: hex(int(20, 30), int(35, 50), int(28, 40)),
                seed,
            }
        case 'travertine':
            return { t, base, dark, seed }
        case 'terrazzo':
            return {
                t,
                base,
                chips: [dark, hex(h, 30, 60), hex(h, 15, 85), '#b5835a', '#f8f6f1'],
                seed,
            }
        case 'tile':
            return {
                t,
                colors: [0, 1, 2, 3].map(() => hex(int(140, 200), int(15, 35), int(30, 55))),
                w: 50,
                h: 100,
                grout: '#e6e0d5',
                seed,
            }
        case 'slats':
            return { t, base: hex(int(20, 35), 35, 45), dark: hex(25, 40, 25), seed }
        case 'illus':
            return { t, kind: pick(['basin', 'toilet', 'faucet']), bg: hex(h, 10, 92) }
        default:
            return { t: 'concrete', base, seed }
    }
}

async function run(payload: Payload) {
    const log = (m: string) => payload.logger.info(`[seed:large] ${m}`)
    const { totalDocs: done } = await payload.count({
        collection: 'products',
        where: { sku: { like: 'GH-L' } },
        overrideAccess: true,
    })
    if (done) {
        log(`đã có ${done} sản phẩm GH-L…, bỏ qua (xóa DB hoặc đổi SEED để sinh lại)`)
        return
    }
    const { docs: cats } = await payload.find({
        collection: 'categories',
        limit: 100,
        depth: 0,
        overrideAccess: true,
    })
    if (!cats.length) throw new Error('Chưa có danh mục – hãy chạy `pnpm seed` trước')
    const catBySlug = new Map(cats.map((c) => [c.slug, c]))
    const ctx = { skipSearch: false }

    // ---- Products
    const products: {
        id: number
        price: number
        unit: string
        boxM2: number | null
        name: string
        sizes: string[]
        finishes: string[]
    }[] = []
    const usedSlugs = new Set<string>()
    for (let i = 0; i < N.products; i++) {
        const catSlug = pick(Object.keys(CATALOG)),
            c = CATALOG[catSlug],
            cat = catBySlug.get(catSlug)
        if (!cat) continue
        const name = `${pick(c.kinds)} ${pick(c.collections)} ${String.fromCharCode(65 + (i % 26))}${int(1, 99)}`
        let slug = slugify(name)
        while (usedSlugs.has(slug)) slug += '-' + int(1, 9)
        usedSlugs.add(slug)
        const price = Math.round(int(c.price[0], c.price[1]) / 5000) * 5000
        const sale = chance(0.15)
        const boxM2 = c.box ? pick(c.box) : null
        const finishes = [...new Set([pick(c.finishes), pick(c.finishes)])]
        const p = await payload.create({
            collection: 'products',
            overrideAccess: true,
            context: ctx,
            data: {
                name,
                slug,
                category: cat.id,
                sku: `GH-L${String(i + 1).padStart(4, '0')}`,
                brand: pick(BRANDS),
                origin: pick(ORIGINS),
                price,
                oldPrice: sale
                    ? Math.round((price * (1 + int(8, 25) / 100)) / 5000) * 5000
                    : undefined,
                unit: c.unit as never,
                boxM2: boxM2 ?? undefined,
                stock: chance(0.1) ? 0 : int(5, 800),
                sizes: pick(c.sizes),
                finishes,
                rooms: [...new Set([pick(c.rooms), pick(c.rooms)])] as never,
                color: pick(COLORS) as never,
                badges: (sale
                    ? ['Ưu đãi']
                    : chance(0.1)
                      ? ['Mới']
                      : chance(0.1)
                        ? ['Bán chạy']
                        : []) as never,
                featured: chance(0.08),
                published: !chance(0.03),
                texture: texFor(pick(c.tex), i + 100),
                description: `${name} – ${cat.name.toLowerCase()} ${finishes.join(', ').toLowerCase()}, phù hợp nhà ở và công trình thương mại. (Dữ liệu mẫu)`,
            },
        })
        products.push({
            id: p.id,
            price: p.price,
            unit: p.unit,
            boxM2: p.boxM2 ?? null,
            name: p.name,
            sizes: p.sizes || [],
            finishes: p.finishes || [],
        })
    }
    log(`${products.length} sản phẩm`)

    // ---- Customers
    const customers: { id: number; name: string; phone: string; type: string; company?: string }[] =
        []
    for (let i = 0; i < N.customers; i++) {
        const type = weighted({ retail: 70, contractor: 20, architect: 6, dealer: 4 })
        const name = fullName()
        const company =
            type === 'retail'
                ? undefined
                : `Công ty ${pick(['TNHH', 'CP'])} ${pick(['Xây dựng', 'Kiến trúc', 'Nội thất', 'Thương mại'])} ${pick(TEN)} ${pick(['Phát', 'Thịnh', 'Hưng', 'Land'])}`
        const c = await payload.create({
            collection: 'customers',
            overrideAccess: true,
            data: {
                name,
                phone: phone(i + 1),
                email: `khach${i + 1}@example.com`,
                type: type as never,
                company,
                taxCode: company ? String(4000000000 + int(1, 99999999)) : undefined,
                address: `${int(1, 300)} đường số ${int(1, 40)}, ${pick(WARDS)}`,
            },
        })
        customers.push({ id: c.id, name, phone: c.phone, type, company })
    }
    log(`${customers.length} khách hàng`)

    // ---- Orders (last 6 months) + payments
    const STATUS_W: Record<OrderStatus, number> = {
        completed: 55,
        shipping: 8,
        processing: 7,
        paid: 5,
        deposit_paid: 4,
        pending_confirm: 3,
        pending_payment: 5,
        failed: 6,
        cancelled: 7,
    }
    const stats = { orders: 0, payments: 0 }
    for (let i = 0; i < N.orders; i++) {
        const cu = pick(customers)
        const status = weighted(STATUS_W)
        const pay =
            status === 'deposit_paid'
                ? 'deposit'
                : status === 'pending_confirm'
                  ? 'cod'
                  : weighted({
                        vnpay: 30,
                        bank: 30,
                        momo: 12,
                        zalopay: 6,
                        card: 4,
                        deposit: 8,
                        cod: 10,
                    })
        const ship = weighted({ dn: 70, tinh: 20, pickup: 10 })
        const lines = Array.from({ length: int(1, cu.type === 'retail' ? 3 : 5) }, () => {
            const p = pick(products)
            // Expensive natural stone ⇒ fewer m² per order; contractors buy more than retail customers
            const big = cu.type !== 'retail',
                pricey = p.price > 1_500_000
            const qty = normalizeQty(
                p.unit === 'm²'
                    ? int(pricey ? 3 : 8, pricey ? (big ? 60 : 15) : big ? 250 : 60)
                    : int(1, big ? 12 : 3),
                p,
            )
            return {
                product: p.id,
                name: p.name,
                size: p.sizes[0],
                finish: p.finishes[0],
                unit: p.unit,
                unitPrice: p.price,
                qty,
                lineTotal: Math.round(p.price * qty),
            }
        })
        const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0)
        const shippingFee =
            ship === 'pickup' ? 0 : ship === 'tinh' ? 450_000 : subtotal >= 5_000_000 ? 0 : 150_000
        const discount = chance(0.1) ? Math.min(2_000_000, Math.round(subtotal * 0.05)) : 0
        const total = subtotal - discount + shippingFee
        const amountDue = pay === 'deposit' ? Math.round(total * 0.3) : total
        const paidAmount =
            ['completed', 'shipping', 'processing', 'paid'].includes(status) && pay !== 'cod'
                ? total
                : status === 'deposit_paid'
                  ? amountDue
                  : status === 'completed'
                    ? total
                    : 0
        const createdAt = new Date(
            Date.now() - int(0, 180) * 86400e3 - int(0, 86400) * 1e3,
        ).toISOString()
        const d = createdAt.slice(2, 10).replace(/-/g, '')
        const code = `GH${d}${String(1000 + ((i * 37) % 9000)).padStart(4, '0')}`
        const o = await payload.create({
            collection: 'orders',
            overrideAccess: true,
            context: { skipEffects: true },
            data: {
                code,
                accessToken: crypto.randomBytes(16).toString('hex'),
                status,
                paymentMethod: pay as never,
                shippingMethod: ship as never,
                customer: cu.id,
                customerName: cu.name,
                customerPhone: cu.phone,
                customerEmail: chance(0.6) ? `khach${cu.id}@example.com` : undefined,
                province: ship === 'tinh' ? pick(PROVINCES.slice(3)) : 'TP. Đà Nẵng',
                ward: pick(WARDS),
                address: `${int(1, 300)} đường số ${int(1, 40)}`,
                vat: {
                    enabled: Boolean(cu.company),
                    company: cu.company,
                    taxCode: cu.company ? '4000000000' : undefined,
                },
                items: lines,
                subtotal,
                discount,
                couponCode: discount ? 'GREEN5' : undefined,
                shippingFee,
                total,
                amountDue,
                paidAmount,
                // Sample orders do not deduct real stock (sample stock is generated independently)
                stockCommitted: [
                    'completed',
                    'shipping',
                    'processing',
                    'paid',
                    'deposit_paid',
                    'pending_confirm',
                ].includes(status),
                statusHistory: [{ from: '', to: status, by: 'seed', at: createdAt }],
                createdAt,
            },
        })
        stats.orders++
        if (paidAmount > 0) {
            const provider = pay === 'deposit' ? 'bank' : pay
            const parts =
                pay === 'deposit' && paidAmount > amountDue
                    ? [amountDue, paidAmount - amountDue]
                    : [paidAmount]
            for (const [k, amount] of parts.entries()) {
                const tx = `SEED-${o.code}-${k}`
                await payload.create({
                    collection: 'payments',
                    overrideAccess: true,
                    data: {
                        order: o.id,
                        orderCode: o.code,
                        provider,
                        amount,
                        status: 'success',
                        transactionId: tx,
                        dedupeKey: `${provider}:${tx}`,
                        createdAt,
                    },
                })
                stats.payments++
            }
        }
        if (status === 'failed') {
            const tx = `SEED-${o.code}-F`
            await payload.create({
                collection: 'payments',
                overrideAccess: true,
                data: {
                    order: o.id,
                    orderCode: o.code,
                    provider: pay,
                    amount: amountDue,
                    status: 'failed',
                    transactionId: tx,
                    dedupeKey: `${pay}:${tx}`,
                    createdAt,
                },
            })
            stats.payments++
        }
    }
    log(`${stats.orders} đơn hàng, ${stats.payments} giao dịch`)

    // ---- Customer requests (leads)
    const requestIds: number[] = []
    for (let i = 0; i < N.requests; i++) {
        const type = weighted({ quote: 40, sample: 30, visit: 15, contact: 10, newsletter: 5 })
        const cu = chance(0.5) ? pick(customers) : null
        const prods = Array.from({ length: int(1, 4) }, () => pick(products))
        const createdAt = new Date(Date.now() - int(0, 120) * 86400e3).toISOString()
        const req = await payload.create({
            collection: 'requests',
            overrideAccess: true,
            context: { skipNotify: true },
            data: {
                type: type as never,
                status: weighted({
                    new: 25,
                    contacted: 30,
                    quoted: 20,
                    won: 15,
                    lost: 10,
                }) as never,
                name: type === 'newsletter' ? `khach.moi${i}@example.com` : cu?.name || fullName(),
                phone: type === 'newsletter' ? undefined : cu?.phone || phone(5000 + i),
                email: `lead${i}@example.com`,
                customer: cu?.id,
                customerType: cu
                    ? (
                          {
                              retail: 'Chủ nhà',
                              contractor: 'Nhà thầu',
                              architect: 'Kiến trúc sư / Thiết kế',
                              dealer: 'Chủ đầu tư dự án',
                          } as Record<string, string>
                      )[cu.type]
                    : 'Chủ nhà',
                projectType: pick([
                    'Nhà phố / Biệt thự',
                    'Căn hộ',
                    'Khách sạn / Resort',
                    'Văn phòng / Thương mại',
                ]),
                products: prods.map((p) => p.name).join('; '),
                productRefs: prods.map((p) => p.id),
                area: type === 'quote' ? int(20, 2000) : undefined,
                timeline: pick(['Trong 1 tháng', '1 – 3 tháng', 'Trên 3 tháng']),
                note: '(Dữ liệu mẫu)',
                source: '/san-pham',
                createdAt,
            },
        })
        if (type === 'quote') requestIds.push(req.id)
    }
    log(`${N.requests} yêu cầu`)

    // ---- B2B quotes
    const b2b = customers.filter((c) => c.type !== 'retail')
    for (let i = 0; i < N.quotes; i++) {
        const cu = pick(b2b.length ? b2b : customers)
        await payload.create({
            collection: 'quotes',
            overrideAccess: true,
            data: {
                customerName: cu.company || cu.name,
                customerPhone: cu.phone,
                customer: cu.id,
                request: requestIds.length ? pick(requestIds) : undefined,
                projectName: `${pick(['Biệt thự', 'Nhà phố', 'Khách sạn', 'Văn phòng', 'Căn hộ mẫu'])} ${pick(WARDS)}`,
                status: weighted({
                    draft: 15,
                    sent: 35,
                    accepted: 10,
                    expired: 20,
                    converted: 20,
                }) as never,
                discountPercent: pick([0, 3, 5, 8, 10]),
                shippingFee: pick([0, 300_000, 500_000]),
                depositPercent: 30,
                items: Array.from({ length: int(2, 6) }, () => {
                    const p = pick(products)
                    return { product: p.id, qty: p.unit === 'm²' ? int(30, 800) : int(2, 40) }
                }),
            },
        })
    }
    log(`${N.quotes} báo giá`)

    // ---- Projects
    for (let i = 0; i < N.projects; i++) {
        const type = pick(['Nhà ở', 'F&B', 'Khách sạn', 'Văn phòng', 'Thương mại'])
        const name = `${pick(['Biệt thự', 'Nhà phố', 'Quán cà phê', 'Khách sạn', 'Văn phòng', 'Căn hộ'])} ${pick(['ven sông', 'Mỹ Khê', 'Hội An', 'Sơn Trà', 'trung tâm', 'phố cổ'])} ${String.fromCharCode(65 + i)}`
        const used = Array.from({ length: int(2, 6) }, () => pick(products))
        await payload.create({
            collection: 'projects',
            overrideAccess: true,
            data: {
                name,
                slug: `${slugify(name)}-${i + 1}`,
                type,
                year: int(2021, 2026),
                area: `${int(60, 4000)} m²`,
                location: pick(PROVINCES.slice(0, 5)),
                materials: [...new Set(used.map((p) => p.name))].slice(0, 3).join(', '),
                products: [...new Set(used.map((p) => p.id))],
                texture: texFor(
                    pick(['marble', 'wood', 'travertine', 'terrazzo', 'concrete']),
                    900 + i,
                ),
                description: `${name} – công trình ${type.toLowerCase()} (dữ liệu mẫu).`,
            },
        })
    }
    log(`${N.projects} dự án`)
}

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_FAKE_DATA !== '1') {
    console.error(
        '[seed:large] Không chạy dữ liệu giả trên production (đặt ALLOW_FAKE_DATA=1 nếu là bản demo).',
    )
    process.exit(1)
}
try {
    const payload = await getPayload({ config })
    const t = Date.now()
    await run(payload)
    payload.logger.info(`[seed:large] xong trong ${Math.round((Date.now() - t) / 1000)}s`)
    process.exit(0)
} catch (e) {
    console.error(e)
    process.exit(1)
}
