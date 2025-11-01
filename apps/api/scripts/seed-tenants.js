const { Pool } = require('pg');

async function seedTenants() {
    const pool = new Pool({
        connectionString: process.env.DATABASE_URL,
    });

    try {
        const client = await pool.connect();

        // Insert comprehensive tenant list
        await client.query(`
      INSERT INTO "tenant" ("id", "code", "name", "description", "is_active") VALUES
        -- South Asia
        (gen_random_uuid(), 'IN', 'India', 'Indian market operations', true),
        (gen_random_uuid(), 'LK', 'Sri Lanka', 'Sri Lankan market operations', true),
        (gen_random_uuid(), 'PK', 'Pakistan', 'Pakistani market operations', true),
        (gen_random_uuid(), 'BD', 'Bangladesh', 'Bangladeshi market operations', true),
        -- Southeast Asia
        (gen_random_uuid(), 'SG', 'Singapore', 'Singapore market operations', true),
        (gen_random_uuid(), 'MY', 'Malaysia', 'Malaysian market operations', true),
        (gen_random_uuid(), 'TH', 'Thailand', 'Thai market operations', true),
        (gen_random_uuid(), 'ID', 'Indonesia', 'Indonesian market operations', true),
        (gen_random_uuid(), 'PH', 'Philippines', 'Philippine market operations', true),
        (gen_random_uuid(), 'VN', 'Vietnam', 'Vietnamese market operations', true),
        -- East Asia
        (gen_random_uuid(), 'CN', 'China', 'Chinese market operations', true),
        (gen_random_uuid(), 'JP', 'Japan', 'Japanese market operations', true),
        (gen_random_uuid(), 'KR', 'South Korea', 'South Korean market operations', true),
        (gen_random_uuid(), 'HK', 'Hong Kong', 'Hong Kong market operations', true),
        -- Middle East
        (gen_random_uuid(), 'AE', 'United Arab Emirates', 'UAE market operations', true),
        (gen_random_uuid(), 'SA', 'Saudi Arabia', 'Saudi Arabian market operations', true),
        (gen_random_uuid(), 'QA', 'Qatar', 'Qatari market operations', true),
        -- Europe
        (gen_random_uuid(), 'GB', 'United Kingdom', 'UK market operations', true),
        (gen_random_uuid(), 'DE', 'Germany', 'German market operations', true),
        (gen_random_uuid(), 'FR', 'France', 'French market operations', true),
        (gen_random_uuid(), 'NL', 'Netherlands', 'Dutch market operations', true),
        -- North America
        (gen_random_uuid(), 'US', 'United States', 'US market operations', true),
        (gen_random_uuid(), 'CA', 'Canada', 'Canadian market operations', true),
        -- Oceania
        (gen_random_uuid(), 'AU', 'Australia', 'Australian market operations', true),
        (gen_random_uuid(), 'NZ', 'New Zealand', 'New Zealand market operations', true)
      ON CONFLICT ("code") DO NOTHING;
    `);

        console.log('✓ Tenants seeded successfully');

        // Check if there are any users with tenant codes that need migration
        const userResult = await client.query(`
      SELECT COUNT(*) as count FROM "user" 
      WHERE "tenant_id" IN (SELECT "code" FROM "tenant")
    `);

        if (parseInt(userResult.rows[0].count) > 0) {
            // Update user table to use tenant IDs instead of codes
            await client.query(`
        UPDATE "user" 
        SET "tenant_id" = (
          SELECT "id" FROM "tenant" WHERE "code" = "user"."tenant_id"
        )
        WHERE "tenant_id" IN (SELECT "code" FROM "tenant");
      `);
            console.log('✓ User tenant references updated');
        }

        // Check if there are any leads with tenant codes that need migration
        const leadResult = await client.query(`
      SELECT COUNT(*) as count FROM "leads" 
      WHERE "tenant_id" IN (SELECT "code" FROM "tenant")
    `);

        if (parseInt(leadResult.rows[0].count) > 0) {
            // Update leads table to use tenant IDs instead of codes  
            await client.query(`
        UPDATE "leads"
        SET "tenant_id" = (
          SELECT "id" FROM "tenant" WHERE "code" = "leads"."tenant_id"
        )
        WHERE "tenant_id" IN (SELECT "code" FROM "tenant");
      `);
            console.log('✓ Lead tenant references updated');
        }

        client.release();
        console.log('✓ Tenant migration completed successfully');
    } catch (error) {
        console.error('Error seeding tenants:', error);
        process.exit(1);
    } finally {
        await pool.end();
    }
}

seedTenants();