import type { IncomingMessage } from 'node:http';
import { isIP } from 'node:net';

const FALLBACK_ADDRESS = '127.0.0.1';

/**
 * The browser's address. Behind a trusted proxy it is the last X-Forwarded-For entry, the one that proxy
 * appended; the entries before it come from the browser and can be forged.
 */
export const clientIpOf = (request: IncomingMessage, trustProxy: boolean): string => {
  const socketAddress = request.socket.remoteAddress ?? FALLBACK_ADDRESS;
  if (!trustProxy) {
    return socketAddress;
  }
  const lastForwarded = request.headers['x-forwarded-for']?.toString().split(',').at(-1)?.trim();
  return lastForwarded && isIP(lastForwarded) ? lastForwarded : socketAddress;
};
