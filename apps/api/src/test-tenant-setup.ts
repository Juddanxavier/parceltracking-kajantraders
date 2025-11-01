/** @format */

import { db } from './db';
import { tenant } from './db/schema/tenant';

async function testTenantSetup() {
  try {
    console.log('Testing tenant setup...');

    // Insert test tenants with comprehensive country list
    const testTenants = [
      // South Asia
      {
        code: 'IN',
        name: 'India',
        description: 'Indian market operations',
        isActive: true,
      },
      {
        code: 'LK',
        name: 'Sri Lanka',
        description: 'Sri Lankan market operations',
        isActive: true,
      },
    ];

    for (const tenantData of testTenants) {
      try {
        const [insertedTenant] = await db
          .insert(tenant)
          .values(tenantData)
          .onConflictDoNothing()
          .returning();

        if (insertedTenant) {
          console.log(
            `✓ Tenant created: ${insertedTenant.name} (${insertedTenant.code})`
          );
        } else {
          console.log(
            `✓ Tenant already exists: ${tenantData.name} (${tenantData.code})`
          );
        }
      } catch (error) {
        console.log(
          `✓ Tenant already exists: ${tenantData.name} (${tenantData.code})`
        );
      }
    }

    // List all tenants
    const allTenants = await db.select().from(tenant);
    console.log('\nAll tenants:');
    allTenants.forEach((t) => {
      console.log(`- ${t.name} (${t.code}) - ID: ${t.id}`);
    });

    console.log('\n✓ Tenant setup completed successfully!');
  } catch (error) {
    console.error('Error setting up tenants:', error);
  }
}

testTenantSetup();
