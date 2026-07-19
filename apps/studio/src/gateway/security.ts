export function parseHostHeader(raw: string | string[] | undefined): string | null {
  if (!raw) return null;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  return value.toLowerCase();
}

export function expectedHostHeader(gatewayHost: string, port: number): string {
  // Browsers include the non-default port in Host.
  return `${gatewayHost.toLowerCase()}:${port}`;
}

/**
 * Accept only the session's tokenized `*.localhost` host (with or without port).
 * Rejects DNS-rebinding Host headers.
 */
export function isAllowedHost(hostHeader: string, gatewayHost: string, port: number): boolean {
  const expected = expectedHostHeader(gatewayHost, port);
  const normalized = hostHeader.toLowerCase();
  if (normalized === expected) return true;
  // Some clients omit the port for historical reasons — still require the exact hostname.
  if (normalized === gatewayHost.toLowerCase()) return true;
  return false;
}

export function frameAncestorsForUiOrigin(uiOrigin: string): string[] {
  return [uiOrigin];
}
