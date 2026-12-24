import { Router } from 'express'
import { prisma } from '../db'
import { asyncHandler, toSafeNumber } from '../lib/http'
import { getWibRange, type ReportPeriod } from '../lib/wib'
import { requireAuth, requireRole } from '../middleware/auth'

interface SalesAggRow {
  tx_count: bigint
  omzet: bigint
  tunai_count: bigint
  tunai_total: bigint
  qris_count: bigint
  qris_total: bigint
  kasbon_count: bigint
  kasbon_total: bigint
}

interface CogsAggRow {
  total_modal: bigint
  total_qty: bigint
}

interface PaymentAggRow {
  payment_count: bigint
  total_cicilan: bigint
  cicilan_tunai: bigint
  cicilan_qris: bigint
}

interface TopProductRow {
  product_id: bigint
  product_name_snapshot: string
  qty_terjual: bigint
  omzet: bigint
  laba: bigint
}

interface PiutangAggRow {
  total_piutang: bigint
  jumlah_penghutang: bigint
}

export const reportsRouter = Router()

reportsRouter.use(requireAuth, requireRole('owner'))

reportsRouter.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const periodRaw = typeof req.query.period === 'string' ? req.query.period.trim() : 'harian'
    const period: ReportPeriod =
      periodRaw === 'mingguan' || periodRaw === 'bulanan' ? periodRaw : 'harian'
    const dateRaw = typeof req.query.date === 'string' ? req.query.date.trim() : undefined

    const { anchorDate, start, end } = getWibRange(period, dateRaw)

    const [
      salesRows,
      cogsRows,
      paymentRows,
      topProductRows,
      voidCount,
      piutangRows,
      stokMenipisCount,
      stokMenipis,
    ] = await Promise.all([
      prisma.$queryRaw<SalesAggRow[]>`
        SELECT
          COUNT(*)::BIGINT AS "tx_count",
          COALESCE(SUM("total"), 0)::BIGINT AS "omzet",
          COUNT(*) FILTER (WHERE "metode" = 'Tunai')::BIGINT AS "tunai_count",
          COALESCE(SUM("total") FILTER (WHERE "metode" = 'Tunai'), 0)::BIGINT AS "tunai_total",
          COUNT(*) FILTER (WHERE "metode" = 'QRIS')::BIGINT AS "qris_count",
          COALESCE(SUM("total") FILTER (WHERE "metode" = 'QRIS'), 0)::BIGINT AS "qris_total",
          COUNT(*) FILTER (WHERE "metode" = 'Kasbon')::BIGINT AS "kasbon_count",
          COALESCE(SUM("total") FILTER (WHERE "metode" = 'Kasbon'), 0)::BIGINT AS "kasbon_total"
        FROM "transactions"
        WHERE "status" = 'completed' AND "tanggal" >= ${start} AND "tanggal" < ${end}
      `,
      prisma.$queryRaw<CogsAggRow[]>`
        SELECT
          COALESCE(SUM(ti."qty"::BIGINT * ti."harga_modal_snapshot"), 0)::BIGINT AS "total_modal",
          COALESCE(SUM(ti."qty"), 0)::BIGINT AS "total_qty"
        FROM "transaction_items" ti
        INNER JOIN "transactions" t ON t."id" = ti."transaction_id"
        WHERE t."status" = 'completed' AND t."tanggal" >= ${start} AND t."tanggal" < ${end}
      `,
      prisma.$queryRaw<PaymentAggRow[]>`
        SELECT
          COUNT(*)::BIGINT AS "payment_count",
          COALESCE(SUM("jumlah_cicilan"), 0)::BIGINT AS "total_cicilan",
          COALESCE(SUM("jumlah_cicilan") FILTER (WHERE "metode_pembayaran" = 'Tunai'), 0)::BIGINT AS "cicilan_tunai",
          COALESCE(SUM("jumlah_cicilan") FILTER (WHERE "metode_pembayaran" = 'QRIS'), 0)::BIGINT AS "cicilan_qris"
        FROM "debt_payments"
        WHERE "tanggal_cicilan" >= ${start} AND "tanggal_cicilan" < ${end}
      `,
      prisma.$queryRaw<TopProductRow[]>`
        SELECT
          ti."product_id",
          ti."product_name_snapshot",
          SUM(ti."qty")::BIGINT AS "qty_terjual",
          SUM(ti."subtotal")::BIGINT AS "omzet",
          SUM(ti."subtotal" - (ti."qty"::BIGINT * ti."harga_modal_snapshot"))::BIGINT AS "laba"
        FROM "transaction_items" ti
        INNER JOIN "transactions" t ON t."id" = ti."transaction_id"
        WHERE t."status" = 'completed' AND t."tanggal" >= ${start} AND t."tanggal" < ${end}
        GROUP BY ti."product_id", ti."product_name_snapshot"
        ORDER BY "qty_terjual" DESC, "omzet" DESC
        LIMIT 5
      `,
      prisma.transaction.count({
        where: { status: 'void', tanggal: { gte: start, lt: end } },
      }),
      prisma.$queryRaw<PiutangAggRow[]>`
        SELECT
          COALESCE(SUM("sisa"), 0)::BIGINT AS "total_piutang",
          COUNT(*)::BIGINT AS "jumlah_penghutang"
        FROM "debtors"
        WHERE "is_active" = TRUE AND "sisa" > 0
      `,
      prisma.product.count({
        where: { isActive: true, stok: { lte: 5 } },
      }),
      prisma.product.findMany({
        where: { isActive: true, stok: { lte: 5 } },
        orderBy: [{ stok: 'asc' }, { name: 'asc' }],
        take: 10,
        select: { id: true, name: true, category: true, stok: true, satuan: true },
      }),
    ])

    const sales = salesRows[0]
    const cogs = cogsRows[0]
    const payment = paymentRows[0]
    const piutang = piutangRows[0]

    const omzet = sales.omzet
    const totalModal = cogs.total_modal
    const labaKotor = omzet - totalModal
    const kasMasukTunai = sales.tunai_total + payment.cicilan_tunai
    const kasMasukQris = sales.qris_total + payment.cicilan_qris
    const totalKasMasuk = kasMasukTunai + kasMasukQris

    res.json({
      timezone: 'Asia/Jakarta',
      period,
      date: anchorDate,
      range: {
        start: start.toISOString(),
        end: end.toISOString(),
      },
      metrics: {
        jumlahTransaksi: toSafeNumber(sales.tx_count),
        totalQtyTerjual: toSafeNumber(cogs.total_qty),
        voidCount,
        omzet: toSafeNumber(omzet),
        totalModal: toSafeNumber(totalModal),
        labaKotor: toSafeNumber(labaKotor),
        tunai: {
          jumlah: toSafeNumber(sales.tunai_count),
          total: toSafeNumber(sales.tunai_total),
        },
        qris: {
          jumlah: toSafeNumber(sales.qris_count),
          total: toSafeNumber(sales.qris_total),
        },
        kasbonBaru: {
          jumlah: toSafeNumber(sales.kasbon_count),
          total: toSafeNumber(sales.kasbon_total),
        },
        cicilanKasbon: {
          jumlah: toSafeNumber(payment.payment_count),
          total: toSafeNumber(payment.total_cicilan),
          tunai: toSafeNumber(payment.cicilan_tunai),
          qris: toSafeNumber(payment.cicilan_qris),
        },
        kasMasuk: {
          tunai: toSafeNumber(kasMasukTunai),
          qris: toSafeNumber(kasMasukQris),
          total: toSafeNumber(totalKasMasuk),
        },
        piutangAktif: {
          jumlahPelanggan: toSafeNumber(piutang.jumlah_penghutang),
          total: toSafeNumber(piutang.total_piutang),
        },
        stokMenipisCount,
      },
      topProducts: topProductRows.map((row) => ({
        productId: Number(row.product_id),
        name: row.product_name_snapshot,
        qtyTerjual: toSafeNumber(row.qty_terjual),
        omzet: toSafeNumber(row.omzet),
        laba: toSafeNumber(row.laba),
      })),
      stokMenipis: stokMenipis.map((p) => ({
        id: Number(p.id),
        name: p.name,
        category: p.category,
        stok: p.stok,
        satuan: p.satuan,
      })),
    })
  })
)