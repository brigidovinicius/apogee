import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement, Suspense, useId } from "react";
import { renderToReadableStream, renderToStaticMarkup } from "react-dom/server";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

const threshold = "2026-11-30T18:00:00.000Z";
const radarPreferences = "/membros/perfil/radar";
const dashboard = "/membros";
const detail = "/membros/oportunidades?categoria=eventos";
const onRedirect = path => { throw Object.assign(new Error("redirect"), { path }); };
const redirectsTo = path => error => error.path === path;
const radarStep = next => radarPreferences + "?next=" + encodeURIComponent(next);

function example(t) {
  const original = process.env.APOGEE_RADAR_PROFILE_REQUIRED_FROM;
  process.env.APOGEE_RADAR_PROFILE_REQUIRED_FROM = threshold;
  t.after(() => {
    if (original === undefined) delete process.env.APOGEE_RADAR_PROFILE_REQUIRED_FROM;
    else process.env.APOGEE_RADAR_PROFILE_REQUIRED_FROM = original;
  });
  const user = { id: "member", name: "Pessoa Apogee", username: "pessoa", createdAt: new Date(threshold) };
  const state = { user, settings: undefined, saved: [], reads: 0 };
  const load = opportunityLoader({
    "next/headers": { headers: async () => new Headers() },
    "next/navigation": { redirect: onRedirect, notFound: () => { throw Error("not found"); } },
    "next/cache": { revalidatePath: () => {} },
    "./auth": { getAuth: () => ({ api: { getSession: async () => ({ user: { id: user.id }, session: { id: "session" } }) } }) },
    "./db": { getDb: () => ({ select: () => ({ from: () => ({ where: () => ({ limit: async () => [user] }) }) }) }) },
    "@/lib/opportunities/radar-preference-store": {
      getRadarPreference: async () => { state.reads++; return state.settings ? { settings: state.settings, emailOption: "off" } : undefined; },
      saveRadarPreference: async (...args) => { state.saved.push(args); },
    },
    "@/lib/opportunities/radar-preference-mail-config": { radarPreferenceMailSecret: () => null },
  });
  return { state, load };
}

test("the launch timestamp distinguishes new members from existing members", t => {
  const { load } = example(t);
  const { radarProfileRequiredFor, radarSetupDestination } = load("lib/members/radar-onboarding.ts");
  assert.equal(radarProfileRequiredFor(new Date("2026-11-30T17:59:59.999Z")), false);
  assert.equal(radarProfileRequiredFor(new Date(threshold)), true);
  assert.equal(radarProfileRequiredFor("2026-11-30T18:00:01.000Z"), true);
  assert.equal(radarSetupDestination("https://outside.invalid/"), dashboard);
  assert.equal(radarSetupDestination(radarStep(dashboard)), dashboard);
  assert.equal(radarSetupDestination(detail), detail);
  delete process.env.APOGEE_RADAR_PROFILE_REQUIRED_FROM;
  assert.equal(radarProfileRequiredFor(new Date(threshold)), false);
});

test("a new member must complete both Radar choices before opening a deep link", async t => {
  const { state, load } = example(t);
  const { requireSignedInMember } = load("lib/members/dal.ts");
  await assert.rejects(requireSignedInMember(detail), redirectsTo(radarStep(detail)));
  state.settings = { profiles: ["builder"], interests: [] };
  await assert.rejects(requireSignedInMember(detail), redirectsTo(radarStep(detail)));
  assert.equal((await requireSignedInMember(radarPreferences, { allowRadarSetup: true })).id, "member");
  state.settings = { profiles: ["builder"], interests: ["ia"] };
  assert.equal((await requireSignedInMember(detail)).id, "member");
});

test("existing accounts keep browsing and Google identity completion takes precedence", async t => {
  const { state, load } = example(t);
  const { requireSignedInMember } = load("lib/members/dal.ts");
  state.user.createdAt = new Date("2026-11-29T12:00:00Z");
  assert.equal((await requireSignedInMember(detail)).radarProfileRequired, false);
  assert.equal(state.reads, 0);
  state.user.createdAt = new Date(threshold);
  state.user.nameNeedsConfirmation = true;
  await assert.rejects(requireSignedInMember(detail), redirectsTo("/membros/perfil/configurar?next=" + encodeURIComponent(detail)));
  assert.equal(state.reads, 0);
});

