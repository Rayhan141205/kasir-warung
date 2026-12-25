import React, { useCallback, useEffect, useState } from 'react'
import { Button, Card, Input, Sidebar, TopNavbar } from '@/components'
import { useStore } from '@/context/StoreContext'
import { ApiError, apiFetch } from '@/lib/api'

type Period = 'harian' | 'mingguan' | 'bulanan'

interface ReportSummary {
  period: Period
  date?: string
  range?: { start: string; end: string }
  metrics: {
    omzet: number
    labaKotor: number
    kasMasuk: {
      total: number
      tunai?: number
      qris?: number
      cicilan?: number
    }
    piutangAktif: {
      total: number
      count?: number
    }
    totalTransaksi?: number
    byMetode?: {
      Tunai?: number
      QRIS?: number
      Kasbon?: number
    }
  }
}

const periodOptions: { value: Period; label: string }[] = [
  { value: 'harian', label: 'Harian' },
  { value: 'mingguan', label: 'Mingguan' },
  { value: 'bulanan', label: 'Bulanan' },
]

const formatRupiah = (value: number) => `Rp ${value.toLocaleString('id-ID')}`

function todayWib(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export const LaporanPage: React.FC = () => {
  const { transactions: allTransactions, voidTransaction, refreshData } = useStore()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [selectedPeriod, setSelectedPeriod] = useState<Period>('harian')
  const [selectedDate, setSelectedDate] = useState<string>(todayWib)
  const [searchTerm, setSearchTerm] = useState('')

  const [report, setReport] = useState<ReportSummary | null>(null)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [voidingId, setVoidingId] = useState<number | null>(null)

  const fetchReport = useCallback(async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const params = new URLSearchParams({
        period: selectedPeriod,
        date: selectedDate,
      })
      const data = await apiFetch<ReportSummary>(`/api/reports/summary?${params.toString()}`)
      setReport(data)
    } catch (err) {
      setReport(null)
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Gagal memuat laporan dari server.'
      )
    } finally {
      setLoading(false)
    }
  }, [selectedPeriod, selectedDate])

  useEffect(() => {
    void fetchReport()
  }, [fetchReport])

  const handleVoid = async (id: number) => {
    if (!window.confirm(`Yakin ingin membatalkan (void) transaksi #${id}? Stok akan dikembalikan.`)) {
      return
    }
    setVoidingId(id)
    setErrorMsg('')
    try {
      await voidTransaction(id)
      await fetchReport()
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Gagal membatalkan transaksi.'
      )
    } finally {
      setVoidingId(null)
    }
  }

  const trimmed = searchTerm.trim().toLowerCase()
  const filteredTransactions = allTransactions.filter(
    (t) =>
      !trimmed ||
      t.tanggal.toLowerCase().includes(trimmed) ||
      t.barang.toLowerCase().includes(trimmed) ||
      t.metode.toLowerCase().includes(trimmed)
  )

  const omzet = report?.metrics.omzet ?? 0
  const labaKotor = report?.metrics.labaKotor ?? 0
  const kasMasukTotal = report?.metrics.kasMasuk.total ?? 0
  const piutangTotal = report?.metrics.piutangAktif.total ?? 0

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <TopNavbar
        title="Laporan"
        onMenuClick={() => setIsMenuOpen((prev) => !prev)}
        isMenuOpen={isMenuOpen}
      />

      <div className="flex min-h-0 flex-1">
        <Sidebar isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Laporan Penjualan</h1>
              <p className="text-sm text-muted-foreground">Warung Sembako · Zona Waktu WIB</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-border bg-card p-1">
                {periodOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSelectedPeriod(opt.value)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      selectedPeriod === opt.value
                        ? 'bg-primary text-primary-foreground'
                        : 'text-foreground hover:bg-muted'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-40"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  void refreshData()
                  void fetchReport()
                }}
              >
                Muat Ulang
              </Button>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
            >
              {errorMsg}
            </div>
          )}

          {/* Kartu Ringkasan WIB */}
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <div className="text-xs font-medium text-muted-foreground">Omzet</div>
              <div className="mt-1 text-2xl font-bold text-foreground">
                {loading ? '...' : formatRupiah(omzet)}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs font-medium text-muted-foreground">Laba Kotor Riil</div>
              <div className="mt-1 text-2xl font-bold text-primary">
                {loading ? '...' : formatRupiah(labaKotor)}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs font-medium text-muted-foreground">Kas Masuk</div>
              <div className="mt-1 text-2xl font-bold text-foreground">
                {loading ? '...' : formatRupiah(kasMasukTotal)}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs font-medium text-muted-foreground">Piutang Aktif</div>
              <div className="mt-1 text-2xl font-bold text-destructive">
                {loading ? '...' : formatRupiah(piutangTotal)}
              </div>
            </Card>
          </div>

          {/* Pencarian Riwayat Transaksi */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">Riwayat Transaksi</h2>
            <div className="w-full sm:w-64">
              <Input
                placeholder="Cari tanggal, barang, metode..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          <Card className="overflow-hidden">
            {filteredTransactions.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                Belum ada transaksi yang sesuai pencarian.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Tanggal</th>
                      <th className="px-4 py-3">Barang</th>
                      <th className="px-4 py-3">Qty</th>
                      <th className="px-4 py-3">Metode</th>
                      <th className="px-4 py-3">Total</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredTransactions.map((t) => (
                      <tr key={t.id} className={t.status === 'void' ? 'opacity-60' : ''}>
                        <td className="px-4 py-3 whitespace-nowrap">{t.tanggal}</td>
                        <td className="px-4 py-3">{t.barang}</td>
                        <td className="px-4 py-3">{t.qty}</td>
                        <td className="px-4 py-3">{t.metode}</td>
                        <td className="px-4 py-3 font-semibold">{formatRupiah(t.total)}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              t.status === 'void'
                                ? 'bg-destructive/15 text-destructive'
                                : 'bg-primary/15 text-primary'
                            }`}
                          >
                            {t.status === 'void' ? 'Void' : 'Selesai'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {t.status !== 'void' && (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={voidingId === t.id}
                              onClick={() => void handleVoid(t.id)}
                            >
                              {voidingId === t.id ? 'Proses...' : 'Void'}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </main>
      </div>
    </div>
  )
}

export default LaporanPage