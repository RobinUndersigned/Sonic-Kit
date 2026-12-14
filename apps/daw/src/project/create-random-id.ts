const ID_BYTE_COUNT = 8;

/**
 * Creates a random identifier. Unlike `crypto.randomUUID`, `crypto.getRandomValues` is also available outside
 * secure contexts, for example when the dev server is opened via a LAN IP address.
 */
export function createRandomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ID_BYTE_COUNT));

  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}
