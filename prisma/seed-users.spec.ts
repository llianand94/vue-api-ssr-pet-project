import { buildSeedUsers } from './seed-users.js';

const env = (values: Record<string, string>) => (key: string) => values[key];

describe('buildSeedUsers', () => {
  it('refuses to run without the admin password', () => {
    expect(() => buildSeedUsers(env({}))).toThrow('SEED_ADMIN_PASSWORD');
    expect(() => buildSeedUsers(env({ SEED_ADMIN_PASSWORD: '' }))).toThrow(
      'SEED_ADMIN_PASSWORD',
    );
  });

  it('creates only the admin when nothing else is set', () => {
    expect(buildSeedUsers(env({ SEED_ADMIN_PASSWORD: 'secret' }))).toEqual([
      { email: 'admin@example.com', password: 'secret', role: 'ADMIN' },
    ]);
  });

  it('adds the demo and the plain user when their passwords are set', () => {
    const users = buildSeedUsers(
      env({
        SEED_ADMIN_PASSWORD: 'a',
        SEED_DEMO_PASSWORD: 'd',
        SEED_USER_PASSWORD: 'u',
      }),
    );

    expect(users).toEqual([
      { email: 'admin@example.com', password: 'a', role: 'ADMIN' },
      { email: 'demo@example.com', password: 'd', role: 'DEMO' },
      { email: 'user@example.com', password: 'u', role: 'USER' },
    ]);
  });

  it('takes the emails from the environment', () => {
    const users = buildSeedUsers(
      env({
        SEED_ADMIN_PASSWORD: 'a',
        SEED_ADMIN_EMAIL: 'me@site.dev',
        SEED_DEMO_PASSWORD: 'd',
        SEED_DEMO_EMAIL: 'guest@site.dev',
      }),
    );

    expect(users.map((u) => u.email)).toEqual(['me@site.dev', 'guest@site.dev']);
  });
});
