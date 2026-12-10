import { parseTrustProxy } from './app.setup.js';

describe('parseTrustProxy', () => {
  it('is off when the variable is not set', () => {
    expect(parseTrustProxy(undefined)).toBe(false);
    expect(parseTrustProxy('')).toBe(false);
    expect(parseTrustProxy('false')).toBe(false);
  });

  it('turns "true" and a number of hops into the types Express expects', () => {
    expect(parseTrustProxy('true')).toBe(true);
    expect(parseTrustProxy('1')).toBe(1);
    expect(parseTrustProxy('2')).toBe(2);
  });

  it('passes an address list through as it is', () => {
    expect(parseTrustProxy('loopback, 10.0.0.1')).toBe('loopback, 10.0.0.1');
  });
});
