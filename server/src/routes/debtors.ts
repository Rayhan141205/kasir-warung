import { Prisma } from '@prisma/client'
import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db'
import { HttpError } from '../lib/errors'
import { asyncHandler, parseBody, parseIdParam, toSafeNumber } from '../lib/http'
import { requireAuth, requireRole } from '../middleware/auth'

interface LockedDebtorRow {
  id: bigint
  nama: string
  catatan: string | null
  total_hutang: bigint
  total_cicilan: bigint
  sisa: bigint
  status: string
  is_active: boolean
}

const createDebtorSchema = z.object({
  nama: z.string().trim().min(1, 'Nama pelanggan wajib diisi.').max(100),
  catatan: z.string().trim().max(150).optional(),
})

const updateDebtorSchema = z
  .object({
    nama: z.string().trim().min(1, 'Nama pelanggan tidak boleh kosong.').max(100).optional(),
    catatan: z.string().trim().max(150).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus diubah.',
  })

const createPaymentSchema = z.object({
  jumlahCicilan: z.number().int('Jumlah cicilan harus bilangan bulat.').min(1, 'Jumlah cicilan minimal Rp 1.').max(1_000_000_000_000),
  metodePembayaran: z.enum(['Tunai', 'QRIS']).default('Tunai'),
  catatan: z.string().trim().max(150).optional(),
})

function serializeDebtor(d: {
  id: bigint
  nama: string
  catatan: string | null
  totalHutang: bigint
  totalCicilan: bigint
  sisa: bigint
  status: string
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}) {
  return {
    id: Number(d.id),
    nama: d.nama,
    catatan: d.catatan,
    totalHutang: toSafeNumber(d.totalHutang),
    totalCicilan: toSafeNumber(d.totalCicilan),
    sisa: toSafeNumber(d.sisa),
    status: d.status,
    isActive: d.isActive,
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
  }
}

export const debtorsRouter = Router()

debtorsRouter.use(requireAuth)

debtorsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const isOwner = req.authUser!.role === 'owner'
    const includeInactive = isOwner && req.query.includeInactive === 'true'
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : ''

    const where: Prisma.DebtorWhereInput = {
      ...(includeInactive ? {} : { isActive: true }),
      ...(status === 'Belum Lunas' || status === 'Lunas' ? { status } : {}),
      ...(search
        ? {
            OR: [
              { nama: { contains: search, mode: 'insensitive' } },
              { catatan: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    }

    const debtors = await prisma.debtor.findMany({
      where,
      orderBy: [{ sisa: 'desc' }, { nama: 'asc' }],
    })

    res.json({
      debtors: debtors.map(serializeDebtor),
    })
  })
)

debtorsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req.params.id, 'ID pelanggan')
    const isOwner = req.authUser!.role === 'owner'

    const debtor = await prisma.debtor.findUnique({
      where: { id },
      include: {
        debtPayments: {
          orderBy: { tanggalCicilan: 'desc' },
          take: 50,
          include: { user: { select: { username: true } } },
        },
        transactions: {
          orderBy: { tanggal: 'desc' },
          take: 50,
          select: {
            id: true,
            tanggal: true,
            total: true,
            status: true,
            user: { select: { username: true } },
          },
        },
      },
    })

    if (!debtor || (!isOwner && !debtor.isActive)) {
      throw new HttpError(404, 'Pelanggan kasbon tidak ditemukan.')
    }

    res.json({
      debtor: serializeDebtor(debtor),
      payments: debtor.debtPayments.map((p) => ({
        id: Number(p.id),
        jumlahCicilan: toSafeNumber(p.jumlahCicilan),
        sisaSetelahCicilan: toSafeNumber(p.sisaSetelahCicilan),
        metodePembayaran: p.metodePembayaran,
        tanggalCicilan: p.tanggalCicilan.toISOString(),
        catatan: p.catatan,
        kasir: p.user.username,
      })),
      transactions: debtor.transactions.map((t) => ({
        id: Number(t.id),
        tanggal: t.tanggal.toISOString(),
        total: toSafeNumber(t.total),
        status: t.status,
        kasir: t.user.username,
      })),
    })
  })
)

debtorsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = parseBody(createDebtorSchema, req.body)
    const catatan = body.catatan && body.catatan.length > 0 ? body.catatan : null

    const created = await prisma.debtor.create({
      data: {
        nama: body.nama,
        catatan,
        status: 'Lunas',
      },
    })

    res.status(201).json({ debtor: serializeDebtor(created) })
  })
)

debtorsRouter.patch(
  '/:id',
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req.params.id, 'ID pelanggan')
    const body = parseBody(updateDebtorSchema, req.body)

    const existing = await prisma.debtor.findUnique({ where: { id } })
    if (!existing) {
      throw new HttpError(404, 'Pelanggan kasbon tidak ditemukan.')
    }

    const updated = await prisma.debtor.update({
      where: { id },
      data: {
        ...(body.nama !== undefined ? { nama: body.nama } : {}),
        ...(body.catatan !== undefined
          ? { catatan: body.catatan && body.catatan.length > 0 ? body.catatan : null }
          : {}),
      },
    })

    res.json({ debtor: serializeDebtor(updated) })
  })
)

debtorsRouter.delete(
  '/:id',
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req.params.id, 'ID pelanggan')

    const updated = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<LockedDebtorRow[]>`
        SELECT "id", "nama", "catatan", "total_hutang", "total_cicilan", "sisa", "status", "is_active"
        FROM "debtors"
        WHERE "id" = ${id}
        FOR UPDATE
      `
      const debtor = rows[0]
      if (!debtor) {
        throw new HttpError(404, 'Pelanggan kasbon tidak ditemukan.')
      }
      if (debtor.sisa > 0n) {
        throw new HttpError(
          409,
          'Pelanggan masih memiliki hutang aktif dan tidak dapat dinonaktifkan.'
        )
      }

      return tx.debtor.update({
        where: { id },
        data: { isActive: false },
      })
    })

    res.json({ ok: true, debtor: serializeDebtor(updated) })
  })
)

debtorsRouter.post(
  '/:id/payments',
  asyncHandler(async (req, res) => {
    const debtorId = parseIdParam(req.params.id, 'ID pelanggan')
    const body = parseBody(createPaymentSchema, req.body)
    const jumlah = BigInt(body.jumlahCicilan)
    const catatan = body.catatan && body.catatan.length > 0 ? body.catatan : null

    const result = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<LockedDebtorRow[]>`
        SELECT "id", "nama", "catatan", "total_hutang", "total_cicilan", "sisa", "status", "is_active"
        FROM "debtors"
        WHERE "id" = ${debtorId}
        FOR UPDATE
      `
      const debtor = rows[0]
      if (!debtor || !debtor.is_active) {
        throw new HttpError(404, 'Pelanggan kasbon tidak ditemukan.')
      }
      if (debtor.sisa <= 0n) {
        throw new HttpError(409, 'Hutang pelanggan ini sudah lunas.')
      }
      if (jumlah > debtor.sisa) {
        throw new HttpError(
          400,
          `Jumlah cicilan melebihi sisa hutang (Rp ${toSafeNumber(debtor.sisa).toLocaleString('id-ID')}).`
        )
      }

      const newCicilan = debtor.total_cicilan + jumlah
      const newSisa = debtor.total_hutang - newCicilan
      const newStatus = newSisa === 0n ? 'Lunas' : 'Belum Lunas'

      const updatedDebtor = await tx.debtor.update({
        where: { id: debtorId },
        data: {
          totalCicilan: newCicilan,
          sisa: newSisa,
          status: newStatus,
        },
      })

      const payment = await tx.debtPayment.create({
        data: {
          debtorId,
          userId: req.authUser!.id,
          jumlahCicilan: jumlah,
          sisaSetelahCicilan: newSisa,
          metodePembayaran: body.metodePembayaran,
          catatan,
        },
      })

      return { updatedDebtor, payment }
    })

    res.status(201).json({
      debtor: serializeDebtor(result.updatedDebtor),
      payment: {
        id: Number(result.payment.id),
        debtorId: Number(result.payment.debtorId),
        jumlahCicilan: toSafeNumber(result.payment.jumlahCicilan),
        sisaSetelahCicilan: toSafeNumber(result.payment.sisaSetelahCicilan),
        metodePembayaran: result.payment.metodePembayaran,
        tanggalCicilan: result.payment.tanggalCicilan.toISOString(),
        catatan: result.payment.catatan,
      },
    })
  })
)