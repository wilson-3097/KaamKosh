import { Icon } from "@/components/ts/Icon.jsx";
import { useT } from "@/i18n/index.jsx";

// The login panel's story: a spoken sentence is heard, typed, filed as a job slip and stamped Saved. It plays once
// and holds on the saved frame. Without motion (prefers-reduced-motion) only the saved frame is drawn.
const BARS = Array.from({ length: 40 }, (_, k) => ({
  h: 0.28 + 0.72 * Math.abs(Math.sin(k * 1.37)),
  d: 0.55 + 0.25 * (k % 3),
}));

const CSS = `
.ls-orb{position:relative;flex:none;width:44px;height:44px;border-radius:50%;background:var(--neem);color:var(--neem-ink);display:grid;place-items:center}
.ls-ring{position:absolute;inset:0;border-radius:50%;border:2px solid var(--neem);opacity:0}
.ls-mic{display:flex;align-items:center;gap:12px}
.ls-wave{flex:1;min-width:0;overflow:hidden;transform:scaleY(.22)}
.ls-bars{display:flex;align-items:center;gap:4px;height:40px}
.ls-bars i{flex:none;width:3px;height:100%;border-radius:2px;background:var(--neem);transform:scaleY(var(--h))}
.ls-stage{position:relative;height:262px}
.ls-heard{margin:0;font:600 19px/1.3 var(--font-display);letter-spacing:-.015em;min-height:50px}
.ls-heard span{display:inline-block;margin-right:.28em}
.ls-fields{position:absolute;left:0;right:0;top:72px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.ls-fc{background:var(--card);border-radius:12px;padding:9px 11px;box-shadow:var(--sh-1);opacity:0}
.ls-fc span{display:block;font-size:12.5px;color:var(--muted)}
.ls-fc b{display:block;font-size:14px;line-height:1.2;margin-top:2px}
.ls-slip{position:absolute;left:0;right:0;top:66px;background:var(--card);border-radius:14px;box-shadow:var(--sh-2);padding:14px 18px 0 22px}
.ls-slip::before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;border-radius:14px 0 0 14px;background:var(--neem)}
.ls-head{display:flex;justify-content:space-between;align-items:baseline;padding-bottom:8px;border-bottom:1px solid var(--rule)}
.ls-head b{font:700 16px var(--font-display)}
.ls-row{display:grid;grid-template-columns:76px 1fr;align-items:baseline;padding:7px 0}
.ls-row span{font-size:13px;color:var(--muted)}
.ls-row b{font-size:15px}
.ls-stamp{display:inline-flex;align-items:center;gap:6px;border:2px solid var(--neem);color:var(--neem-2);border-radius:8px;padding:3px 10px;font:800 16px var(--font-display);transform:rotate(-8deg);background:var(--card)}
.ls-slip .ls-stamp{position:absolute;right:12px;top:84px}
.ls-foot{height:11px}
.ls-under{position:relative;display:inline-block}
.ls-under::after{content:"";position:absolute;left:0;right:0;bottom:-2px;height:5px;border-radius:3px;background:var(--neem);transform-origin:left}
.ls-steps{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.ls-steps li{padding:10px;font-size:13.5px;font-weight:600;line-height:1.25;color:var(--ink-2)}
.ls-steps li span{display:block;font:500 12.5px var(--font-mono);color:var(--muted);margin-bottom:3px}
.ls-mini{display:flex;align-items:center;gap:10px;margin-top:14px}
.ls-mini .ls-orb{width:32px;height:32px}
.ls-mini .ls-bars{height:28px;gap:3px}
.ls-mini .ls-bars i{width:2.5px}
.ls-mini .ls-stamp{font-size:14px;padding:2px 8px;flex:none}
@media (prefers-reduced-motion:no-preference){
.ls-bars i{animation:ls-bar var(--d) ease-in-out 12 alternate}
.ls-ring{animation:ls-ring 1.5s ease-out 3 both .3s}
.ls-wave{animation:ls-wave 5s linear .3s both}
.ls-heard span{animation:ls-in .3s var(--ease) calc(.6s + var(--i)*.5s) both}
.ls-fc{animation:ls-chip 2s var(--ease) calc(4.6s + var(--i)*.5s) both}
.ls-slip{animation:ls-slip .9s var(--ease) 6.6s both}
.ls-slip .ls-stamp,.ls-mini .ls-stamp{animation:ls-stamp .35s var(--ease) 8.4s both}
.ls-mini .ls-stamp{animation-delay:3.6s}
.ls-under::after{animation:ls-under .8s var(--ease) 8.4s both}
}
@keyframes ls-bar{from{transform:scaleY(.18)}to{transform:scaleY(var(--h))}}
@keyframes ls-ring{from{transform:scale(1);opacity:.45}to{transform:scale(1.9);opacity:0}}
@keyframes ls-wave{0%,80%{transform:scaleY(1)}100%{transform:scaleY(.22)}}
@keyframes ls-in{from{opacity:0;transform:translateY(6px)}}
@keyframes ls-chip{0%{opacity:0;transform:scale(.85) translateY(8px)}15%,80%{opacity:1;transform:none}100%{opacity:0}}
@keyframes ls-slip{from{opacity:0;transform:translateY(70px)}}
@keyframes ls-stamp{from{opacity:0;transform:rotate(-8deg) scale(1.8)}60%{opacity:1;transform:rotate(-8deg) scale(.93)}}
@keyframes ls-under{from{transform:scaleX(0)}}
`;

