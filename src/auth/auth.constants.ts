import type { CookieOptions } from 'express';

export const ACCESS_COOKIE = 'access_token';

// one place for the lifetime: JwtModule takes seconds, the cookie takes ms
export const ACCESS_TTL_SECONDS = 3600;

// Options shared by setting and clearing the cookie: clearCookie only works
// when path, sameSite and secure match the ones the cookie was set with.
// sameSite 'lax' fits a front and an API on one site (localhost, or
// subdomains of one domain). Different sites would need 'none' + secure.
export function baseCookieOptions(isProd: boolean): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', secure: isProd, path: '/' };
}
