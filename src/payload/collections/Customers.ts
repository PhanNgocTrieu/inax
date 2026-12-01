import type { CollectionConfig } from 'payload'
import { adminOnly, hasRole } from '@/payload/access'

export const CUSTOMER_TYPES = [
    { label: 'Khách lẻ / chủ nhà', value: 'retail' },
    { label: 'Nhà thầu', value: 'contractor' },
    { label: 'Kiến trúc sư / thiết kế', value: 'architect' },
    { label: 'Đại lý', value: 'dealer' },
]

/**
 * Customers – separate from staff (users). Created/merged automatically by phone number
 * from orders and quote requests (see lib/customers.ts).
 */
export const Customers: CollectionConfig = {
    slug: 'customers',
    labels: { singular: 'Khách hàng', plural: 'Khách hàng' },
    admin: {
        useAsTitle: 'name',
        group: 'Bán hàng',
        defaultColumns: ['name', 'phone', 'type', 'company', 'orderCount', 'totalSpent'],
        listSearchableFields: ['name', 'phone', 'email', 'company'],
    },
    access: {
        read: hasRole('sales'),
        create: hasRole('sales'),
        update: hasRole('sales'),
        delete: adminOnly,
    },
    fields: [
        {
            type: 'row',
            fields: [
                { name: 'name', label: 'Họ tên', type: 'text', required: true },
                {
                    name: 'phone',
                    label: 'Điện thoại',
                    type: 'text',
                    required: true,
                    unique: true,
                    index: true,
                },
                { name: 'email', label: 'Email', type: 'email' },
            ],
        },
        {
            type: 'row',
            fields: [
                {
                    name: 'type',
                    label: 'Loại khách',
                    type: 'select',
                    defaultValue: 'retail',
                    options: CUSTOMER_TYPES,
                },
                { name: 'company', label: 'Công ty', type: 'text' },
                { name: 'taxCode', label: 'Mã số thuế', type: 'text' },
            ],
        },
        { name: 'address', label: 'Địa chỉ', type: 'text' },
        { name: 'note', label: 'Ghi chú', type: 'textarea' },
        {
            type: 'row',
            fields: [
                {
                    name: 'orderCount',
                    label: 'Số đơn',
                    type: 'number',
                    defaultValue: 0,
                    admin: { readOnly: true },
                },
                {
                    name: 'totalSpent',
                    label: 'Tổng chi tiêu (₫)',
                    type: 'number',
                    defaultValue: 0,
                    admin: { readOnly: true },
                },
            ],
        },
        { name: 'orders', label: 'Đơn hàng', type: 'join', collection: 'orders', on: 'customer' },
        {
            name: 'requests',
            label: 'Yêu cầu',
            type: 'join',
            collection: 'requests',
            on: 'customer',
        },
        { name: 'quotes', label: 'Báo giá', type: 'join', collection: 'quotes', on: 'customer' },
    ],
}
