import { useTrade } from "@/data/queries.js";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { readMobile } from "@/lib/device.js";
import { phoneLabel } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";

/** The trade's icon, by its English label (ARCHITECTURE 6.4): Electrician zap, Vehicle technician car. */
export function tradeIcon(label) {
  const english = typeof label === "string" ? label : label?.en;
  if (english === "Electrician") return "zap";
  if (english === "Vehicle technician") return "car";
  return "wrench";
}

/**
 * Who is signed in, as the phone header, the web account pill and both account menus draw it
 * (en-imran-menu, en-web-imran-menu, en-raju-jobs, en-web-meena-home). Names stay in Latin script
 * in both languages, as the hi artboards draw them.
 */
export function useIdentity() {
  const { me } = useSession();
  const { lang } = useLang();
  const t = useT();
  const trade = useTrade().data ?? null;
  const role = me?.user?.role ?? null;
  const solo = me?.shop?.kind === "solo";
  const shop = me?.shop?.name ?? "";
  const tradeWord = solo && trade ? pickLine(lang, trade.label) : "";
  let sub;
  if (!solo) sub = { icon: role === "manager" ? "store" : "car", text: shop };
  else if (tradeWord) sub = { icon: tradeIcon(trade.label), text: tradeWord };
  else sub = { icon: "store", text: shop };
  const mobile = readMobile();
  return {
    name: me?.user?.name ?? "",
    photo: me?.user?.photo ?? null,
    role,
    solo,
    sub,
    roleLine: solo ? t("shell.worksAlone", { trade: tradeWord || shop }) : shop,
    phone: mobile ? phoneLabel(mobile) : null,
    teamCode: role === "manager" ? (me?.shop?.team_code ?? null) : null,
  };
}
