import { APIError, type CollectionConfig } from 'payload'
import { canTransition, type OrderStatus } from '@/features/orders/status'
import { applyOrderEffects } from '@/features/orders/effects'
import { notifyOrderCreated, notifyOrderStatus } from '@/features/notifications/email'
import { adminOnly, fieldHasRole, hasRole } from '@/payload/access'

export const ORDER_STATUS = [
    { label: 'Chờ thanh toán', value: 'pending_payment' },
    { label: 'Đã đặt cọc', value: 'deposit_paid' },
    { label: 'Đã thanh toán', value: 'paid' },
    { label: 'Chờ xác nhận (COD)', value: 'pending_confirm' },
    { label: 'Đang chuẩn bị hàng', value: 'processing' },
    { label: 'Đang giao', value: 'shipping' },
    { label: 'Hoàn tất', value: 'completed' },
    { label: 'Thanh toán thất bại', value: 'failed' },
    { label: 'Đã hủy', value: 'cancelled' },
]
export const PAY_METHODS = [
    { label: 'VNPAY', value: 'vnpay' },
    { label: 'Ví MoMo', value: 'momo' },
    { label: 'ZaloPay', value: 'zalopay' },
    { label: 'Thẻ quốc tế', value: 'card' },
    { label: 'Chuyển khoản VietQR', value: 'bank' },
    { label: 'Đặt cọc', value: 'deposit' },
    { label: 'COD', value: 'cod' },
]
export const SHIP_METHODS = [
    { label: 'Giao nội thành Đà Nẵng', value: 'dn' },
    { label: 'Giao tỉnh / thành khác', value: 'tinh' },
    { label: 'Nhận tại showroom', value: 'pickup' },
]

