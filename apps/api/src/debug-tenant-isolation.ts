/** @format */

import { db } from './db';
import { user } from './db/schema/user';
import { lead } from './db/schema/leads';
import { tenant } from './db/schema/tenant';
import { eq, and } from 'drizzle-orm';

async function debugTenantIsolation() {
  try {
    console.log('🔍 Debugging tenant isolation issues...\n');

    // Get all tenants
    const allTenants = await db.select().from(tenant);
    console.log(`📊 Total tenants: ${allTenants.length}`);

    // Get all users with their tenant info
    const usersWithTenants = await db
      .select({
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        userRole: user.role,
        userTenantId: user.tenantId,
        tenantName: tenant.name,
        tenantCode: tenant.code,
      })
      .from(user)
      .leftJoin(tenant, eq(user.tenantId, tenant.id));

    console.log(`👥 Total users: ${usersWithTenants.length}`);

    // Group users by tenant
    const usersByTenant = new Map();
    usersWithTenants.forEach((u) => {
      const tenantKey = u.tenantName || 'No Tenant';
      if (!usersByTenant.has(tenantKey)) {
        usersByTenant.set(tenantKey, []);
      }
      usersByTenant.get(tenantKey).push(u);
    });

    console.log('\n👥 Users by tenant:');
    usersByTenant.forEach((users, tenantName) => {
      console.log(`  ${tenantName}: ${users.length} users`);
      users.forEach((u) => {
        console.log(`    - ${u.userName} (${u.userRole}) - ${u.userEmail}`);
      });
    });

    // Get all leads with their tenant and user info
    const leadsWithInfo = await db
      .select({
        leadId: lead.id,
        destination: lead.destination,
        leadTenantId: lead.tenantId,
        userId: lead.userId,
        userName: user.name,
        userTenantId: user.tenantId,
        leadTenantName: tenant.name,
        leadTenantCode: tenant.code,
      })
      .from(lead)
      .leftJoin(user, eq(lead.userId, user.id))
      .leftJoin(tenant, eq(lead.tenantId, tenant.id));

    console.log(`\n📦 Total leads: ${leadsWithInfo.length}`);

    // Group leads by tenant
    const leadsByTenant = new Map();
    leadsWithInfo.forEach((l) => {
      const tenantKey = l.leadTenantName || 'No Tenant';
      if (!leadsByTenant.has(tenantKey)) {
        leadsByTenant.set(tenantKey, []);
      }
      leadsByTenant.get(tenantKey).push(l);
    });

    console.log('\n📦 Leads by tenant:');
    leadsByTenant.forEach((leads, tenantName) => {
      console.log(`  ${tenantName}: ${leads.length} leads`);
      leads.slice(0, 3).forEach((l) => {
        console.log(`    - ${l.destination} (created by: ${l.userName})`);
      });
      if (leads.length > 3) {
        console.log(`    ... and ${leads.length - 3} more`);
      }
    });

    // Check for tenant mismatches
    console.log('\n🔍 Checking for tenant mismatches:');
    const mismatches = leadsWithInfo.filter(
      (l) =>
        l.leadTenantId !== l.userTenantId &&
        l.userTenantId !== null &&
        l.leadTenantId !== null
    );

    if (mismatches.length > 0) {
      console.log(
        `❌ Found ${mismatches.length} leads with tenant mismatches:`
      );
      mismatches.forEach((l) => {
        console.log(
          `  - Lead "${l.destination}" (tenant: ${l.leadTenantName}) created by ${l.userName} (different tenant)`
        );
      });
    } else {
      console.log('✅ No tenant mismatches found');
    }

    // Simulate API filtering for different users
    console.log('\n🧪 Simulating API filtering:');

    for (const userInfo of usersWithTenants.slice(0, 3)) {
      console.log(
        `\n👤 User: ${userInfo.userName} (${userInfo.tenantName || 'No Tenant'})`
      );

      // Simulate the buildLeadConditions logic
      const conditions = [eq(lead.isDeleted, false)];

      // Add tenant filter if tenantId exists
      if (userInfo.userTenantId) {
        conditions.push(eq(lead.tenantId, userInfo.userTenantId));
      }

      // For non-admin users, also filter by userId
      if (userInfo.userRole !== 'admin') {
        conditions.push(eq(lead.userId, userInfo.userId));
      }

      const userLeads = await db
        .select({
          id: lead.id,
          destination: lead.destination,
          tenantName: tenant.name,
        })
        .from(lead)
        .leftJoin(tenant, eq(lead.tenantId, tenant.id))
        .where(and(...conditions));

      console.log(`  Can see ${userLeads.length} leads:`);
      userLeads.slice(0, 3).forEach((l) => {
        console.log(`    - ${l.destination} (${l.tenantName || 'No tenant'})`);
      });
      if (userLeads.length > 3) {
        console.log(`    ... and ${userLeads.length - 3} more`);
      }
    }

    // Recommendations
    console.log('\n💡 Recommendations:');

    if (usersByTenant.has('No Tenant')) {
      console.log('  1. Fix users without tenant: npm run fix:tenants');
    }

    if (leadsByTenant.has('No Tenant')) {
      console.log('  2. Fix leads without tenant: npm run fix:tenants');
    }

    if (mismatches.length > 0) {
      console.log('  3. Fix tenant mismatches between users and their leads');
    }

    const adminUsers = usersWithTenants.filter((u) => u.userRole === 'admin');
    if (adminUsers.length === 0) {
      console.log('  4. Consider creating admin users who can see all tenants');
    }

    console.log('\n🎯 Tenant Isolation Behavior:');
    console.log('  - Users can only see leads from their own tenant');
    console.log('  - Non-admin users can only see their own leads');
    console.log('  - Admin users can see all leads from their tenant');
    console.log(
      '  - To see leads from other tenants, users need admin role or different tenant assignment'
    );
  } catch (error) {
    console.error('❌ Error debugging tenant isolation:', error);
  }
}

debugTenantIsolation();
