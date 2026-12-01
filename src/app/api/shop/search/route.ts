import { searchProducts } from '@/features/catalog/queries'
import { json } from '@/lib/http'

/** Accent-insensitive product search: "gach", "gạch", "terrazzo 60", SKU… */
export async function GET(req: Request) {
    const q = (new URL(req.url).searchParams.get('q') || '').slice(0, 80)
    const hits = await searchProducts(q, 12)
    return json({
        docs: hits.map((p) => ({
            slug: p.slug,
            name: p.name,
            price: p.price,
            unit: p.unit,
            img: p.img,
            tex: p.tex,
            cat: p.cat.name,
        })),
    })
}
