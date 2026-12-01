import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
    await db.run(sql`CREATE TABLE \`orders_status_history\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`from\` text,
  	\`to\` text,
  	\`by\` text,
  	\`at\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
    await db.run(
        sql`CREATE INDEX \`orders_status_history_order_idx\` ON \`orders_status_history\` (\`_order\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`orders_status_history_parent_id_idx\` ON \`orders_status_history\` (\`_parent_id\`);`,
    )
    await db.run(sql`CREATE TABLE \`quotes_items\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`product_id\` integer NOT NULL,
  	\`size\` text,
  	\`finish\` text,
  	\`qty\` numeric NOT NULL,
  	\`custom_price\` numeric,
  	\`unit_price\` numeric,
  	\`line_total\` numeric,
  	\`name\` text,
  	\`unit\` text,
  	FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`quotes\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
    await db.run(sql`CREATE INDEX \`quotes_items_order_idx\` ON \`quotes_items\` (\`_order\`);`)
    await db.run(
        sql`CREATE INDEX \`quotes_items_parent_id_idx\` ON \`quotes_items\` (\`_parent_id\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`quotes_items_product_idx\` ON \`quotes_items\` (\`product_id\`);`,
    )
    await db.run(sql`CREATE TABLE \`quotes\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`code\` text,
  	\`status\` text DEFAULT 'draft' NOT NULL,
  	\`valid_until\` text,
  	\`request_id\` integer,
  	\`customer_id\` integer,
  	\`order_id\` integer,
  	\`customer_name\` text NOT NULL,
  	\`customer_phone\` text NOT NULL,
  	\`customer_email\` text,
  	\`project_name\` text,
  	\`discount_percent\` numeric DEFAULT 0,
  	\`shipping_fee\` numeric DEFAULT 0,
  	\`deposit_percent\` numeric DEFAULT 30,
  	\`subtotal\` numeric,
  	\`total\` numeric,
  	\`terms\` text DEFAULT 'Giá đã gồm VAT. Giao hàng theo tiến độ công trình. Báo giá có hiệu lực đến ngày ghi trên.',
  	\`internal_note\` text,
  	\`access_token\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`request_id\`) REFERENCES \`requests\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`customer_id\`) REFERENCES \`customers\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
    await db.run(sql`CREATE UNIQUE INDEX \`quotes_code_idx\` ON \`quotes\` (\`code\`);`)
    await db.run(sql`CREATE INDEX \`quotes_request_idx\` ON \`quotes\` (\`request_id\`);`)
    await db.run(sql`CREATE INDEX \`quotes_customer_idx\` ON \`quotes\` (\`customer_id\`);`)
    await db.run(sql`CREATE INDEX \`quotes_order_idx\` ON \`quotes\` (\`order_id\`);`)
    await db.run(sql`CREATE INDEX \`quotes_updated_at_idx\` ON \`quotes\` (\`updated_at\`);`)
    await db.run(sql`CREATE INDEX \`quotes_created_at_idx\` ON \`quotes\` (\`created_at\`);`)
    await db.run(sql`CREATE TABLE \`requests_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`products_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`requests\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`products_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
    await db.run(sql`CREATE INDEX \`requests_rels_order_idx\` ON \`requests_rels\` (\`order\`);`)
    await db.run(
        sql`CREATE INDEX \`requests_rels_parent_idx\` ON \`requests_rels\` (\`parent_id\`);`,
    )
    await db.run(sql`CREATE INDEX \`requests_rels_path_idx\` ON \`requests_rels\` (\`path\`);`)
    await db.run(
        sql`CREATE INDEX \`requests_rels_products_id_idx\` ON \`requests_rels\` (\`products_id\`);`,
    )
    await db.run(sql`CREATE TABLE \`customers\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`phone\` text NOT NULL,
  	\`email\` text,
  	\`type\` text DEFAULT 'retail',
  	\`company\` text,
  	\`tax_code\` text,
  	\`address\` text,
  	\`note\` text,
  	\`order_count\` numeric DEFAULT 0,
  	\`total_spent\` numeric DEFAULT 0,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
    await db.run(sql`CREATE UNIQUE INDEX \`customers_phone_idx\` ON \`customers\` (\`phone\`);`)
    await db.run(sql`CREATE INDEX \`customers_updated_at_idx\` ON \`customers\` (\`updated_at\`);`)
    await db.run(sql`CREATE INDEX \`customers_created_at_idx\` ON \`customers\` (\`created_at\`);`)
    await db.run(sql`CREATE TABLE \`payments\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order_id\` integer NOT NULL,
  	\`order_code\` text NOT NULL,
  	\`provider\` text NOT NULL,
  	\`amount\` numeric NOT NULL,
  	\`status\` text NOT NULL,
  	\`transaction_id\` text NOT NULL,
  	\`dedupe_key\` text NOT NULL,
  	\`raw\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
    await db.run(sql`CREATE INDEX \`payments_order_idx\` ON \`payments\` (\`order_id\`);`)
    await db.run(sql`CREATE INDEX \`payments_order_code_idx\` ON \`payments\` (\`order_code\`);`)
    await db.run(
        sql`CREATE UNIQUE INDEX \`payments_dedupe_key_idx\` ON \`payments\` (\`dedupe_key\`);`,
    )
    await db.run(sql`CREATE INDEX \`payments_updated_at_idx\` ON \`payments\` (\`updated_at\`);`)
    await db.run(sql`CREATE INDEX \`payments_created_at_idx\` ON \`payments\` (\`created_at\`);`)
    await db.run(sql`CREATE TABLE \`inventory_movements\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`product_id\` integer NOT NULL,
  	\`qty\` numeric NOT NULL,
  	\`reason\` text NOT NULL,
  	\`order_code\` text,
  	\`note\` text,
  	\`by_id\` integer,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`by_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
    await db.run(
        sql`CREATE INDEX \`inventory_movements_product_idx\` ON \`inventory_movements\` (\`product_id\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`inventory_movements_by_idx\` ON \`inventory_movements\` (\`by_id\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`inventory_movements_updated_at_idx\` ON \`inventory_movements\` (\`updated_at\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`inventory_movements_created_at_idx\` ON \`inventory_movements\` (\`created_at\`);`,
    )
    // Move old payment history (orders.payments array) into the payments ledger before dropping the old table
    await db.run(sql`INSERT OR IGNORE INTO \`payments\` (\`order_id\`, \`order_code\`, \`provider\`, \`amount\`, \`status\`, \`transaction_id\`, \`dedupe_key\`, \`raw\`, \`created_at\`, \`updated_at\`)
    SELECT p.\`_parent_id\`, o.\`code\`, COALESCE(p.\`provider\`, 'unknown'), COALESCE(p.\`amount\`, 0),
      CASE WHEN p.\`status\` = 'success' THEN 'success' ELSE 'failed' END,
      COALESCE(p.\`transaction_id\`, 'legacy-' || p.\`id\`),
      COALESCE(p.\`provider\`, 'unknown') || ':' || COALESCE(p.\`transaction_id\`, 'legacy-' || p.\`id\`),
      p.\`raw\`, COALESCE(p.\`at\`, o.\`created_at\`), COALESCE(p.\`at\`, o.\`created_at\`)
    FROM \`orders_payments\` p JOIN \`orders\` o ON o.\`id\` = p.\`_parent_id\`;`)
    await db.run(sql`DROP TABLE \`orders_payments\`;`)
    await db.run(sql`ALTER TABLE \`orders\` ADD \`stock_committed\` integer DEFAULT false;`)
    await db.run(sql`ALTER TABLE \`orders\` ADD \`coupon_counted\` integer DEFAULT false;`)
    await db.run(sql`ALTER TABLE \`orders\` ADD \`customer_id\` integer REFERENCES customers(id);`)
    await db.run(sql`ALTER TABLE \`orders\` ADD \`quote_id\` integer REFERENCES quotes(id);`)
    await db.run(sql`CREATE INDEX \`orders_status_idx\` ON \`orders\` (\`status\`);`)
    await db.run(sql`CREATE INDEX \`orders_customer_idx\` ON \`orders\` (\`customer_id\`);`)
    await db.run(sql`CREATE INDEX \`orders_quote_idx\` ON \`orders\` (\`quote_id\`);`)
    await db.run(
        sql`ALTER TABLE \`requests\` ADD \`customer_id\` integer REFERENCES customers(id);`,
    )
    await db.run(sql`ALTER TABLE \`requests\` ADD \`source\` text;`)
    await db.run(sql`CREATE INDEX \`requests_customer_idx\` ON \`requests\` (\`customer_id\`);`)
    await db.run(sql`ALTER TABLE \`coupons\` ADD \`starts_at\` text;`)
    await db.run(sql`ALTER TABLE \`products\` ADD \`search_text\` text;`)
    await db.run(sql`CREATE INDEX \`products_search_text_idx\` ON \`products\` (\`search_text\`);`)
    await db.run(
        sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`quotes_id\` integer REFERENCES quotes(id);`,
    )
    await db.run(
        sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`customers_id\` integer REFERENCES customers(id);`,
    )
    await db.run(
        sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`payments_id\` integer REFERENCES payments(id);`,
    )
    await db.run(
        sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`inventory_movements_id\` integer REFERENCES inventory_movements(id);`,
    )
    await db.run(
        sql`CREATE INDEX \`payload_locked_documents_rels_quotes_id_idx\` ON \`payload_locked_documents_rels\` (\`quotes_id\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`payload_locked_documents_rels_customers_id_idx\` ON \`payload_locked_documents_rels\` (\`customers_id\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`payload_locked_documents_rels_payments_id_idx\` ON \`payload_locked_documents_rels\` (\`payments_id\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`payload_locked_documents_rels_inventory_movements_id_idx\` ON \`payload_locked_documents_rels\` (\`inventory_movements_id\`);`,
    )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
    await db.run(sql`CREATE TABLE \`orders_payments\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`provider\` text,
  	\`amount\` numeric,
  	\`status\` text,
  	\`transaction_id\` text,
  	\`at\` text,
  	\`raw\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
    await db.run(
        sql`CREATE INDEX \`orders_payments_order_idx\` ON \`orders_payments\` (\`_order\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`orders_payments_parent_id_idx\` ON \`orders_payments\` (\`_parent_id\`);`,
    )
    await db.run(sql`DROP TABLE \`orders_status_history\`;`)
    await db.run(sql`DROP TABLE \`quotes_items\`;`)
    await db.run(sql`DROP TABLE \`quotes\`;`)
    await db.run(sql`DROP TABLE \`requests_rels\`;`)
    await db.run(sql`DROP TABLE \`customers\`;`)
    await db.run(sql`DROP TABLE \`payments\`;`)
    await db.run(sql`DROP TABLE \`inventory_movements\`;`)
    await db.run(sql`PRAGMA foreign_keys=OFF;`)
    await db.run(sql`CREATE TABLE \`__new_orders\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`code\` text NOT NULL,
  	\`status\` text DEFAULT 'pending_payment' NOT NULL,
  	\`payment_method\` text,
  	\`shipping_method\` text,
  	\`customer_name\` text NOT NULL,
  	\`customer_phone\` text NOT NULL,
  	\`customer_email\` text,
  	\`province\` text,
  	\`ward\` text,
  	\`address\` text,
  	\`note\` text,
  	\`vat_enabled\` integer,
  	\`vat_company\` text,
  	\`vat_tax_code\` text,
  	\`vat_address\` text,
  	\`subtotal\` numeric NOT NULL,
  	\`discount\` numeric DEFAULT 0,
  	\`coupon_code\` text,
  	\`shipping_fee\` numeric DEFAULT 0,
  	\`total\` numeric NOT NULL,
  	\`amount_due\` numeric,
  	\`paid_amount\` numeric DEFAULT 0,
  	\`access_token\` text,
  	\`internal_note\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
    await db.run(
        sql`INSERT INTO \`__new_orders\`("id", "code", "status", "payment_method", "shipping_method", "customer_name", "customer_phone", "customer_email", "province", "ward", "address", "note", "vat_enabled", "vat_company", "vat_tax_code", "vat_address", "subtotal", "discount", "coupon_code", "shipping_fee", "total", "amount_due", "paid_amount", "access_token", "internal_note", "updated_at", "created_at") SELECT "id", "code", "status", "payment_method", "shipping_method", "customer_name", "customer_phone", "customer_email", "province", "ward", "address", "note", "vat_enabled", "vat_company", "vat_tax_code", "vat_address", "subtotal", "discount", "coupon_code", "shipping_fee", "total", "amount_due", "paid_amount", "access_token", "internal_note", "updated_at", "created_at" FROM \`orders\`;`,
    )
    await db.run(sql`DROP TABLE \`orders\`;`)
    await db.run(sql`ALTER TABLE \`__new_orders\` RENAME TO \`orders\`;`)
    await db.run(sql`PRAGMA foreign_keys=ON;`)
    await db.run(sql`CREATE UNIQUE INDEX \`orders_code_idx\` ON \`orders\` (\`code\`);`)
    await db.run(sql`CREATE INDEX \`orders_updated_at_idx\` ON \`orders\` (\`updated_at\`);`)
    await db.run(sql`CREATE INDEX \`orders_created_at_idx\` ON \`orders\` (\`created_at\`);`)
    await db.run(sql`CREATE TABLE \`__new_requests\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`type\` text NOT NULL,
  	\`status\` text DEFAULT 'new',
  	\`assignee_id\` integer,
  	\`name\` text,
  	\`phone\` text,
  	\`email\` text,
  	\`customer_type\` text,
  	\`project_type\` text,
  	\`topic\` text,
  	\`products\` text,
  	\`area\` numeric,
  	\`timeline\` text,
  	\`visit_date\` text,
  	\`address\` text,
  	\`note\` text,
  	\`internal_note\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`assignee_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
    await db.run(
        sql`INSERT INTO \`__new_requests\`("id", "type", "status", "assignee_id", "name", "phone", "email", "customer_type", "project_type", "topic", "products", "area", "timeline", "visit_date", "address", "note", "internal_note", "updated_at", "created_at") SELECT "id", "type", "status", "assignee_id", "name", "phone", "email", "customer_type", "project_type", "topic", "products", "area", "timeline", "visit_date", "address", "note", "internal_note", "updated_at", "created_at" FROM \`requests\`;`,
    )
    await db.run(sql`DROP TABLE \`requests\`;`)
    await db.run(sql`ALTER TABLE \`__new_requests\` RENAME TO \`requests\`;`)
    await db.run(sql`CREATE INDEX \`requests_assignee_idx\` ON \`requests\` (\`assignee_id\`);`)
    await db.run(sql`CREATE INDEX \`requests_updated_at_idx\` ON \`requests\` (\`updated_at\`);`)
    await db.run(sql`CREATE INDEX \`requests_created_at_idx\` ON \`requests\` (\`created_at\`);`)
    await db.run(sql`CREATE TABLE \`__new_payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`orders_id\` integer,
  	\`requests_id\` integer,
  	\`coupons_id\` integer,
  	\`products_id\` integer,
  	\`categories_id\` integer,
  	\`projects_id\` integer,
  	\`media_id\` integer,
  	\`users_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`orders_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`requests_id\`) REFERENCES \`requests\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`coupons_id\`) REFERENCES \`coupons\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`products_id\`) REFERENCES \`products\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`categories_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`projects_id\`) REFERENCES \`projects\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`media_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
    await db.run(
        sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "orders_id", "requests_id", "coupons_id", "products_id", "categories_id", "projects_id", "media_id", "users_id") SELECT "id", "order", "parent_id", "path", "orders_id", "requests_id", "coupons_id", "products_id", "categories_id", "projects_id", "media_id", "users_id" FROM \`payload_locked_documents_rels\`;`,
    )
    await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
    await db.run(
        sql`ALTER TABLE \`__new_payload_locked_documents_rels\` RENAME TO \`payload_locked_documents_rels\`;`,
    )
    await db.run(
        sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`payload_locked_documents_rels_orders_id_idx\` ON \`payload_locked_documents_rels\` (\`orders_id\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`payload_locked_documents_rels_requests_id_idx\` ON \`payload_locked_documents_rels\` (\`requests_id\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`payload_locked_documents_rels_coupons_id_idx\` ON \`payload_locked_documents_rels\` (\`coupons_id\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`payload_locked_documents_rels_products_id_idx\` ON \`payload_locked_documents_rels\` (\`products_id\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`payload_locked_documents_rels_categories_id_idx\` ON \`payload_locked_documents_rels\` (\`categories_id\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`payload_locked_documents_rels_projects_id_idx\` ON \`payload_locked_documents_rels\` (\`projects_id\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`payload_locked_documents_rels_media_id_idx\` ON \`payload_locked_documents_rels\` (\`media_id\`);`,
    )
    await db.run(
        sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`,
    )
    await db.run(sql`DROP INDEX \`products_search_text_idx\`;`)
    await db.run(sql`ALTER TABLE \`products\` DROP COLUMN \`search_text\`;`)
    await db.run(sql`ALTER TABLE \`coupons\` DROP COLUMN \`starts_at\`;`)
}
