/** Number & currency formatting (vi-VN) – safe on both server and client */
export const fmtVnd = (n: number) => new Intl.NumberFormat('vi-VN').format(Math.round(n)) + '₫'

export const num = (n: number) =>
    new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(n)

/** Short alias used by UI components */
export const fmt = fmtVnd
