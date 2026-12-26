import { PrismaClient } from "@prisma/client";

// Next.js reloads modules in development, which would open a new connection
// pool on every reload. Keeping the client on globalThis reuses one.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
