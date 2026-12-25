import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { rateLimit } from 'express-rate-limit'
import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { z } from 'zod'
import { prisma } from '../db'
import { HttpError } from '../lib/errors'
import {
  clearSessionCookie,
  generateRecoveryCode,
  normalizeRecoveryCode,
  setSessionCookie,
} from '../lib/session'
import { requireAuth, requireRole } from '../middleware/auth'

interface RawUserRow {
  id: bigint
  username: string
  password_hash: string
  recovery_code_hash: string | null
  role: string
  is_active: boolean
}

const BCRYPT_ROUNDS = 12
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), BCRYPT_ROUNDS)

const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
): RequestHandler => {
  return (req, res, next) => {
    void fn(req, res, next).catch(next)
  }
}

const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Username minimal 3 karakter.')
  .max(32, 'Username maksimal 32 karakter.')
  .regex(
    /^[a-zA-Z0-9._-]+$/,
    'Username hanya boleh huruf, angka, titik, garis bawah, atau strip.'
  )

const passwordSchema = z
  .string()
  .min(8, 'Password minimal 8 karakter.')
  .max(128, 'Password maksimal 128 karakter.')

const optionalEmailSchema = z
  .string()
  .trim()
  .max(100, 'Email maksimal 100 karakter.')
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Format email tidak valid.')
  .optional()
  .or(z.literal(''))

const setupSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  email: optionalEmailSchema,
})

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi.').max(50),
  password: z.string().min(1, 'Password wajib diisi.').max(128),
})

const recoverSchema = z.object({
  username: usernameSchema,
  recoveryCode: z.string().trim().min(8, 'Kode pemulihan wajib diisi.').max(64),
  newPassword: passwordSchema,
})

const createKasirSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
})

const resetKasirPasswordSchema = z.object({
  newPassword: passwordSchema,
})

const toggleStatusSchema = z.object({
  isActive: z.boolean(),
})

const setupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak percobaan setup. Coba lagi nanti.' },
})

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak percobaan login gagal. Coba lagi 15 menit lagi.' },
})

const recoverLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak percobaan pemulihan. Coba lagi 15 menit lagi.' },
})

function parseBody<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input)
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Input tidak valid.'
    throw new HttpError(400, message)
  }
  return parsed.data
}

function parseUserId(raw: string): bigint {
  if (!/^\d+$/.test(raw)) {
    throw new HttpError(400, 'ID user tidak valid.')
  }
  return BigInt(raw)
}

async function findUserByUsernameLower(username: string): Promise<RawUserRow | null> {
  const rows = await prisma.$queryRaw<RawUserRow[]>`
    SELECT "id", "username", "password_hash", "recovery_code_hash", "role", "is_active"
    FROM "users"
    WHERE LOWER("username") = LOWER(${username})
    LIMIT 1
  `
  return rows[0] ?? null
}

export const authRouter = Router()

authRouter.get(
  '/status',
  asyncHandler(async (_req, res) => {
    const existing = await prisma.user.findFirst({ select: { id: true } })
    res.json({ needsSetup: existing === null })
  })
)

