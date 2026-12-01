import type { Payload } from 'payload'

/** Find or create a customer by phone number (fills in missing info, never overwrites) */
export async function upsertCustomer(
    payload: Payload,
    c: {
        name?: string | null
        phone?: string | null
        email?: string | null
        type?: string
        company?: string | null
        taxCode?: string | null
    },
) {
    const phone = (c.phone || '').replace(/\s/g, '')
    if (!/^0\d{9}$/.test(phone)) return null
    const { docs } = await payload.find({
        collection: 'customers',
        where: { phone: { equals: phone } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
    })
    const typeMap: Record<string, string> = {
        'Nhà thầu': 'contractor',
        'Kiến trúc sư / Thiết kế': 'architect',
        'Chủ đầu tư dự án': 'contractor',
    }
    const type = (c.type && typeMap[c.type]) || undefined
    if (docs[0]) {
        const ex = docs[0]
        const patch: Record<string, unknown> = {}
        if (!ex.email && c.email) patch.email = c.email
        if (!ex.company && c.company) patch.company = c.company
        if (!ex.taxCode && c.taxCode) patch.taxCode = c.taxCode
        if (type && ex.type === 'retail') patch.type = type
        return Object.keys(patch).length
            ? payload.update({
                  collection: 'customers',
                  id: ex.id,
                  data: patch,
                  overrideAccess: true,
              })
            : ex
    }
    return payload.create({
        collection: 'customers',
        overrideAccess: true,
        data: {
            name: c.name || phone,
            phone,
            email: c.email || undefined,
            company: c.company || undefined,
            taxCode: c.taxCode || undefined,
            type: (type || 'retail') as never,
        },
    })
}
