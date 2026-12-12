// /login on a wide screen: the grey story panel and the one login card.
import LoginCard from "../LoginCard.jsx";
import { LoginFrame } from "./AuthPage.jsx";

/** WebLogin({ atCode }): `atCode` is /login/otp, the same card at the code step. */
export default function WebLogin({ atCode = false }) {
  return (
    <LoginFrame variant="web">
      <LoginCard atCode={atCode} />
    </LoginFrame>
  );
}
