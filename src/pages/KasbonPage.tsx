import React, { useState } from 'react'
import { Card, Button, Input, Sidebar, TopNavbar } from '@/components'
import { useStore } from '@/context/StoreContext'

type Debtor = {
  id: number
  nama: string
  totalHutang: number
  cicilan: number
  lunas: boolean
}

// Dummy debtor data
const initialDebtors: Debtor[] = [
  { id: 1, nama: 'Budi Santoso', totalHutang: 150000, lunas: false, cicilan: 0 },
  { id: 2, nama: 'Siti Aminah', totalHutang: 85000, lunas: true, cicilan: 85000 },
  { id: 3, nama: 'Andi Wijaya', totalHutang: 200000, lunas: false, cicilan: 0 },
  { id: 4, nama: 'Rina Fitri', totalHutang: 60000, lunas: true, cicilan: 60000 },
]

const formatRupiah = (value: number) => `Rp ${value.toLocaleString('id-ID')}`

export const KasbonPage: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { debtors, setDebtors } = useStore()
  const [form, setForm] = useState({
    nama: '',
    hutang: '',
    cicilan: '',
  })
  const [errorMsg, setErrorMsg] = useState('')

  const belumLunas = debtors.filter((d) => !d.lunas)
  const totalBelumLunas = belumLunas.reduce(
    (sum, d) => sum + Math.max(0, d.totalHutang - d.cicilan),
    0
  )
  const totalCicilan = debtors.reduce((sum, d) => sum + d.cicilan, 0)

  const handleNumberChange = (field: 'hutang' | 'cicilan', raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
    setForm((prev) => ({ ...prev, [field]: digitsOnly }))
    if (errorMsg) setErrorMsg('')
  }

  const addCicilan = (e: React.FormEvent) => {
    e.preventDefault()

    const nama = form.nama.trim()
    const hutangValue = Number(form.hutang)
    const cicilanValue = Number(form.cicilan)

    if (!nama) {
      setErrorMsg('Nama pelanggan wajib diisi.')
      return
    }

    const existingIndex = debtors.findIndex(
      (d) => d.nama.toLowerCase() === nama.toLowerCase()
    )
    const existing = existingIndex >= 0 ? debtors[existingIndex] : undefined

    if (existing) {
      if (!Number.isFinite(cicilanValue) || cicilanValue <= 0) {
        setErrorMsg('Jumlah cicilan harus lebih dari 0.')
        return
      }
      const newCicilan = existing.cicilan + cicilanValue
      const newLunas = existing.totalHutang - newCicilan <= 0
      setDebtors((prev) =>
        prev.map((d, i) =>
          i === existingIndex
            ? { ...d, cicilan: newCicilan, lunas: newLunas }
            : d
        )
      )
    } else {
      if (!Number.isFinite(hutangValue) || hutangValue <= 0) {
        setErrorMsg('Total hutang harus lebih dari 0 untuk pelanggan baru.')
        return
      }
      if (!Number.isFinite(cicilanValue) || cicilanValue <= 0) {
        setErrorMsg('Jumlah cicilan harus lebih dari 0.')
        return
      }
      const newDebtor: Debtor = {
        id: Date.now(),
        nama,
        totalHutang: hutangValue,
        cicilan: cicilanValue,
        lunas: hutangValue - cicilanValue <= 0,
      }
      setDebtors((prev) => [...prev, newDebtor])
    }

    setErrorMsg('')
    setForm({ nama: '', hutang: '', cicilan: '' })
  }

  const handleDelete = (id: number) => {
    if (window.confirm('Yakin menghapus data hutang ini?')) {
      setDebtors((prev) => prev.filter((d) => d.id !== id))
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <TopNavbar
        title="Kasbon"
        onMenuClick={() => setIsMenuOpen((prev) => !prev)}
        isMenuOpen={isMenuOpen}
      />

      <div className="flex flex-1 min-h-0">
        <Sidebar
          isOpen={isMenuOpen}
          onClose={() => setIsMenuOpen(false)}
        />

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <div className="mb-4">
            <h1 className="text-2xl font-bold tracking-tight">
              Kelola Hutang Pelanggan
            </h1>
            <p className="text-sm text-muted-foreground">Warung Sembako</p>
          </div>

          {/* Kartu Ringkasan */}
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="text-sm text-muted-foreground">
                Sisa Kasbon Belum Lunas
              </div>
              <div className="mt-1 text-2xl font-bold text-primary">
                {formatRupiah(totalBelumLunas)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="text-sm text-muted-foreground">
                Total Cicilan Terbayar
              </div>
              <div className="mt-1 text-2xl font-bold">
                {formatRupiah(totalCicilan)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Daftar Hutang */}
            <div className="lg:col-span-2">
              <Card title="Daftar Hutang">
                {debtors.length === 0 ? (
                  <p className="py-4 text-sm text-muted-foreground">
                    Belum ada data hutang.
                  </p>
                ) : (
                  <>
                    {/* Desktop: Tabel */}
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border text-muted-foreground">
                            <th className="p-2 text-left font-medium">Nama</th>
                            <th className="p-2 text-right font-medium">Total Hutang</th>
                            <th className="p-2 text-right font-medium">Cicilan</th>
                            <th className="p-2 text-right font-medium">Sisa</th>
                            <th className="p-2 text-left font-medium">Status</th>
                            <th className="p-2 text-center font-medium">Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {debtors.map((debtor) => {
                            const sisa = Math.max(0, debtor.totalHutang - debtor.cicilan)
                            return (
                              <tr key={debtor.id} className="border-b border-border last:border-b-0">
                                <td className="p-2 font-medium">{debtor.nama}</td>
                                <td className="p-2 text-right tabular-nums">
                                  {formatRupiah(debtor.totalHutang)}
                                </td>
                                <td className="p-2 text-right tabular-nums">
                                  {formatRupiah(debtor.cicilan)}
                                </td>
                                <td className="p-2 text-right tabular-nums font-medium">
                                  {formatRupiah(sisa)}
                                </td>
                                <td className="p-2">
                                  {debtor.lunas ? (
                                    <span className="font-medium text-primary">Lunas</span>
                                  ) : (
                                    <span className="font-medium text-destructive">Belum Lunas</span>
                                  )}
                                </td>
                                <td className="p-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(debtor.id)}
                                    aria-label={`Hapus data hutang ${debtor.nama}`}
                                    className="inline-flex min-h-[44px] items-center justify-center rounded-md px-3 text-sm font-medium text-destructive hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  >
                                    Hapus
                                  </button>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile: Kartu */}
                    <div className="space-y-3 md:hidden">
                      {debtors.map((debtor) => {
                        const sisa = Math.max(0, debtor.totalHutang - debtor.cicilan)
                        return (
                          <div
                            key={debtor.id}
                            className="rounded-lg border border-border bg-background p-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="font-semibold">{debtor.nama}</div>
                                <div className="mt-0.5 text-xs">
                                  {debtor.lunas ? (
                                    <span className="font-medium text-primary">Lunas</span>
                                  ) : (
                                    <span className="font-medium text-destructive">Belum Lunas</span>
                                  )}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDelete(debtor.id)}
                                aria-label={`Hapus data hutang ${debtor.nama}`}
                                className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-border px-3 text-sm font-medium text-destructive hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                Hapus
                              </button>
                            </div>

                            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-2 text-xs">
                              <div>
                                <div className="text-muted-foreground">Hutang</div>
                                <div className="font-medium tabular-nums">
                                  {formatRupiah(debtor.totalHutang)}
                                </div>
                              </div>
                              <div>
                                <div className="text-muted-foreground">Cicilan</div>
                                <div className="font-medium tabular-nums">
                                  {formatRupiah(debtor.cicilan)}
                                </div>
                              </div>
                              <div>
                                <div className="text-muted-foreground">Sisa</div>
                                <div className="font-semibold tabular-nums">
                                  {formatRupiah(sisa)}
                                </div>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </>
                )}
              </Card>
            </div>

            {/* Form Catat Cicilan */}
            <div>
              <Card title="Catat Cicilan">
                <form onSubmit={addCicilan} className="space-y-3" noValidate>
                  <div>
                    <label
                      htmlFor="kasbon-nama"
                      className="mb-1 block text-sm font-medium"
                    >
                      Nama pelanggan
                    </label>
                    <Input
                      id="kasbon-nama"
                      placeholder="Contoh: Budi Santoso"
                      value={form.nama}
                      onChange={(e) => {
                        setForm((prev) => ({ ...prev, nama: e.target.value }))
                        if (errorMsg) setErrorMsg('')
                      }}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="kasbon-hutang"
                      className="mb-1 block text-sm font-medium"
                    >
                      Total hutang (Rp)
                    </label>
                    <Input
                      id="kasbon-hutang"
                      type="text"
                      inputMode="numeric"
                      placeholder="Wajib untuk pelanggan baru"
                      value={form.hutang}
                      onChange={(e) => handleNumberChange('hutang', e.target.value)}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="kasbon-cicilan"
                      className="mb-1 block text-sm font-medium"
                    >
                      Jumlah cicilan (Rp)
                    </label>
                    <Input
                      id="kasbon-cicilan"
                      type="text"
                      inputMode="numeric"
                      placeholder="Contoh: 50000"
                      value={form.cicilan}
                      onChange={(e) => handleNumberChange('cicilan', e.target.value)}
                    />
                  </div>

                  {errorMsg && (
                    <p role="alert" className="text-sm font-medium text-destructive">
                      {errorMsg}
                    </p>
                  )}

                  <div className="pt-1">
                    <Button type="submit" variant="primary" width="100%">
                      Catat Cicilan
                    </Button>
                  </div>
                </form>

                {belumLunas.length === 0 && (
                  <p className="mt-3 text-sm font-medium text-primary">
                    Semua hutang sudah lunas.
                  </p>
                )}
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

export default KasbonPage