test("the save action enforces both choices server-side and resumes the original destination", async t => {
  const { state, load } = example(t);
  const { saveProfileAnswers } = load("app/membros/perfil/radar/actions.ts");
  const form = new FormData();
  form.set("profiles", "builder");
  form.set("next", detail);
  assert.match((await saveProfileAnswers({}, form)).error, /um perfil e um interesse/);
  assert.equal(state.saved.length, 0);
  form.set("interests", "ia");
  form.set("email", "weekly");
  await assert.rejects(saveProfileAnswers({}, form), redirectsTo(detail));
  assert.deepEqual(state.saved[0][1].profiles, ["builder"]);
  assert.deepEqual(state.saved[0][1].interests, ["ia"]);
  assert.equal(state.saved[0][2], undefined);
  assert.equal(Object.hasOwn(state.saved[0][1], "categories"), false);
});

test("an existing member can remove all Radar choices without selecting a replacement", async t => {
  const { state, load } = example(t);
  state.user.createdAt = new Date("2026-11-29T12:00:00Z");
  state.settings = { profiles: ["builder"], interests: ["ia"] };
  const { saveProfileAnswers } = load("app/membros/perfil/radar/actions.ts");
  await assert.rejects(saveProfileAnswers({}, new FormData()), redirectsTo("/membros/perfil/pessoa"));
  assert.equal(state.saved.length, 1);
  assert.deepEqual(state.saved[0][1].profiles, []);
  assert.deepEqual(state.saved[0][1].interests, []);
  assert.equal(state.saved[0][2], undefined);
});

test("a member without a bio can go to the community profile editor even with a complete Radar profile", async t => {
  const { state, load } = example(t);
  state.user.createdAt = new Date("2026-11-29T12:00:00Z");
  const { getCurrentMember } = load("lib/members/dal.ts");
  state.settings = { profiles: ["builder"], interests: ["ia"] };
  state.user.bio = "  ";
  const incomplete = await getCurrentMember();
  assert.equal(incomplete.profileBioMissing, true);
  state.user.bio = "Desenvolvo projetos para a comunidade.";
  const member = await getCurrentMember();
  assert.equal(member.profileBioMissing, false);
  assert.equal(Object.hasOwn(member, "bio"), false);

  // The server hides the prompt until the client can check session storage.
  let hydrated = false;
  const { MemberWorkspace } = opportunityLoader({
    react: {
      Suspense, useId,
      useSyncExternalStore: (_subscribe, readClient, readServer) => hydrated ? readClient() : readServer(),
    },
    "next/link": ({ href, children }) => createElement("a", { href }, children),
    "@/components/members/member-bar": { MemberBar: () => null },
    "@/lib/opportunities/radar-preference-store": { getRadarPreference: async () => ({ settings: state.settings }) },
  })("components/members/member-workspace.tsx");
  const renderWorkspace = async (member, current = "home") => {
    const stream = await renderToReadableStream(createElement(MemberWorkspace, { member, current }, "Área de membros"));
    await stream.allReady;
    return new Response(stream).text();
  };
  const prompt = /<dialog\b|Complete seu perfil|Adicionar minha bio/;
  assert.doesNotMatch(await renderWorkspace(incomplete), prompt);
  hydrated = true;
  const markup = await renderWorkspace(incomplete);
  assert.match(markup, /<a\b[^>]*href="\/membros\/perfil\/editar"[^>]*>Adicionar minha bio<\/a>/);
  assert.doesNotMatch(markup, /href="\/membros\/perfil\/radar"/);
  assert.doesNotMatch(await renderWorkspace(member), prompt);
  assert.doesNotMatch(await renderWorkspace(incomplete, "radar"), prompt);
});

test("profile and Radar controls appear only on the signed-in member's own page", async () => {
  const member = { id: "owner", username: "pessoa", profileBioMissing: true };
  const profile = { id: "owner", username: "pessoa", name: "Pessoa Apogee", createdAt: new Date(),
    bio: null, topics: [], replies: [], topicCount: 0, replyCount: 0 };
  const { default: ProfilePage } = opportunityLoader({
    "next/link": ({ href, children }) => createElement("a", { href }, children),
    "@/lib/presentation-text.mjs": { interfaceText: text => text },
    "@/lib/members/dal": { requireMember: async () => member },
    "@/lib/members/forum": { getProfile: async () => profile },
    "@/components/members/member-workspace": { MemberWorkspace: ({ children }) => children },
    "@/components/members/avatar-initials": { AvatarInitials: () => null },
  })("app/membros/perfil/[username]/page.tsx");
  const render = async () => renderToStaticMarkup(await ProfilePage({ params: Promise.resolve({ username: profile.username }) }));
  const ownerPage = await render();
  assert.match(ownerPage, /href="\/membros\/perfil\/editar">Editar perfil/);
  assert.match(ownerPage, /href="\/membros\/perfil\/radar">Editar perfil e interesses/);
  member.id = "other";
  assert.doesNotMatch(await render(), /Editar perfil/);
});
