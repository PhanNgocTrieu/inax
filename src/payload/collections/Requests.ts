import type { CollectionConfig } from 'payload'
import { notifyLead } from '@/features/notifications/email'
import { hasRole } from '@/payload/access'

export const Requests: CollectionConfig = {
    slug: 'requests',
    labels: { singular: 'Yêu cầu khách hàng', plural: 'Báo giá & Liên hệ' },
    admin: {
        useAsTitle: 'name',
        group: 'Bán hàng',
        defaultColumns: ['type', 'name', 'phone', 'products', 'status', 'createdAt'],
    },
    // Created by the website via /api/shop/request (overrideAccess); staff view & handle them
    access: {
        read: hasRole('sales'),
        create: hasRole('sales'),
        update: hasRole('sales'),
        delete: hasRole(),
    },
    defaultSort: '-createdAt',
    fields: [
        {
            name: 'type',
            label: 'Loại',
            type: 'select',
            required: true,
            options: [
                { label: 'Báo giá', value: 'quote' },
                { label: 'Đặt mẫu', value: 'sample' },
                { label: 'Đặt lịch tham quan', value: 'visit' },
                { label: 'Liên hệ', value: 'contact' },
                { label: 'Đăng ký bản tin', value: 'newsletter' },
            ],
        },
        {
            name: 'status',
            label: 'Trạng thái',
            type: 'select',
            defaultValue: 'new',
            admin: { position: 'sidebar' },
            options: [
                { label: 'Mới', value: 'new' },
                { label: 'Đã liên hệ', value: 'contacted' },
                { label: 'Đã báo giá', value: 'quoted' },
                { label: 'Thành công', value: 'won' },
                { label: 'Không thành', value: 'lost' },
            ],
        },
        {
            name: 'assignee',
            label: 'Phụ trách',
            type: 'relationship',
            relationTo: 'users',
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
            name: 'quotes',
            label: 'Báo giá đã lập',
            type: 'join',
            collection: 'quotes',
            on: 'request',
        },
        {
            type: 'row',
            fields: [
                { name: 'name', label: 'Họ tên', type: 'text' },
                { name: 'phone', label: 'Điện thoại', type: 'text' },
                { name: 'email', label: 'Email', type: 'email' },
            ],
        },
        {
            type: 'row',
            fields: [
                { name: 'customerType', label: 'Khách là', type: 'text' },
                { name: 'projectType', label: 'Loại công trình', type: 'text' },
                { name: 'topic', label: 'Chủ đề', type: 'text' },
            ],
        },
        { name: 'products', label: 'Sản phẩm quan tâm', type: 'text' },
        {
            name: 'productRefs',
            label: 'Sản phẩm (liên kết)',
            type: 'relationship',
            relationTo: 'products',
            hasMany: true,
        },
        {
            type: 'row',
            fields: [
                { name: 'area', label: 'Diện tích (m²)', type: 'number' },
                { name: 'timeline', label: 'Thời gian thi công', type: 'text' },
                { name: 'visitDate', label: 'Ngày hẹn', type: 'text' },
            ],
        },
        { name: 'address', label: 'Địa chỉ', type: 'text' },
        { name: 'note', label: 'Nội dung', type: 'textarea' },
        { name: 'source', label: 'Trang gửi', type: 'text', admin: { readOnly: true } },
        { name: 'internalNote', label: 'Ghi chú nội bộ', type: 'textarea' },
    ],
    hooks: {
        afterChange: [
            ({ doc, operation, req, context }) => {
                if (operation === 'create' && !context.skipNotify) void notifyLead(req.payload, doc)
                return doc
            },
        ],
    },
}
