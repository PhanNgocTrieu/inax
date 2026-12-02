import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'
import { vi } from '@payloadcms/translations/languages/vi'
import { en } from '@payloadcms/translations/languages/en'

import { Users } from './payload/collections/Users'
import { Media } from './payload/collections/Media'
import { Categories } from './payload/collections/Categories'
import { Products } from './payload/collections/Products'
import { Projects } from './payload/collections/Projects'
import { Orders } from './payload/collections/Orders'
import { Requests } from './payload/collections/Requests'
import { Coupons } from './payload/collections/Coupons'
import { Customers } from './payload/collections/Customers'
import { InventoryMovements } from './payload/collections/InventoryMovements'
import { Payments } from './payload/collections/Payments'
import { Quotes } from './payload/collections/Quotes'
import { Settings } from './payload/globals/Settings'
import { migrations } from './payload/migrations'
import { seed } from './payload/seed/seed'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
    serverURL: process.env.NEXT_PUBLIC_SITE_URL || '',
    admin: {
        user: Users.slug,
        importMap: { baseDir: path.resolve(dirname) },
        meta: { titleSuffix: ' – GreenHabitat Admin' },
        components: {
            beforeDashboard: ['/payload/admin/SalesDashboard#SalesDashboard'],
            beforeNavLinks: ['/payload/admin/Brand#NavBrand'],
            graphics: { Icon: '/payload/admin/Brand#Icon', Logo: '/payload/admin/Brand#Logo' },
            providers: ['/payload/admin/AdminTheme#AdminTheme'],
        },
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
    // SQLite. Dev syncs the schema automatically; production runs the migrations in src/payload/migrations on startup.
    // After changing a collection/field: `pnpm payload migrate:create <name>`.
    db: sqliteAdapter({
        client: { url: process.env.DATABASE_URL || '' },
        migrationDir: path.resolve(dirname, 'payload/migrations'),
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
