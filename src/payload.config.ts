import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'
import { vi } from '@payloadcms/translations/languages/vi'
import { en } from '@payloadcms/translations/languages/en'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Categories } from './collections/Categories'
import { Products } from './collections/Products'
import { Projects } from './collections/Projects'
import { Orders } from './collections/Orders'
import { Requests } from './collections/Requests'
import { Coupons } from './collections/Coupons'
import { Customers } from './collections/Customers'
import { InventoryMovements } from './collections/InventoryMovements'
import { Payments } from './collections/Payments'
import { Quotes } from './collections/Quotes'
import { Settings } from './globals/Settings'
import { migrations } from './migrations'
import { seed } from './seed/seed'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
    serverURL: process.env.NEXT_PUBLIC_SITE_URL || '',
    admin: {
        user: Users.slug,
        importMap: { baseDir: path.resolve(dirname) },
        meta: { titleSuffix: ' – GreenHabitat Admin' },
        components: { beforeDashboard: ['/components/admin/SalesDashboard#SalesDashboard'] },
    },
    i18n: { supportedLanguages: { vi, en }, fallbackLanguage: 'vi' },
    collections: [
        Orders,
        Quotes,
        Requests,
        Customers,
        Payments,
        Coupons,
        Products,
        Categories,
        InventoryMovements,
        Projects,
        Media,
        Users,
    ],
    globals: [Settings],
    editor: lexicalEditor(),
    secret: process.env.PAYLOAD_SECRET || '',
    typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
    // SQLite. Dev syncs the schema automatically; production runs the migrations in src/migrations on startup.
    // After changing a collection/field: `pnpm payload migrate:create <name>`.
    db: sqliteAdapter({
        client: { url: process.env.DATABASE_URL || '' },
        prodMigrations: migrations,
    }),
    // Demo: SEED_ON_INIT=1 => load sample data automatically when the DB is empty.
    onInit: async (payload) => {
        if (process.env.SEED_ON_INIT !== '1') return
        const { totalDocs } = await payload.count({
            collection: 'categories',
            overrideAccess: true,
        })
        if (!totalDocs) await seed(payload)
    },
    // Email: SMTP when SMTP_HOST is set (Resend, SES, Gmail Workspace…); otherwise Payload writes emails to the log
    email: process.env.SMTP_HOST
        ? nodemailerAdapter({
              defaultFromAddress: process.env.EMAIL_FROM || 'no-reply@greenhabitat.vn',
              defaultFromName: 'GreenHabitat',
              transportOptions: {
                  host: process.env.SMTP_HOST,
                  port: Number(process.env.SMTP_PORT || 587),
                  secure: process.env.SMTP_PORT === '465',
                  auth: process.env.SMTP_USER
                      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
                      : undefined,
              },
          })
        : undefined,
    sharp,
    plugins: [],
})
