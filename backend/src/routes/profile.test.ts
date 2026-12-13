// The profile page: read, edit, clear, and what is refused.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { Me, Profile } from "@kaamkosh/shared/types";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);
type Kit = Awaited<ReturnType<typeof makeKit>>;
const auth = (t: string) => ({ authorization: `Bearer ${t}` });
const put = (kit: Kit, t: string, payload: unknown) =>
  kit.app.inject({
    method: "PUT",
    url: "/api/profile",
    headers: auth(t),
    payload: payload as object,
  });
const PIXEL =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=";

test("a profile is read, edited in part, and shows in /api/me", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  const first = JSON.parse(
    (await kit.app.inject({ method: "GET", url: "/api/profile", headers: auth(t) })).body,
  ) as Profile;
  assert.equal(first.mobile, "9000000001");
  assert.equal(first.expertise, "House wiring, inverters, fans, meter boards");
  assert.equal(first.photo, null);
  const res = await put(kit, t, {
    address: "12 Gali 3, Rohini",
    profession: "Electrician",
    expertise: "House wiring, inverters",
    areas: "Rohini, Pitampura",
    photo: PIXEL,
  });
  assert.equal(res.statusCode, 200);
  const after1 = JSON.parse(res.body) as Profile;
  assert.equal(after1.areas, "Rohini, Pitampura");
  assert.equal(after1.name, first.name);
  const me = JSON.parse(
    (await kit.app.inject({ method: "GET", url: "/api/me", headers: auth(t) })).body,
  ) as Me;
  assert.equal(me.user.photo, PIXEL);
  // only what is sent changes; "" clears a text and null clears the photo
  const cleared = JSON.parse((await put(kit, t, { areas: "", photo: null })).body) as Profile;
  assert.equal(cleared.areas, "");
  assert.equal(cleared.photo, null);
  assert.equal(cleared.profession, "Electrician");
});

test("a bad profile is refused: empty name, long text, a photo that is not a small image, no login", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  for (const bad of [
    { name: "  " },
    { expertise: "x".repeat(301) },
    { areas: 5 },
    { photo: "http://example.com/a.jpg" },
    { photo: "data:text/html;base64,PGI+" },
    { photo: `data:image/png;base64,${"A".repeat(60_000)}` },
  ])
    assert.equal((await put(kit, t, bad)).statusCode, 400, JSON.stringify(bad).slice(0, 40));
  assert.equal(
    (await kit.app.inject({ method: "PUT", url: "/api/profile", payload: {} })).statusCode,
    401,
  );
});
