import { readFileSync } from 'node:fs';

type Env = (key: string) => string | undefined;

// Connection options shared by the app (ConfigService) and the seed (process.env).
//
// MySQL 8 logs in with caching_sha2_password. Over a plain connection the client
// needs the server's RSA key to send the password safely:
//   dev  (localhost, Docker): DATABASE_ALLOW_PUBLIC_KEY=true is acceptable
//   prod: use TLS instead: DATABASE_SSL=true (+ DATABASE_SSL_CA=/path/ca.pem
//         when the server certificate is not signed by a public CA).
//         With TLS the key retrieval option is not needed. Leave it unset.
// Both flags are off by default, so an unconfigured environment is secure.
export function databaseConfig(env: Env) {
  const required = (key: string): string => {
    const value = env(key);
    if (!value) throw new Error(`Missing environment variable: ${key}`);
    return value;
  };

  const caPath = env('DATABASE_SSL_CA');

  return {
    host: required('DATABASE_HOST'),
    port: Number(required('DATABASE_PORT')),
    user: required('DATABASE_USER'),
    password: required('DATABASE_PASSWORD'),
    database: required('DATABASE_NAME'),
    allowPublicKeyRetrieval: env('DATABASE_ALLOW_PUBLIC_KEY') === 'true',
    ssl:
      env('DATABASE_SSL') === 'true'
        ? caPath
          ? { ca: readFileSync(caPath, 'utf8') }
          : true
        : undefined,
  };
}
