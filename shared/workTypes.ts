// Work types per trade and their keywords (design 6.7 and Appendix B, P1 item 10). A job's type is the first type,
// in list order, one of whose words appears in its complaint or its updates' finding, work or parts; else "other".
// A new profession is a new entry here, not a table change.
import type { Line } from "./strings.ts";
import type { Trade } from "./trades.ts";

export type WorkType = {
  id: string;
  label: Line;
  /** Comma-separated words, matched whole in text of either script. */
  latin: string;
  /** Devanagari forms added to the Latin ones. */
  deva: string;
};

export const OTHER_WORK = "other";
export const OTHER_WORK_LABEL: Line = { hi: "बाकी काम", en: "Other work" };

export const WORK_TYPES: Record<Trade, WorkType[]> = {
  electrician: [
    {
      id: "wiring",
      label: { hi: "Wiring", en: "Wiring" },
      latin: "wiring, taar, wire, fitting",
      deva: "तार",
    },
    {
      id: "mcb_fuse",
      label: { hi: "MCB और fuse", en: "MCB and fuse" },
      latin: "mcb, fuse, trip, db",
      deva: "",
    },
    {
      id: "fan",
      label: { hi: "पंखा", en: "Fan" },
      latin: "pankha, pankhe, fan, regulator",
      deva: "पंखा, पंखे",
    },
    {
      id: "appliance",
      label: { hi: "Geyser और appliance", en: "Geyser and appliances" },
      latin: "geyser, heater, iron, mixer, cooler, motor",
      deva: "गीज़र",
    },
    {
      id: "switch_socket",
      label: { hi: "Switch और socket", en: "Switch and socket" },
      latin: "switch, socket, board",
      deva: "",
    },
    {
      id: "inverter_battery",
      label: { hi: "Inverter और battery", en: "Inverter and battery" },
      latin: "inverter, battery",
      deva: "",
    },
    {
      id: "lights",
      label: { hi: "बत्ती", en: "Lights" },
      latin: "light, tubelight, bulb, led",
      deva: "बत्ती",
    },
  ],
  vehicle: [
    {
      id: "brakes",
      label: { hi: "Brake", en: "Brakes" },
      latin: "brake, pad, disc",
      deva: "ब्रेक",
    },
    {
      id: "clutch_gears",
      label: { hi: "Clutch और gear", en: "Clutch and gears" },
      latin: "clutch, gear",
      deva: "क्लच",
    },
    {
      id: "battery_electrical",
      label: { hi: "Battery और bijli", en: "Battery and electrical" },
      latin: "battery, self, start, light, wiring",
      deva: "",
    },
    {
      id: "chain_tyres",
      label: { hi: "Chain और tyre", en: "Chain and tyres" },
      latin: "chain, sprocket, tyre, tire, puncture",
      deva: "चेन, टायर",
    },
    {
      id: "engine_oil",
      label: { hi: "Engine और oil", en: "Engine and oil" },
      latin: "engine, oil, service, tuning, filter",
      deva: "इंजन",
    },
    { id: "body", label: { hi: "Body", en: "Body" }, latin: "dent, paint, body, glass", deva: "" },
  ],
  general: [],
};

/** The label of a work type id of any trade; "other" and unknown ids read as other work. */
export function workTypeLabel(id: string): Line {
  for (const list of Object.values(WORK_TYPES)) {
    const t = list.find((x) => x.id === id);
    if (t) return t.label;
  }
  return OTHER_WORK_LABEL;
}
