import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
    await db.run(sql`ALTER TABLE \`products\` ADD \`model3d_id\` integer REFERENCES media(id);`)
    await db.run(sql`ALTER TABLE \`products\` ADD \`ar_model_id\` integer REFERENCES media(id);`)
    await db.run(sql`ALTER TABLE \`products\` ADD \`layout\` text;`)
    await db.run(sql`CREATE INDEX \`products_model3d_idx\` ON \`products\` (\`model3d_id\`);`)
    await db.run(sql`CREATE INDEX \`products_ar_model_idx\` ON \`products\` (\`ar_model_id\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
    await db.run(sql`PRAGMA foreign_keys=OFF;`)
    await db.run(sql`CREATE TABLE \`__new_products\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`category_id\` integer NOT NULL,
  	\`sku\` text,
  	\`brand\` text,
  	\`origin\` text,
  	\`description\` text,
  	\`price\` numeric NOT NULL,
  	\`old_price\` numeric,
  	\`unit\` text DEFAULT 'm²' NOT NULL,
  	\`box_m2\` numeric,
  	\`stock\` numeric DEFAULT 0,
  	\`color\` text,
  	\`slug\` text NOT NULL,
  	\`published\` integer DEFAULT true,
  	\`featured\` integer,
  	\`texture\` text,
  	\`search_text\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`category_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
    await db.run(
        sql`INSERT INTO \`__new_products\`("id", "name", "category_id", "sku", "brand", "origin", "description", "price", "old_price", "unit", "box_m2", "stock", "color", "slug", "published", "featured", "texture", "search_text", "updated_at", "created_at") SELECT "id", "name", "category_id", "sku", "brand", "origin", "description", "price", "old_price", "unit", "box_m2", "stock", "color", "slug", "published", "featured", "texture", "search_text", "updated_at", "created_at" FROM \`products\`;`,
    )
    await db.run(sql`DROP TABLE \`products\`;`)
    await db.run(sql`ALTER TABLE \`__new_products\` RENAME TO \`products\`;`)
    await db.run(sql`PRAGMA foreign_keys=ON;`)
    await db.run(sql`CREATE INDEX \`products_category_idx\` ON \`products\` (\`category_id\`);`)
    await db.run(sql`CREATE UNIQUE INDEX \`products_slug_idx\` ON \`products\` (\`slug\`);`)
    await db.run(sql`CREATE INDEX \`products_search_text_idx\` ON \`products\` (\`search_text\`);`)
    await db.run(sql`CREATE INDEX \`products_updated_at_idx\` ON \`products\` (\`updated_at\`);`)
    await db.run(sql`CREATE INDEX \`products_created_at_idx\` ON \`products\` (\`created_at\`);`)
}
