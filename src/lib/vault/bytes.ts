/**
 * Small byte helpers. Everything is typed as `Uint8Array<ArrayBuffer>` because
 * WebCrypto only accepts buffers backed by a plain ArrayBuffer.
 */
export type Bytes = Uint8Array<ArrayBuffer>

export function randomBytes(length: number): Bytes {
  return crypto.getRandomValues(new Uint8Array(new ArrayBuffer(length)))
}

export function utf8(text: string): Bytes {
  const encoded = new TextEncoder().encode(text)
  const out = new Uint8Array(new ArrayBuffer(encoded.length))
  out.set(encoded)
  return out
}

export function fromUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes)
}

/** Encodes bytes as unpadded base64url (safe to store in JSON). */
export function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function fromBase64Url(text: string): Bytes {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(text.length / 4) * 4, '=')
  const binary = atob(padded)
  const out = new Uint8Array(new ArrayBuffer(binary.length))
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

/** Copies any BufferSource-like view into a plain-ArrayBuffer `Bytes`. */
export function toBytes(source: ArrayBuffer | Uint8Array): Bytes {
  const view = source instanceof Uint8Array ? source : new Uint8Array(source)
  const out = new Uint8Array(new ArrayBuffer(view.length))
  out.set(view)
  return out
}
