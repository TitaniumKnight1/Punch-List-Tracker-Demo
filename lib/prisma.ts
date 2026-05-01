import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

/**
 * Supabase transaction pooler (PgBouncer) does not support Prisma's default
 * named prepared statements. Prisma expects `pgbouncer=true` on the pooled URL.
 * @see https://www.prisma.io/docs/orm/overview/databases/supabase#connection-pooler
 */
function databaseUrlWithPoolerFlag(url: string | undefined): string | undefined {
  if (!url) {
    return url;
  }
  if (url.includes("pgbouncer=true")) {
    return url;
  }
  const isLikelySupabasePooler =
    url.includes("pooler.supabase.com") || url.includes(":6543");
  if (!isLikelySupabasePooler) {
    return url;
  }
  return url.includes("?") ? `${url}&pgbouncer=true` : `${url}?pgbouncer=true`;
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: {
        url: databaseUrlWithPoolerFlag(process.env.DATABASE_URL),
      },
    },
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
