import React, { useState } from 'react'
import { Card, Button, Input, Sidebar, TopNavbar } from '@/components'
import { useAuth } from '@/context/AuthContext'
import { useStore } from '@/context/StoreContext'
import { ApiError, apiFetch } from '@/lib/api'

const formatRupiah = (value: number) => `Rp ${value.toLocaleString('id-ID')}`

export const KasbonPage: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { user } = useAuth()
  const { debtors, loading, error, refreshData, createDebtor, payDebtor } = useStore()
  const isOwner = user?.role === 'owner'

  const [form, setForm] = useState({
    nama: '',
    catatan: '',
    cicilan: '',
    metodePembayaran: 'Tunai' as 'Tunai' | 'QRIS',
  })
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const belumLunas = debtors.filter((d) => !d.lunas)
  const totalBelumLunas = belumLunas.reduce((sum, d) => sum + d.sisa, 0)
  const totalCicilan = debtors.reduce((sum, d) => sum + d.cicilan, 0)

  const handleCicilanChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
    setForm((prev) => ({ ...prev, cicilan: digitsOnly }))
    if (errorMsg) setErrorMsg('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')

    const nama = form.nama.trim()
    const cicilanValue = Number(form.cicilan)

    if (!nama) {
      setErrorMsg('Nama pelanggan wajib diisi.')
      return
    }

    const existing = debtors.find((d) => d.nama.toLowerCase() === nama.toLowerCase())

    setSubmitting(true)
    try {
      if (existing) {
        if (!Number.isFinite(cicilanValue) || cicilanValue <= 0) {
          setErrorMsg('Jumlah cicilan harus lebih dari 0.')
          return
        }
        await payDebtor(existing.id, {
          jumlahCicilan: cicilanValue,
          metodePembayaran: form.metodePembayaran,
          catatan: form.catatan.trim() || undefined,
        })
        setSuccessMsg(`Cicilan ${formatRupiah(cicilanValue)} untuk ${existing.nama} berhasil dicatat.`)
      } else {
        await createDebtor({
          nama,
          catatan: form.catatan.trim() || undefined,
        })
        setSuccessMsg(
          `Pelanggan "${nama}" ditambahkan. Hutang baru dicatat lewat menu Kasir (metode Kasbon).`
        )
      }

      setForm({ nama: '', catatan: '', cicilan: '', metodePembayaran: 'Tunai' })
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Gagal menyimpan data kasbon.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id: number, nama: string) => {
    if (!window.confirm(`Yakin menonaktifkan data pelanggan "${nama}"?`)) return
    setErrorMsg('')
    setSuccessMsg('')
    try {
      await apiFetch<{ ok: boolean }>(`/api/debtors/${id}`, { method: 'DELETE' })
      await refreshData()
      setSuccessMsg(`Pelanggan "${nama}" dinonaktifkan.`)
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Gagal menonaktifkan pelanggan.'
      )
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
        <Sidebar isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Kelola Hutang Pelanggan</h1>
              <p className="text-sm text-muted-foreground">Warung Sembako</p>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => void refreshData()}>
              Muat Ulang
            </Button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
            >
              {error}
            </div>
          )}

          {/* Kartu Ringkasan */}
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="text-sm text-muted-foreground">Sisa Kasbon Belum Lunas</div>
              <div className="mt-1 text-2xl font-bold text-primary">
                {formatRupiah(totalBelumLunas)}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {belumLunas.length} pelanggan aktif
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="text-sm text-muted-foreground">Total Cicilan Tercatat</div>
              <div className="mt-1 text-2xl font-bold text-foreground">
                {formatRupiah(totalCicilan)}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                Dari {debtors.length} pelanggan
              </div>
            </div>
          </div>

          {/* Form Catat Cicilan / Tambah Pelanggan */}
          <Card className="mb-6 p-4 md:p-5">
            <h2 className="mb-1 text-base font-bold">Catat Cicilan / Tambah Pelanggan</h2>
            <p className="mb-4 text-xs text-muted-foreground">
              Isi nama pelanggan lama untuk mencatat pembayaran cicilan, atau nama baru untuk
              mendaftarkan pelanggan kasbon. Hutang baru dicatat lewat halaman Kasir.
            </p>

            <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <div>
                <label htmlFor="kasbon-nama" className="mb-1 block text-xs font-semibold">
                  Nama Pelanggan
                </label>
                <Input
                  id="kasbon-nama"
                  list="kasbon-debtors-list"
                  placeholder="Contoh: Pak Budi"
                  value={form.nama}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, nama: e.target.value }))
                    if (errorMsg) setErrorMsg('')
                  }}
                  required
                />
                <datalist id="kasbon-debtors-list">
                  {debtors.map((d) => (
                    <option key={d.id} value={d.nama} />
                  ))}
                </datalist>
              </div>

              <div>
                <label htmlFor="kasbon-cicilan" className="mb-1 block text-xs font-semibold">
                  Jumlah Cicilan (untuk pelanggan lama)
                </label>
                <Input
                  id="kasbon-cicilan"
                  inputMode="numeric"
                  placeholder="Contoh: 20000"
                  value={form.cicilan}
                  onChange={(e) => handleCicilanChange(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="kasbon-metode" className="mb-1 block text-xs font-semibold">
                  Metode Bayar
                </label>
                <select
                  id="kasbon-metode"
                  value={form.metodePembayaran}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      metodePembayaran: e.target.value as 'Tunai' | 'QRIS',
                    }))
                  }
                  className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                >
                  <option value="Tunai">Tunai</option>
                  <option value="QRIS">QRIS</option>
                </select>
              </div>

              <div>
                <label htmlFor="kasbon-catatan" className="mb-1 block text-xs font-semibold">
                  Catatan (opsional)
                </label>
                <Input
                  id="kasbon-catatan"
                  placeholder="RT 02 / titipan"
                  value={form.catatan}
                  onChange={(e) => setForm((prev) => ({ ...prev, catatan: e.target.value }))}
                />
              </div>

              <div className="md:col-span-4 flex flex-wrap items-center gap-3">
                <Button type="submit" variant="primary" disabled={submitting}>
                  {submitting ? 'Menyimpan...' : 'Simpan'}
                </Button>
                {errorMsg && (
                  <p role="alert" className="text-xs font-semibold text-destructive">
                    {errorMsg}
                  </p>
                )}
                {successMsg && (
                  <p className="text-xs font-semibold text-primary">{successMsg}</p>
                )}
              </div>
            </form>
          </Card>

          {/* Daftar Pelanggan Kasbon */}
          <Card className="overflow-hidden">
            <div className="border-b border-border px-4 py-3 font-bold">Daftar Kasbon</div>
            {loading ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                Memuat data kasbon...
              </div>
            ) : debtors.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                Belum ada pelanggan kasbon.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Pelanggan</th>
                      <th className="px-4 py-3">Total Hutang</th>
                      <th className="px-4 py-3">Sudah Cicil</th>
                      <th className="px-4 py-3">Sisa</th>
                      <th className="px-4 py-3">Status</th>
                      {isOwner && <th className="px-4 py-3 text-right">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {debtors.map((d) => (
                      <tr key={d.id}>
                        <td className="px-4 py-3">
                          <div className="font-semibold">{d.nama}</div>
                          {d.catatan && (
                            <div className="text-xs text-muted-foreground">{d.catatan}</div>
                          )}
                        </td>
                        <td className="px-4 py-3">{formatRupiah(d.totalHutang)}</td>
                        <td className="px-4 py-3">{formatRupiah(d.cicilan)}</td>
                        <td className="px-4 py-3 font-semibold text-primary">
                          {formatRupiah(d.sisa)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              d.lunas
                                ? 'bg-primary/15 text-primary'
                                : 'bg-destructive/15 text-destructive'
                            }`}
                          >
                            {d.lunas ? 'Lunas' : 'Belum Lunas'}
                          </span>
                        </td>
                        {isOwner && (
                          <td className="px-4 py-3 text-right">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={d.sisa > 0}
                              onClick={() => void handleDelete(d.id, d.nama)}
                            >
                              Hapus
                            </Button>
                          </td>
                        )}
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

export default KasbonPage