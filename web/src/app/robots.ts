import type { MetadataRoute } from 'next'

// Read env at runtime (not baked in at build time) so SITE_NOINDEX takes effect immediately
export const dynamic = 'force-dynamic'
export default function robots(): MetadataRoute.Robots {
    const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
    // SITE_NOINDEX=1 (demo) => block search engines
    if (process.env.SITE_NOINDEX === '1') return { rules: [{ userAgent: '*', disallow: '/' }] }
    return {
        rules: [
            {
                userAgent: '*',
                allow: '/',
                disallow: ['/admin', '/api', '/gio-hang', '/thanh-toan', '/dat-hang'],
            },
        ],
        sitemap: `${base}/sitemap.xml`,
    }
}
