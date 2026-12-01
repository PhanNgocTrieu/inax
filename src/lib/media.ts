import type { Media } from '@/payload-types'

export const mediaUrl = (m: unknown, size: 'card' | 'large' | 'thumb' = 'card'): string | null => {
    if (!m || typeof m !== 'object') return null
    const md = m as Media
    return md.sizes?.[size]?.url || md.url || null
}
