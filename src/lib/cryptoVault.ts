const HEADER = '---BEGIN EDITORMM ENCRYPTED---'
const FOOTER = '---END EDITORMM ENCRYPTED---'

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64.replace(/\s+/g, ''))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function deriveAesKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const pwBytes = new TextEncoder().encode(password)
  const pwBuf = pwBytes.buffer.slice(pwBytes.byteOffset, pwBytes.byteOffset + pwBytes.byteLength) as ArrayBuffer
  const saltBuf = salt.buffer.slice(salt.byteOffset, salt.byteOffset + salt.byteLength) as ArrayBuffer
  const keyMat = await crypto.subtle.importKey('raw', pwBuf, 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBuf, iterations: 100000, hash: 'SHA-256' },
    keyMat,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

export function isEncryptedBlock(text: string): boolean {
  const t = text.trim()
  return t.startsWith(HEADER) && t.endsWith(FOOTER)
}

export async function encryptTextAesGcm(plaintext: string, password: string): Promise<string> {
  if (!password) throw new Error('Password is required')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveAesKey(password, salt)
  const ptBytes = new TextEncoder().encode(plaintext)
  const ptBuf = ptBytes.buffer.slice(ptBytes.byteOffset, ptBytes.byteOffset + ptBytes.byteLength) as ArrayBuffer
  const ivBuf = iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer
  const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: ivBuf }, key, ptBuf)
  const cipherBytes = new Uint8Array(cipherBuf)
  const combined = new Uint8Array(16 + 12 + cipherBytes.length)
  combined.set(salt, 0)
  combined.set(iv, 16)
  combined.set(cipherBytes, 28)
  const b64 = bytesToBase64(combined)
  const wrapped = b64.match(/.{1,64}/g)?.join('\n') ?? b64
  return `${HEADER}\n${wrapped}\n${FOOTER}`
}

export async function decryptTextAesGcm(encryptedText: string, password: string): Promise<string> {
  if (!password) throw new Error('Password is required')
  const t = encryptedText.trim()
  if (!isEncryptedBlock(t)) throw new Error('Not a valid Editor-- encrypted block')
  const body = t.slice(HEADER.length, t.length - FOOTER.length).trim()
  const combined = base64ToBytes(body)
  if (combined.length < 29) throw new Error('Corrupted encrypted payload')
  const salt = combined.slice(0, 16)
  const iv = combined.slice(16, 28)
  const cipher = combined.slice(28)
  const key = await deriveAesKey(password, salt)
  const ivBuf = iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer
  const cBuf = cipher.buffer.slice(cipher.byteOffset, cipher.byteOffset + cipher.byteLength) as ArrayBuffer
  try {
    const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivBuf }, key, cBuf)
    return new TextDecoder().decode(plainBuf)
  } catch {
    throw new Error('Decryption failed — wrong password or corrupted data')
  }
}
