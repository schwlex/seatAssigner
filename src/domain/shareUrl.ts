/**
 * Guest-list sharing via URL: the guest CSV is embedded as a base64url
 * query parameter so a link opens the app with the list pre-loaded.
 */

export function buildGuestListCsv(names: readonly string[]): string {
  const escape = (value: string) =>
    /[",\n\r]/.test(value) ? `"${value.replace(/"/g, "\"\"")}"` : value;
  return ["Name", ...names.map(escape)].join("\n");
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlToBytes(encoded: string): Uint8Array {
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/")
    + "=".repeat((4 - (encoded.length % 4)) % 4);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export function csvToUrlParam(csv: string): string {
  return bytesToBase64Url(new TextEncoder().encode(csv));
}

export function buildGuestListShareUrl(baseUrl: string, names: readonly string[]): string {
  const url = new URL(baseUrl);
  url.searchParams.set("csv", csvToUrlParam(buildGuestListCsv(names)));
  return url.href;
}

export function csvFromUrlParam(encoded: string): string | null {
  try {
    return new TextDecoder().decode(base64UrlToBytes(encoded));
  } catch {
    return null;
  }
}
