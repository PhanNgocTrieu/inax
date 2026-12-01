import { textureSvgFromKey } from '@/lib/texture'

/** Material surface image (SVG) from a spec encoded in the URL – cached forever since content depends only on the URL */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
    const { key } = await params
    const svg = textureSvgFromKey(key.replace(/\.svg$/, ''))
    if (!svg) return new Response('Not found', { status: 404 })
    return new Response(svg, {
        headers: {
            'Content-Type': 'image/svg+xml; charset=utf-8',
            'Cache-Control': 'public, max-age=31536000, immutable',
            // Block scripts if someone opens the SVG file directly
            'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
            'X-Content-Type-Options': 'nosniff',
        },
    })
}
