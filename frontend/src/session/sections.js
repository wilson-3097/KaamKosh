import { useMemo } from "react";
import { isWebNow, useIsWide } from "@/layouts/useIsWide.js";
import { useSession } from "@/session/index.jsx";

const PREFIXES = [
  ["/home", "home"],
  ["/jobs", "jobs"],
  ["/hisaab", "hisaab"],
  ["/community", "community"],
  ["/ask", "ask"],
  ["/my-work", "mywork"],
  ["/pending", "pending"],
  ["/team", "team"],
];

/**
 * The sections a signed-in person has, in nav order (ARCHITECTURE 4.2). Pure. `nav`: shown in
 * the web top nav. `label` is a string key; pending and customers have no label (never in a nav).
 * `wide`: the web design applies; only there a technician has a Home (the phone's tabs stay Job cards, My work).
 */
export function sectionsFor(me, wide = false) {
  const jobs = { key: "jobs", to: "/jobs", label: "nav.jobs", icon: "list", nav: true };
  if (!me) return [jobs];
  const role = me.user?.role;
  const solo = me.shop?.kind === "solo";
  const owner = role === "solo" || role === "manager";
  const has = (feature) => (me.features ?? []).includes(feature);
  const list = [];
  if (role === "technician" && wide) {
    list.push({ key: "home", to: "/home", label: "nav.home", icon: "store", nav: true });
  }
  if ((role === "manager" && has("manager")) || role === "solo") {
    list.push({ key: "home", to: "/home", label: "nav.home", icon: "store", nav: true });
  }
  list.push(solo ? jobs : { ...jobs, label: "nav.jobCards" });
  if (owner && has("hisaab")) {
    list.push({
      key: "hisaab",
      to: "/hisaab",
      label: "nav.hisaab",
      icon: "chart-column",
      nav: true,
    });
  }
  if (owner && has("hisaab")) {
    list.push({
      key: "community",
      to: "/community",
      label: "nav.community",
      icon: "users",
      nav: true,
    });
  }
  if (owner && has("chat")) {
    list.push({ key: "ask", to: "/ask", label: "nav.ask", icon: "message-circle", nav: true });
  }
  if (role === "manager" && has("manager")) {
    list.push({ key: "team", to: "/team", label: "r3.team.title", icon: "users", nav: true });
  }
  if (has("my_work")) {
    // A manager reaches My work from the account menu only (web-meena-* draw four nav items).
    list.push({
      key: "mywork",
      to: "/my-work",
      label: "nav.mywork",
      icon: "shield-check",
      nav: role !== "manager",
    });
  }
  if ((role === "solo" && has("money")) || (role === "manager" && has("manager"))) {
    list.push({ key: "pending", to: "/pending", label: null, icon: null, nav: false });
  }
  if (solo || (role === "manager" && has("manager")))
    list.push({ key: "customers", to: "/customers", label: null, icon: null, nav: false });
  return list;
}

/** Where a signed-in person lands: Home for a manager and a solo worker, Jobs for a technician (Home on the web). */
export function landingFor(me) {
  const role = me?.user?.role;
  return role === "manager" || role === "solo" || (role === "technician" && isWebNow())
    ? "/home"
    : "/jobs";
}

/** The section an address belongs to (the customer page belongs to Jobs), or null. */
export function sectionAt(pathname) {
  if (pathname === "/customers" || pathname.startsWith("/customers/")) return "jobs";
  const match = PREFIXES.find(([to]) => pathname === to || pathname.startsWith(`${to}/`));
  return match ? match[1] : null;
}

/** sectionsFor() of the signed-in person. */
export function useSections() {
  const { me } = useSession();
  const wide = useIsWide();
  return useMemo(() => sectionsFor(me, wide), [me, wide]);
}
