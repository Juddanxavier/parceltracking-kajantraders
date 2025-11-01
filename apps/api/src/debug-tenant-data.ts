/** @format */

import { db } from './db';
import { user } from './db/schema/user';
import { lead } from './db/schema/leads';
import { tenant } from './db/schema/tenant';
import { eq } from 'drizzle-orm';

async function debugTenantData() {
  try {
    console.log('🔍 Debugging tenant data...\n');

    // Check tenants
    const allTenants = await db.select().from(tenant);
    console.log(`📊 Tenants in database: ${allTenants.length}`);
    if (allTenants.length > 0) {
      console.log('Available tenants:');
      allTenants.slice(0, 5).forEach((t) => {
        console.log(`  - ${t.name} (${t.code}) - ID: ${t.id}`);
      });
      if (allTenants.length > 5) {
        console.log(`  ... and ${allTenants.length - 5} more`);
      }
    } else {
      console.log('❌ No tenants found! Run: npm run seed:tenants');
    }

    // Check users
    const allUsers = await db.select().from(user);
    console.log(`\n👥 Users in database: ${allUsers.length}`);
    if (allUsers.length > 0) {
      const usersWithTenant = allUsers.filter((u) => u.tenantId);
      const usersWithoutTenant = allUsers.filter((u) => !u.tenantId);

      console.log(`  - With tenant: ${usersWithTenant.length}`);
      console.log(`  - Without tenant: ${usersWithoutTenant.length}`);

      if (usersWithTenant.length > 0) {
        console.log('Sample users with tenants:');
        for (const u of usersWithTenant.slice(0, 3)) {
          const userTenant = allTenants.find((t) => t.id === u.tenantId);
          console.log(
            `  - ${u.name} → ${userTenant?.name || 'Unknown'} (${userTenant?.code || 'N/A'})`
          );
        }
      }
    }

    // Check leads
    const allLeads = await db.select().from(lead);
    console.log(`\n📦 Leads in database: ${allLeads.length}`);
    if (allLeads.length > 0) {
      const leadsWithTenant = allLeads.filter((l) => l.tenantId);
      const leadsWithoutTenant = allLeads.filter((l) => !l.tenantId);

      console.log(`  - With tenant: ${leadsWithTenant.length}`);
      console.log(`  - Without tenant: ${leadsWithoutTenant.length}`);
    }

    // Test the actual API query
    console.log('\n🧪 Testing API query (first 3 leads):');
    const testQuery = await db
      .select({
        id: lead.id,
        destination: lead.destination,
        origin: lead.origin,
        userName: user.name,
        userEmail: user.email,
        tenantName: tenant.name,
        tenantCode: tenant.code,
      })
      .from(lead)
      .leftJoin(user, eq(lead.userId, user.id))
      .leftJoin(tenant, eq(lead.tenantId, tenant.id))
      .limit(3);

    if (testQuery.length > 0) {
      console.log('Query results:');
      testQuery.forEach((result, index) => {
        console.log(`  ${index + 1}. ${result.destination} → ${result.origin}`);
        console.log(
          `     User: ${result.userName || 'Unknown'} (${result.userEmail || 'No email'})`
        );
        console.log(
          `     Country: ${result.tenantName || 'No country'} (${result.tenantCode || 'N/A'})`
        );
        console.log('');
      });
    } else {
      console.log('❌ No leads found in query results');
    }

    // Recommendations
    console.log('💡 Recommendations:');
    if (allTenants.length === 0) {
      console.log('  1. Run tenant seeding: npm run seed:tenants');
    }
    if (allUsers.length > 0 && allUsers.filter((u) => !u.tenantId).length > 0) {
      console.log('  2. Fix user tenant associations: npm run fix:tenants');
    }
    if (allLeads.length > 0 && allLeads.filter((l) => !l.tenantId).length > 0) {
      console.log('  3. Fix lead tenant associations: npm run fix:tenants');
    }
  } catch (error) {
    console.error('❌ Error debugging tenant data:', error);
  }
}

debugTenantData();
