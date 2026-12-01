import { cache } from 'react'
import { getPayload } from 'payload'
import config from '@payload-config'

/** Payload Local API client (cached per request in server components) */
export const payloadClient = cache(() => getPayload({ config }))
