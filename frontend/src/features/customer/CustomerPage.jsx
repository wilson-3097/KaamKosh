// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { useIsWide } from "@/layouts/useIsWide.js";

const WebCustomer = lazy(() => import("@/features/customer/web/WebCustomer.jsx"));
const MobileCustomer = lazy(() => import("@/features/customer/mobile/MobileCustomer.jsx"));

/** A whole number above zero, or null. */
function positive(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

/** /customers/:id: the customer page (en-gap-customer on the phone, en-gap-web-customer on the web); on the phone ?job=<id> still opens that job. */
export default function CustomerPage() {
  const web = useIsWide();
  const { id } = useParams();
  const [params] = useSearchParams();
  const customerId = positive(id);
  if (customerId === null) return <Navigate to="/jobs" replace />;
  if (web) return <WebCustomer />;
  const asked = positive(params.get("job"));
  if (asked !== null) return <Navigate to={`/jobs/${asked}`} replace />;
  return <MobileCustomer />;
}
