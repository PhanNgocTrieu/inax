import type { CollectionConfig } from 'payload'
import { hasRole } from '@/payload/access'

/** Stock ledger: every stock change leaves a trace (sale, cancellation, receipt, adjustment) */
export const InventoryMovements: CollectionConfig = {
    slug: 'inventory-movements',
    labels: { singular: 'Bút toán kho', plural: 'Lịch sử kho' },
    admin: {
        group: 'Sản phẩm',
        defaultColumns: ['product', 'qty', 'reason', 'orderCode', 'createdAt'],
    },
    access: {
        read: hasRole('sales', 'warehouse'),
        create: hasRole('warehouse'),
        update: () => false,
        delete: () => false,
    },
    defaultSort: '-createdAt',
    fields: [
        {
            name: 'product',
            label: 'Sản phẩm',
            type: 'relationship',
            relationTo: 'products',
            required: true,
            index: true,
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'qty',
                    label: 'Số lượng (+ nhập / − xuất)',
                    type: 'number',
                    required: true,
                },
                {
                    name: 'reason',
                    label: 'Lý do',
                    type: 'select',
                    required: true,
                    options: [
                        { label: 'Bán hàng', value: 'sale' },
                        { label: 'Hủy đơn – trả lại kho', value: 'release' },
                        { label: 'Nhập hàng', value: 'purchase' },
                        { label: 'Điều chỉnh / kiểm kê', value: 'adjust' },
                        { label: 'Khách trả hàng', value: 'return' },
                    ],
                },
                { name: 'orderCode', label: 'Mã đơn', type: 'text' },
            ],
        },
        { name: 'note', label: 'Ghi chú', type: 'text' },
        {
            name: 'by',
            label: 'Người thực hiện',
            type: 'relationship',
            relationTo: 'users',
            admin: { readOnly: true },
        },
    ],
    hooks: {
        // Manual stock receipt from admin ⇒ update the product's stock
        afterChange: [
            async ({ doc, operation, req, context }) => {
                if (operation !== 'create' || context.fromOrder) return
                const id = typeof doc.product === 'object' ? doc.product.id : doc.product
                const p = await req.payload.findByID({ collection: 'products', id, depth: 0, req })
                await req.payload.update({
                    collection: 'products',
                    id,
                    data: { stock: Math.round(((p.stock || 0) + doc.qty) * 100) / 100 },
                    req,
                    context: { skipSearch: true },
                })
            },
        ],
        beforeChange: [
            ({ data, req, operation }) =>
                operation === 'create' && req.user && !data.by
                    ? { ...data, by: req.user.id }
                    : data,
        ],
    },
}
