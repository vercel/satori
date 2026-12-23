/**
 * ISO 32000-2 Standard security handler V5 / R6 (AES-256).
 */

import saslprep from '@mongodb-js/saslprep'

function concat(...parts: Uint8Array[]) {
  const n = parts.reduce((a, p) => a + p.length, 0)
  const out = new Uint8Array(n)
  let i = 0
  for (const p of parts) {
    out.set(p, i)
    i += p.length
  }
  return out
}

function hex(bytes: Uint8Array) {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** SASLprep (RFC 4013), then at most 127 UTF-8 bytes (ISO 32000-2 §7.6.4.3.3). */
export function prepPassword(password: string) {
  let prepared: string
  try {
    prepared = saslprep(password)
  } catch (err) {
    throw new Error(
      `PDF password failed SASLprep: ${
        err instanceof Error ? err.message : err
      }`
    )
  }
  const b = new TextEncoder().encode(prepared)
  if (b.length <= 127) return b
  let n = 127
  while (n > 0 && (b[n] & 0xc0) === 0x80) n--
  return b.subarray(0, n)
}

function first16Mod3(e: Uint8Array) {
  let s = 0
  for (let i = 0; i < 16; i++) s += e[i]
  return s % 3
}

async function digest(name: string, data: Uint8Array) {
  return new Uint8Array(await crypto.subtle.digest(name, data as BufferSource))
}

/** AES-CBC, drop Web Crypto PKCS#7 extra block (ISO no-padding). */
async function aesCbcNoPad(
  keyBytes: Uint8Array,
  iv: Uint8Array,
  data: Uint8Array
) {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes as BufferSource,
    { name: 'AES-CBC' },
    false,
    ['encrypt']
  )
  const out = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-CBC', iv: iv as BufferSource },
      key,
      data as BufferSource
    )
  )
  return out.subarray(0, data.length)
}

/** Algorithm 2.B (revision 6). Loop matches ISO 32000-2 / pdf.js PDF20._hash. */
async function hashR6(
  password: Uint8Array,
  salt: Uint8Array,
  userKey: Uint8Array
) {
  let k = (await digest('SHA-256', concat(password, salt, userKey))).subarray(
    0,
    32
  )
  let e = new Uint8Array([0])
  let i = 0
  while (i < 64 || e[e.length - 1] > i - 32) {
    const combined = concat(password, k, userKey)
    const k1 = new Uint8Array(combined.length * 64)
    for (let j = 0; j < 64; j++) k1.set(combined, j * combined.length)
    e = await aesCbcNoPad(k.subarray(0, 16), k.subarray(16, 32), k1)
    const hashes = ['SHA-256', 'SHA-384', 'SHA-512'] as const
    k = await digest(hashes[first16Mod3(e)], e)
    i++
  }
  return k.subarray(0, 32)
}

export async function checkUserPassword(U: Uint8Array, password: string) {
  const hash = await hashR6(
    prepPassword(password),
    U.subarray(32, 40),
    new Uint8Array(0)
  )
  if (hash.length !== 32) return false
  for (let i = 0; i < 32; i++) if (hash[i] !== U[i]) return false
  return true
}

function permissionFlags(perms: Record<string, boolean> | undefined) {
  let p = 0xfffffffc
  if (!perms) return p
  if (perms.print === false) p &= ~(1 << 2)
  if (perms.modify === false) p &= ~(1 << 3)
  if (perms.copy === false) p &= ~(1 << 4)
  if (perms.annotate === false) p &= ~(1 << 5)
  if (perms.fillForms === false) p &= ~(1 << 8)
  if (perms.extractForAccessibility === false) p &= ~(1 << 9)
  if (perms.assemble === false) p &= ~(1 << 10)
  if (perms.printHighQuality === false) p &= ~(1 << 11)
  return p
}

export type PdfCipher = {
  dictBody: string
  encrypt: (data: Uint8Array) => Promise<Uint8Array>
}

export async function createPdfCipher(password: {
  user?: string
  owner?: string
  permissions?: Record<string, boolean>
}): Promise<PdfCipher> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) {
    throw new Error('PDF AES-256 needs Web Crypto (crypto.subtle)')
  }
  const userPw = prepPassword(password.user ?? '')
  const ownerPw = prepPassword(password.owner ?? password.user ?? '')
  const fileKey = crypto.getRandomValues(new Uint8Array(32))
  const zeros16 = new Uint8Array(16)
  const uVal = crypto.getRandomValues(new Uint8Array(8))
  const uKey = crypto.getRandomValues(new Uint8Array(8))
  const oVal = crypto.getRandomValues(new Uint8Array(8))
  const oKey = crypto.getRandomValues(new Uint8Array(8))

  const uHash = await hashR6(userPw, uVal, new Uint8Array(0))
  const U = concat(uHash, uVal, uKey)
  const UE = await aesCbcNoPad(
    await hashR6(userPw, uKey, new Uint8Array(0)),
    zeros16,
    fileKey
  )

  const oHash = await hashR6(ownerPw, oVal, U)
  const O = concat(oHash, oVal, oKey)
  const OE = await aesCbcNoPad(await hashR6(ownerPw, oKey, U), zeros16, fileKey)

  const p = permissionFlags(password.permissions)
  const permsPlain = new Uint8Array(16)
  new DataView(permsPlain.buffer).setInt32(0, p, true)
  permsPlain[4] = 0xff
  permsPlain[5] = 0xff
  permsPlain[6] = 0xff
  permsPlain[7] = 0xff
  permsPlain[8] = 0x54
  permsPlain[9] = 0x61
  permsPlain[10] = 0x64
  permsPlain[11] = 0x62
  permsPlain.set(crypto.getRandomValues(new Uint8Array(4)), 12)
  const Perms = await aesCbcNoPad(fileKey, zeros16, permsPlain)

  const fileCryptoKey = await subtle.importKey(
    'raw',
    fileKey as BufferSource,
    { name: 'AES-CBC' },
    false,
    ['encrypt']
  )

  return {
    dictBody: `<< /Filter /Standard /V 5 /R 6 /Length 256 /P ${
      p | 0
    } /EncryptMetadata true /CF << /StdCF << /AuthEvent /DocOpen /CFM /AESV3 /Length 32 >> >> /StmF /StdCF /StrF /StdCF /U <${hex(
      U
    )}> /UE <${hex(UE)}> /O <${hex(O)}> /OE <${hex(OE)}> /Perms <${hex(
      Perms
    )}> >>`,
    encrypt: async (data: Uint8Array) => {
      const iv = crypto.getRandomValues(new Uint8Array(16))
      const ct = new Uint8Array(
        await subtle.encrypt(
          { name: 'AES-CBC', iv: iv as BufferSource },
          fileCryptoKey,
          data as BufferSource
        )
      )
      return concat(iv, ct)
    },
  }
}

export { hex }