export const Orders: CollectionConfig = {
    slug: 'orders',
    labels: { singular: 'Đơn hàng', plural: 'Đơn hàng' },
    admin: {
        useAsTitle: 'code',
        group: 'Bán hàng',
        defaultColumns: ['code', 'customerName', 'total', 'paymentMethod', 'status', 'createdAt'],
        listSearchableFields: ['code', 'customerName', 'customerPhone'],
    },
    // Orders are only created through the website checkout API (overrideAccess) or by sales staff
    access: {
        read: hasRole('sales', 'warehouse'),
        create: hasRole('sales'),
        update: hasRole('sales', 'warehouse'),
        delete: adminOnly,
    },
    defaultSort: '-createdAt',
    fields: [
        {
            name: 'code',
            label: 'Mã đơn',
            type: 'text',
            required: true,
            unique: true,
            index: true,
            admin: { readOnly: true },
        },
        {
            name: 'status',
            label: 'Trạng thái',
            type: 'select',
            required: true,
            defaultValue: 'pending_payment',
            options: ORDER_STATUS,
            index: true,
            admin: {
                position: 'sidebar',
                description:
                    'Chỉ chuyển được theo quy trình: chờ thanh toán → đã thanh toán/cọc → chuẩn bị → giao → hoàn tất',
            },
        },
        {
            name: 'paymentMethod',
            label: 'Thanh toán',
            type: 'select',
            options: PAY_METHODS,
            admin: { position: 'sidebar' },
        },
        {
            name: 'shippingMethod',
            label: 'Giao hàng',
            type: 'select',
            options: SHIP_METHODS,
            admin: { position: 'sidebar' },
        },
        {
            type: 'collapsible',
            label: 'Khách hàng',
            fields: [
                {
                    type: 'row',
                    fields: [
                        { name: 'customerName', label: 'Họ tên', type: 'text', required: true },
                        {
                            name: 'customerPhone',
                            label: 'Điện thoại',
                            type: 'text',
                            required: true,
                        },
                        { name: 'customerEmail', label: 'Email', type: 'email' },
                    ],
                },
                {
                    type: 'row',
                    fields: [
                        { name: 'province', label: 'Tỉnh / thành', type: 'text' },
                        { name: 'ward', label: 'Phường / xã', type: 'text' },
                    ],
                },
                { name: 'address', label: 'Địa chỉ', type: 'text' },
                { name: 'note', label: 'Ghi chú của khách', type: 'textarea' },
                {
                    name: 'vat',
                    label: 'Xuất hóa đơn VAT',
                    type: 'group',
                    fields: [
                        { name: 'enabled', label: 'Có xuất hóa đơn', type: 'checkbox' },
                        {
                            type: 'row',
                            fields: [
                                { name: 'company', label: 'Tên công ty', type: 'text' },
                                { name: 'taxCode', label: 'Mã số thuế', type: 'text' },
                            ],
                        },
                        { name: 'address', label: 'Địa chỉ xuất hóa đơn', type: 'text' },
                    ],
                },
            ],
        },
        {
            name: 'items',
            label: 'Sản phẩm',
            type: 'array',
            required: true,
            minRows: 1,
            admin: { initCollapsed: false },
            fields: [
                {
                    type: 'row',
                    fields: [
                        {
                            name: 'product',
                            label: 'Sản phẩm',
                            type: 'relationship',
                            relationTo: 'products',
                        },
                        { name: 'name', label: 'Tên', type: 'text', required: true },
                    ],
                },
                {
                    type: 'row',
                    fields: [
                        { name: 'size', label: 'Kích thước', type: 'text' },
                        { name: 'finish', label: 'Bề mặt', type: 'text' },
                        { name: 'unit', label: 'ĐVT', type: 'text' },
                    ],
                },
                {
                    type: 'row',
                    fields: [
                        { name: 'unitPrice', label: 'Đơn giá', type: 'number', required: true },
                        { name: 'qty', label: 'Số lượng', type: 'number', required: true },
                        { name: 'lineTotal', label: 'Thành tiền', type: 'number', required: true },
                    ],
                },
            ],
        },
        {
            type: 'row',
            fields: [
                { name: 'subtotal', label: 'Tạm tính', type: 'number', required: true },
                { name: 'discount', label: 'Giảm giá', type: 'number', defaultValue: 0 },
                { name: 'couponCode', label: 'Mã giảm giá', type: 'text' },
            ],
        },
        {
            type: 'row',
            fields: [
                { name: 'shippingFee', label: 'Phí vận chuyển', type: 'number', defaultValue: 0 },
                { name: 'total', label: 'Tổng cộng', type: 'number', required: true },
                {
                    name: 'amountDue',
                    label: 'Số tiền cần thanh toán online',
                    type: 'number',
                    admin: { description: 'Bằng tổng tiền, hoặc tiền cọc nếu chọn đặt cọc' },
                },
            ],
        },
        {
            name: 'transactions',
            label: 'Lịch sử giao dịch',
            type: 'join',
            collection: 'payments',
            on: 'order',
            admin: {
                defaultColumns: ['provider', 'amount', 'status', 'transactionId', 'createdAt'],
            },
        },
        {
            name: 'statusHistory',
            label: 'Lịch sử trạng thái',
            type: 'array',
            admin: { readOnly: true, initCollapsed: true },
            fields: [
                {
                    type: 'row',
                    fields: [
                        { name: 'from', label: 'Từ', type: 'text' },
                        { name: 'to', label: 'Sang', type: 'text' },
                        { name: 'by', label: 'Bởi', type: 'text' },
                        {
                            name: 'at',
                            label: 'Lúc',
                            type: 'date',
                            admin: { date: { pickerAppearance: 'dayAndTime' } },
                        },
                    ],
                },
            ],
        },
        {
            name: 'paidAmount',
            label: 'Đã thanh toán',
            type: 'number',
            defaultValue: 0,
            admin: { position: 'sidebar', readOnly: true },
            access: { update: fieldHasRole() },
        },
        { name: 'accessToken', type: 'text', admin: { hidden: true } },
        { name: 'stockCommitted', type: 'checkbox', defaultValue: false, admin: { hidden: true } },
        { name: 'couponCounted', type: 'checkbox', defaultValue: false, admin: { hidden: true } },
        {
            name: 'customer',
            label: 'Khách hàng',
            type: 'relationship',
            relationTo: 'customers',
            admin: { position: 'sidebar' },
        },
        {
            name: 'quote',
            label: 'Từ báo giá',
            type: 'relationship',
            relationTo: 'quotes',
            admin: { position: 'sidebar', readOnly: true },
        },
        {
            name: 'internalNote',
            label: 'Ghi chú nội bộ',
            type: 'textarea',
            admin: { position: 'sidebar' },
        },
    ],
    hooks: {
        beforeChange: [
            ({ data, originalDoc, operation, req, context }) => {
                if (
                    operation !== 'update' ||
                    !originalDoc ||
                    !data.status ||
                    data.status === originalDoc.status
                )
                    return data
                const from = originalDoc.status as OrderStatus,
                    to = data.status as OrderStatus
                if (!context.skipTransitionCheck && !canTransition(from, to)) {
                    const label = (v: string) => ORDER_STATUS.find((s) => s.value === v)?.label || v
                    throw new APIError(
                        `Không thể chuyển đơn từ "${label(from)}" sang "${label(to)}"`,
                        400,
                        null,
                        true,
                    )
                }
                const by = req.user
                    ? String(req.user.email || req.user.id)
                    : String(context.actor || 'hệ thống')
                return {
                    ...data,
                    statusHistory: [
                        ...(originalDoc.statusHistory || []),
                        { from, to, by, at: new Date().toISOString() },
                    ],
                }
            },
        ],
        afterChange: [
            async ({ doc, previousDoc, operation, req, context }) => {
                if (context.skipEffects) return doc
                const result = await applyOrderEffects(req.payload, doc, req)
                // Email: not awaited so it never slows down or breaks checkout or the IPN
                if (!context.skipNotify) {
                    if (operation === 'create') void notifyOrderCreated(req.payload, result)
                    else if (previousDoc?.status !== doc.status)
                        void notifyOrderStatus(req.payload, result)
                }
                return result
            },
        ],
    },
}
