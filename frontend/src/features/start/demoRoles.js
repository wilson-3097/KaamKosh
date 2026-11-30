// The published demo logins (the mock's and the seeded database's own people): one tap logs in as one of them.
// A string key "start.demo.<id>" is the name, "start.demo.<role>" the role; tones are src/index.css tokens.
export const DEMO_ROLES = [
  { id: "imran", role: "owner", tone: "info", mobile: "9000000001", otp: "1111" },
  { id: "meena", role: "manager", tone: "success", mobile: "9000000002", otp: "2222" },
  { id: "raju", role: "technician", tone: "warning", mobile: "9000000003", otp: "3333" },
];
