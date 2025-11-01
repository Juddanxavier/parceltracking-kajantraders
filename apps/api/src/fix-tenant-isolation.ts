/** @format */

import { db } from './db';
import { user } from './db/schema/user';
import { lead } from './db/schema/leads';
import { tenant } from './db/schema/tenant';
import { eq, and, isNull } from 'drizzle-orm';

async function fixTenantIsolation() {
  try {
    console.log('🔧 Fixing tenant isolation issues...\n');

    // First, let's understand the current state
    const allUsers = await db.select().from(user);
    const allLeads = await db.select().from(lead);
    const allTenants = await db.select().from(tenant);

    console.log(`📊 Current state:`);
    console.log(`  - Users: ${allUsers.length}`);
    console.log(`  - Leads: ${allLeads.length}`);
    console.log(`  - Tenants: ${allTenants.length}`);

    // Check for users without tenants
    const usersWithoutTenant = allUsers.filter((u) => !u.tenantId);
    console.log(`  - Users without tenant: ${usersWithoutTenant.length}`);

    // Check for leads without tenants
    const leadsWithoutTenant = allLeads.filter((l) => !l.tenantId);
    console.log(`  - Leads without tenant: ${leadsWithoutTenant.length}`);

    // Option 1: Create a "Global" tenant for cross-tenant access
    console.log('\n🌍 Creating global tenant for cross-tenant access...');

    const globalTenant = {
      code: 'GLOBAL',
      name: 'Global Operations',
      description: 'Global access for admin users and cross-tenant operations',
      isActive: true,
    };

    let globalTenantRecord;
    try {
      [globalTenantRecord] = await db
        .insert(tenant)
        .values(globalTenant)
        .onConflictDoNothing()
        .returning();

      if (globalTenantRecord) {
        console.log(`✅ Created global tenant: ${globalTenantRecord.id}`);
      } else {
        // Get existing global tenant
        const existing = await db
          .select()
          .from(tenant)
          .where(eq(tenant.code, 'GLOBAL'))
          .limit(1);
        globalTenantRecord = existing[0];
        console.log(
          `✅ Using existing global tenant: ${globalTenantRecord.id}`
        );
      }
    } catch (error) {
      console.log('ℹ️ Global tenant already exists, fetching...');
      const existing = await db
        .select()
        .from(tenant)
        .where(eq(tenant.code, 'GLOBAL'))
        .limit(1);
      globalTenantRecord = existing[0];
    }

    // Option 2: Create admin users with global access
    console.log('\n👑 Setting up admin users with global access...');

    const adminUsers = allUsers.filter((u) => u.role === 'admin');
    console.log(`Found ${adminUsers.length} admin users`);

    if (adminUsers.length > 0) {
      for (const admin of adminUsers) {
        if (!admin.tenantId) {
          await db
            .update(user)
            .set({ tenantId: globalTenantRecord.id })
            .where(eq(user.id, admin.id));
          console.log(`✅ Assigned global tenant to admin: ${admin.name}`);
        }
      }
    } else {
      console.log('⚠️ No admin users found. Consider creating an admin user.');
    }

    // Option 3: Fix regular users with default tenant
    console.log('\n👥 Fixing regular users without tenant...');

    const defaultTenant =
      allTenants.find((t) => t.code === 'IN') || allTenants[0];
    if (defaultTenant && usersWithoutTenant.length > 0) {
      const regularUsersWithoutTenant = usersWithoutTenant.filter(
        (u) => u.role !== 'admin'
      );

      if (regularUsersWithoutTenant.length > 0) {
        for (const user_record of regularUsersWithoutTenant) {
          await db
            .update(user)
            .set({ tenantId: defaultTenant.id })
            .where(eq(user.id, user_record.id));
        }
        console.log(
          `✅ Assigned default tenant (${defaultTenant.name}) to ${regularUsersWithoutTenant.length} users`
        );
      }
    }

    // Option 4: Fix leads without tenant (assign to creator's tenant)
    console.log('\n📦 Fixing leads without tenant...');

    if (leadsWithoutTenant.length > 0) {
      for (const lead_record of leadsWithoutTenant) {
        const creator = allUsers.find((u) => u.id === lead_record.userId);
        if (creator && creator.tenantId) {
          await db
            .update(lead)
            .set({ tenantId: creator.tenantId })
            .where(eq(lead.id, lead_record.id));
        }
      }
      console.log(`✅ Fixed ${leadsWithoutTenant.length} leads without tenant`);
    }

    // Option 5: Create a super admin user if none exists
    console.log('\n🦸 Checking for super admin...');

    const superAdmins = allUsers.filter(
      (u) => u.role === 'admin' && u.tenantId === globalTenantRecord.id
    );
    if (superAdmins.length === 0) {
      console.log('⚠️ No super admin found with global access.');
      console.log(
        '💡 Consider creating a super admin user with global tenant access.'
      );
      console.log('   This user will be able to see leads from all tenants.');
    } else {
      console.log(
        `✅ Found ${superAdmins.length} super admin(s) with global access`
      );
    }

    // Final verification
    console.log('\n📊 Final verification:');

    const updatedUsers = await db.select().from(user);
    const updatedLeads = await db.select().from(lead);

    const usersWithTenant = updatedUsers.filter((u) => u.tenantId);
    const leadsWithTenant = updatedLeads.filter((l) => l.tenantId);

    console.log(
      `✅ Users with tenant: ${usersWithTenant.length}/${updatedUsers.length}`
    );
    console.log(
      `✅ Leads with tenant: ${leadsWithTenant.length}/${updatedLeads.length}`
    );

    // Show tenant distribution
    console.log('\n🌍 Tenant distribution:');
    const tenantCounts = new Map();

    for (const user_record of usersWithTenant) {
      const tenant_record = allTenants.find(
        (t) => t.id === user_record.tenantId
      ) || { name: 'Unknown', code: 'UNK' };
      const key = `${tenant_record.name} (${tenant_record.code})`;
      tenantCounts.set(key, (tenantCounts.get(key) || 0) + 1);
    }

    tenantCounts.forEach((count, tenantName) => {
      console.log(`  - ${tenantName}: ${count} users`);
    });

    console.log('\n🎉 Tenant isolation fix completed!');
    console.log('\n💡 Next steps:');
    console.log('  1. Test with: npm run debug:isolation');
    console.log('  2. Restart your API server');
    console.log('  3. Check if users can now see appropriate leads');
  } catch (error) {
    console.error('❌ Error fixing tenant isolation:', error);
  }
}

fixTenantIsolation();
