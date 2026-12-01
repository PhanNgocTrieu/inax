/** Project (case study) data access (server only) */
import { cache } from 'react'
import type { Project } from '@/payload-types'
import type { TexSpec } from '@/lib/texture'
import { payloadClient } from '@/lib/payload'
import { mediaUrl } from '@/lib/media'

export type ProjectView = {
    id: number
    slug: string
    name: string
    type: string
    year: number | null
    area: string
    materials: string
    img: string | null
    tex: TexSpec | null
    location: string
    description: string
    gallery: string[]
    productIds: number[]
}

export const toProject = (p: Project): ProjectView => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    type: p.type || '',
    year: p.year || null,
    area: p.area || '',
    materials: p.materials || '',
    img: mediaUrl(p.cover),
    tex: (p.texture as TexSpec) || null,
    location: p.location || '',
    description: p.description || '',
    gallery: (p.gallery || []).map((m) => mediaUrl(m, 'large')).filter(Boolean) as string[],
    productIds: (p.products || []).map((x) => (typeof x === 'object' ? x.id : x)),
})

export const getProject = cache(async (slug: string) => {
    const { docs } = await (
        await payloadClient()
    ).find({
        collection: 'projects',
        where: { slug: { equals: slug } },
        limit: 1,
        depth: 1,
        populate: { products: { slug: true } },
    })
    return docs[0] ? toProject(docs[0]) : null
})

export const getProjects = cache(async (limit = 50) => {
    const { docs } = await (
        await payloadClient()
    ).find({ collection: 'projects', limit, depth: 1, populate: { products: { slug: true } } })
    return docs.map(toProject)
})
