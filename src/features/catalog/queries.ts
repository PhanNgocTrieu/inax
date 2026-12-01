/** Catalog data access (server only): categories, products, filtering, search */
import { cache } from 'react'
import type { Where } from 'payload'
import type { Category, Product } from '@/payload-types'
import type { TexSpec } from '@/lib/texture'
import { slugify } from '@/payload/fields'
import { payloadClient } from '@/lib/payload'
import { mediaUrl } from '@/lib/media'
import { PRICE_RANGES } from '@/config/constants'

export type CatView = {
    id: number
    slug: string
    name: string
    short: string
    img: string | null
    tex: TexSpec | null
}

export type ProductView = {
    id: number
    slug: string
    name: string
    sku: string
    cat: { slug: string; name: string }
    price: number
    oldPrice: number | null
    unit: string
    boxM2: number | null
    stock: number
    sizes: string[]
    finishes: string[]
    rooms: string[]
    color: string
    origin: string
    brand: string
    badges: string[]
    img: string | null
    images: string[]
    tex: TexSpec | null
    featured: boolean
    description: string
    specs: { label: string; value: string }[]
    documents: { title: string; url: string | null }[]
    model3d: string | null
    arModel: string | null
    layout: string | null
}

export const toCat = (c: Category): CatView => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    short: c.short || '',
    img: mediaUrl(c.image),
    tex: (c.texture as TexSpec) || null,
})

export const toProduct = (p: Product): ProductView => {
    const cat = typeof p.category === 'object' ? p.category : null
    const imgs = (p.images || []).map((m) => mediaUrl(m, 'large')).filter(Boolean) as string[]
    return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        sku: p.sku || '',
        cat: { slug: cat?.slug || '', name: cat?.name || '' },
        price: p.price,
        oldPrice: p.oldPrice || null,
        unit: p.unit,
        boxM2: p.boxM2 || null,
        stock: p.stock || 0,
        sizes: p.sizes || [],
        finishes: p.finishes || [],
        rooms: p.rooms || [],
        color: p.color || '',
        origin: p.origin || '',
        brand: p.brand || '',
        badges: p.badges || [],
        img: mediaUrl(p.images?.[0]),
        images: imgs,
        tex: (p.texture as TexSpec) || null,
        featured: Boolean(p.featured),
        description: p.description || '',
        specs: (p.specs || []).map((s) => ({ label: s.label, value: s.value })),
        documents: (p.documents || []).map((d) => ({ title: d.title, url: mediaUrl(d.file) })),
        model3d: mediaUrl(p.model3d),
        arModel: mediaUrl(p.arModel),
        layout: p.layout || null,
    }
}

export const getCategories = cache(async () => {
    const { docs } = await (
        await payloadClient()
    ).find({ collection: 'categories', sort: 'order', limit: 100, depth: 1 })
    return docs.map(toCat)
})

export async function getProducts(where: Where = {}, limit = 200, sort = '-featured') {
    const { docs } = await (
        await payloadClient()
    ).find({
        collection: 'products',
        where: { and: [{ published: { equals: true } }, where] },
        limit,
        depth: 1,
        sort,
        populate: { categories: { name: true, slug: true } },
    })
    return docs.map(toProduct)
}

/* ---------- Product list: server-side filtering + sorting + pagination ---------- */
export type CatalogQuery = {
    cat?: string
    room?: string
    q?: string
    colors: string[]
    prices: string[]
    finishes: string[]
    origins: string[]
    sort: string
    page: number
}

export const CATALOG_PAGE_SIZE = 12

const SORTS: Record<string, string> = {
    featured: '-featured',
    'price-asc': 'price',
    'price-desc': '-price',
    name: 'name',
    new: '-createdAt',
}

export function parseCatalogQuery(sp: Record<string, string | string[] | undefined>): CatalogQuery {
    const all = (k: string) => {
        const v = sp[k]
        return (Array.isArray(v) ? v : v ? [v] : []).map(String).slice(0, 20)
    }
    const one = (k: string) => all(k)[0]
    return {
        cat: one('cat'),
        room: one('room'),
        q: one('q')?.slice(0, 80),
        colors: all('mau'),
        prices: all('gia'),
        finishes: all('be-mat'),
        origins: all('xuat-xu'),
        sort: SORTS[one('sap-xep') || ''] ? one('sap-xep')! : 'featured',
        page: Math.max(1, Math.min(500, Number(one('trang')) || 1)),
    }
}

