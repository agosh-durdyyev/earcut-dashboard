import assert from "node:assert/strict";
import test from "node:test";
import { needsDemoSessionRepair, sessionForRole, type User } from "../src/session.ts";
import { conversationForRole, threadsForRole } from "../src/messaging.ts";

const artist: User = { sub: "demo-artist", email: "artist@demo.earcut.com", role: "artist" };
const brand: User = { sub: "demo-brand", email: "brand@demo.earcut.com", role: "brand" };

for (const [from, to] of [[artist, brand], [brand, artist]]) {
  test(`switching ${from.role} demo to ${to.role} replaces the account and token`, async () => {
    let token = "previous";
    const user = await sessionForRole(from, to.role!, {
      request: async (path, init) => {
        assert.equal(path, "/auth/demo");
        assert.equal(init?.method, "POST");
        assert.deepEqual(JSON.parse(init?.body as string), { role: to.role });
        return Response.json({ user: to, token: "next" });
      },
      saveToken: (next) => { token = next; },
    });
    assert.deepEqual(user, to);
    assert.equal(token, "next");
  });
}

test("existing mismatched demo sessions are repaired on reload", () => {
  assert.equal(needsDemoSessionRepair({ ...artist, role: "brand" }), true);
  assert.equal(needsDemoSessionRepair({ ...brand, role: "artist" }), true);
  assert.equal(needsDemoSessionRepair(artist), false);
  assert.equal(needsDemoSessionRepair(brand), false);
  assert.equal(needsDemoSessionRepair({ ...artist, sub: "real-person", role: "brand" }), false);
});

test("real accounts keep their identity and use the server-confirmed role", async () => {
  const current: User = { sub: "real-person", email: "person@example.com", role: "artist" };
  const next = { ...current, role: "brand" as const, name: "Company owner" };
  const calls: string[] = [];
  const user = await sessionForRole(current, "brand", {
    request: async (path, init) => {
      calls.push(path);
      if (path === "/auth/role") {
        assert.equal(init?.method, "PATCH");
        return Response.json({ role: "brand" });
      }
      return Response.json({ user: next });
    },
    saveToken: () => assert.fail("Real account token must stay unchanged"),
  });
  assert.deepEqual(calls, ["/auth/role", "/auth/me"]);
  assert.deepEqual(user, next);
});

test("failed or incorrect demo switches never replace the token", async () => {
  for (const response of [Response.json({ error: "Unavailable" }, { status: 503 }), Response.json({ user: artist, token: "wrong" })]) {
    await assert.rejects(sessionForRole(artist, "brand", {
      request: async () => response,
      saveToken: () => assert.fail("Cannot save a failed switch"),
    }));
  }
});

test("unconfirmed real role switches fail", async () => {
  const user = { ...artist, sub: "real-person" };
  await assert.rejects(sessionForRole(user, "brand", {
    request: async (path) => Response.json(path === "/auth/me" ? { user } : { role: "brand" }),
    saveToken: () => assert.fail("Cannot replace token"),
  }), /confirm/);
});

test("inbox and unread counts contain only the current role", () => {
  const threads = [{ as: "brand" as const, with: "Creator", unread: 2 }, { as: "artist" as const, with: "Brand", unread: 5 }];
  assert.deepEqual(threadsForRole(threads, "brand"), [threads[0]]);
  assert.deepEqual(threadsForRole(threads, "artist"), [threads[1]]);
  assert.equal(threadsForRole(threads, "brand").reduce((n, t) => n + t.unread, 0), 2);
});

test("a stale artist conversation URL cannot open a composer in Brand Studio", () => {
  assert.throws(() => conversationForRole({ as: "artist" }, "brand"), /Artist Studio/);
  assert.throws(() => conversationForRole({ as: "brand" }, "artist"), /Brand Studio/);
  const conversation = { as: "brand" as const, with: "Creator" };
  assert.equal(conversationForRole(conversation, "brand"), conversation);
});
