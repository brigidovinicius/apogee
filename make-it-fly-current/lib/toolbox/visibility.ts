import "server-only";
import type { Sql, TransactionSql } from "postgres";
import { heldRepositoryHashes } from "./repository-security.mjs";

// Only use with member_tool aliased as t. Filter before counting or returning links.
export function visibleTool(sql: Sql | TransactionSql) {
  return sql`encode(sha256(convert_to(lower(rtrim(t.url, '/')), 'UTF8')), 'hex')
    <> all(${sql.array([...heldRepositoryHashes])}::text[])`;
}
