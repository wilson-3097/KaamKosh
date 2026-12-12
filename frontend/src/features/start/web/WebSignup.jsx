// /signup, /signup/team and /signup/otp on a wide screen: the one sign-up flow in its web layout. Props: `step` 1 | 2 | 3.
import SignupFlow from "../SignupFlow.jsx";

export default function WebSignup({ step }) {
  return <SignupFlow step={step} variant="web" />;
}
