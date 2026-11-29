// The white bordered card of the phone-width design. Only the padding and the gap change, and
// only the seven drawn pairs exist.

const card = (padding, gap) => ({
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  padding,
  display: "flex",
  flexDirection: "column",
  gap,
});

const BY = {
  "16/4": card("16px", "4px"), // en-imran-jobs: a day of jobs
  "16/12": card("16px", "12px"), // en-imran-pending: a pending job. en-raju-mera-kaam: the counts
  "16/10": card("16px", "10px"), // en-meena-home: awaiting your OK, a cost request
  "20/8": card("20px", "8px"), // en-imran-hisaab: earned, spent and kept
  "20/14": card("20px", "14px"), // en-imran-hisaab: the three chart cards
  "20/6": card("20px", "6px"), // en-raju-passport: recent work
  "14/2": card("14px", "2px"), // en-raju-passport: a count
};

/**
 * MCard({ pad: "16"|"20"|"14", gap: "2"|"4"|"6"|"8"|"10"|"12"|"14", as, style, children, ...rest }).
 * Allowed pairs (pad/gap): 16/4, 16/12, 16/10, 20/8, 20/14, 20/6, 14/2. Another pair draws 16/12
 * and says so in the console while developing. `as` picks the element ("div" by default).
 */
export function MCard({ pad = "16", gap = "12", as: Tag = "div", style, children, ...rest }) {
  const key = `${pad}/${gap}`;
  if (import.meta.env.DEV && !BY[key]) console.error(`MCard: no ${key} card is drawn`);
  const look = BY[key] ?? BY["16/12"];
  return (
    <Tag {...rest} data-card={BY[key] ? key : "16/12"} style={style ? { ...look, ...style } : look}>
      {children}
    </Tag>
  );
}
