import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

// Also export getPrisma for backward compatibility with existing imports
export function getPrisma() {
  if (process.env.NODE_ENV === "development") return prisma;
  return prisma;
}

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;