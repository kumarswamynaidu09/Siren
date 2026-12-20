/** crypto.randomUUID is unavailable over plain http, which LAN testing uses. */
export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
