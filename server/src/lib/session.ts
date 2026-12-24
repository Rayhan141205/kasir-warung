import crypto from 'crypto'
import type { Response } from 'express'
import { config } from '../config'

export const SESSION_COOKIE_NAME = 'kasir_session'
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

export interface SessionPayload {
  uid: string
  role: 'owner' | 'kasir'
  pwdSig: string
  exp: number
}

export function hashPasswordFingerprint(passwordHash: string): string {
  return crypto.createHash('sha256').update(passwordHash).digest('hex').slice(0, 16)
}

export function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const signature = crypto
    .createHmac('sha256', config.sessionSecret)
    .update(encoded)
    .digest('base64url')
  return `${encoded}.${signature}`
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.')
  if (parts.length !== 2) return null

  const [encoded, signature] = parts
  if (!encoded || !signature) return null

  const expected = crypto
    .createHmac('sha256', config.sessionSecret)
    .update(encoded)
    .digest()

  let actual: Buffer
  try {
    actual = Buffer.from(signature, 'base64url')
  } catch {
    return null
  }

  if (expected.length !== actual.length) return null
  if (!crypto.timingSafeEqual(expected, actual)) return null

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Partial<SessionPayload>
    if (
      typeof parsed.uid !== 'string' ||
      !/^\d+$/.test(parsed.uid) ||
      (parsed.role !== 'owner' && parsed.role !== 'kasir') ||
      typeof parsed.pwdSig !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null
    }
    return parsed as SessionPayload
  } catch {
    return null
  }
}

export function setSessionCookie(
  res: Response,
  user: { id: bigint; role: 'owner' | 'kasir'; passwordHash: string }
): void {
  const token = signSessionToken({
    uid: user.id.toString(),
    role: user.role,
    pwdSig: hashPasswordFingerprint(user.passwordHash),
    exp: Date.now() + SESSION_MAX_AGE_MS,
  })

  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    path: '/',
    maxAge: SESSION_MAX_AGE_MS,
  })
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    path: '/',
  })
}

export function generateRecoveryCode(): string {
  const raw = crypto.randomBytes(10).toString('hex').toUpperCase()
  const groups = raw.match(/.{1,5}/g)
  return groups ? groups.join('-') : raw
}

export function normalizeRecoveryCode(code: string): string {
  return code.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
}