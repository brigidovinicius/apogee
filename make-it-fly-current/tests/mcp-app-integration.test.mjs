import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";
import { mcpTestDatabase } from "./helpers/mcp-test-database.mjs";

test("real Apogee auth, PostgreSQL, code-family hook and MCP transport work together and disconnect", { timeout: 30_000 }, async () => {
  const original = { ...process.env };
  const origin = "https://www.apogee.community", resource = origin + "/mcp", callback = "https://client.synthetic.test/callback";
  Object.assign(process.env, { NODE_ENV: "test", BETTER_AUTH_URL: origin, BETTER_AUTH_SECRET: "synthetic-apogee-mcp-key-at-least-32-characters",
    APOGEE_MCP_ENABLED: "true", RADAR_BILLING_ENABLED: "false", MEMBERS_SUPERVISED_REGISTRATION_ENABLED: "false",
    RADAR_CALENDAR_PERSONAL_ENABLED: "true", RADAR_COLLECTIONS_ENABLED: "true" });
  delete globalThis.__apogeeMembersAuth;
  const database = await mcpTestDatabase({ accountTables: true });
  let actionHeaders, actionMember;
  class ActionRedirect extends Error {
    constructor(url) { super("Next redirect"); this.url = url; }
  }
  // Match the app's postgres-js execute return shape; queries/transactions use
  // the real Drizzle PGlite database and real SQL schema.
  const appDb = Object.create(database.db);
  appDb.execute = async query => (await database.db.execute(query)).rows;
  const opportunity = { id: "radar-synthetic", title: "Hackathon sintético", organization: "Instituição", kind: "Programa", level: "Graduação",
    categories: ["competicoes"], location: "SC", stateCode: "SC", cityName: null, summary: "Resumo público", benefit: "Apoio",
    eligibility: "REQUISITO_PRIVADO", officialUrl: "https://source.synthetic.test/private", deadline: "2099-12-31", deadlineLabel: "Até dezembro", verifiedAt: "2026-11-12" };
  const load = opportunityLoader({
    "@/lib/members/db": { getDb: () => appDb, getSql: () => database.sql },
    "./db": { getDb: () => appDb, getSql: () => database.sql },
    "next/cache": { revalidatePath: () => {} },
    "next/headers": { headers: async () => actionHeaders },
    "next/navigation": { redirect: url => { throw new ActionRedirect(url); }, notFound: () => { throw Error("Not found"); } },
    "@/lib/members/dal": { requireSignedInMember: async () => actionMember },
    "better-auth/next-js": { nextCookies: () => ({ id: "synthetic-next-cookie-context" }) },
    "@/lib/opportunities/radar-client": { listRadarOpportunities: async () => [opportunity] },
    "@/lib/members/mail": { applicationOrigin: () => origin, memberMailAvailable: () => false, sendMemberMail: () => { throw Error("Real mail prohibited"); } },
    "./mail": { applicationOrigin: () => origin, memberMailAvailable: () => false, sendMemberMail: () => { throw Error("Real mail prohibited"); } },
  });
  try {
    const auth = load("lib/members/auth.ts").getAuth(); await auth.$context;
    async function call(path, body, headers = {}) {
      const form = body instanceof URLSearchParams;
      return auth.handler(new Request(origin + "/api/auth" + path, { method: body ? "POST" : "GET", headers: {
        Origin: origin, Accept: "application/json", ...(body ? { "Content-Type": form ? "application/x-www-form-urlencoded" : "application/json" } : {}), ...headers,
      }, ...(body ? { body: form ? body.toString() : JSON.stringify(body) } : {}) }));
    }
    const signedUp = await call("/sign-up/email", { name: "Pessoa", username: "pessoa", email: "a@synthetic.test", password: "synthetic-password-123" });
    assert.equal(signedUp.status, 200, await signedUp.clone().text());
    const account = await signedUp.json(); const cookie = signedUp.headers.getSetCookie().map(c => c.split(";")[0]).join("; ");
    actionMember = account.user;
    actionHeaders = new Headers({ Origin: origin, Cookie: cookie, Accept: "text/x-component" });
    const registration = await call("/oauth2/register", { client_name: "Cliente sintético", redirect_uris: [callback], token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"] });
    assert.equal(registration.status, 201, await registration.clone().text()); const client = await registration.json();
    const verifier = randomBytes(32).toString("base64url");
    async function grant(scope = "radar:read offline_access") {
      const params = new URLSearchParams({ response_type: "code", client_id: client.client_id, redirect_uri: callback, resource,
        scope, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" });
      const response = await call("/oauth2/authorize?" + params, undefined, { Cookie: cookie });
      const target = response.headers.get("location") ?? (await response.json()).url;
      // Exercise the real Next Server Action, not just the provider HTTP route:
      // accepting consent internally re-enters authorize and requires a Request.
      const form = new FormData();
      form.set("oauth_query", new URL(target, origin).searchParams.toString()); form.set("decision", "allow");
      let redirect;
      await assert.rejects(load("app/membros/integracoes/mcp/actions.ts").decideMcpConsent(form), error => {
        assert.ok(error instanceof ActionRedirect, "consent action must reach the OAuth callback");
        redirect = error.url; return true;
      });
      const code = new URL(redirect).searchParams.get("code"); assert.ok(code);
      const exchanged = await call("/oauth2/token", new URLSearchParams({ grant_type: "authorization_code", client_id: client.client_id, redirect_uri: callback, code, code_verifier: verifier, resource }));
      assert.equal(exchanged.status, 200, await exchanged.clone().text()); return exchanged.json();
    }
    // Dynamic client capabilities include optional tools. Omitting scope must never
    // add private tags or write access to the signed GET or POST consent request.
    const base = { response_type: "code", client_id: client.client_id, redirect_uri: callback, resource,
      code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" };
    for (const method of ["GET", "POST"]) {
      const params = new URLSearchParams(base);
      const request = method === "GET" ? await call("/oauth2/authorize?" + params, undefined, { Cookie: cookie })
        : await call("/oauth2/authorize", params, { Cookie: cookie });
      const target = request.headers.get("location") ?? (await request.json()).url;
      assert.equal(new URL(target, origin).searchParams.get("scope"), "radar:read account:read offline_access", method);
    }
    const first = await grant();
    const families = (await database.pg.query("select * from mcp_oauth_family")).rows;
    assert.equal(families.length, 1); assert.equal(families[0].user_id, account.user.id);
    const authorize = load("lib/mcp/oauth.ts").authorizeMcpRequest;
    const bearer = token => new Request(resource, { method: "POST", headers: { Authorization: "Bearer " + token } });
    assert.equal((await authorize(bearer(first.access_token))).userId, account.user.id);
    const route = load("app/mcp/route.ts");
    const transport = new StreamableHTTPClientTransport(new URL(resource), {
      requestInit: { headers: { Authorization: "Bearer " + first.access_token } },
      fetch: (url, init) => { const req = new Request(url, init); return route[req.method](req); },
    });
    const mcp = new Client({ name: "synthetic-client", version: "1.0.0" });
    try {
      await mcp.connect(transport);
      assert.equal((await mcp.listTools()).tools.length, 13);
      const result = await mcp.callTool({ name: "search_opportunities", arguments: { stateCode: "SC" } });
      assert.equal(result.isError, undefined, JSON.stringify(result));
      assert.equal(result.structuredContent.items[0].detailAccess, "locked");
      assert.ok(!JSON.stringify(result).includes("REQUISITO_PRIVADO"));
    } finally { await mcp.close(); }
    await load("lib/mcp/connections.ts").revokeMcpConnection(account.user.id, client.client_id);
    assert.equal(await authorize(bearer(first.access_token)), null);
    const refresh = await call("/oauth2/token", new URLSearchParams({ grant_type: "refresh_token", client_id: client.client_id, refresh_token: first.refresh_token, resource }));
    assert.equal(refresh.status, 400, await refresh.clone().text());
    const reconnected = await grant();
    assert.ok(await authorize(bearer(reconnected.access_token)));
    assert.equal(await authorize(bearer(first.access_token)), null);
    assert.equal((await database.pg.query("select count(*)::int as count from mcp_oauth_family where revoked_at is not null")).rows[0].count, 1);
    const accountGrant = await grant("account:read collections:write offline_access");
    assert.equal((await load("lib/mcp/connections.ts").listMcpConnections(account.user.id))[0].clientId, client.client_id,
      "account-only consents remain visible and revocable");
    await database.sql`insert into radar_legacy_access(user_id) values (${account.user.id})`;
    const accountClient = new Client({ name: "synthetic-account-client", version: "1.0.0" });
    try {
      await accountClient.connect(new StreamableHTTPClientTransport(new URL(resource), {
        requestInit: { headers: { Authorization: "Bearer " + accountGrant.access_token } },
        fetch: (url, init) => { const req = new Request(url, init); return route[req.method](req); },
      }));
      const profile = await accountClient.callTool({ name: "get_account_profile", arguments: {} });
      assert.equal(profile.isError, undefined, JSON.stringify(profile)); assert.equal(profile.structuredContent.username, "pessoa");
      assert.equal((await accountClient.callTool({ name: "get_my_interests", arguments: {} })).structuredContent.error, "insufficient_scope");
      const created = await accountClient.callTool({ name: "create_collection", arguments: { name: "Via OAuth e SDK" } });
      assert.equal(created.isError, undefined, JSON.stringify(created));
      assert.equal((await database.sql`select user_id from radar_calendar_collection where id=${created.structuredContent.id}`)[0].user_id, account.user.id);
      assert.equal((await accountClient.callTool({ name: "set_calendar_opportunity", arguments: { opportunityId: opportunity.id, saved: true } })).isError, true,
        "collections write grant cannot write personal calendar");
      await load("lib/mcp/connections.ts").revokeMcpConnection(account.user.id, client.client_id);
      const rejected = await accountClient.callTool({ name: "list_my_collections", arguments: {} }).catch(() => null);
      assert.ok(!rejected || rejected.isError, "revoked account token cannot read account data");
    } finally { await accountClient.close(); }
    const interests = await grant("interests:read");
    const tagged = new Client({ name: "synthetic-interests-client", version: "1.0.0" });
    try {
      await database.sql`insert into radar_preference(user_id,settings)
        values (${account.user.id},'{"profiles":["student"],"interests":["dados"],"employer":"PRIVATE"}')`;
      await tagged.connect(new StreamableHTTPClientTransport(new URL(resource), {
        requestInit: { headers: { Authorization: "Bearer " + interests.access_token } },
        fetch: (url, init) => { const req = new Request(url, init); return route[req.method](req); },
      }));
      const result = await tagged.callTool({ name: "get_my_interests", arguments: {} });
      assert.deepEqual(result.structuredContent, { profiles: [{ id: "student", label: "Estudante" }],
        interests: [{ id: "dados", label: "Dados" }], apogeeUrl: origin + "/membros/perfil/radar" });
      assert.doesNotMatch(JSON.stringify(result), /PRIVATE|email|employer|token/);
      assert.equal((await tagged.callTool({ name: "get_account_profile", arguments: {} })).structuredContent.error, "insufficient_scope");
      await load("lib/mcp/connections.ts").revokeMcpConnection(account.user.id, client.client_id);
      assert.equal(await authorize(bearer(interests.access_token)), null);
    } finally { await tagged.close(); }
  } finally {
    await database.close(); process.env = original; delete globalThis.__apogeeMembersAuth;
  }
});
