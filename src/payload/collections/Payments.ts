import type { CollectionConfig } from 'payload'
import { adminOnly, hasRole } from '@/payload/access'

/**
 * Payment ledger – append-only, never edited.
 * `dedupeKey` = "<provider>:<transactionId>" is UNIQUE ⇒ a gateway calling the IPN/return many times
 * (even concurrently) is recorded only once.
 */
export const Payments: CollectionConfig = {
    slug: 'payments',
    labels: { singular: 'Giao dịch', plural: 'Giao dịch' },
    admin: {
        useAsTitle: 'dedupeKey',
        group: 'Bán hàng',
        defaultColumns: ['orderCode', 'provider', 'amount', 'status', 'transactionId', 'createdAt'],
        listSearchableFields: ['orderCode', 'transactionId'],
    },
    access: { read: hasRole('sales'), create: adminOnly, update: () => false, delete: () => false },
    defaultSort: '-createdAt',
    fields: [
        {
            name: 'order',
            label: 'Đơn hàng',
            type: 'relationship',
            relationTo: 'orders',
            required: true,
            index: true,
        },
        { name: 'orderCode', label: 'Mã đơn', type: 'text', required: true, index: true },
        {
            type: 'row',
            fields: [
                { name: 'provider', label: 'Cổng', type: 'text', required: true },
                { name: 'amount', label: 'Số tiền', type: 'number', required: true },
                {
                    name: 'status',
                    label: 'Kết quả',
                    type: 'select',
                    required: true,
                    options: [
                        { label: 'Thành công', value: 'success' },
                        { label: 'Thất bại', value: 'failed' },
                        { label: 'Hoàn tiền', value: 'refunded' },
                    ],
                },
            ],
        },
        { name: 'transactionId', label: 'Mã giao dịch', type: 'text', required: true },
        {
            name: 'dedupeKey',
            type: 'text',
            required: true,
            unique: true,
            index: true,
            admin: { hidden: true },
        },
        { name: 'raw', label: 'Dữ liệu gốc', type: 'json' },
    ],
}
