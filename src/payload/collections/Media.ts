import type { CollectionConfig } from 'payload'
import { anyone, hasRole } from '@/payload/access'

export const Media: CollectionConfig = {
    slug: 'media',
    labels: { singular: 'Ảnh / Tài liệu', plural: 'Thư viện' },
    admin: { group: 'Nội dung' },
    access: {
        read: anyone,
        create: hasRole('editor', 'sales'),
        update: hasRole('editor'),
        delete: hasRole('editor'),
    },
    fields: [{ name: 'alt', label: 'Mô tả ảnh (SEO)', type: 'text' }],
    upload: {
        // Production: point MEDIA_DIR at durable storage (volume), e.g. /data/media
        staticDir: process.env.MEDIA_DIR || 'data/media',
        mimeTypes: [
            'image/*',
            'application/pdf',
            'application/zip',
            'model/gltf-binary',
            'model/vnd.usdz+zip',
            'model/usd',
            'application/octet-stream',
        ],
        imageSizes: [
            { name: 'thumb', width: 400 },
            { name: 'card', width: 900 },
            { name: 'large', width: 1800 },
        ],
    },
}
