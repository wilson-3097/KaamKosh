// The profile page: GET and PUT /api/profile. Basic details, profession, expertise, the areas served and a photo.
import type { Profile, ProfileUpdate } from "@kaamkosh/shared/types";
import type { FastifyInstance } from "fastify";
import type { Deps } from "../app.ts";
import { badRequest, textOk } from "../errors.ts";
import type { AuthHook } from "./auth.ts";

type Row = {
  name: string;
  phone: string | null;
  address: string | null;
  profession: string | null;
  expertise: string | null;
  areas: string | null;
  photo: string | null;
};

/** The client shrinks the photo to a small square before sending; this is the ceiling, as characters of the data: URL. */
export const MAX_PHOTO_CHARS = 60_000;
const PHOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
const LIMITS = { name: 60, address: 200, profession: 80, expertise: 300, areas: 200 } as const;

const profileOf = (r: Row): Profile => ({
  name: r.name,
  mobile: r.phone,
  address: r.address ?? "",
  profession: r.profession ?? "",
  expertise: r.expertise ?? "",
  areas: r.areas ?? "",
  photo: r.photo,
});

export function registerProfile(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  const read = async (userId: number) =>
    (
      await deps.db.query<Row>(
        'SELECT name, phone, address, profession, expertise, areas, photo FROM "user" WHERE id = $1',
        [userId],
      )
    )[0] as Row;

  app.get("/api/profile", { onRequest: authHook }, async (req): Promise<Profile> => {
    return profileOf(await read(req.auth.userId));
  });

  // Only the fields sent change. "" clears a text; null or "" clears the photo.
  app.put(
    "/api/profile",
    { onRequest: authHook, bodyLimit: 100 * 1024 },
    async (req): Promise<Profile> => {
      if (typeof req.body !== "object" || req.body === null) throw badRequest();
      const body = req.body as Record<string, unknown>;
      const sets: string[] = [];
      const values: unknown[] = [];
      const set = (column: string, value: unknown) => {
        values.push(value);
        sets.push(`${column} = $${values.length}`);
      };
      for (const key of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
        if (!(key in body)) continue;
        const v = body[key];
        if (typeof v !== "string") throw badRequest();
        const text = textOk(v).trim();
        if (text.length > LIMITS[key] || (key === "name" && text === "")) throw badRequest();
        set(key, key === "name" ? text : text === "" ? null : text);
      }
      if ("photo" in body) {
        const p = (body as ProfileUpdate).photo;
        if (p === null || p === "") set("photo", null);
        else if (typeof p === "string" && p.length <= MAX_PHOTO_CHARS && PHOTO.test(p))
          set("photo", p);
        else throw badRequest();
      }
      if (sets.length > 0) {
        values.push(req.auth.userId);
        await deps.db.query(
          `UPDATE "user" SET ${sets.join(", ")} WHERE id = $${values.length}`,
          values,
        );
      }
      return profileOf(await read(req.auth.userId));
    },
  );
}
