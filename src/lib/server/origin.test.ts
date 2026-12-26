import { describe, expect, it } from "vitest";
import { publicOrigin, sameOrigin } from "./origin";

/** Next builds request.url from its listening address, here localhost:3000. */
const from = (headers: Record<string, string>) =>
  new Request("http://localhost:3000/api/graph", { method: "POST", headers });

describe("sameOrigin", () => {
  it("accepts the address the server listens on", () => {
    expect(sameOrigin(from({ origin: "http://localhost:3000", host: "localhost:3000" }))).toBe(true);
  });

  it("accepts the host the browser used when it differs from request.url", () => {
    expect(sameOrigin(from({ origin: "http://127.0.0.1:3000", host: "127.0.0.1:3000" }))).toBe(true);
    expect(sameOrigin(from({ origin: "https://circle.example", host: "circle.example" }))).toBe(true);
    expect(sameOrigin(from({ origin: "https://circle.example", host: "10.0.0.5:3000", "x-forwarded-host": "circle.example" }))).toBe(true);
  });

  it("rejects other sites, opaque origins, and requests without one", () => {
    expect(sameOrigin(from({ origin: "https://evil.example", host: "circle.example" }))).toBe(false);
    expect(sameOrigin(from({ origin: "https://circle.example:8443", host: "circle.example" }))).toBe(false);
    expect(sameOrigin(from({ origin: "null", host: "circle.example" }))).toBe(false);
    expect(sameOrigin(from({ host: "circle.example" }))).toBe(false);
  });
});

it("builds links on the public origin", () => {
  expect(publicOrigin(from({ origin: "https://circle.example" }))).toBe("https://circle.example");
  expect(publicOrigin(from({}))).toBe("http://localhost:3000");
});
