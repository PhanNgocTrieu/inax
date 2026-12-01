import type { CollectionConfig } from 'payload'
import { fieldHasRole, hasRole } from '@/payload/access'
import { COLOR_OPTIONS, ROOM_OPTIONS, slugField, slugify, textureField } from '@/payload/fields'

export const Products: CollectionConfig = {
    slug: 'products',
    labels: { singular: 'Sản phẩm', plural: 'Sản phẩm' },
    admin: {
        useAsTitle: 'name',
        group: 'Sản phẩm',
        defaultColumns: ['name', 'category', 'price', 'stock', 'published'],
        listSearchableFields: ['name', 'sku'],
    },
    access: {
        read: ({ req }) => (req.user ? true : { published: { equals: true } }),
        create: hasRole('editor'),
        update: hasRole('editor', 'warehouse'),
        delete: hasRole(),
    },
    fields: [
        {
            type: 'tabs',
            tabs: [
                {
                    label: 'Thông tin chung',
                    fields: [
                        { name: 'name', label: 'Tên sản phẩm', type: 'text', required: true },
                        {
                            type: 'row',
                            fields: [
                                {
                                    name: 'category',
                                    label: 'Danh mục',
                                    type: 'relationship',
                                    relationTo: 'categories',
                                    required: true,
                                },
                                { name: 'sku', label: 'Mã sản phẩm (SKU)', type: 'text' },
                            ],
                        },
                        {
                            type: 'row',
                            fields: [
                                { name: 'brand', label: 'Thương hiệu', type: 'text' },
                                { name: 'origin', label: 'Xuất xứ', type: 'text' },
                            ],
                        },
                        { name: 'description', label: 'Mô tả', type: 'textarea' },
                        {
                            name: 'images',
                            label: 'Ảnh sản phẩm',
                            type: 'upload',
                            relationTo: 'media',
                            hasMany: true,
                        },
                    ],
                },
                {
                    label: 'Giá & kho',
                    fields: [
                        {
                            type: 'row',
                            fields: [
                                {
                                    name: 'price',
                                    label: 'Giá bán (đã gồm VAT)',
                                    type: 'number',
                                    required: true,
                                    min: 0,
                                    access: { update: fieldHasRole('editor') },
                                },
                                {
                                    name: 'oldPrice',
                                    label: 'Giá gốc (nếu đang giảm)',
                                    type: 'number',
                                    min: 0,
                                },
                            ],
                        },
                        {
                            type: 'row',
                            fields: [
                                {
                                    name: 'unit',
                                    label: 'Đơn vị tính',
                                    type: 'select',
                                    required: true,
                                    defaultValue: 'm²',
                                    options: ['m²', 'cái', 'bộ', 'm', 'thùng', 'hộp'].map((v) => ({
                                        label: v,
                                        value: v,
                                    })),
                                },
                                {
                                    name: 'boxM2',
                                    label: 'Quy cách (m²/hộp)',
                                    type: 'number',
                                    admin: {
                                        description:
                                            'Dùng cho máy tính diện tích – để trống nếu không bán theo hộp',
                                    },
                                },
                                {
                                    name: 'stock',
                                    label: 'Tồn kho',
                                    type: 'number',
                                    defaultValue: 0,
                                    admin: {
                                        description:
                                            'Tự trừ khi đơn được thanh toán/xác nhận; nhập hàng qua "Lịch sử kho"',
                                    },
                                },
                            ],
                        },
                        { name: 'sizes', label: 'Kích thước', type: 'text', hasMany: true },
                        {
                            name: 'finishes',
                            label: 'Bề mặt / Màu hoàn thiện',
                            type: 'text',
                            hasMany: true,
                        },
                    ],
                },
                {
                    label: 'Phân loại & lọc',
                    fields: [
                        {
                            name: 'rooms',
                            label: 'Không gian',
                            type: 'select',
                            hasMany: true,
                            options: ROOM_OPTIONS,
                        },
                        {
                            name: 'color',
                            label: 'Tông màu',
                            type: 'select',
                            options: COLOR_OPTIONS,
                        },
                        {
                            name: 'badges',
                            label: 'Nhãn',
                            type: 'select',
                            hasMany: true,
                            options: ['Mới', 'Bán chạy', 'Ưu đãi', 'Cao cấp', 'Thủ công'].map(
                                (v) => ({ label: v, value: v }),
                            ),
                        },
                    ],
                },
                {
                    label: 'Thông số & tài liệu',
                    fields: [
                        {
                            name: 'specs',
                            label: 'Thông số kỹ thuật',
                            type: 'array',
                            fields: [
                                {
                                    type: 'row',
                                    fields: [
                                        {
                                            name: 'label',
                                            label: 'Thông số',
                                            type: 'text',
                                            required: true,
                                        },
                                        {
                                            name: 'value',
                                            label: 'Giá trị',
                                            type: 'text',
                                            required: true,
                                        },
                                    ],
                                },
                            ],
                        },
                        {
                            name: 'model3d',
                            label: 'Mô hình 3D (.glb)',
                            type: 'upload',
                            relationTo: 'media',
                            admin: {
                                description:
                                    'Dùng cho thiết bị vệ sinh/vật thể. ≤ 1,5 MB, đã tối ưu (xem skill product-3d). Để trống: dùng mô hình dựng sẵn theo loại SP',
                            },
                        },
                        {
                            name: 'arModel',
                            label: 'Mô hình AR cho iPhone (.usdz)',
                            type: 'upload',
                            relationTo: 'media',
                        },
                        {
                            name: 'layout',
                            label: 'Kiểu lát mặc định (3D)',
                            type: 'select',
                            options: [
                                { label: 'Lát thẳng', value: 'straight' },
                                { label: 'So le', value: 'offset' },
                                { label: 'Xương cá', value: 'herringbone' },
                            ],
                            admin: { description: 'Để trống: sàn gỗ so le, còn lại lát thẳng' },
                        },
                        {
                            name: 'documents',
                            label: 'Tài liệu tải về',
                            type: 'array',
                            fields: [
                                {
                                    type: 'row',
                                    fields: [
                                        {
                                            name: 'title',
                                            label: 'Tên tài liệu',
                                            type: 'text',
                                            required: true,
                                        },
                                        {
                                            name: 'file',
                                            label: 'File',
                                            type: 'upload',
                                            relationTo: 'media',
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
            ],
        },
        slugField(),
        {
            name: 'published',
            label: 'Hiển thị trên website',
            type: 'checkbox',
            defaultValue: true,
            admin: { position: 'sidebar' },
        },
        {
            name: 'featured',
            label: 'Sản phẩm nổi bật',
            type: 'checkbox',
            admin: { position: 'sidebar' },
        },
        textureField,
        { name: 'searchText', type: 'text', index: true, admin: { hidden: true } },
    ],
    hooks: {
        // Accent-free search string: name, SKU, brand, origin, finish, category
        beforeChange: [
            async ({ data, originalDoc, req, context }) => {
                if (context.skipSearch) return data
                const d = { ...originalDoc, ...data }
                const catId = typeof d.category === 'object' ? d.category?.id : d.category
                const cat = catId
                    ? await req.payload
                          .findByID({ collection: 'categories', id: catId, depth: 0, req })
                          .catch(() => null)
                    : null
                data.searchText = slugify(
                    [d.name, d.sku, d.brand, d.origin, ...(d.finishes || []), cat?.name]
                        .filter(Boolean)
                        .join(' '),
                ).replace(/-/g, ' ')
                return data
            },
        ],
    },
}
