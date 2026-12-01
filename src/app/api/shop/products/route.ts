import { getProductsByIds } from '@/features/catalog/queries'
import { json } from '@/lib/http'

/** Products by id list (Favorites page) – returns only published products */
export async function GET(req: Request) {
    const ids = (new URL(req.url).searchParams.get('ids') || '')
        .split(',')
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0)
        .slice(0, 100)
    return json({ docs: await getProductsByIds(ids) })
}
