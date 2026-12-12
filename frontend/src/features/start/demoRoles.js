// The published demo logins (the mock's and the seeded database's own people): one tap logs in as one of them.
// A string key "start.demo.<id>" is the name, "start.demo.<role>" the role, "trade.<trade>" an optional trade; tones are src/index.css tokens.
export const DEMO_ROLES = [
  {
    id: "imran",
    role: "solo",
    trade: "electrician",
    tone: "info",
    mobile: "9000000001",
    otp: "111111",
  },
  { id: "meena", role: "manager", tone: "success", mobile: "9000000002", otp: "222222" },
  { id: "raju", role: "technician", tone: "warning", mobile: "9000000003", otp: "333333" },
];
