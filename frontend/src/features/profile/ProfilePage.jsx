// /profile: what a worker tells about themselves: photo, name, mobile (the login, read-only), address,
// profession, expertise and the areas they work in. Opened from the account menu.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "@/api";
import { Avatar } from "@/components/ts/Avatar.jsx";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { PageTitle24 } from "@/components/ts/m/MTitles.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard } from "@/components/ts/w/WCard.jsx";
import { WMain, WPageHead } from "@/components/ts/w/WPage.jsx";
import { KEYS } from "@/data/keys.js";
import { useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";
import WebShell from "@/layouts/WebShell.jsx";
import { readMobile } from "@/lib/device.js";
import { phoneLabel } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";
import { landingFor } from "@/session/sections.js";
import { smallPhoto } from "./photo.js";
import { PROFESSIONS, professionKey } from "./professions.js";

const FORM = { display: "flex", flexDirection: "column", gap: "16px", maxWidth: "560px" };
const FIELD = { display: "flex", flexDirection: "column", gap: "6px" };
const LABEL = { fontSize: "14px", fontWeight: "500", color: "var(--ink)" };
const HINT = { fontSize: "13px", color: "var(--ink-muted)" };
const INPUT = {
  minHeight: "44px",
  padding: "10px 12px",
  boxSizing: "border-box",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  background: "var(--surface)",
  color: "var(--ink)",
  fontFamily: "inherit",
  fontSize: "16px",
};
const READONLY = { ...INPUT, background: "var(--surface-subtle)", color: "var(--ink-muted)" };
const PHOTO_ROW = { display: "flex", alignItems: "center", gap: "16px" };
const PHOTO_BUTTONS = { display: "flex", gap: "8px", flexWrap: "wrap" };
const WIDE = {
  display: "grid",
  gridTemplateColumns: "minmax(240px, 300px) 1fr",
  gap: "20px",
  alignItems: "start",
};
const SIDE = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "10px",
  padding: "28px 20px",
  border: "1px solid var(--line)",
  borderRadius: "16px",
  background: "var(--surface)",
  textAlign: "center",
};
const BIG = { width: "120px", height: "120px", fontSize: "48px" };
const MAIN = { display: "flex", flexDirection: "column", gap: "16px", minWidth: "0" };
const GRID = { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "16px" };
const SECTION = { fontSize: "16px" };
const SAVE = { display: "flex", alignItems: "center", gap: "16px" };
const SPAN2 = new Set(["address", "expertise", "areas"]);
const ROUND = { width: "88px", height: "88px", fontSize: "36px" };
const MESSAGE = { fontSize: "14px", margin: "0" };

const TEXTS = [
  ["name", "profile.name", 60],
  ["address", "profile.address", 200],
  ["profession", "profile.profession", 80],
  ["expertise", "profile.expertise", 300, "profile.expertise.hint"],
  ["areas", "profile.areas", 200, "profile.areas.hint"],
];

const EMPTY = {
  name: "",
  mobile: null,
  address: "",
  profession: "",
  expertise: "",
  areas: "",
  photo: null,
};
/** The fields of a profile read, with a missing or null text as "". */
const clean = (data) =>
  Object.fromEntries(Object.entries(data ?? {}).filter(([, v]) => v !== undefined && v !== null));

