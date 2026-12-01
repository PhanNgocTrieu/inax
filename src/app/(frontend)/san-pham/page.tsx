import type { Metadata } from 'next'
import Link from 'next/link'
import { Catalog } from '@/features/catalog/Catalog'
import { Crumbs } from '@/components/ui/Crumbs'
import { ROOMS } from '@/config/constants'
import { getCatalogPage, getCategories, parseCatalogQuery } from '@/features/catalog/queries'
import { bgImage, texture } from '@/lib/texture'

type SP = Promise<Record<string, string | string[] | undefined>>

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
    const sp = await searchParams
    const cat = typeof sp.cat === 'string' ? sp.cat : undefined
    const c = cat ? (await getCategories()).find((x) => x.slug === cat) : null
    // Filter/search/pagination pages: canonical points to the category page, filter variants are not indexed
    const filtered = Object.keys(sp).some((k) => k !== 'cat')
    return {
        title: c ? c.name : 'Sản phẩm',
        description:
            c?.short ||
            'Gạch ốp lát, đá, sàn gỗ, thiết bị vệ sinh và vật liệu hoàn thiện chính hãng.',
        alternates: { canonical: c ? `/san-pham?cat=${c.slug}` : '/san-pham' },
        robots: filtered ? { index: false, follow: true } : undefined,
    }
}

export default async function ProductsPage({ searchParams }: { searchParams: SP }) {
    const sp = await searchParams
    const query = parseCatalogQuery(sp)
    const { cat, room, q } = query
    const [cats, data] = await Promise.all([getCategories(), getCatalogPage(query)])
    const c = cat ? cats.find((x) => x.slug === cat) : undefined
    const r = room ? ROOMS.find((x) => x.id === room) : undefined
    const title = q ? `Kết quả cho “${q}”` : c ? c.name : r ? r.name : 'Tất cả sản phẩm'
    const sub = c ? c.short : r ? r.desc : 'Vật liệu chính hãng cho nhà ở và công trình.'
    const bannerBg = c ? bgImage(c.img, c.tex) : texture(r ? r.tex : cats[1]?.tex)
    return (
        <>
            <section className="page-banner">
                <div className="bg" style={{ backgroundImage: bannerBg }} />
                <div className="container">
                    <Crumbs
                        items={c || r || q ? [['Sản phẩm', '/san-pham'], [title]] : [['Sản phẩm']]}
                    />
                    <h1 className="display h1" style={{ margin: '18px 0 12px' }}>
                        {title}
                    </h1>
                    <p className="lead">{sub}</p>
                </div>
            </section>
            <div className="container">
                <div className="cat-chips" style={{ paddingTop: 24 }}>
                    <Link
                        href="/san-pham"
                        className={`chip-btn chip-btn--plain ${!c && !r ? 'is-active' : ''}`}
                    >
                        Tất cả
                    </Link>
                    {cats.map((x) => (
                        <Link
                            key={x.id}
                            href={`/san-pham?cat=${x.slug}`}
                            className={`chip-btn ${c?.id === x.id ? 'is-active' : ''}`}
                        >
                            <span
                                className="t"
                                style={{ backgroundImage: bgImage(x.img, x.tex) }}
                            />
                            {x.name}
                        </Link>
                    ))}
                </div>
                <Catalog {...data} query={query} />
            </div>
        </>
    )
}
