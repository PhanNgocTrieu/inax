import type { Payload } from 'payload'
import type { Order, Request as Lead } from '@/payload-types'
import { ORDER_STATUS_VI } from '@/features/orders/status'
import { PAY_INFO } from '@/features/payments/methods'
import { fmtVnd } from '@/lib/format'

/**
 * Email notifications (Payload email adapter – SMTP when SMTP_HOST is set, otherwise written to the log).
 * Never breaks the checkout flow: any sending error is only logged.
 * Zalo ZNS / SMS: add channels here once accounts exist (same content).
 */
const site = () => (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')
const staffEmails = () =>
    (process.env.NOTIFY_EMAILS || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
const esc = (s: unknown) =>
    String(s ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
    )

function layout(title: string, body: string) {
    return `<!doctype html><html lang="vi"><body style="margin:0;background:#f6f3ee;font-family:Arial,sans-serif;color:#18201c">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#1d3a30;color:#fff;padding:20px 28px;font-size:20px;font-weight:bold">GreenHabitat</td></tr>
<tr><td style="padding:28px"><h2 style="margin:0 0 16px;font-size:20px">${esc(title)}</h2>${body}</td></tr>
<tr><td style="padding:16px 28px;background:#ece6dc;font-size:12px;color:#6c716b">Công ty TNHH Thương mại TNT Thịnh Phát · 267 Thái Văn Lung, Hòa Xuân, Đà Nẵng</td></tr>
</table></td></tr></table></body></html>`
}

function orderTable(o: Order) {
    const rows = (o.items || [])
        .map(
            (i) =>
                `<tr><td style="padding:6px 0">${esc(i.name)}<br><small style="color:#6c716b">${esc([i.size, i.finish].filter(Boolean).join(' · '))} × ${i.qty} ${esc(i.unit)}</small></td><td align="right">${fmtVnd(i.lineTotal)}</td></tr>`,
        )
        .join('')
    return `<table width="100%" style="border-collapse:collapse;font-size:14px">${rows}
<tr><td style="border-top:1px solid #e2dbcf;padding-top:8px">Vận chuyển</td><td align="right" style="border-top:1px solid #e2dbcf;padding-top:8px">${o.shippingFee ? fmtVnd(o.shippingFee) : 'Miễn phí'}</td></tr>
${o.discount ? `<tr><td>Giảm giá</td><td align="right">-${fmtVnd(o.discount)}</td></tr>` : ''}
<tr><td style="font-weight:bold;padding-top:6px">Tổng cộng</td><td align="right" style="font-weight:bold;padding-top:6px">${fmtVnd(o.total)}</td></tr></table>`
}

async function send(payload: Payload, to: string | string[], subject: string, html: string) {
    const list = (Array.isArray(to) ? to : [to]).filter(Boolean)
    if (!list.length) return
    try {
        await payload.sendEmail({ to: list, subject, html })
    } catch (e) {
        payload.logger.error({ err: e }, `[notify] gửi email thất bại: ${subject}`)
    }
}

export async function notifyOrderCreated(payload: Payload, o: Order) {
    const link = `${site()}/dat-hang/${o.code}?t=${o.accessToken}`
    const pay = PAY_INFO[o.paymentMethod || '']?.name || ''
    if (o.customerEmail)
        await send(
            payload,
            o.customerEmail,
            `Đã nhận đơn hàng ${o.code}`,
            layout(
                `Cảm ơn ${o.customerName}, chúng tôi đã nhận đơn ${o.code}`,
                `
<p>Phương thức thanh toán: <b>${esc(pay)}</b>${o.amountDue && o.amountDue < o.total ? ` · Cần thanh toán trước: <b>${fmtVnd(o.amountDue)}</b>` : ''}</p>
${orderTable(o)}
<p style="margin-top:20px"><a href="${link}" style="background:#1d3a30;color:#fff;padding:12px 20px;border-radius:99px;text-decoration:none">Xem đơn hàng & thanh toán</a></p>
<p style="font-size:13px;color:#6c716b">Chuyên viên sẽ gọi số ${esc(o.customerPhone)} để xác nhận và hẹn lịch giao.</p>`,
            ),
        )
    await send(
        payload,
        staffEmails(),
        `[Đơn mới] ${o.code} · ${fmtVnd(o.total)} · ${pay}`,
        layout(
            `Đơn mới ${o.code}`,
            `
<p><b>${esc(o.customerName)}</b> · ${esc(o.customerPhone)}${o.vat?.enabled ? ` · VAT: ${esc(o.vat.company)} (${esc(o.vat.taxCode)})` : ''}</p>
<p>${esc([o.address, o.ward, o.province].filter(Boolean).join(', ') || 'Nhận tại showroom')}</p>${orderTable(o)}
${o.note ? `<p><i>Ghi chú: ${esc(o.note)}</i></p>` : ''}<p><a href="${site()}/admin/collections/orders/${o.id}">Mở trong trang quản trị</a></p>`,
        ),
    )
}

export async function notifyOrderStatus(payload: Payload, o: Order) {
    const link = `${site()}/dat-hang/${o.code}?t=${o.accessToken}`
    const label = ORDER_STATUS_VI[o.status] || o.status
    if (o.customerEmail && ['paid', 'deposit_paid', 'shipping', 'completed'].includes(o.status)) {
        const msg: Record<string, string> = {
            paid: `Chúng tôi đã nhận đủ ${fmtVnd(o.paidAmount || o.total)} cho đơn ${o.code}.`,
            deposit_paid: `Chúng tôi đã nhận tiền cọc ${fmtVnd(o.paidAmount || 0)} cho đơn ${o.code}. Phần còn lại thanh toán khi nhận hàng.`,
            shipping: `Đơn ${o.code} đang được giao đến bạn.`,
            completed: `Đơn ${o.code} đã hoàn tất. Cảm ơn bạn đã tin chọn GreenHabitat!`,
        }
        await send(
            payload,
            o.customerEmail,
            `Đơn ${o.code}: ${label}`,
            layout(label, `<p>${msg[o.status]}</p><p><a href="${link}">Theo dõi đơn hàng</a></p>`),
        )
    }
    if (['paid', 'deposit_paid'].includes(o.status)) {
        await send(
            payload,
            staffEmails(),
            `[${label}] ${o.code} · ${fmtVnd(o.paidAmount || 0)}`,
            layout(
                `${o.code}: ${label}`,
                `<p>${esc(o.customerName)} · ${esc(o.customerPhone)} – đã trả ${fmtVnd(o.paidAmount || 0)} / ${fmtVnd(o.total)}. Chuẩn bị hàng.</p><p><a href="${site()}/admin/collections/orders/${o.id}">Mở đơn</a></p>`,
            ),
        )
    }
}

const LEAD_LABEL: Record<string, string> = {
    quote: 'Yêu cầu báo giá',
    sample: 'Đặt mẫu',
    visit: 'Đặt lịch tham quan',
    contact: 'Liên hệ',
    newsletter: 'Đăng ký bản tin',
}
export async function notifyLead(payload: Payload, r: Lead) {
    if (r.type === 'newsletter') return
    const rows = (
        [
            ['Khách', r.name],
            ['Điện thoại', r.phone],
            ['Email', r.email],
            ['Khách là', r.customerType],
            ['Công trình', r.projectType],
            ['Sản phẩm', r.products],
            ['Diện tích', r.area ? `${r.area} m²` : ''],
            ['Thời gian', r.timeline],
            ['Ngày hẹn', r.visitDate],
            ['Địa chỉ', r.address],
            ['Nội dung', r.note],
            ['Trang', r.source],
        ] as [string, unknown][]
    )
        .filter(([, v]) => v)
        .map(
            ([k, v]) =>
                `<tr><td style="color:#6c716b;padding:4px 12px 4px 0;vertical-align:top">${k}</td><td>${esc(v)}</td></tr>`,
        )
        .join('')
    await send(
        payload,
        staffEmails(),
        `[${LEAD_LABEL[r.type] || r.type}] ${r.name || ''} · ${r.phone || ''}`,
        layout(
            LEAD_LABEL[r.type] || 'Yêu cầu mới',
            `<table style="font-size:14px">${rows}</table><p><a href="${site()}/admin/collections/requests/${r.id}">Xử lý yêu cầu</a></p>`,
        ),
    )
}
