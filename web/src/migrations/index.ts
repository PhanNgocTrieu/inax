import * as migration_20261112_182750_initial from './20261112_182750_initial'
import * as migration_20261130_184016_sales_ledger_customers_quotes from './20261130_184016_sales_ledger_customers_quotes'
import * as migration_20261130_191134_product_3d_fields from './20261130_191134_product_3d_fields'

export const migrations = [
    {
        up: migration_20261112_182750_initial.up,
        down: migration_20261112_182750_initial.down,
        name: '20261112_182750_initial',
    },
    {
        up: migration_20261130_184016_sales_ledger_customers_quotes.up,
        down: migration_20261130_184016_sales_ledger_customers_quotes.down,
        name: '20261130_184016_sales_ledger_customers_quotes',
    },
    {
        up: migration_20261130_191134_product_3d_fields.up,
        down: migration_20261130_191134_product_3d_fields.down,
        name: '20261130_191134_product_3d_fields',
    },
]
