// /login on a phone: a compact grey band and the one login card.
import LoginCard from "../LoginCard.jsx";
import { LoginFrame } from "../web/AuthPage.jsx";

/** MobileLogin({ atCode }): `atCode` is /login/otp, the same card at the code step. */
export default function MobileLogin({ atCode = false }) {
  return (
    <LoginFrame variant="mobile">
      <LoginCard atCode={atCode} />
    </LoginFrame>
  );
}