function Orb({ size }: { size: number }) {
  return (
    <span className="ls-orb" aria-hidden="true">
      <i className="ls-ring" />
      <Icon name="mic" size={size} stroke="currentColor" strokeWidth={1.8} style={{}} />
    </span>
  );
}

function Wave({ count, seed = 0 }: { count: number; seed?: number }) {
  return (
    <div className="ls-wave">
      <div className="ls-bars">
        {BARS.slice(seed, seed + count).map((b, k) => (
          <i
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed decoration
            key={k}
            style={
              {
                "--h": b.h,
                "--d": `${b.d}s`,
                animationDelay: `${k * -0.11}s`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}

/** "It is saved." with the green line drawn under it (the headline's second line). */
export function Underlined({ children }: { children: React.ReactNode }) {
  return <span className="ls-under">{children}</span>;
}

/** LoginStory({ variant }): "web" is the tall left-panel story with the three steps; "mobile" the one-line strip. */
export function LoginStory({ variant }: { variant: "web" | "mobile" }) {
  const t = useT();
  const saved = (
    <span className="ls-stamp">
      <Icon name="check" size={16} stroke="currentColor" strokeWidth={2.5} style={{}} />
      {t("reply.title.saved", {})}
    </span>
  );
  if (variant === "mobile")
    return (
      <div className="ls-mini" aria-hidden="true">
        <style>{CSS}</style>
        <Orb size={18} />
        <Wave count={36} seed={1} />
        {saved}
      </div>
    );
  const words = (t("r3.login.story.heard", {}) as string).split(" ");
  const fields = ["customer", "work", "amount"] as const;
  return (
    <>
      <style>{CSS}</style>
      <div className="ls-mic" aria-hidden="true">
        <Orb size={22} />
        <Wave count={40} />
      </div>
      <ol className="ls-steps" aria-label={t("r3.login.how", {})}>
        {[1, 2, 3].map((n) => (
          <li key={n}>
            <span>{n}</span>
            {t(`r3.login.story.step${n}`, {})}
          </li>
        ))}
      </ol>
      <div className="ls-stage" aria-hidden="true">
        <p className="ls-heard">
          {words.map((w, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the words repeat
            <span key={i} style={{ "--i": i } as React.CSSProperties}>
              {w}
            </span>
          ))}
        </p>
        <div className="ls-fields">
          {fields.map((f, i) => (
            <div key={f} className="ls-fc" style={{ "--i": i } as React.CSSProperties}>
              <span>{t(`r3.login.story.${f}`, {})}</span>
              <b>{t(`r3.login.story.${f}Value`, {})}</b>
            </div>
          ))}
        </div>
        <div className="ls-slip">
          <div className="ls-head">
            <b>{t("r3.login.story.slip", {})}</b>
          </div>
          {fields.map((f) => (
            <div key={f} className="ls-row">
              <span>{t(`r3.login.story.${f}`, {})}</span>
              <b>{t(`r3.login.story.${f}Value`, {})}</b>
            </div>
          ))}
          {saved}
          <div className="ls-foot" />
        </div>
      </div>
    </>
  );
}
