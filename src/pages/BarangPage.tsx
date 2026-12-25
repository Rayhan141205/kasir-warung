import React, { useState } from 'react'
import { Card, Button, Input, Sidebar, TopNavbar } from '@/components'
import { useStore } from '@/context/StoreContext'
import { ApiError } from '@/lib/api'

const productCategories = ['Beras', 'Minyak', 'Gula', 'Telur', 'Mie & Bumbu', 'Minuman', 'Lain-lain']
const filterCategories = ['Semua', ...productCategories]

const emptyForm = {
  name: '',
  category: 'Beras',
  hargaModal: '',
  hargaJual: '',
  stok: '',
  satuan: 'pcs',
}

const formatRupiah = (value: number) => `Rp ${value.toLocaleString('id-ID')}`

export const BarangPage: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { products, loading, error, refreshData, createProduct, updateProduct, deleteProduct } =
    useStore()
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [warningMsg, setWarningMsg] = useState('')

  const searchedProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.category.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const displayedProducts =
    selectedCategory === 'Semua'
      ? searchedProducts
      : searchedProducts.filter((p) => p.category === selectedCategory)

  const handleNumberChange = (
    field: 'hargaModal' | 'hargaJual' | 'stok',
    raw: string
  ) => {
    const digitsOnly = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
    setForm((prev) => ({ ...prev, [field]: digitsOnly }))
    if (errorMsg) setErrorMsg('')
  }

  const openAddForm = () => {
    setEditingId(null)
    setForm(emptyForm)
    setErrorMsg('')
    setWarningMsg('')
    setShowForm(true)
  }

  const handleEdit = (id: number) => {
    const product = products.find((p) => p.id === id)
    if (!product) return
    setForm({
      name: product.name,
      category: product.category,
      hargaModal: String(product.hargaModal),
      hargaJual: String(product.hargaJual),
      stok: String(product.stok),
      satuan: product.satuan ?? 'pcs',
    })
    setEditingId(id)
    setErrorMsg('')
    setWarningMsg('')
    setShowForm(true)
  }

  const handleDelete = async (id: number, name: string) => {
    if (!window.confirm(`Yakin ingin menonaktifkan barang "${name}"?`)) return
    setErrorMsg('')
    try {
      await deleteProduct(id)
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Gagal menghapus barang.'
      )
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setWarningMsg('')

    const name = form.name.trim()
    const hargaModal = Number(form.hargaModal || 0)
    const hargaJual = Number(form.hargaJual || 0)
    const stok = Number(form.stok || 0)

    if (!name) {
      setErrorMsg('Nama barang wajib diisi.')
      return
    }
    if (!Number.isFinite(hargaJual) || hargaJual <= 0) {
      setErrorMsg('Harga jual harus lebih dari 0.')
      return
    }
    if (!Number.isFinite(hargaModal) || hargaModal < 0) {
      setErrorMsg('Harga modal tidak boleh negatif.')
      return
    }
    if (!Number.isFinite(stok) || stok < 0) {
      setErrorMsg('Stok tidak boleh negatif.')
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        name,
        category: form.category.trim() || 'Lain-lain',
        hargaModal,
        hargaJual,
        stok,
        satuan: form.satuan.trim() || 'pcs',
      }

      if (editingId !== null) {
        await updateProduct(editingId, payload)
      } else {
        await createProduct(payload)
      }

      if (hargaJual < hargaModal) {
        setWarningMsg('Catatan: Harga jual lebih rendah dari harga modal.')
      }

      setForm(emptyForm)
      setEditingId(null)
      setShowForm(false)
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Gagal menyimpan barang.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <TopNavbar
        title="Barang"
        onMenuClick={() => setIsMenuOpen((prev) => !prev)}
        isMenuOpen={isMenuOpen}
      />

      <div className="flex flex-1 min-h-0">
        <Sidebar isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Daftar Barang</h1>
              <p className="text-sm text-muted-foreground">Warung Sembako</p>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => void refreshData()}>
                Muat Ulang
              </Button>
              <Button type="button" variant="primary" size="sm" onClick={openAddForm}>
                + Tambah Barang
              </Button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
            >
              {error}
            </div>
          )}

          {warningMsg && (
            <div className="mb-4 rounded-lg border border-primary/40 bg-primary/10 px-4 py-3 text-sm font-medium text-primary">
              {warningMsg}
            </div>
          )}

          {showForm && (
            <Card className="mb-6 p-4 md:p-5">
              <h2 className="mb-3 text-base font-bold">
                {editingId !== null ? 'Edit Barang' : 'Tambah Barang Baru'}
              </h2>
              <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div>
                  <label htmlFor="barang-name" className="mb-1 block text-xs font-semibold">
                    Nama Barang
                  </label>
                  <Input
                    id="barang-name"
                    placeholder="Contoh: Beras Premium 5kg"
                    value={form.name}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, name: e.target.value }))
                      if (errorMsg) setErrorMsg('')
                    }}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="barang-category" className="mb-1 block text-xs font-semibold">
                    Kategori
                  </label>
                  <select
                    id="barang-category"
                    value={form.category}
                    onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                  >
                    {productCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="barang-satuan" className="mb-1 block text-xs font-semibold">
                    Satuan
                  </label>
                  <Input
                    id="barang-satuan"
                    placeholder="pcs / kg / liter"
                    value={form.satuan}
                    onChange={(e) => setForm((prev) => ({ ...prev, satuan: e.target.value }))}
                  />
                </div>

                <div>
                  <label htmlFor="barang-modal" className="mb-1 block text-xs font-semibold">
                    Harga Modal (Rp)
                  </label>
                  <Input
                    id="barang-modal"
                    inputMode="numeric"
                    placeholder="10000"
                    value={form.hargaModal}
                    onChange={(e) => handleNumberChange('hargaModal', e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="barang-jual" className="mb-1 block text-xs font-semibold">
                    Harga Jual (Rp)
                  </label>
                  <Input
                    id="barang-jual"
                    inputMode="numeric"
                    placeholder="13000"
                    value={form.hargaJual}
                    onChange={(e) => handleNumberChange('hargaJual', e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="barang-stok" className="mb-1 block text-xs font-semibold">
                    Stok
                  </label>
                  <Input
                    id="barang-stok"
                    inputMode="numeric"
                    placeholder="20"
                    value={form.stok}
                    onChange={(e) => handleNumberChange('stok', e.target.value)}
                    required
                  />
                </div>

                <div className="md:col-span-3 flex flex-wrap items-center gap-2 pt-1">
                  <Button type="submit" variant="primary" disabled={submitting}>
                    {submitting ? 'Menyimpan...' : editingId !== null ? 'Simpan Perubahan' : 'Simpan Barang'}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setShowForm(false)
                      setEditingId(null)
                      setErrorMsg('')
                    }}
                  >
                    Batal
                  </Button>
                  {errorMsg && (
                    <p role="alert" className="text-xs font-semibold text-destructive">
                      {errorMsg}
                    </p>
                  )}
                </div>
              </form>
            </Card>
          )}

          {/* Filter & Pencarian */}
          <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {filterCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    selectedCategory === cat
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-foreground hover:bg-muted'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="w-full md:w-64">
              <Input
                placeholder="Cari barang..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {/* Tabel Barang */}
          <Card className="overflow-hidden">
            {loading ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                Memuat daftar barang...
              </div>
            ) : displayedProducts.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                Belum ada barang yang sesuai filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Barang</th>
                      <th className="px-4 py-3">Kategori</th>
                      <th className="px-4 py-3">Modal</th>
                      <th className="px-4 py-3">Harga Jual</th>
                      <th className="px-4 py-3">Stok</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {displayedProducts.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-semibold">{p.name}</td>
                        <td className="px-4 py-3 text-muted-foreground">{p.category}</td>
                        <td className="px-4 py-3">{formatRupiah(p.hargaModal)}</td>
                        <td className="px-4 py-3 font-semibold text-primary">
                          {formatRupiah(p.hargaJual)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={p.stok <= 5 ? 'font-bold text-destructive' : ''}>
                            {p.stok} {p.satuan ?? 'pcs'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-2">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => handleEdit(p.id)}
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => void handleDelete(p.id, p.name)}
                            >
                              Hapus
                            </Button>
                          </div>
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

export default BarangPage