function ProfileForm({ wide }) {
  const t = useT();
  const queryClient = useQueryClient();
  const { me, setProfile } = useSession();
  const query = useQuery({ queryKey: KEYS.profile, queryFn: () => api.profile() });
  const [draft, setDraft] = useState(null);
  const [touched, setTouched] = useState(() => new Set());
  const [state, setState] = useState("idle");
  // "Saved." is a moment, not a label: it leaves by itself.
  useEffect(() => {
    if (state !== "saved") return undefined;
    const timer = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(timer);
  }, [state]);
  const file = useRef(null);
  // The form starts from what the server has, once. Whatever is missing, or if the read failed, the form
  // still opens, with empty fields and the name and number the person logged in with.
  useEffect(() => {
    if (draft !== null || query.isPending) return;
    setDraft({
      ...EMPTY,
      name: me?.user?.name ?? "",
      mobile: readMobile() ?? null,
      ...clean(query.data),
    });
  }, [query.data, query.isPending, draft, me]);

  if (!draft) return <p style={MESSAGE}>{t("w.ask.loading")}</p>;

  const set = (key, value) => {
    setDraft({ ...draft, [key]: value });
    setTouched((keys) => new Set(keys).add(key));
    setState("idle");
  };
  async function pick(event) {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    try {
      set("photo", await smallPhoto(chosen));
    } catch {
      setState("photoFailed");
    }
  }
  async function save(event) {
    event.preventDefault();
    if (!draft.name.trim()) return;
    setState("saving");
    try {
      const { mobile: _mobile, ...all } = draft;
      // A read that failed left the fields blank, and a blank sent is a blank saved: only what was typed goes.
      const unread = query.isError && !query.data;
      const body = unread
        ? Object.fromEntries(Object.entries(all).filter(([key]) => touched.has(key)))
        : all;
      const saved = await api.saveProfile(body);
      queryClient.setQueryData(KEYS.profile, saved);
      setProfile(saved);
      setDraft({ ...EMPTY, ...clean(saved) });
      setTouched(new Set());
      setState("saved");
    } catch {
      setState("failed");
    }
  }
  const Button = wide ? WButton : MButton;
  const field = ([key, label, max, hint]) => (
    <div key={key} style={wide && SPAN2.has(key) ? { ...FIELD, gridColumn: "1 / -1" } : FIELD}>
      <label htmlFor={`profile-${key}`} style={LABEL}>
        {t(label)}
      </label>
      {key === "profession" ? (
        <select
          id={`profile-${key}`}
          value={draft[key]}
          onChange={(e) => set(key, e.target.value)}
          style={INPUT}
        >
          <option value="">{t("profile.profession.choose")}</option>
          {(PROFESSIONS.includes(draft[key]) || !draft[key]
            ? PROFESSIONS
            : [draft[key], ...PROFESSIONS]
          ).map((name) => (
            <option key={name} value={name}>
              {professionKey(name) ? t(professionKey(name)) : name}
            </option>
          ))}
        </select>
      ) : key === "expertise" ? (
        <textarea
          id={`profile-${key}`}
          rows={3}
          maxLength={max}
          value={draft[key]}
          onChange={(e) => set(key, e.target.value)}
          style={INPUT}
        />
      ) : (
        <input
          id={`profile-${key}`}
          maxLength={max}
          value={draft[key]}
          onChange={(e) => set(key, e.target.value)}
          style={INPUT}
          required={key === "name"}
        />
      )}
      {hint ? <span style={HINT}>{t(hint)}</span> : null}
    </div>
  );
  const byKey = (keys) => keys.map((k) => TEXTS.find(([key]) => key === k)).map(field);

  const message = {
    saved: "profile.saved",
    failed: "err.tryAgain",
    photoFailed: "profile.photoFailed",
  }[state];

  if (wide) {
    return (
      <form onSubmit={save} style={WIDE}>
        <aside style={SIDE}>
          <Avatar name={draft.name} photo={draft.photo} size={40} style={BIG} />
          <b style={{ fontSize: "18px" }}>{draft.name || me?.user?.name}</b>
          {draft.profession ? (
            <span style={HINT}>
              {professionKey(draft.profession)
                ? t(professionKey(draft.profession))
                : draft.profession}
            </span>
          ) : null}
          <div style={PHOTO_BUTTONS}>
            <Button type="button" onClick={() => file.current?.click()}>
              {t(draft.photo ? "profile.photo.change" : "profile.photo.add")}
            </Button>
            {draft.photo ? (
              <Button type="button" variant="ghost" onClick={() => set("photo", null)}>
                {t("profile.photo.remove")}
              </Button>
            ) : null}
          </div>
          <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
          <div style={{ ...FIELD, alignSelf: "stretch", textAlign: "left" }}>
            <label htmlFor="profile-mobile" style={LABEL}>
              {t("profile.mobile")}
            </label>
            <input
              id="profile-mobile"
              readOnly
              value={draft.mobile ? phoneLabel(draft.mobile) : ""}
              style={READONLY}
            />
          </div>
        </aside>
        <div style={MAIN}>
          <WCard pad="20px" gap="14px">
            <b style={SECTION}>{t("profile.section.about")}</b>
            <div style={GRID}>{byKey(["name", "profession", "address"])}</div>
          </WCard>
          <WCard pad="20px" gap="14px">
            <b style={SECTION}>{t("profile.section.work")}</b>
            <div style={GRID}>{byKey(["expertise", "areas"])}</div>
          </WCard>
          <div style={SAVE}>
            <Button type="submit" variant="primary" busy={state === "saving"}>
              {t("profile.save")}
            </Button>
            {message ? (
              <p
                role="status"
                style={{
                  ...MESSAGE,
                  color: state === "saved" ? "var(--success-text)" : "var(--danger-text)",
                }}
              >
                {t(message)}
              </p>
            ) : null}
          </div>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={save} style={FORM}>
      <div style={PHOTO_ROW}>
        <Avatar name={draft.name} photo={draft.photo} size={40} style={ROUND} />
        <div style={PHOTO_BUTTONS}>
          <Button type="button" onClick={() => file.current?.click()}>
            {t(draft.photo ? "profile.photo.change" : "profile.photo.add")}
          </Button>
          {draft.photo ? (
            <Button type="button" variant="ghost" onClick={() => set("photo", null)}>
              {t("profile.photo.remove")}
            </Button>
          ) : null}
        </div>
        <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
      </div>
      {TEXTS.map(field)}
      <div style={FIELD}>
        <label htmlFor="profile-mobile" style={LABEL}>
          {t("profile.mobile")}
        </label>
        <input
          id="profile-mobile"
          readOnly
          value={draft.mobile ? phoneLabel(draft.mobile) : ""}
          style={READONLY}
        />
      </div>
      <Button type="submit" variant="primary" busy={state === "saving"}>
        {t("profile.save")}
      </Button>
      {message ? (
        <p
          role="status"
          style={{
            ...MESSAGE,
            color: state === "saved" ? "var(--success-text)" : "var(--danger-text)",
          }}
        >
          {t(message)}
        </p>
      ) : null}
    </form>
  );
}

/** The profile page, on a wide screen and on the phone. */
export default function ProfilePage() {
  const t = useT();
  const { me } = useSession();
  const wide = useIsWide();
  if (wide) {
    return (
      <WebShell>
        <WPageHead title={t("profile.title")} />
        <WMain>
          <ProfileForm wide />
        </WMain>
      </WebShell>
    );
  }
  return (
    <MobileShell body={{ padding: "20px", gap: "16px" }}>
      <MBackLink to={landingFor(me)}>{t("nav.home")}</MBackLink>
      <PageTitle24>{t("profile.title")}</PageTitle24>
      <ProfileForm wide={false} />
    </MobileShell>
  );
}
