import { Prisma } from '@prisma/client'
import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db'
import { HttpError } from '../lib/errors'
import { asyncHandler, parseBody, parseIdParam, toSafeNumber } from '../lib/http'
import { getWibRange, type ReportPeriod } from '../lib/wib'
import { requireAuth, requireRole } from '../middleware/auth'

interface LockedProductRow {
  id: bigint
  name: string
  harga_jual: bigint
  harga_modal: bigint
  stok: number
  is_active: boolean
}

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

interface LockedTransactionRow {
  id: bigint
  debtor_id: bigint | null
  metode: string
  total: bigint
  status: string
}

const checkoutItemSchema = z.object({
  productId: z.number().int().min(1, 'ID barang tidak valid.'),
  qty: z.number().int('Jumlah harus bilangan bulat.').min(1, 'Jumlah minimal 1.').max(100_000),
})

const checkoutSchema = z.object({
  clientTxId: z.string().trim().min(1).max(64).optional(),
  metode: z.enum(['Tunai', 'QRIS', 'Kasbon']),
  items: z.array(checkoutItemSchema).min(1, 'Keranjang masih kosong.').max(100),
  uangBayar: z.number().int().min(0).max(1_000_000_000_000).optional(),
  debtorId: z.number().int().min(1).optional(),
  debtorName: z.string().trim().min(1).max(100).optional(),
  debtorCatatan: z.string().trim().max(150).optional(),
})

const transactionInclude = {
  user: { select: { username: true } },
  debtor: { select: { id: true, nama: true, catatan: true } },
  items: { orderBy: { id: 'asc' as const } },
}

type TransactionWithDetails = Prisma.TransactionGetPayload<{
  include: typeof transactionInclude
}>

function serializeTransaction(tx: TransactionWithDetails, isOwner: boolean) {
  return {
    id: Number(tx.id),
    userId: Number(tx.userId),
    kasir: tx.user.username,
    debtorId: tx.debtorId ? Number(tx.debtorId) : null,
    debtor: tx.debtor
      ? { id: Number(tx.debtor.id), nama: tx.debtor.nama, catatan: tx.debtor.catatan }
      : null,
    clientTxId: tx.clientTxId,
    tanggal: tx.tanggal.toISOString(),
    metode: tx.metode,
    total: toSafeNumber(tx.total),
    uangBayar: tx.uangBayar !== null ? toSafeNumber(tx.uangBayar) : null,
    kembalian: tx.kembalian !== null ? toSafeNumber(tx.kembalian) : null,
    status: tx.status,
    items: tx.items.map((item) => ({
      id: Number(item.id),
      productId: Number(item.productId),
      productNameSnapshot: item.productNameSnapshot,
      qty: item.qty,
      hargaJualSnapshot: toSafeNumber(item.hargaJualSnapshot),
      ...(isOwner ? { hargaModalSnapshot: toSafeNumber(item.hargaModalSnapshot) } : {}),
      subtotal: toSafeNumber(item.subtotal),
    })),
  }
}

export const transactionsRouter = Router()

transactionsRouter.use(requireAuth)

transactionsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const isOwner = req.authUser!.role === 'owner'
    const periodRaw = typeof req.query.period === 'string' ? req.query.period.trim() : 'harian'
    const dateRaw = typeof req.query.date === 'string' ? req.query.date.trim() : undefined
    const metodeRaw = typeof req.query.metode === 'string' ? req.query.metode.trim() : ''
    const statusRaw = typeof req.query.status === 'string' ? req.query.status.trim() : ''
    const limitRaw = Number(req.query.limit ?? 50)
    const offsetRaw = Number(req.query.offset ?? 0)
    const limit = Number.isInteger(limitRaw) ? Math.min(Math.max(limitRaw, 1), 200) : 50
    const offset = Number.isInteger(offsetRaw) ? Math.max(offsetRaw, 0) : 0

    let tanggalFilter: Prisma.DateTimeFilter | undefined
    if (periodRaw !== 'semua') {
      const period: ReportPeriod =
        periodRaw === 'mingguan' || periodRaw === 'bulanan' ? periodRaw : 'harian'
      const { start, end } = getWibRange(period, dateRaw)
      tanggalFilter = { gte: start, lt: end }
    }

    const where: Prisma.TransactionWhereInput = {
      ...(isOwner ? {} : { userId: req.authUser!.id }),
      ...(tanggalFilter ? { tanggal: tanggalFilter } : {}),
      ...(metodeRaw === 'Tunai' || metodeRaw === 'QRIS' || metodeRaw === 'Kasbon'
        ? { metode: metodeRaw }
        : {}),
      ...(statusRaw === 'completed' || statusRaw === 'void' ? { status: statusRaw } : {}),
    }

    const [rows, totalCount] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: transactionInclude,
        orderBy: { tanggal: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.transaction.count({ where }),
    ])

    res.json({
      transactions: rows.map((row) => serializeTransaction(row, isOwner)),
      totalCount,
    })
  })
)

transactionsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req.params.id, 'ID transaksi')
    const isOwner = req.authUser!.role === 'owner'

    const tx = await prisma.transaction.findUnique({
      where: { id },
      include: transactionInclude,
    })

    if (!tx) {
      throw new HttpError(404, 'Transaksi tidak ditemukan.')
    }
    if (!isOwner && tx.userId !== req.authUser!.id) {
      throw new HttpError(403, 'Akses ditolak untuk transaksi ini.')
    }

    res.json({ transaction: serializeTransaction(tx, isOwner) })
  })
)

transactionsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = parseBody(checkoutSchema, req.body)
    const isOwner = req.authUser!.role === 'owner'

    if (body.clientTxId) {
      const existing = await prisma.transaction.findUnique({
        where: { clientTxId: body.clientTxId },
        include: transactionInclude,
      })
      if (existing) {
        if (!isOwner && existing.userId !== req.authUser!.id) {
          throw new HttpError(409, 'ID transaksi sudah digunakan.')
        }
        res.status(200).json({
          transaction: serializeTransaction(existing, isOwner),
          duplicate: true,
        })
        return
      }
    }

    const mergedMap = new Map<string, { productId: bigint; qty: number }>()
    for (const item of body.items) {
      const pid = BigInt(item.productId)
      const key = pid.toString()
      const current = mergedMap.get(key)
      if (current) {
        current.qty += item.qty
      } else {
        mergedMap.set(key, { productId: pid, qty: item.qty })
      }
    }

    const mergedItems = Array.from(mergedMap.values()).sort((a, b) =>
      a.productId < b.productId ? -1 : a.productId > b.productId ? 1 : 0
    )
    const productIds = mergedItems.map((i) => i.productId)

    let createdTx: TransactionWithDetails
    try {
      createdTx = await prisma.$transaction(async (tx) => {
        const lockedProducts = await tx.$queryRaw<LockedProductRow[]>`
          SELECT "id", "name", "harga_jual", "harga_modal", "stok", "is_active"
          FROM "products"
          WHERE "id" IN (${Prisma.join(productIds)})
          ORDER BY "id" ASC
          FOR UPDATE
        `

        const productById = new Map<string, LockedProductRow>()
        for (const p of lockedProducts) {
          productById.set(p.id.toString(), p)
        }

        let total = 0n
        const preparedItems: {
          productId: bigint
          productNameSnapshot: string
          qty: number
          hargaJualSnapshot: bigint
          hargaModalSnapshot: bigint
          subtotal: bigint
        }[] = []

        for (const item of mergedItems) {
          const product = productById.get(item.productId.toString())
          if (!product || !product.is_active) {
            throw new HttpError(404, 'Salah satu barang tidak ditemukan atau sudah dinonaktifkan.')
          }
          if (product.stok < item.qty) {
            throw new HttpError(
              409,
              `Stok ${product.name} tidak cukup (tersisa ${product.stok}).`
            )
          }

          const subtotal = BigInt(item.qty) * product.harga_jual
          total += subtotal
          preparedItems.push({
            productId: product.id,
            productNameSnapshot: product.name,
            qty: item.qty,
            hargaJualSnapshot: product.harga_jual,
            hargaModalSnapshot: product.harga_modal,
            subtotal,
          })
        }

        if (total <= 0n) {
          throw new HttpError(400, 'Total transaksi tidak valid.')
        }

        let uangBayar: bigint | null = null
        let kembalian: bigint | null = null
        let debtorId: bigint | null = null

        if (body.metode === 'Tunai') {
          if (body.uangBayar === undefined) {
            throw new HttpError(400, 'Uang bayar wajib diisi untuk transaksi tunai.')
          }
          const paid = BigInt(body.uangBayar)
          if (paid < total) {
            throw new HttpError(400, 'Uang bayar kurang dari total belanja.')
          }
          uangBayar = paid
          kembalian = paid - total
        } else if (body.metode === 'Kasbon') {
          if (body.debtorId !== undefined) {
            const targetId = BigInt(body.debtorId)
            const rows = await tx.$queryRaw<LockedDebtorRow[]>`
              SELECT "id", "nama", "catatan", "total_hutang", "total_cicilan", "sisa", "status", "is_active"
              FROM "debtors"
              WHERE "id" = ${targetId}
              FOR UPDATE
            `
            const debtor = rows[0]
            if (!debtor || !debtor.is_active) {
              throw new HttpError(404, 'Pelanggan kasbon tidak ditemukan atau nonaktif.')
            }
            const nextHutang = debtor.total_hutang + total
            const nextSisa = nextHutang - debtor.total_cicilan
            await tx.debtor.update({
              where: { id: debtor.id },
              data: {
                totalHutang: nextHutang,
                sisa: nextSisa,
                status: 'Belum Lunas',
              },
            })
            debtorId = debtor.id
          } else if (body.debtorName) {
            const catatanNorm =
              body.debtorCatatan && body.debtorCatatan.length > 0 ? body.debtorCatatan : null
            const candidates = await tx.$queryRaw<LockedDebtorRow[]>`
              SELECT "id", "nama", "catatan", "total_hutang", "total_cicilan", "sisa", "status", "is_active"
              FROM "debtors"
              WHERE "is_active" = TRUE AND LOWER("nama") = LOWER(${body.debtorName})
              ORDER BY "id" ASC
              FOR UPDATE
            `

            const matched =
              catatanNorm !== null
                ? candidates.filter(
                    (c) => (c.catatan ?? '').toLowerCase() === catatanNorm.toLowerCase()
                  )
                : candidates

            if (matched.length > 1) {
              throw new HttpError(
                409,
                'Terdapat lebih dari satu pelanggan dengan nama tersebut. Pilih pelanggan spesifik berdasarkan catatan.'
              )
            }

            if (matched.length === 1) {
              const debtor = matched[0]
              const nextHutang = debtor.total_hutang + total
              const nextSisa = nextHutang - debtor.total_cicilan
              await tx.debtor.update({
                where: { id: debtor.id },
                data: {
                  totalHutang: nextHutang,
                  sisa: nextSisa,
                  status: 'Belum Lunas',
                },
              })
              debtorId = debtor.id
            } else {
              const createdDebtor = await tx.debtor.create({
                data: {
                  nama: body.debtorName,
                  catatan: catatanNorm,
                  totalHutang: total,
                  totalCicilan: 0n,
                  sisa: total,
                  status: 'Belum Lunas',
                },
              })
              debtorId = createdDebtor.id
            }
          } else {
            throw new HttpError(400, 'Pilih atau isi nama pelanggan untuk transaksi kasbon.')
          }
        }

        for (const item of preparedItems) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stok: { decrement: item.qty } },
          })
        }

        return tx.transaction.create({
          data: {
            userId: req.authUser!.id,
            debtorId,
            clientTxId: body.clientTxId ?? null,
            metode: body.metode,
            total,
            uangBayar,
            kembalian,
            status: 'completed',
            items: { create: preparedItems },
          },
          include: transactionInclude,
        })
      })
    } catch (err) {
      if (
        body.clientTxId &&
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        const existing = await prisma.transaction.findUnique({
          where: { clientTxId: body.clientTxId },
          include: transactionInclude,
        })
        if (existing) {
          if (!isOwner && existing.userId !== req.authUser!.id) {
            throw new HttpError(409, 'ID transaksi sudah digunakan.')
          }
          res.status(200).json({
            transaction: serializeTransaction(existing, isOwner),
            duplicate: true,
          })
          return
        }
      }
      throw err
    }

    res.status(201).json({
      transaction: serializeTransaction(createdTx, isOwner),
      duplicate: false,
    })
  })
)

