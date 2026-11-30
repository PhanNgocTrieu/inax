import { textureSvgFromKey } from '@/lib/texture'

/** Ảnh bề mặt vật liệu (SVG) theo spec mã hóa trong URL – cache vĩnh viễn vì nội dung chỉ phụ thuộc URL */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  const svg = textureSvgFromKey(key.replace(/\.svg$/, ''))
  if (!svg) return new Response('Not found', { status: 404 })
  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=31536000, immutable',
      // Không cho chạy script nếu ai đó mở trực tiếp file SVG
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
