import { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { forgetMobile } from "@/lib/device.js";
import { useSession } from "@/session/index.jsx";

/**
 * Log out from an account menu: forget the remembered mobile, end the session (a failure of the
 * call is ignored by the session), close the menu, land on /login. A second tap while it runs
 * does nothing.
 */
export function useLogout(onDone) {
  const { logout } = useSession();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const running = useRef(false);

  const leave = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setLeaving(true);
    forgetMobile();
    await logout();
    onDone?.();
    navigate("/login", { replace: true });
  }, [logout, navigate, onDone]);

  return { leave, leaving };
}