transactionsRouter.post(
  '/:id/void',
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req.params.id, 'ID transaksi')

    const voided = await prisma.$transaction(async (tx) => {
      const txRows = await tx.$queryRaw<LockedTransactionRow[]>`
        SELECT "id", "debtor_id", "metode", "total", "status"
        FROM "transactions"
        WHERE "id" = ${id}
        FOR UPDATE
      `
      const current = txRows[0]
      if (!current) {
        throw new HttpError(404, 'Transaksi tidak ditemukan.')
      }
      if (current.status === 'void') {
        throw new HttpError(409, 'Transaksi sudah dibatalkan (void) sebelumnya.')
      }

      if (current.metode === 'Kasbon' && current.debtor_id !== null) {
        const debtorRows = await tx.$queryRaw<LockedDebtorRow[]>`
          SELECT "id", "nama", "catatan", "total_hutang", "total_cicilan", "sisa", "status", "is_active"
          FROM "debtors"
          WHERE "id" = ${current.debtor_id}
          FOR UPDATE
        `
        const debtor = debtorRows[0]
        if (!debtor) {
          throw new HttpError(404, 'Data pelanggan kasbon tidak ditemukan.')
        }
        if (debtor.total_hutang - current.total < debtor.total_cicilan) {
          throw new HttpError(
            409,
            'Transaksi kasbon tidak dapat di-void karena sebagian hutang sudah dibayar cicilan.'
          )
        }
        const nextHutang = debtor.total_hutang - current.total
        const nextSisa = nextHutang - debtor.total_cicilan
        await tx.debtor.update({
          where: { id: debtor.id },
          data: {
            totalHutang: nextHutang,
            sisa: nextSisa,
            status: nextSisa === 0n ? 'Lunas' : 'Belum Lunas',
          },
        })
      }

      const items = await tx.transactionItem.findMany({
        where: { transactionId: id },
        select: { productId: true, qty: true },
        orderBy: { productId: 'asc' },
      })

      if (items.length > 0) {
        const productIds = Array.from(new Set(items.map((i) => i.productId))).sort((a, b) =>
          a < b ? -1 : a > b ? 1 : 0
        )
        await tx.$queryRaw`
          SELECT "id" FROM "products" WHERE "id" IN (${Prisma.join(productIds)}) ORDER BY "id" ASC FOR UPDATE
        `
        for (const item of items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stok: { increment: item.qty } },
          })
        }
      }

      return tx.transaction.update({
        where: { id },
        data: { status: 'void' },
        include: transactionInclude,
      })
    })

    res.json({
      ok: true,
      transaction: serializeTransaction(voided, true),
    })
  })
)