import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { useCountUp } from "@/lib/motion.ts";
import { Ico, type IcoName } from "./Ico.tsx";
import { type JobMoney, type Tile, tilesOf } from "./jobMoney.ts";
import type { T } from "./types.ts";

const LABEL: Record<Tile["key"], string> = {
  billed: "jd.tile.billed",
  left: "jd.tile.left",
  parts: "jd.tile.parts",
  profit: "jd.tile.profit",
};

function iconOf(tile: Tile): IcoName {
  if (tile.key === "billed") return "doc";
  if (tile.key === "left") return tile.tone === "oweOk" ? "check" : "clock";
  if (tile.key === "parts") return "box";
  return tile.tone === "loss" ? "down" : "trend";
}

function TileView({ tile, jobId }: { tile: Tile; jobId: number }) {
  const t = useT() as T;
  const shown = useCountUp(tile.value ?? 0, `jd-tile:${jobId}:${tile.key}`);
  const text =
    tile.value === null
      ? t(tile.tone === "open" ? "jd.tile.open" : "jd.tile.nil")
      : `${tile.negative ? "−" : ""}${money(shown)}`;
  const label =
    tile.key === "profit" && tile.tone === "loss" ? t("jd.tile.loss") : t(LABEL[tile.key]);
  return (
    <div className={`jd-tile ${tile.tone}`} data-tile={tile.key} data-tone={tile.tone}>
      <div className="top">
        <span className="ico">
          <Ico name={iconOf(tile)} />
        </span>
        <small>{label}</small>
      </div>
      <span className="jd-num" data-value={tile.value ?? ""}>
        {text}
      </span>
      <span className="bar2">
        <b style={{ width: `${tile.bar}%` }} />
      </span>
    </div>
  );
}

/** The four money tiles at the top of the middle pane: Billed, Left to pay, Parts cost, Profit (or Loss). Not sticky. */
export function MoneyTiles({
  m,
  jobId,
  compact = false,
}: {
  m: JobMoney;
  jobId: number;
  compact?: boolean;
}) {
  return (
    <div className={`jd-strip${compact ? " m" : ""}`} data-part="money-tiles">
      {tilesOf(m).map((tile) => (
        <TileView key={tile.key} tile={tile} jobId={jobId} />
      ))}
    </div>
  );
}
