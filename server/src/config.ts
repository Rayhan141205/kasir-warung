import dotenv from 'dotenv'

dotenv.config()

const sessionSecret = process.env.SESSION_SECRET ?? ''
if (sessionSecret.length < 16) {
  throw new Error('SESSION_SECRET wajib diisi minimal 16 karakter di server/.env.')
}

const frontendOrigin = process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173'
const isProd = process.env.NODE_ENV === 'production'
const isLocalhost =
  frontendOrigin.startsWith('http://localhost') ||
  frontendOrigin.startsWith('http://127.0.0.1')

const cookieSecure = process.env.COOKIE_SECURE
  ? process.env.COOKIE_SECURE === 'true'
  : isProd && !isLocalhost

export const config = {
  port: Number(process.env.PORT ?? 3001),
  host: process.env.HOST ?? '127.0.0.1',
  sessionSecret,
  frontendOrigin,
  isProd,
  cookieSecure,
}