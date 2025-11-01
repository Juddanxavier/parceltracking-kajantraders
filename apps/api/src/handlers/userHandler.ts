import { eq } from "drizzle-orm";
import { db } from "../db";
import * as schema from "../db/schema/index";
import { ensureTenant, ensureId } from "../db/utils";

export async function listUsersByTenant(tenantCode: string) {
    ensureTenant(tenantCode);
    return db.query.user.findMany({
        where: eq(schema.user.tenantCode, tenantCode)
    });
}

export async function getUser(id:string) {
    ensureId(id);
    return db.query.user.findFirst({
        where: eq(schema.user.id, id)
    });
}