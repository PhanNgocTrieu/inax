/**
 * Hàm thuần cho trình xem 3D vật liệu (không phụ thuộc three.js ⇒ unit test được).
 * Đơn vị: mét. Trục X ngang, Z sâu, Y lên.
 */

export type Layout = 'straight' | 'offset' | 'herringbone'
export type Tile = { x: number; z: number; rot: number; w: number; h: number; seed: number }

/** Đọc kích thước viên/tấm từ chuỗi như "60×60 cm", "7.5×15 cm", "1218×198 mm", "1900×190×14 mm" (dài×rộng×dày), "Slab 160×300 cm" */
export function parseTileSize(sizes: string[] | undefined | null): { w: number; h: number } | null {
  for (const s of sizes || []) {
    const m = s.replace(/,/g, '.').match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)(?:\s*[x×*]\s*\d+(?:\.\d+)?)?\s*(mm|cm|m)(?![a-z²])/i)
    if (!m) continue
    const k = { mm: 0.001, cm: 0.01, m: 1 }[m[3].toLowerCase() as 'mm' | 'cm' | 'm']
    const r4 = (n: number) => Math.round(n * 1e4) / 1e4
    const a = r4(Number(m[1]) * k), b = r4(Number(m[2]) * k)
    if (a > 0 && b > 0 && a <= 5 && b <= 5) return { w: Math.max(a, b), h: Math.min(a, b) }
  }
  return null
}

/** Thông số PBR gần đúng theo tên bề mặt */
export function finishPBR(finish?: string | null): { roughness: number; clearcoat: number; metalness: number } {
  const f = (finish || '').toLowerCase()
  if (/bóng kính|bóng gương|polished/.test(f)) return { roughness: 0.06, clearcoat: 1, metalness: 0 }
  if (/bán bóng/.test(f)) return { roughness: 0.38, clearcoat: 0.3, metalness: 0 }
  if (/bóng|men/.test(f)) return { roughness: 0.15, clearcoat: 0.8, metalness: 0 }
  if (/gold|đồng|chrome|inox|brushed/.test(f)) return { roughness: /brushed/.test(f) ? 0.32 : 0.18, clearcoat: 0, metalness: 1 }
  if (/honed|lau dầu/.test(f)) return { roughness: 0.6, clearcoat: 0, metalness: 0 }
  if (/nhám|chống trơn|khò|sần/.test(f)) return { roughness: 0.92, clearcoat: 0, metalness: 0 }
  return { roughness: 0.75, clearcoat: 0, metalness: 0 } // mờ / mặc định
}

/** Kiểu lát mặc định theo loại vật liệu */
export function defaultLayout(p: { cat?: { slug?: string }; tex?: { t?: string } | null }): Layout {
  if (p.cat?.slug === 'san-go' || p.tex?.t === 'wood') return 'offset'
  return 'straight'
}

/**
 * Sinh vị trí các viên lát trên vùng areaW × areaD (tâm tại gốc), ron `grout` mét.
 * Viên dài nằm theo trục X. Viên vượt ra ngoài vùng vẫn được giữ (cắt bằng clipping khi render).
 */
export function layoutTiles(layout: Layout, tileW: number, tileH: number, areaW: number, areaD: number, grout = 0.002, maxTiles = 4000): Tile[] {
  const out: Tile[] = []
  const pw = tileW + grout, ph = tileH + grout
  const hw = areaW / 2, hd = areaD / 2
  let seed = 1
  if (layout === 'herringbone') {
    // Xương cá chuẩn: mỗi "dải bậc thang" gồm thanh ngang H_k = [kW, kW+L] × [kW, kW+W]
    // và thanh dọc V_k = [kW, kW+W] × [kW+W, kW+W+L]; các dải lặp lại theo vector (L, −L).
    const L = tileW + grout, W = tileH + grout
    const reach = Math.hypot(areaW, areaD) + L * 2
    const kMax = Math.ceil(reach / W), sMax = Math.ceil(reach / L)
    for (let st = -sMax; st <= sMax && out.length < maxTiles; st++) {
      for (let k = -kMax; k <= kMax && out.length < maxTiles; k++) {
        const ox = st * L + k * W, oz = -st * L + k * W
        const h = { x: ox + L / 2, z: oz + W / 2, rot: 0 }
        const v = { x: ox + W / 2, z: oz + W + L / 2, rot: Math.PI / 2 }
        for (const t of [h, v]) {
          if (Math.abs(t.x) - tileW / 2 > hw || Math.abs(t.z) - tileW / 2 > hd) continue
          out.push({ ...t, w: tileW, h: tileH, seed: seed++ })
          if (out.length >= maxTiles) break
        }
      }
    }
    return out
  }
  const rows = Math.ceil(areaD / ph) + 1, cols = Math.ceil(areaW / pw) + 2
  for (let r = 0; r < rows && out.length < maxTiles; r++) {
    // So le 1/2 cho sàn gỗ/gạch thẻ; lệch ngẫu nhiên nhẹ trông tự nhiên hơn cho gỗ
    const shift = layout === 'offset' ? (r % 2 ? pw / 2 : 0) + ((r * 7919) % 5) * pw * 0.07 : 0
    for (let c = -1; c < cols && out.length < maxTiles; c++) {
      const x = -hw + c * pw + tileW / 2 + shift - (layout === 'offset' ? pw : 0)
      const z = -hd + r * ph + tileH / 2
      if (x - tileW / 2 > hw || x + tileW / 2 < -hw) continue
      out.push({ x, z, rot: 0, w: tileW, h: tileH, seed: seed++ })
    }
  }
  return out
}

/** Số viên/m² (để hiển thị cùng phối cảnh) */
export const tilesPerM2 = (w: number, h: number) => Math.round(1 / (w * h))

/* ---------------- Thiết bị vệ sinh ---------------- */
export type FixtureKind = 'basin' | 'toilet' | 'faucet'
/** Loại mô hình dựng sẵn cho thiết bị vệ sinh, theo tên SP / loại hình minh họa */
export function fixtureKindOf(name: string, kind?: string): FixtureKind | null {
  const n = name.toLowerCase()
  if (kind === 'toilet' || /bồn cầu|toilet/.test(n)) return 'toilet'
  if (kind === 'faucet' || /vòi|sen|faucet/.test(n)) return 'faucet'
  if (kind === 'basin' || /lavabo|chậu|bồn tắm/.test(n)) return 'basin'
  return null
}
