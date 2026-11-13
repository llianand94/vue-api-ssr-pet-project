import { databaseConfig } from './database-config.js';

const base: Record<string, string> = {
  DATABASE_HOST: 'localhost',
  DATABASE_PORT: '3307',
  DATABASE_USER: 'user',
  DATABASE_PASSWORD: 'password',
  DATABASE_NAME: 'db',
};

const config = (extra: Record<string, string> = {}) =>
  databaseConfig((key) => ({ ...base, ...extra })[key]);

describe('databaseConfig', () => {
  it('reads the connection settings and converts the port to a number', () => {
    expect(config()).toMatchObject({
      host: 'localhost',
      port: 3307,
      user: 'user',
      password: 'password',
      database: 'db',
    });
  });

  it('is secure by default: no public key retrieval, no ssl', () => {
    expect(config()).toMatchObject({
      allowPublicKeyRetrieval: false,
      ssl: undefined,
    });
  });

  it('allows public key retrieval only when DATABASE_ALLOW_PUBLIC_KEY=true', () => {
    expect(config({ DATABASE_ALLOW_PUBLIC_KEY: 'true' }).allowPublicKeyRetrieval).toBe(true);
    expect(config({ DATABASE_ALLOW_PUBLIC_KEY: 'yes' }).allowPublicKeyRetrieval).toBe(false);
  });

  it('enables ssl when DATABASE_SSL=true', () => {
    expect(config({ DATABASE_SSL: 'true' }).ssl).toBe(true);
  });

  it('throws on a missing variable', () => {
    expect(() => databaseConfig((key) => (key === 'DATABASE_HOST' ? undefined : base[key]))).toThrow(
      'DATABASE_HOST',
    );
  });
});
