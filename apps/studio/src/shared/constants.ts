export const DEFAULT_STUDIO_UI_ORIGIN = "https://studio.hudxyz.com";
export const DEFAULT_TARGET_URL = "http://localhost:3000/";
export const DEFAULT_GATEWAY_PORT = 4399;
export const RESERVED_PATH_PREFIX = "/.hudxyz";
export const SURFACE_PATH = `${RESERVED_PATH_PREFIX}/surface.html`;
export const SURFACE_CONFIG_PATH = `${RESERVED_PATH_PREFIX}/config.json`;
export const HANDSHAKE_TTL_MS = 5 * 60 * 1000;

/** Protocol majors the evergreen UI can speak (current + previous). */
export const UI_PROTOCOL_MIN = 1;
export const UI_PROTOCOL_MAX = 1;
export const GATEWAY_PROTOCOL = 1;

export const PACKAGE_NAME = "@hudxyz/studio";
