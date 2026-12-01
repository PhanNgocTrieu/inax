import { cache } from 'react'
import type { Payload } from 'payload'
import type { Setting } from '@/payload-types'
import { payMethodAvailable } from '@/features/payments/availability'
import { payloadClient } from './payload'

/** Site settings (global) for a given Payload instance – used in route handlers, hooks and tests */
export async function fetchSettings(payload: Payload): Promise<Setting> {
    return payload.findGlobal({ slug: 'settings', depth: 0 })
}

/** Site settings for server components (cached per request) */
export const getSettings = cache(async (): Promise<Setting> =>
    (await payloadClient()).findGlobal({ slug: 'settings', depth: 0 }),
)

/** Public settings sent to the client */
export type PublicSettings = Pick<
    Setting,
    | 'legalName'
    | 'taxCode'
    | 'address'
    | 'hotline'
    | 'zalo'
    | 'email'
    | 'hours'
    | 'mapEmbed'
    | 'mapLink'
    | 'brands'
    | 'freeShipThreshold'
    | 'innerCityFee'
    | 'provinceFee'
    | 'codLimit'
    | 'depositPercent'
    | 'enabledPayments'
>

export const publicSettings = (s: Setting): PublicSettings => ({
    legalName: s.legalName,
    taxCode: s.taxCode,
    address: s.address,
    hotline: s.hotline,
    zalo: s.zalo,
    email: s.email,
    hours: s.hours,
    mapEmbed: s.mapEmbed,
    mapLink: s.mapLink,
    brands: s.brands,
    freeShipThreshold: s.freeShipThreshold,
    innerCityFee: s.innerCityFee,
    provinceFee: s.provinceFee,
    codLimit: s.codLimit,
    depositPercent: s.depositPercent,
    // Hide online gateways without configured keys (unless the mock gateway is enabled)
    enabledPayments: (s.enabledPayments || []).filter((m) => payMethodAvailable(m)),
})
