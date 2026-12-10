// The users the seed creates. Passwords come from the environment, never from the code:
//   SEED_ADMIN_PASSWORD  required, the real admin
//   SEED_DEMO_PASSWORD   optional, a read-only DEMO account for the public demo
//   SEED_USER_PASSWORD   optional, a plain USER (it has no access to /admin)
// A user whose password is not set is skipped. Emails can be changed with
// SEED_ADMIN_EMAIL, SEED_DEMO_EMAIL and SEED_USER_EMAIL.
export type SeedRole = "ADMIN" | "DEMO" | "USER";

export interface SeedUser {
  email: string;
  password: string;
  role: SeedRole;
}

type Env = (key: string) => string | undefined;

export function buildSeedUsers(env: Env): SeedUser[] {
  const adminPassword = env("SEED_ADMIN_PASSWORD");
  if (!adminPassword) {
    throw new Error(
      "Missing environment variable: SEED_ADMIN_PASSWORD (the password of the admin account)",
    );
  }

  const users: SeedUser[] = [
    {
      email: env("SEED_ADMIN_EMAIL") || "admin@example.com",
      password: adminPassword,
      role: "ADMIN",
    },
  ];

  const optional: [SeedRole, string, string][] = [
    ["DEMO", "SEED_DEMO", "demo@example.com"],
    ["USER", "SEED_USER", "user@example.com"],
  ];
  for (const [role, prefix, defaultEmail] of optional) {
    const password = env(`${prefix}_PASSWORD`);
    if (password) {
      users.push({
        email: env(`${prefix}_EMAIL`) || defaultEmail,
        password,
        role,
      });
    }
  }
  return users;
}
