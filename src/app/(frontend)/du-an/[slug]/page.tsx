import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Crumbs } from '@/components/ui/Crumbs'
import { ProductCard } from '@/features/catalog/ProductCard'
import { ProjectCard } from '@/features/projects/ProjectCard'
import { QuoteButton } from '@/features/leads/QuoteModal'
import { Icon } from '@/components/ui/Sprite'
import { getProductsByIds } from '@/features/catalog/queries'
import { getProject, getProjects } from '@/features/projects/queries'
import { bgImage } from '@/lib/texture'

export const revalidate = 60
type P = Promise<{ slug: string }>

export async function generateStaticParams() {
    return (await getProjects()).map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
    const p = await getProject((await params).slug)
    if (!p) return {}
    return {
        title: p.name,
        description:
            p.description ||
            `${p.name}${p.type ? ` – ${p.type}` : ''}${p.location ? ` tại ${p.location}` : ''}. Vật liệu: ${p.materials}.`,
    }
}

export default async function ProjectPage({ params }: { params: P }) {
    const p = await getProject((await params).slug)
    if (!p) notFound()
    const [products, others] = await Promise.all([getProductsByIds(p.productIds), getProjects(4)])
    const more = others.filter((x) => x.id !== p.id).slice(0, 3)
    const facts = [
        ['Loại công trình', p.type],
        ['Năm hoàn thành', p.year ? String(p.year) : ''],
        ['Diện tích', p.area],
        ['Địa điểm', p.location],
    ].filter(([, v]) => v)
    return (
        <>
            <section className="page-banner page-banner--tall">
                <div className="bg" style={{ backgroundImage: bgImage(p.img, p.tex) }} />
                <div className="container">
                    <Crumbs items={[['Dự án', '/du-an'], [p.name]]} />
                    <h1 className="display h1" style={{ margin: '18px 0 12px' }}>
                        {p.name}
                    </h1>
                    {p.materials && <p className="lead">{p.materials}</p>}
                </div>
            </section>
            <section className="section" style={{ paddingTop: 48 }}>
                <div className="container project-detail">
                    <div>
                        <p className="eyebrow">Về dự án</p>
                        <p className="lead" style={{ marginTop: 14 }}>
                            {p.description ||
                                `Công trình ${p.type ? p.type.toLowerCase() : ''} sử dụng ${p.materials ? p.materials.toLowerCase() : 'vật liệu'} do GreenHabitat cung cấp và hỗ trợ kỹ thuật thi công.`}
                        </p>
                        {p.gallery.length > 0 && (
                            <div className="project-gallery">
                                {p.gallery.map((u, i) => (
                                    <div
                                        key={u}
                                        className="project-gallery__img"
                                        style={{ backgroundImage: `url('${u}')` }}
                                        role="img"
                                        aria-label={`${p.name} – ảnh ${i + 1}`}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                    <aside className="project-facts">
                        <dl>
                            {facts.map(([k, v]) => (
                                <div key={k}>
                                    <dt>{k}</dt>
                                    <dd>{v}</dd>
                                </div>
                            ))}
                        </dl>
                        <QuoteButton
                            ctx={{
                                mode: 'quote',
                                product: p.materials,
                                productIds: p.productIds,
                                note: `Tham khảo dự án: ${p.name}`,
                            }}
                            className="btn btn--primary btn--block"
                        >
                            Báo giá vật liệu như dự án này <Icon name="arrow" />
                        </QuoteButton>
                        <Link href="/du-an" className="link" style={{ marginTop: 16 }}>
                            ← Tất cả dự án
                        </Link>
                    </aside>
                </div>
            </section>
            {products.length > 0 && (
                <section className="section section--white">
                    <div className="container">
                        <div className="section__head">
                            <div>
                                <p className="eyebrow">Vật liệu trong dự án</p>
                                <h2 className="display h2">Sản phẩm đã sử dụng</h2>
                            </div>
                        </div>
                        <div className="p-grid">
                            {products.map((x) => (
                                <ProductCard key={x.id} p={x} />
                            ))}
                        </div>
                    </div>
                </section>
            )}
            {more.length > 0 && (
                <section className="section section--sand">
                    <div className="container">
                        <div className="section__head">
                            <div>
                                <p className="eyebrow">Xem thêm</p>
                                <h2 className="display h2">Dự án khác</h2>
                            </div>
                        </div>
                        <div className="proj-grid">
                            {more.map((x) => (
                                <ProjectCard key={x.id} p={x} />
                            ))}
                        </div>
                    </div>
                </section>
            )}
        </>
    )
}
