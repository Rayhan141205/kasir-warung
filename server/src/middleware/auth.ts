import type { NextFunction, Request, Response } from 'express'
import { prisma } from '../db'
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  hashPasswordFingerprint,
  verifySessionToken,
} from '../lib/session'

export interface AuthUser {
  id: bigint
  username: string
  role: 'owner' | 'kasir'
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser
    }
  }
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME]
    if (typeof rawToken !== 'string' || rawToken.length === 0) {
      res.status(401).json({ error: 'Silakan login terlebih dahulu.' })
      return
    }

    const payload = verifySessionToken(rawToken)
    if (!payload) {
      clearSessionCookie(res)
      res.status(401).json({ error: 'Sesi tidak valid atau sudah berakhir.' })
      return
    }

    const user = await prisma.user.findUnique({
      where: { id: BigInt(payload.uid) },
      select: {
        id: true,
        username: true,
        role: true,
        isActive: true,
        passwordHash: true,
      },
    })

    if (
      !user ||
      !user.isActive ||
      user.role !== payload.role ||
      hashPasswordFingerprint(user.passwordHash) !== payload.pwdSig
    ) {
      clearSessionCookie(res)
      res.status(401).json({ error: 'Sesi tidak valid. Silakan login ulang.' })
      return
    }

    req.authUser = {
      id: user.id,
      username: user.username,
      role: user.role === 'owner' ? 'owner' : 'kasir',
    }

    next()
  } catch (err) {
    next(err)
  }
}

export function requireRole(role: 'owner' | 'kasir') {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Silakan login terlebih dahulu.' })
      return
    }
    if (req.authUser.role !== role) {
      res.status(403).json({ error: 'Akses ditolak untuk peran akun ini.' })
      return
    }
    next()
  }
}