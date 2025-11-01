/** @format */

import { db } from './db';
import { user } from './db/schema/user';
import { lead } from './db/schema/leads';
import { tenant } from './db/schema/tenant';
import { eq, isNull, and } from 'drizzle-orm';

async function fixTenantAssociations() {
  try {
    console.log('🔧 Fixing tenant associations...');

    // First, let's check what tenants we have
    const allTenants = await db.select().from(tenant);
    console.log(`📊 Found ${allTenants.length} tenants in database`);

    if (allTenants.length === 0) {
      console.log('❌ No tenants found! Please run tenant seeding first.');
      console.log('Run: npm run seed:tenants');
      return;
    }

    // Show available tenants
    console.log('\n🌍 Available tenants:');
    allTenants.forEach((t) => {
      console.log(`  - ${t.name} (${t.code}) - ID: ${t.id}`);
    });

    // Get a default tenant (let's use India as default for this example)
    const defaultTenant =
      allTenants.find((t) => t.code === 'IN') || allTenants[0];
    console.log(
      `\n🎯 Using default tenant: ${defaultTenant.name} (${defaultTenant.code})`
    );

    // Fix users without tenant associations
    const usersWithoutTenant = await db
      .select()
      .from(user)
      .where(isNull(user.tenantId));

    console.log(
      `\n👥 Found ${usersWithoutTenant.length} users without tenant associations`
    );

    if (usersWithoutTenant.length > 0) {
      // Assign default tenant to users without tenant
      const updatedUsers = await db
        .update(user)
        .set({ tenantId: defaultTenant.id })
        .where(isNull(user.tenantId))
        .returning({ id: user.id, name: user.name });

      console.log(
        `✅ Updated ${updatedUsers.length} users with default tenant`
      );
      updatedUsers.forEach((u) => {
        console.log(`  - ${u.name} (${u.id})`);
      });
    }

    // Fix leads without tenant associations
    const leadsWithoutTenant = await db
      .select()
      .from(lead)
      .where(isNull(lead.tenantId));

    console.log(
      `\n📦 Found ${leadsWithoutTenant.length} leads without tenant associations`
    );

    if (leadsWithoutTenant.length > 0) {
      // Assign default tenant to leads without tenant
      const updatedLeads = await db
        .update(lead)
        .set({ tenantId: defaultTenant.id })
        .where(isNull(lead.tenantId))
        .returning({ id: lead.id, destination: lead.destination });

      console.log(
        `✅ Updated ${updatedLeads.length} leads with default tenant`
      );
      updatedLeads.forEach((l) => {
        console.log(`  - ${l.destination} (${l.id})`);
      });
    }

    // Alternative: Assign leads to their creator's tenant
    console.log('\n🔄 Syncing lead tenants with their creators...');

    const leadsWithUserTenant = await db
      .select({
        leadId: lead.id,
        leadDestination: lead.destination,
        userTenantId: user.tenantId,
        userName: user.name,
      })
      .from(lead)
      .leftJoin(user, eq(lead.userId, user.id))
      .where(and(isNull(lead.tenantId), eq(user.tenantId, defaultTenant.id)));

    if (leadsWithUserTenant.length > 0) {
      for (const leadInfo of leadsWithUserTenant) {
        if (leadInfo.userTenantId) {
          await db
            .update(lead)
            .set({ tenantId: leadInfo.userTenantId })
            .where(eq(lead.id, leadInfo.leadId));

          console.log(
            `  ✅ Synced lead "${leadInfo.leadDestination}" with user "${leadInfo.userName}" tenant`
          );
        }
      }
    }

    // Final verification
    console.log('\n📊 Final verification:');

    const usersWithTenant = await db
      .select()
      .from(user)
      .where(eq(user.tenantId, defaultTenant.id));

    const leadsWithTenant = await db
      .select()
      .from(lead)
      .where(eq(lead.tenantId, defaultTenant.id));

    console.log(`✅ Users with tenant: ${usersWithTenant.length}`);
    console.log(`✅ Leads with tenant: ${leadsWithTenant.length}`);

    // Test the API query
    console.log('\n🧪 Testing API query...');
    const testLeads = await db
      .select({
        id: lead.id,
        destination: lead.destination,
        userName: user.name,
        userEmail: user.email,
        tenantName: tenant.name,
        tenantCode: tenant.code,
      })
      .from(lead)
      .leftJoin(user, eq(lead.userId, user.id))
      .leftJoin(tenant, eq(lead.tenantId, tenant.id))
      .limit(3);

    console.log('Sample leads with tenant info:');
    testLeads.forEach((l) => {
      console.log(
        `  - ${l.destination} | User: ${l.userName} | Country: ${l.tenantName} (${l.tenantCode})`
      );
    });

    console.log('\n🎉 Tenant association fix completed successfully!');
  } catch (error) {
    console.error('❌ Error fixing tenant associations:', error);
  }
}

fixTenantAssociations();
