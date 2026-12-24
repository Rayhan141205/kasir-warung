import type { NextFunction, Request, RequestHandler, Response } from 'express'
import type { z } from 'zod'
import { HttpError } from './errors'

export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
): RequestHandler => {
  return (req, res, next) => {
    void fn(req, res, next).catch(next)
  }
}

export function parseBody<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input)
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Input tidak valid.'
    throw new HttpError(400, message)
  }
  return parsed.data
}

export function parseIdParam(raw: string, label = 'ID'): bigint {
  if (!/^\d+$/.test(raw)) {
    throw new HttpError(400, `${label} tidak valid.`)
  }
  const value = BigInt(raw)
  if (value <= 0n) {
    throw new HttpError(400, `${label} tidak valid.`)
  }
  return value
}

export function toSafeNumber(value: bigint): number {
  const num = Number(value)
  if (!Number.isSafeInteger(num)) {
    throw new HttpError(500, 'Nominal melebihi batas aman.')
  }
  return num
}

export function moneySchema(label: string, minValue: number) {
  return (zod: typeof import('zod').z) =>
    zod
      .number()
      .int(`${label} harus berupa bilangan bulat.`)
      .min(minValue, `${label} minimal ${minValue}.`)
      .max(1_000_000_000_000, `${label} terlalu besar.`)
}