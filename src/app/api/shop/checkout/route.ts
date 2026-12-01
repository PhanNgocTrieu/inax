import { clientIp, siteUrl } from '@/lib/http'
import { createOrder } from '@/features/orders/service'
import { ONLINE_GATEWAYS, type PayMethod } from '@/features/payments/methods'
import { priceCart } from '@/features/checkout/priceCart'
import { vnpayEnabled, vnpayUrl } from '@/features/payments/gateways/vnpay'
import { momoCreate, momoEnabled } from '@/features/payments/gateways/momo'
import { zalopayCreate, zalopayEnabled } from '@/features/payments/gateways/zalopay'
import { payloadClient } from '@/lib/payload'
import { json, limited, str } from '@/lib/http'
import { mockAllowed } from '@/features/payments/availability'
import { orderUrl } from '@/features/orders/service'

export async function POST(req: Request) {
    const tooFast = limited(req, 'checkout')
    if (tooFast) return tooFast
    const b = await req.json().catch(() => null)
    if (!b) return json({ error: 'Dữ liệu không hợp lệ' }, 400)
    const c = b.customer || {}
    const pay = str(b.pay) as PayMethod
    const ship = (['dn', 'tinh', 'pickup'].includes(b.ship) ? b.ship : 'dn') as
        'dn' | 'tinh' | 'pickup'
    const fieldErrors: Record<string, string> = {}
    if (!str(c.name)) fieldErrors.name = 'Vui lòng nhập họ tên'
    if (!/^0\d{9}$/.test(str(c.phone).replace(/[\s.]/g, '')))
        fieldErrors.phone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0'
    if (c.email && !/^\S+@\S+\.\S+$/.test(str(c.email))) fieldErrors.email = 'Email không hợp lệ'
    if (ship !== 'pickup') {
        if (!str(c.province)) fieldErrors.province = 'Chọn tỉnh / thành'
        if (!str(c.ward)) fieldErrors.ward = 'Nhập phường / xã'
        if (!str(c.address)) fieldErrors.address = 'Nhập địa chỉ giao hàng'
    }
    if (c.vat && !str(c.taxCode)) fieldErrors.taxCode = 'Nhập mã số thuế để xuất hóa đơn'
    if (Object.keys(fieldErrors).length)
        return json({ error: 'Vui lòng kiểm tra lại thông tin', fieldErrors }, 422)

    const payload = await payloadClient()
    const r = await priceCart(payload, Array.isArray(b.lines) ? b.lines.slice(0, 100) : [], {
        ship,
        coupon: str(b.coupon),
        pay,
    })
    if (!r.items.length) return json({ error: 'Giỏ hàng trống' }, 422)
    if (r.errors.length) return json({ error: r.errors[0] }, 422)
    if (str(b.coupon) && r.couponError) return json({ error: r.couponError }, 422)

    const order = await createOrder(payload, {
        paymentMethod: pay,
        shippingMethod: ship,
        customerName: str(c.name),
        customerPhone: str(c.phone).replace(/[\s.]/g, ''),
        customerEmail: str(c.email) || undefined,
        province: str(c.province),
        ward: str(c.ward),
        address: str(c.address, 400),
        note: str(c.note, 1000),
        vat: {
            enabled: Boolean(c.vat),
            company: str(c.company),
            taxCode: str(c.taxCode, 20),
            address: str(c.taxAddress, 400),
        },
        items: r.items.map(({ boxes: _b, inStock: _s, sku: _k, ...i }) => i),
        subtotal: r.subtotal,
        discount: r.discount,
        couponCode: r.couponCode,
        shippingFee: r.shippingFee,
        total: r.total,
        amountDue: r.amountDue,
    })
    const { code, accessToken } = order

    const base = siteUrl(req)
    const done = orderUrl(base, code, accessToken)
    const info = `Thanh toan don hang ${code}`
    try {
        if (ONLINE_GATEWAYS.includes(pay)) {
            if ((pay === 'vnpay' || pay === 'card') && vnpayEnabled())
                return json({
                    code,
                    redirect: vnpayUrl({
                        code,
                        amount: order.amountDue || order.total,
                        info,
                        ip: clientIp(req),
                        returnUrl: `${base}/api/shop/vnpay/return`,
                        card: pay === 'card',
                    }),
                })
            if (pay === 'momo' && momoEnabled())
                return json({
                    code,
                    redirect: await momoCreate({
                        code,
                        amount: order.amountDue || order.total,
                        info,
                        redirectUrl: `${base}/api/shop/momo/return`,
                        ipnUrl: `${base}/api/shop/momo/ipn`,
                    }),
                })
            if (pay === 'zalopay' && zalopayEnabled())
                return json({
                    code,
                    redirect: await zalopayCreate({
                        code,
                        amount: order.amountDue || order.total,
                        info,
                        redirectUrl: done,
                        callbackUrl: `${base}/api/shop/zalopay/callback`,
                    }),
                })
            if (mockAllowed())
                return json({
                    code,
                    redirect: `${base}/thanh-toan/mo-phong?code=${code}&t=${accessToken}&provider=${pay}`,
                })
            return json(
                { error: 'Cổng thanh toán đang bảo trì, vui lòng chọn phương thức khác', code },
                503,
            )
        }
    } catch (e) {
        payload.logger.error(e)
        return json(
            {
                error: 'Không kết nối được cổng thanh toán, vui lòng thử lại hoặc chọn phương thức khác',
                code,
                redirect: done,
            },
            502,
        )
    }
    return json({ code, redirect: done })
}
