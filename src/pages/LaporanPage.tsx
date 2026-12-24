import React, { useState } from 'react'
import { Card, Input, Sidebar, TopNavbar } from '@/components'
import { useStore } from '@/context/StoreContext'

type Transaction = {
  id: number
  tanggal: string
  barang: string
  qty: number
  total: number
  metode: 'Tunai' | 'Kasbon'
}

// Dummy transaction data for reporting
const initialTransactions: Transaction[] = [
  { id: 1, tanggal: '2024-01-15', barang: 'Beras Premium', qty: 2, total: 24000, metode: 'Tunai' },
  { id: 2, tanggal: '2024-01-15', barang: 'Minyak Goreng 1L', qty: 1, total: 14500, metode: 'Kasbon' },
  { id: 3, tanggal: '2024-01-14', barang: 'Gula Pasir 1kg', qty: 3, total: 39000, metode: 'Tunai' },
  { id: 4, tanggal: '2024-01-14', barang: 'Telur Ayam KG', qty: 1, total: 32000, metode: 'Kasbon' },
  { id: 5, tanggal: '2024-01-13', barang: 'Mie Goreng Instan', qty: 5, total: 12500, metode: 'Tunai' },
  { id: 6, tanggal: '2024-01-13', barang: 'Coca-Cola 600ml', qty: 2, total: 14000, metode: 'Kasbon' },
]

const periodOptions: { value: 'harian' | 'mingguan' | 'bulanan'; label: string }[] = [
  { value: 'harian', label: 'Harian' },
  { value: 'mingguan', label: 'Mingguan' },
  { value: 'bulanan', label: 'Bulanan' },
]

const formatRupiah = (value: number) => `Rp ${value.toLocaleString('id-ID')}`

export const LaporanPage: React.FC = () => {
  const { transactions: allTransactions } = useStore()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [selectedPeriod, setSelectedPeriod] = useState<'harian' | 'mingguan' | 'bulanan'>('harian')
  const [searchTerm, setSearchTerm] = useState('')

  const transactions = allTransactions.filter(
    (t) =>
      t.tanggal.includes(searchTerm.trim()) ||
      t.barang.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
      t.metode.toLowerCase().includes(searchTerm.trim().toLowerCase())
  )

  const totalOmzet = transactions.reduce((sum, t) => sum + t.total, 0)
  const totalTransaksi = transactions.length
  const totalKasbon = transactions
    .filter((t) => t.metode === 'Kasbon')
    .reduce((sum, t) => sum + t.total, 0)
  const totalTunai = transactions
    .filter((t) => t.metode === 'Tunai')
    .reduce((sum, t) => sum + t.total, 0)

  const estimasiUntung = Math.round(totalOmzet * 0.2)

  const metodeCounts = {
    tunai: transactions.filter((t) => t.metode === 'Tunai').length,
    kasbon: transactions.filter((t) => t.metode === 'Kasbon').length,
  }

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
          <div className="mb-4">
            <h1 className="text-2xl font-bold tracking-tight">Laporan Penjualan</h1>
            <p className="text-sm text-muted-foreground">Warung Sembako</p>
          </div>

          {/* Filter Periode & Pencarian */}
          <div className="mb-6 space-y-3 rounded-lg border border-border bg-card p-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih periode laporan">
              {periodOptions.map(({ value, label }) => {
                const active = selectedPeriod === value
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setSelectedPeriod(value)}
                    aria-pressed={active}
                    className={[
                      'inline-flex min-h-[44px] items-center justify-center rounded-md border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-foreground hover:bg-muted',
                    ].join(' ')}
                  >
                    {label}
                  </button>
                )
              })}
            </div>

            <Input
              type="text"
              placeholder="Cari tanggal, barang, atau metode..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Cari transaksi"
            />
          </div>

          {/* Kartu Ringkasan */}
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="text-sm text-muted-foreground">Total Omzet</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-primary">
                {formatRupiah(totalOmzet)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="text-sm text-muted-foreground">Jumlah Transaksi</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{totalTransaksi}</div>
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="text-sm text-muted-foreground">Estimasi Untung (20%)</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">
                {formatRupiah(estimasiUntung)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="text-sm text-muted-foreground">Total Kasbon</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">
                {formatRupiah(totalKasbon)}
              </div>
            </div>
          </div>

          {/* Riwayat Transaksi */}
          <Card title="Riwayat Transaksi">
            {transactions.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                Tidak ada transaksi ditemukan.
              </p>
            ) : (
              <>
                {/* Desktop: Tabel */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-muted-foreground">
                        <th className="p-2 text-left font-medium">Tanggal</th>
                        <th className="p-2 text-left font-medium">Barang</th>
                        <th className="p-2 text-right font-medium">Qty</th>
                        <th className="p-2 text-right font-medium">Total</th>
                        <th className="p-2 text-left font-medium">Metode</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.map((transaction) => (
                        <tr
                          key={transaction.id}
                          className="border-b border-border last:border-b-0"
                        >
                          <td className="p-2 tabular-nums text-muted-foreground">
                            {transaction.tanggal}
                          </td>
                          <td className="p-2 font-medium">{transaction.barang}</td>
                          <td className="p-2 text-right tabular-nums">{transaction.qty}</td>
                          <td className="p-2 text-right font-medium tabular-nums">
                            {formatRupiah(transaction.total)}
                          </td>
                          <td className="p-2">
                            {transaction.metode === 'Tunai' ? (
                              <span className="font-medium text-primary">Tunai</span>
                            ) : (
                              <span className="font-medium text-muted-foreground">Kasbon</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile: Kartu */}
                <div className="space-y-3 md:hidden">
                  {transactions.map((transaction) => (
                    <div
                      key={transaction.id}
                      className="rounded-lg border border-border bg-background p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold">{transaction.barang}</div>
                          <div className="text-xs tabular-nums text-muted-foreground">
                            {transaction.tanggal}
                          </div>
                        </div>
                        <span
                          className={
                            transaction.metode === 'Tunai'
                              ? 'text-xs font-medium text-primary'
                              : 'text-xs font-medium text-muted-foreground'
                          }
                        >
                          {transaction.metode}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center justify-between border-t border-border pt-2 text-sm">
                        <span className="text-xs text-muted-foreground">
                          Qty: {transaction.qty}
                        </span>
                        <span className="font-semibold tabular-nums">
                          {formatRupiah(transaction.total)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>

          {/* Breakdown Metode Pembayaran */}
          {totalTransaksi > 0 && (
            <div className="mt-6">
              <Card title="Breakdown Metode Pembayaran">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex items-center justify-between rounded-md border border-border bg-background p-3">
                    <div>
                      <div className="text-sm font-medium text-primary">Tunai</div>
                      <div className="text-xs text-muted-foreground">
                        {metodeCounts.tunai} transaksi
                      </div>
                    </div>
                    <div className="text-base font-bold tabular-nums">
                      {formatRupiah(totalTunai)}
                    </div>
                  </div>
                  <div className="flex items-center justify-between rounded-md border border-border bg-background p-3">
                    <div>
                      <div className="text-sm font-medium">Kasbon</div>
                      <div className="text-xs text-muted-foreground">
                        {metodeCounts.kasbon} transaksi
                      </div>
                    </div>
                    <div className="text-base font-bold tabular-nums">
                      {formatRupiah(totalKasbon)}
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

export default LaporanPage

