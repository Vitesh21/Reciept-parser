import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client.js";

function resolveSQLitePath(url: string): string {
  const prefix = "file:";
  if (!url.startsWith(prefix)) return url;
  return path.resolve(process.cwd(), url.slice(prefix.length));
}

const databaseUrl = process.env.DATABASE_URL ?? "file:./dev.db";
const adapter = new PrismaBetterSqlite3({
  url: resolveSQLitePath(databaseUrl),
});

export const prisma = new PrismaClient({ adapter });
