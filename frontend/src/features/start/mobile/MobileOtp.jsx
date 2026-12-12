// /login/otp on a phone: the login card at the code step. It needs the number from the login page, else goes back to it.
import { Navigate, useLocation } from "react-router-dom";
import MobileLogin from "./MobileLogin.jsx";

export default function MobileOtp() {
  const mobile = useLocation().state?.mobile;
  if (typeof mobile !== "string" || mobile.length !== 10) return <Navigate to="/login" replace />;
  return <MobileLogin atCode />;
}
