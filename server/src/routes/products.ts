import { Prisma } from '@prisma/client'
import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db'
import { HttpError } from '../lib/errors'
import { asyncHandler, parseBody, parseIdParam, toSafeNumber } from '../lib/http'
import { requireAuth, requireRole } from '../middleware/auth'

const createProductSchema = z.object({
  name: z.string().trim().min(1, 'Nama barang wajib diisi.').max(100, 'Nama barang maksimal 100 karakter.'),
  category: z.string().trim().max(50, 'Kategori maksimal 50 karakter.').optional(),
  hargaJual: z.number().int('Harga jual harus bilangan bulat.').min(1, 'Harga jual harus lebih dari 0.').max(1_000_000_000_000),
  hargaModal: z.number().int('Harga modal harus bilangan bulat.').min(0, 'Harga modal tidak boleh negatif.').max(1_000_000_000_000),
  stok: z.number().int('Stok harus bilangan bulat.').min(0, 'Stok tidak boleh negatif.').max(1_000_000).default(0),
  satuan: z.string().trim().max(20, 'Satuan maksimal 20 karakter.').optional(),
})

const updateProductSchema = z
  .object({
    name: z.string().trim().min(1, 'Nama barang tidak boleh kosong.').max(100).optional(),
    category: z.string().trim().max(50).optional(),
    hargaJual: z.number().int().min(1, 'Harga jual harus lebih dari 0.').max(1_000_000_000_000).optional(),
    hargaModal: z.number().int().min(0, 'Harga modal tidak boleh negatif.').max(1_000_000_000_000).optional(),
    stok: z.number().int().min(0, 'Stok tidak boleh negatif.').max(1_000_000).optional(),
    satuan: z.string().trim().max(20).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus diubah.',
  })

function serializeProduct(
  product: {
    id: bigint
    name: string
    category: string
    hargaJual: bigint
    hargaModal: bigint
    stok: number
    satuan: string
    isActive: boolean
    createdAt: Date
    updatedAt: Date
  },
  isOwner: boolean
) {
  return {
    id: Number(product.id),
    name: product.name,
    category: product.category,
    hargaJual: toSafeNumber(product.hargaJual),
    ...(isOwner ? { hargaModal: toSafeNumber(product.hargaModal) } : {}),
    stok: product.stok,
    satuan: product.satuan,
    isActive: product.isActive,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  }
}

export const productsRouter = Router()

productsRouter.use(requireAuth)

productsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const isOwner = req.authUser!.role === 'owner'
    const includeInactive = isOwner && req.query.includeInactive === 'true'
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : ''
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''

    const where: Prisma.ProductWhereInput = {
      ...(includeInactive ? {} : { isActive: true }),
      ...(category && category.toLowerCase() !== 'semua'
        ? { category: { equals: category, mode: 'insensitive' } }
        : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { category: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    }

    const products = await prisma.product.findMany({
      where,
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    })

    res.json({
      products: products.map((p) => serializeProduct(p, isOwner)),
    })
  })
)

productsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req.params.id, 'ID barang')
    const isOwner = req.authUser!.role === 'owner'
    const product = await prisma.product.findUnique({ where: { id } })

    if (!product || (!isOwner && !product.isActive)) {
      throw new HttpError(404, 'Barang tidak ditemukan.')
    }

    res.json({ product: serializeProduct(product, isOwner) })
  })
)

productsRouter.post(
  '/',
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const body = parseBody(createProductSchema, req.body)
    const category = body.category && body.category.length > 0 ? body.category : 'Lain-lain'
    const satuan = body.satuan && body.satuan.length > 0 ? body.satuan : 'pcs'

    const created = await prisma.product.create({
      data: {
        name: body.name,
        category,
        hargaJual: BigInt(body.hargaJual),
        hargaModal: BigInt(body.hargaModal),
        stok: body.stok,
        satuan,
      },
    })

    const warning =
      created.hargaJual < created.hargaModal
        ? 'Harga jual lebih rendah dari harga modal.'
        : null

    res.status(201).json({
      product: serializeProduct(created, true),
      warning,
    })
  })
)

productsRouter.patch(
  '/:id',
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req.params.id, 'ID barang')
    const body = parseBody(updateProductSchema, req.body)

    const existing = await prisma.product.findUnique({ where: { id } })
    if (!existing) {
      throw new HttpError(404, 'Barang tidak ditemukan.')
    }

    const updated = await prisma.product.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.category !== undefined
          ? { category: body.category.length > 0 ? body.category : 'Lain-lain' }
          : {}),
        ...(body.hargaJual !== undefined ? { hargaJual: BigInt(body.hargaJual) } : {}),
        ...(body.hargaModal !== undefined ? { hargaModal: BigInt(body.hargaModal) } : {}),
        ...(body.stok !== undefined ? { stok: body.stok } : {}),
        ...(body.satuan !== undefined
          ? { satuan: body.satuan.length > 0 ? body.satuan : 'pcs' }
          : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      },
    })

    const warning =
      updated.hargaJual < updated.hargaModal
        ? 'Harga jual lebih rendah dari harga modal.'
        : null

    res.json({
      product: serializeProduct(updated, true),
      warning,
    })
  })
)

productsRouter.delete(
  '/:id',
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const id = parseIdParam(req.params.id, 'ID barang')
    const existing = await prisma.product.findUnique({ where: { id } })
    if (!existing) {
      throw new HttpError(404, 'Barang tidak ditemukan.')
    }

    const updated = await prisma.product.update({
      where: { id },
      data: { isActive: false },
    })

    res.json({
      ok: true,
      product: serializeProduct(updated, true),
    })
  })
)