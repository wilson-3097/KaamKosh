// DEV only (VoiceProvider renders it only on the dev server): with ?voice=<name> in the address the
// voice context shows that fixture state. The actions stay the real ones.
import { useMemo } from "react";
import { useInRouterContext, useLocation } from "react-router-dom";
import { previewValue } from "./previews.js";

function Routed({ Context, base, children }) {
  const { search } = useLocation();
  const value = useMemo(() => {
    const params = new URLSearchParams(search);
    const next = previewValue(params.get("voice"), base);
    const job = Number(params.get("job"));
    // &job=<id>: tint a row that exists in the live list.
    if (next && Number.isFinite(job) && job > 0) return { ...next, highlightJobId: job };
    return next;
  }, [search, base]);
  if (!value) return children;
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** `Context`: the voice context object. `base`: the real provider's value. */
export default function PreviewVoice({ Context, base, children }) {
  // The provider is also used outside a router (hook tests): nothing to read there.
  const routed = useInRouterContext();
  // routes.jsx also puts this component, with no props, around the signed-in pages: nothing to draw then.
  if (!routed || !Context) return children;
  return (
    <Routed Context={Context} base={base}>
      {children}
    </Routed>
  );
}
