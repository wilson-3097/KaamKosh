// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { useCustomer } from "@/data/queries.js";
import Quiet from "@/layouts/Quiet.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";

const WebCustomer = lazy(() => import("@/features/customer/web/WebCustomer.jsx"));

/** A whole number above zero, or null. */
function positive(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

/** The phone has no customer page: open the customer's newest job (its page lists the earlier ones). */
function NewestJob({ customerId }) {
  const { data, error } = useCustomer(customerId);
  if (error) return <Navigate to="/jobs" replace />;
  if (!data) return <Quiet />;
  const newest = data.jobs?.[0];
  return <Navigate to={newest ? `/jobs/${newest.id}` : "/jobs"} replace />;
}

/** /customers/:id: the web customer page (web-imran-customer); on the phone, that customer's job. */
export default function CustomerPage() {
  const web = useIsWide();
  const { id } = useParams();
  const [params] = useSearchParams();
  const customerId = positive(id);
  if (customerId === null) return <Navigate to="/jobs" replace />;
  if (web) return <WebCustomer />;
  const asked = positive(params.get("job"));
  if (asked !== null) return <Navigate to={`/jobs/${asked}`} replace />;
  return <NewestJob customerId={customerId} />;
}
