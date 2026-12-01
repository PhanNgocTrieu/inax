import crypto from 'crypto'
import type { CollectionConfig } from 'payload'
import { adminOnly, hasRole } from '@/payload/access'
import { normalizeQty } from '@/features/checkout/pricing'

export const QUOTE_STATUS = [
    { label: 'Nháp', value: 'draft' },
    { label: 'Đã gửi khách', value: 'sent' },
    { label: 'Khách đã chấp nhận', value: 'accepted' },
    { label: 'Hết hạn', value: 'expired' },
    { label: 'Đã tạo đơn', value: 'converted' },
]

const idOf = (v: unknown) =>
    v && typeof v === 'object' ? (v as { id: number }).id : (v as number | undefined)

/**
 * B2B quotes: sales prepare a quote (custom prices, discounts) and send the link /bao-gia/<code>?t=<token>;
 * the customer clicks "Accept & order" ⇒ the system creates an order at exactly the quoted prices.
 */
export const Quotes: CollectionConfig = {
    slug: 'quotes',
    labels: { singular: 'Báo giá', plural: 'Báo giá' },
    admin: {
        useAsTitle: 'code',
        group: 'Bán hàng',
        defaultColumns: ['code', 'customerName', 'total', 'status', 'validUntil', 'createdAt'],
        listSearchableFields: ['code', 'customerName', 'customerPhone'],
        description:
            'Lưu báo giá ở trạng thái "Đã gửi khách" rồi gửi đường link trong mục "Link gửi khách" qua Zalo/email.',
    },
    access: {
        read: hasRole('sales'),
        create: hasRole('sales'),
        update: hasRole('sales'),
        delete: adminOnly,
    },
    defaultSort: '-createdAt',
    fields: [
        {
            name: 'code',
            label: 'Mã báo giá',
            type: 'text',
            unique: true,
            index: true,
            admin: { readOnly: true, position: 'sidebar' },
        },
        {
            name: 'status',
            label: 'Trạng thái',
            type: 'select',
            required: true,
            defaultValue: 'draft',
            options: QUOTE_STATUS,
            admin: { position: 'sidebar' },
        },
        { name: 'validUntil', label: 'Hiệu lực đến', type: 'date', admin: { position: 'sidebar' } },
        {
            name: 'link',
            label: 'Link gửi khách',
            type: 'text',
            virtual: true,
            admin: { position: 'sidebar', readOnly: true },
            hooks: {
                afterRead: [
                    ({ siblingData }) =>
                        siblingData?.code && siblingData?.accessToken
                            ? `${(process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '')}/bao-gia/${siblingData.code}?t=${siblingData.accessToken}`
                            : '',
                ],
            },
        },
        {
            name: 'request',
            label: 'Từ yêu cầu',
            type: 'relationship',
            relationTo: 'requests',
            admin: { position: 'sidebar' },
        },
        {
            name: 'customer',
            label: 'Khách hàng',
            type: 'relationship',
            relationTo: 'customers',
            admin: { position: 'sidebar' },
        },
        {
            name: 'order',
            label: 'Đơn hàng đã tạo',
            type: 'relationship',
            relationTo: 'orders',
            admin: { position: 'sidebar', readOnly: true },
        },
        {
            type: 'row',
            fields: [
                { name: 'customerName', label: 'Khách hàng', type: 'text', required: true },
                { name: 'customerPhone', label: 'Điện thoại', type: 'text', required: true },
                { name: 'customerEmail', label: 'Email', type: 'email' },
            ],
        },
        { name: 'projectName', label: 'Công trình', type: 'text' },
        {
            name: 'items',
            label: 'Hạng mục',
            type: 'array',
            required: true,
            minRows: 1,
            fields: [
                {
                    type: 'row',
                    fields: [
                        {
                            name: 'product',
                            label: 'Sản phẩm',
                            type: 'relationship',
                            relationTo: 'products',
                            required: true,
                        },
                        { name: 'size', label: 'Kích thước', type: 'text' },
                        { name: 'finish', label: 'Bề mặt', type: 'text' },
                    ],
                },
                {
                    type: 'row',
                    fields: [
                        {
                            name: 'qty',
                            label: 'Số lượng',
                            type: 'number',
                            required: true,
                            min: 0.01,
                        },
                        {
                            name: 'customPrice',
                            label: 'Giá riêng (₫)',
                            type: 'number',
                            admin: { description: 'Để trống = giá niêm yết trừ chiết khấu chung' },
                        },
                        {
                            name: 'unitPrice',
                            label: 'Đơn giá báo',
                            type: 'number',
                            admin: { readOnly: true },
                        },
                        {
                            name: 'lineTotal',
                            label: 'Thành tiền',
                            type: 'number',
                            admin: { readOnly: true },
                        },
                    ],
                },
                {
                    type: 'row',
                    fields: [
                        { name: 'name', type: 'text', admin: { readOnly: true } },
                        { name: 'unit', type: 'text', admin: { readOnly: true } },
                    ],
                },
            ],
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'discountPercent',
                    label: 'Chiết khấu chung (%)',
                    type: 'number',
                    defaultValue: 0,
                    min: 0,
                    max: 50,
                },
                {
                    name: 'shippingFee',
                    label: 'Phí vận chuyển (₫)',
                    type: 'number',
                    defaultValue: 0,
                },
                {
                    name: 'depositPercent',
                    label: 'Đặt cọc (%)',
                    type: 'number',
                    defaultValue: 30,
                    min: 0,
                    max: 100,
                },
            ],
        },
        {
            type: 'row',
            fields: [
                { name: 'subtotal', label: 'Tạm tính', type: 'number', admin: { readOnly: true } },
                { name: 'total', label: 'Tổng cộng', type: 'number', admin: { readOnly: true } },
            ],
        },
        {
            name: 'terms',
            label: 'Điều khoản / ghi chú gửi khách',
            type: 'textarea',
            defaultValue:
                'Giá đã gồm VAT. Giao hàng theo tiến độ công trình. Báo giá có hiệu lực đến ngày ghi trên.',
        },
        { name: 'internalNote', label: 'Ghi chú nội bộ', type: 'textarea' },
        { name: 'accessToken', type: 'text', admin: { hidden: true } },
    ],
    hooks: {
        beforeChange: [
            async ({ data, req, operation }) => {
                if (operation === 'create') {
                    data.accessToken ||= crypto.randomBytes(12).toString('hex')
                    if (!data.code) {
                        const d = new Date(Date.now() + 7 * 3600e3)
                            .toISOString()
                            .slice(2, 10)
                            .replace(/-/g, '')
                        for (let i = 0; i < 20 && !data.code; i++) {
                            const code = `BG${d}${crypto.randomInt(1000, 10000)}`
                            const { totalDocs } = await req.payload.count({
                                collection: 'quotes',
                                where: { code: { equals: code } },
                                overrideAccess: true,
                                req,
                            })
                            if (!totalDocs) data.code = code
                        }
                        if (!data.code) throw new Error('Không tạo được mã báo giá')
                    }
                    data.validUntil ||= new Date(Date.now() + 14 * 86400e3).toISOString()
                }
                const disc = Number(data.discountPercent) || 0
                let subtotal = 0
                for (const it of data.items || []) {
                    const id = idOf(it.product)
                    if (!id) continue
                    const p = await req.payload.findByID({
                        collection: 'products',
                        id,
                        depth: 0,
                        overrideAccess: true,
                        req,
                    })
                    it.name = p.name
                    it.unit = p.unit
                    it.qty = normalizeQty(it.qty, p)
                    it.unitPrice =
                        Number(it.customPrice) > 0
                            ? Math.round(it.customPrice)
                            : Math.round(p.price * (1 - disc / 100))
                    it.lineTotal = Math.round(it.unitPrice * it.qty)
                    subtotal += it.lineTotal
                }
                data.subtotal = subtotal
                data.total = subtotal + (Number(data.shippingFee) || 0)
                return data
            },
        ],
    },
}
