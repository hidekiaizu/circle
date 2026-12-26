import { beforeEach, expect, it, vi } from "vitest";
import { post, resetFakeDb, seedMember, seedPlaceholder, seedTie, session } from "@/test/fake-db";

vi.mock("@/lib/server/auth", async () => {
  const { session } = await import("@/test/fake-db");
  return { currentPersonId: async () => session.viewer, sameOrigin: () => true, createSession: async () => {} };
});
vi.mock("@/lib/server/db", async () => ({ db: (await import("@/test/fake-db")).fakeDb }));

import { POST as postInvite } from "../invite/route";
import { POST as postClaim } from "./claim/route";
import { GET as getInvitation } from "./invitation/route";

const open = (token: string) => getInvitation(new Request(`http://localhost/api/auth/invitation?token=${token}`));

beforeEach(async () => {
  resetFakeDb();
  await seedMember("ann");
  seedPlaceholder("ghost", "ann");
  seedTie("ann", "ghost");
});

it("names the member who sent the invitation, to whoever holds the link", async () => {
  session.viewer = "ann";
  const { url } = (await (await postInvite(post({ personId: "ghost" }))).json()) as { url: string };
  session.viewer = null;
  const response = await open(url.split("/").at(-1)!);
  expect(await response.json()).toEqual({ name: "ghost", invitedBy: "ann" });
});

it("names nobody for a link that does not exist", async () => {
  const response = await open("0".repeat(64));
  expect(response.status).toBe(404);
  expect(await response.text()).toBe("");
});

it("says which part of the sign-up form is wrong", async () => {
  const claim = { token: "0".repeat(64), name: "Sam", username: "sam_r", password: "correct horse battery" };
  const errorFor = async (change: Partial<typeof claim>) =>
    ((await (await postClaim(post({ ...claim, ...change }))).json()) as { error: string }).error;
  expect(await errorFor({ name: "  " })).toMatch(/name/);
  expect(await errorFor({ username: "sam.r" })).toMatch(/Usernames are/);
  expect(await errorFor({ password: "short" })).toMatch(/Passwords are/);
});