authRouter.post(
  '/setup',
  setupLimiter,
  asyncHandler(async (req, res) => {
    const body = parseBody(setupSchema, req.body)
    const email = body.email ? body.email : null
    const recoveryCode = generateRecoveryCode()
    const normalizedCode = normalizeRecoveryCode(recoveryCode)

    const created = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(742819305)`
      const count = await tx.user.count()
      if (count > 0) {
        throw new HttpError(409, 'Setup awal sudah terkunci karena akun Owner sudah ada.')
      }

      const passwordHash = await bcrypt.hash(body.password, BCRYPT_ROUNDS)
      const recoveryCodeHash = await bcrypt.hash(normalizedCode, BCRYPT_ROUNDS)

      return tx.user.create({
        data: {
          username: body.username,
          passwordHash,
          recoveryCodeHash,
          role: 'owner',
          isActive: true,
          email,
        },
        select: {
          id: true,
          username: true,
          role: true,
          passwordHash: true,
        },
      })
    })

    setSessionCookie(res, {
      id: created.id,
      role: 'owner',
      passwordHash: created.passwordHash,
    })

    res.status(201).json({
      user: {
        id: Number(created.id),
        username: created.username,
        role: created.role,
      },
      recoveryCode,
    })
  })
)

authRouter.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const body = parseBody(loginSchema, req.body)
    const user = await findUserByUsernameLower(body.username)

    if (!user || !user.is_active) {
      await bcrypt.compare(body.password, DUMMY_HASH)
      throw new HttpError(401, 'Username atau password salah.')
    }

    const valid = await bcrypt.compare(body.password, user.password_hash)
    if (!valid) {
      throw new HttpError(401, 'Username atau password salah.')
    }

    const role = user.role === 'owner' ? 'owner' : 'kasir'
    setSessionCookie(res, {
      id: user.id,
      role,
      passwordHash: user.password_hash,
    })

    res.json({
      user: {
        id: Number(user.id),
        username: user.username,
        role,
      },
    })
  })
)

authRouter.post('/logout', (_req, res) => {
  clearSessionCookie(res)
  res.json({ ok: true })
})

authRouter.get('/me', requireAuth, (req, res) => {
  const user = req.authUser!
  res.json({
    user: {
      id: Number(user.id),
      username: user.username,
      role: user.role,
    },
  })
})

authRouter.post(
  '/recover-owner',
  recoverLimiter,
  asyncHandler(async (req, res) => {
    const body = parseBody(recoverSchema, req.body)
    const user = await findUserByUsernameLower(body.username)

    if (!user || !user.is_active || user.role !== 'owner' || !user.recovery_code_hash) {
      await bcrypt.compare(normalizeRecoveryCode(body.recoveryCode), DUMMY_HASH)
      throw new HttpError(401, 'Username atau kode pemulihan salah.')
    }

    const valid = await bcrypt.compare(
      normalizeRecoveryCode(body.recoveryCode),
      user.recovery_code_hash
    )
    if (!valid) {
      throw new HttpError(401, 'Username atau kode pemulihan salah.')
    }

    const newRecoveryCode = generateRecoveryCode()
    const passwordHash = await bcrypt.hash(body.newPassword, BCRYPT_ROUNDS)
    const recoveryCodeHash = await bcrypt.hash(
      normalizeRecoveryCode(newRecoveryCode),
      BCRYPT_ROUNDS
    )

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, recoveryCodeHash },
    })

    clearSessionCookie(res)
    res.json({ ok: true, newRecoveryCode })
  })
)

authRouter.get(
  '/users',
  requireAuth,
  requireRole('owner'),
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      orderBy: [{ role: 'desc' }, { id: 'asc' }],
      select: {
        id: true,
        username: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    })

    res.json({
      users: users.map((u) => ({
        id: Number(u.id),
        username: u.username,
        role: u.role,
        isActive: u.isActive,
        createdAt: u.createdAt.toISOString(),
      })),
    })
  })
)

authRouter.post(
  '/users',
  requireAuth,
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const body = parseBody(createKasirSchema, req.body)
    const passwordHash = await bcrypt.hash(body.password, BCRYPT_ROUNDS)

    const created = await prisma.user.create({
      data: {
        username: body.username,
        passwordHash,
        role: 'kasir',
        isActive: true,
      },
      select: {
        id: true,
        username: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    })

    res.status(201).json({
      user: {
        id: Number(created.id),
        username: created.username,
        role: created.role,
        isActive: created.isActive,
        createdAt: created.createdAt.toISOString(),
      },
    })
  })
)

authRouter.patch(
  '/users/:id/reset-password',
  requireAuth,
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const id = parseUserId(req.params.id)
    const body = parseBody(resetKasirPasswordSchema, req.body)

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true },
    })

    if (!target) {
      throw new HttpError(404, 'Akun tidak ditemukan.')
    }
    if (target.role !== 'kasir') {
      throw new HttpError(403, 'Hanya password akun kasir yang dapat direset dari menu ini.')
    }

    const passwordHash = await bcrypt.hash(body.newPassword, BCRYPT_ROUNDS)
    await prisma.user.update({
      where: { id },
      data: { passwordHash },
    })

    res.json({ ok: true })
  })
)

authRouter.patch(
  '/users/:id/status',
  requireAuth,
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const id = parseUserId(req.params.id)
    const body = parseBody(toggleStatusSchema, req.body)

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true },
    })

    if (!target) {
      throw new HttpError(404, 'Akun tidak ditemukan.')
    }
    if (target.role !== 'kasir') {
      throw new HttpError(403, 'Status akun Owner tidak dapat diubah dari menu ini.')
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { isActive: body.isActive },
      select: { id: true, username: true, role: true, isActive: true },
    })

    res.json({
      user: {
        id: Number(updated.id),
        username: updated.username,
        role: updated.role,
        isActive: updated.isActive,
      },
    })
  })
)