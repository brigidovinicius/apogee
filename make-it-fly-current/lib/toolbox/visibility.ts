import "server-only";
import type { Sql, TransactionSql } from "postgres";
import { heldRepositoryHashes } from "./repository-security.mjs";

// Only use with member_tool aliased as t. Filter before counting or returning links.
export function visibleTool(sql: Sql | TransactionSql) {
  if (!heldRepositoryHashes.length) return sql`true`;
  // Bind each hash separately. On the first query postgres.js can serialize
  // sql.array as scalar text before loading array types (PostgreSQL 22P02).
  return sql`encode(sha256(convert_to(lower(rtrim(t.url, '/')), 'UTF8')), 'hex')
    not in ${sql([...heldRepositoryHashes])}`;
}
