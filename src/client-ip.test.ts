import { describe, it, expect } from 'vitest';
import type { IncomingMessage } from 'node:http';
import { clientIpOf } from './client-ip.js';

const SOCKET_ADDRESS = '10.88.0.1';

const requestFrom = (forwardedFor?: string): IncomingMessage =>
  ({
    headers: forwardedFor === undefined ? {} : { 'x-forwarded-for': forwardedFor },
    socket: { remoteAddress: SOCKET_ADDRESS },
  }) as unknown as IncomingMessage;

describe('clientIpOf', () => {
  it('uses the socket address when no proxy is trusted', () => {
    expect(clientIpOf(requestFrom('203.0.113.7'), false)).toBe(SOCKET_ADDRESS);
  });

  it('uses the address the trusted proxy appended, not one the browser sent', () => {
    expect(clientIpOf(requestFrom('1.2.3.4, 203.0.113.7'), true)).toBe('203.0.113.7');
  });

  it('reads an IPv6 address', () => {
    expect(clientIpOf(requestFrom('2001:db8::1'), true)).toBe('2001:db8::1');
  });

  it('falls back to the socket address when the header is missing', () => {
    expect(clientIpOf(requestFrom(), true)).toBe(SOCKET_ADDRESS);
  });

  it('falls back to the socket address when the last entry is not an IP', () => {
    expect(clientIpOf(requestFrom('203.0.113.7, evil'), true)).toBe(SOCKET_ADDRESS);
  });
});
