import { vnpayEnabled } from './gateways/vnpay'
import { momoEnabled } from './gateways/momo'
import { zalopayEnabled } from './gateways/zalopay'

/** The mock gateway is enabled only in dev, or in a demo with PAYMENT_MOCK=1 */
export const mockAllowed = () =>
    process.env.PAYMENT_MOCK === '1' || process.env.NODE_ENV !== 'production'

/** Whether a method is usable right now (online gateways need API keys, or the mock gateway) */
export function payMethodAvailable(pay: string) {
    if (pay === 'vnpay' || pay === 'card') return vnpayEnabled() || mockAllowed()
    if (pay === 'momo') return momoEnabled() || mockAllowed()
    if (pay === 'zalopay') return zalopayEnabled() || mockAllowed()
    return true
}
