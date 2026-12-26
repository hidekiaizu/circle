import { describe, expect, it } from "vitest";
import { ME, NEW_MEMBER_NETWORK, SMALL_NETWORK, mine, person, tie } from "@/app/preview/fixtures";
import { answerRequest, applyContribution, connectionStatus, firstRequest, incomingRequests } from "./contribution";

const request = (from: string) => ({ ...tie(from, ME), confirmed: false, proposedByPersonId: from });

describe("the first request a new member answers", () => {
  it("is the one from whoever invited them, even if another came first", () => {
    const data = { ...NEW_MEMBER_NETWORK, relationships: [request("leo"), request("hana")] };
    expect(firstRequest(data, ME)?.proposedByPersonId).toBe("hana");
  });

  it("is the oldest one when the inviter is not asking", () => {
    const people = [person(ME, "Maya"), person("leo", "Leo")];
    expect(firstRequest({ people, relationships: [request("leo")] }, ME)?.proposedByPersonId).toBe("leo");
  });

  it("goes away once answered, either way", () => {
    const { id } = firstRequest(NEW_MEMBER_NETWORK, ME)!;
    const confirmed = applyContribution(NEW_MEMBER_NETWORK, ME, answerRequest(id, true));
    expect(confirmed.relationships.find(r => r.id === id)).toMatchObject({ confirmed: true, mine: { closeness: null } });
    expect(firstRequest(confirmed, ME)).toBeNull();
    const declined = applyContribution(NEW_MEMBER_NETWORK, ME, answerRequest(id, false));
    expect(declined.relationships.some(r => r.id === id)).toBe(false);
    expect(firstRequest(declined, ME)).toBeNull();
  });

  it("is not shown to someone who already has a connection", () => {
    expect(firstRequest(SMALL_NETWORK, ME)).toBeNull();
  });
});

it("says where someone and I stand", () => {
  const leo = person("leo", "Leo");
  expect(connectionStatus(leo)).toBe("Not connected to you");
  expect(connectionStatus(leo, mine("leo", 5))).toBe("You know each other");
  expect(connectionStatus(leo, mine("leo", null, false))).toBe("Waiting for them to confirm");
  expect(connectionStatus(leo, request("leo"))).toBe("Says you know each other");
  expect(connectionStatus(person("jo", "Jo", false), mine("jo", null, false))).toBe("Not on Circle yet");
});

it("counts as requests only what others say about me and I haven't answered", () => {
  const relationships = [request("leo"), mine("ines", null, false), mine("sam", 3), { ...tie("ada", "tom"), confirmed: false }];
  expect(incomingRequests({ people: [], relationships }, ME).map((r) => r.proposedByPersonId)).toEqual(["leo"]);
  expect(incomingRequests({ people: [], relationships }, null)).toEqual([]);
});
