import { useMemo } from "react";
import { useSession } from "@/session/index.jsx";

/** The sections a signed-in person sees, in tab order. Pure: easy to test. */
export function sectionsFor(me) {
  const list = [{ key: "jobs", to: "/jobs", label: "tab.jobs" }];
  if (!me) return list;
  const role = me.user?.role;
  const has = (feature) => (me.features ?? []).includes(feature);
  if ((role === "solo" && has("money")) || (role === "manager" && has("manager"))) {
    list.push({ key: "summary", to: "/summary", label: "tab.summary" });
  }
  // Everyone's finished work, and the Work Passport that names the trade the sign-up asked for:
  // the server gives `my_work` to every role, so a solo worker and a manager have it after Summary.
  if (has("my_work")) list.push({ key: "mywork", to: "/my-work", label: "tab.mywork" });
  return list;
}

/** `[{ key: "jobs", to: "/jobs", label: "tab.jobs" }, ...]` for the signed-in user. */
export function useSections() {
  const { me } = useSession();
  return useMemo(() => sectionsFor(me), [me]);
}