/** Base filter conditions (category, search) – excludes secondary filters, used to compute filter options */
async function baseWhere(q: CatalogQuery): Promise<Where[]> {
    const conds: Where[] = [{ published: { equals: true } }]
    if (q.cat) {
        const c = (await getCategories()).find((x) => x.slug === q.cat)
        if (c) conds.push({ category: { equals: c.id } })
    }
    const sw = q.q ? searchWhere(q.q) : null
    if (sw) conds.push(sw)
    return conds
}

export async function getCatalogPage(q: CatalogQuery) {
    const payload = await payloadClient()
    const base = await baseWhere(q)
    const conds: Where[] = [...base]
    if (q.room) conds.push({ rooms: { in: [q.room] } })
    if (q.colors.length) conds.push({ color: { in: q.colors } })
    if (q.finishes.length) conds.push({ finishes: { in: q.finishes } })
    if (q.origins.length) conds.push({ origin: { in: q.origins } })
    const ranges = PRICE_RANGES.filter((r) => q.prices.includes(r.id))
    if (ranges.length)
        conds.push({
            or: ranges.map((r) => ({
                and: [
                    { price: { greater_than_equal: r.min } },
                    ...(Number.isFinite(r.max) ? [{ price: { less_than: r.max } }] : []),
                ],
            })),
        })

    const [res, facetDocs] = await Promise.all([
        payload.find({
            collection: 'products',
            where: { and: conds },
            limit: CATALOG_PAGE_SIZE,
            page: q.page,
            depth: 1,
            sort: [SORTS[q.sort], 'id'],
            populate: { categories: { name: true, slug: true } },
        }),
        // Options for the finish / origin filters: fetch only 2 fields, scoped to the current category + keyword
        payload.find({
            collection: 'products',
            where: { and: base },
            limit: 2000,
            depth: 0,
            pagination: false,
            select: { finishes: true, origin: true },
        }),
    ])
    const facets = {
        finishes: [...new Set(facetDocs.docs.flatMap((d) => d.finishes || []))].sort((a, b) =>
            a.localeCompare(b, 'vi'),
        ),
        origins: [...new Set(facetDocs.docs.map((d) => d.origin).filter(Boolean) as string[])].sort(
            (a, b) => a.localeCompare(b, 'vi'),
        ),
    }
    return {
        products: res.docs.map(toProduct),
        total: res.totalDocs,
        pages: Math.max(1, res.totalPages),
        page: res.page || 1,
        facets,
    }
}

/** Home page: product counts per category + 4 products per tab (does not load whole categories) */
export const getHomeData = cache(async () => {
    const payload = await payloadClient()
    const cats = await getCategories()
    const pub = { published: { equals: true } }
    const [counts, best, fresh, sale] = await Promise.all([
        Promise.all(
            cats.map((c) =>
                payload
                    .count({
                        collection: 'products',
                        where: { and: [pub, { category: { equals: c.id } }] },
                    })
                    .then((r) => [c.slug, r.totalDocs] as const),
            ),
        ),
        getProducts({ badges: { in: ['Bán chạy'] } }, 4),
        getProducts({ badges: { in: ['Mới'] } }, 4, '-createdAt'),
        getProducts({ or: [{ badges: { in: ['Ưu đãi'] } }, { oldPrice: { greater_than: 0 } }] }, 4),
    ])
    return {
        counts: Object.fromEntries(counts),
        tabs: { 'Bán chạy': best, Mới: fresh, 'Ưu đãi': sale },
    }
})

export const getProduct = cache(async (slug: string) => {
    const { docs } = await (
        await payloadClient()
    ).find({
        collection: 'products',
        where: { slug: { equals: slug }, published: { equals: true } },
        limit: 1,
        depth: 1,
    })
    return docs[0] ? toProduct(docs[0]) : null
})

/** Accent-insensitive search condition: every word must appear in searchText */
export function searchWhere(q: string): Where | null {
    const words = slugify(q).split('-').filter(Boolean).slice(0, 6)
    return words.length ? { and: words.map((w) => ({ searchText: { like: w } })) } : null
}

export async function searchProducts(q: string, limit = 12) {
    const w = searchWhere(q)
    return w ? getProducts(w, limit) : []
}

export async function getProductsByIds(ids: number[]) {
    return ids.length ? getProducts({ id: { in: ids.slice(0, 100) } }, 100) : []
}
