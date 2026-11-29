// The big figures of the phone-width design. Lifted from en-imran-pending and en-imran-hisaab.

// en-imran-pending "₹1,450": no tabular figures.
const LG = { fontSize: "36px", lineHeight: "40px", fontWeight: "600", letterSpacing: "-0.02em" };
// en-imran-hisaab "₹14,250": the same with tabular figures.
const LG_TABULAR = {
  fontSize: "36px",
  lineHeight: "40px",
  fontWeight: "600",
  letterSpacing: "-0.02em",
  fontVariantNumeric: "tabular-nums",
};
// en-imran-hisaab "₹3,150".
const MD = {
  fontSize: "24px",
  lineHeight: "32px",
  fontWeight: "600",
  letterSpacing: "-0.01em",
  fontVariantNumeric: "tabular-nums",
};

/** MetricLg({ tabular, children }): the 36/40 figure. `tabular` on Hisaab, not on Pending. */
export function MetricLg({ tabular = false, children, ...rest }) {
  return (
    <span {...rest} style={tabular ? LG_TABULAR : LG}>
      {children}
    </span>
  );
}

/** MetricMd({ children }): the 24/32 figure. */
export function MetricMd({ children, style, ...rest }) {
  return (
    <span {...rest} style={style ? { ...MD, ...style } : MD}>
      {children}
    </span>
  );
}
