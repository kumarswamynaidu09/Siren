const CHUNK = 1024 * 1024;

/** Compares two blobs a chunk at a time, so long files never sit in memory whole. */
export async function sameBytes(a: Blob, b: Blob): Promise<boolean> {
  if (a.size !== b.size) return false;
  for (let start = 0; start < a.size; start += CHUNK) {
    const [left, right] = await Promise.all([
      a.slice(start, start + CHUNK).arrayBuffer(),
      b.slice(start, start + CHUNK).arrayBuffer(),
    ]);
    const x = new Uint8Array(left);
    const y = new Uint8Array(right);
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  }
  return true;
}

/** Content key (two hash passes plus length), so identical images are stored once. */
export async function contentKey(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let a = 0x811c9dc5;
  let b = 0x9747b28c;
  for (const byte of bytes) {
    a = Math.imul(a ^ byte, 0x01000193);
    b = Math.imul(b ^ byte, 0x5bd1e995);
  }
  return [a >>> 0, b >>> 0, bytes.length].map((n) => n.toString(36)).join('-');
}
