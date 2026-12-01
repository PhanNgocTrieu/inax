// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
    defaultLayout,
    finishPBR,
    layoutTiles,
    parseTileSize,
    tilesPerM2,
} from '@/features/viewer-3d/surface'

describe('parseTileSize', () => {
    it('đọc cm / mm / số thập phân, viên dài theo w', () => {
        expect(parseTileSize(['60×60 cm'])).toEqual({ w: 0.6, h: 0.6 })
        expect(parseTileSize(['7.5×15 cm'])).toEqual({ w: 0.15, h: 0.075 })
        expect(parseTileSize(['7,5×30 cm'])).toEqual({ w: 0.3, h: 0.075 })
        expect(parseTileSize(['1218×198 mm'])).toEqual({ w: 1.218, h: 0.198 })
        expect(parseTileSize(['Slab 160×300 cm'])).toEqual({ w: 3, h: 1.6 })
        expect(parseTileSize(['1900×190×14 mm'])).toEqual({ w: 1.9, h: 0.19 }) // length×width×thickness
        expect(parseTileSize(['560×360 mm'])).toEqual({ w: 0.56, h: 0.36 })
    })
    it('bỏ qua chuỗi không có kích thước, lấy chuỗi hợp lệ đầu tiên', () => {
        expect(parseTileSize(['Tiêu chuẩn', '30x60cm'])).toEqual({ w: 0.6, h: 0.3 })
        expect(parseTileSize(['Thùng 10 m²'])).toBeNull()
        expect(parseTileSize([])).toBeNull()
    })
})

describe('finishPBR', () => {
    it('bóng kính bóng hơn mờ; kim loại có metalness', () => {
        expect(finishPBR('Bóng kính').roughness).toBeLessThan(finishPBR('Mờ').roughness)
        expect(finishPBR('Brushed Gold').metalness).toBe(1)
        expect(finishPBR('Nhám chống trơn').roughness).toBeGreaterThan(0.9)
    })
})

describe('layoutTiles', () => {
    const area = (ts: { w: number; h: number }[]) => ts.reduce((s, t) => s + t.w * t.h, 0)
    it('lát thẳng phủ kín vùng 3×3 m với viên 60×60', () => {
        const t = layoutTiles('straight', 0.6, 0.6, 3, 3)
        expect(area(t)).toBeGreaterThanOrEqual(9)
        expect(t.length).toBeLessThan(60)
    })
    it('so le: hàng lẻ dịch nửa viên', () => {
        const t = layoutTiles('offset', 1.2, 0.2, 3, 3)
        const row0 = t.filter((x) => Math.abs(x.z - t[0].z) < 1e-9).map((x) => x.x)
        const row1z = [...new Set(t.map((x) => x.z))].sort((a, b) => a - b)[1]
        const row1 = t.filter((x) => Math.abs(x.z - row1z) < 1e-9).map((x) => x.x)
        const frac = (v: number) => ((v % 1.202) + 1.202) % 1.202
        expect(Math.abs(frac(row0[0]) - frac(row1[0]))).toBeGreaterThan(0.1)
    })
    it('xương cá: không có hai thanh chồng nhau và phủ kín vùng', () => {
        const L = 0.6,
            W = 0.1
        const t = layoutTiles('herringbone', L, W, 2, 2, 0)
        const box = (x: { x: number; z: number; rot: number }) =>
            x.rot
                ? [x.x - W / 2, x.x + W / 2, x.z - L / 2, x.z + L / 2]
                : [x.x - L / 2, x.x + L / 2, x.z - W / 2, x.z + W / 2]
        for (let i = 0; i < t.length; i++)
            for (let j = i + 1; j < t.length; j++) {
                const [a0, a1, a2, a3] = box(t[i]),
                    [b0, b1, b2, b3] = box(t[j])
                const ox = Math.min(a1, b1) - Math.max(a0, b0),
                    oz = Math.min(a3, b3) - Math.max(a2, b2)
                expect(ox > 1e-9 && oz > 1e-9).toBe(false)
            }
        // Sample points inside the region: every point must belong to a plank
        for (let x = -0.95; x <= 0.95; x += 0.13)
            for (let z = -0.95; z <= 0.95; z += 0.17) {
                expect(
                    t.some((q) => {
                        const [a0, a1, a2, a3] = box(q)
                        return x >= a0 - 1e-9 && x <= a1 + 1e-9 && z >= a2 - 1e-9 && z <= a3 + 1e-9
                    }),
                ).toBe(true)
            }
    })
    it('xương cá có hai hướng và giới hạn số viên', () => {
        const t = layoutTiles('herringbone', 0.6, 0.1, 3, 3)
        expect(new Set(t.map((x) => x.rot)).size).toBe(2)
        expect(layoutTiles('straight', 0.05, 0.05, 20, 20, 0.002, 500).length).toBe(500)
    })
    it('kiểu lát mặc định & số viên/m²', () => {
        expect(defaultLayout({ cat: { slug: 'san-go' } })).toBe('offset')
        expect(defaultLayout({ tex: { t: 'marble' } })).toBe('straight')
        expect(tilesPerM2(0.6, 0.6)).toBe(3)
    })
})
