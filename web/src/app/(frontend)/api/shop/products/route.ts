import { getProductsByIds } from '@/lib/data'
import { json } from '../_util'

/** Sản phẩm theo danh sách id (trang Yêu thích) – chỉ trả SP đang hiển thị */
export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get('ids') || '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 100)
  return json({ docs: await getProductsByIds(ids) })
}
