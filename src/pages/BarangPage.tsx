import React, { useState } from 'react'
import { Card, Button, Input, Sidebar, TopNavbar } from '@/components'
import { useStore } from '@/context/StoreContext'

type Product = {
  id: number
  name: string
  category: string
  hargaModal: number
  hargaJual: number
  stok: number
}

// Dummy product data
const initialProducts: Product[] = [
  { id: 1, name: 'Beras Premium', category: 'Beras', hargaModal: 9500, hargaJual: 12000, stok: 50 },
  { id: 2, name: 'Minyak Goreng 1L', category: 'Minyak', hargaModal: 12000, hargaJual: 14500, stok: 30 },
  { id: 3, name: 'Gula Pasir 1kg', category: 'Gula', hargaModal: 10500, hargaJual: 13000, stok: 40 },
  { id: 4, name: 'Telur Ayam KG', category: 'Telur', hargaModal: 28000, hargaJual: 32000, stok: 20 },
  { id: 5, name: 'Mie Goreng Instan', category: 'Mie & Bumbu', hargaModal: 1800, hargaJual: 2500, stok: 100 },
  { id: 6, name: 'Coca-Cola 600ml', category: 'Minuman', hargaModal: 5000, hargaJual: 7000, stok: 60 },
  { id: 7, name: 'Sabun Mandi', category: 'Lain-lain', hargaModal: 3500, hargaJual: 4500, stok: 25 },
]

const productCategories = ['Beras', 'Minyak', 'Gula', 'Telur', 'Mie & Bumbu', 'Minuman', 'Lain-lain']
const filterCategories = ['Semua', ...productCategories]

const emptyForm = {
  name: '',
  category: 'Beras',
  hargaModal: '',
  hargaJual: '',
  stok: '',
}

const formatRupiah = (value: number) => `Rp ${value.toLocaleString('id-ID')}`

export const BarangPage: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { products, setProducts } = useStore()
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua')
  const [errorMsg, setErrorMsg] = useState('')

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
    })
    setEditingId(id)
    setErrorMsg('')
    setShowForm(true)
  }

  const handleDelete = (id: number) => {
    if (window.confirm('Yakin menghapus produk ini?')) {
      setProducts((prev) => prev.filter((p) => p.id !== id))
      if (editingId === id) {
        setEditingId(null)
        setShowForm(false)
        setForm(emptyForm)
      }
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    const name = form.name.trim()
    const hargaModal = Number(form.hargaModal)
    const hargaJual = Number(form.hargaJual)
    const stok = Number(form.stok)

    if (!name) {
      setErrorMsg('Nama barang wajib diisi.')
      return
    }
    if (!form.hargaModal || !Number.isFinite(hargaModal) || hargaModal < 0) {
      setErrorMsg('Harga modal harus berupa angka 0 atau lebih.')
      return
    }
    if (!form.hargaJual || !Number.isFinite(hargaJual) || hargaJual <= 0) {
      setErrorMsg('Harga jual harus lebih dari 0.')
      return
    }
    if (!form.stok || !Number.isFinite(stok) || stok < 0) {
      setErrorMsg('Stok harus berupa angka 0 atau lebih.')
      return
    }

    if (editingId !== null) {
      setProducts((prev) =>
        prev.map((p) =>
          p.id === editingId
            ? { id: editingId, name, category: form.category, hargaModal, hargaJual, stok }
            : p
        )
      )
    } else {
      const newProduct: Product = {
        id: Date.now(),
        name,
        category: form.category,
        hargaModal,
        hargaJual,
        stok,
      }
      setProducts((prev) => [...prev, newProduct])
    }

    setEditingId(null)
    setShowForm(false)
    setForm(emptyForm)
    setErrorMsg('')
  }

  const handleCancelForm = () => {
    setEditingId(null)
    setShowForm(false)
    setForm(emptyForm)
    setErrorMsg('')
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <TopNavbar
        title="Barang"
        onMenuClick={() => setIsMenuOpen((prev) => !prev)}
        isMenuOpen={isMenuOpen}
      />

      <div className="flex min-h-0 flex-1">
        <Sidebar isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Manajemen Barang</h1>
              <p className="text-sm text-muted-foreground">Warung Sembako</p>
            </div>
            <Button type="button" variant="primary" onClick={openAddForm}>
              + Tambah Barang
            </Button>
          </div>

          {/* Pencarian & Filter */}
          <div className="mb-4 space-y-3 rounded-lg border border-border bg-card p-4">
            <Input
              type="text"
              placeholder="Cari barang atau kategori..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Cari barang"
            />

            <div className="flex flex-wrap gap-2">
              {filterCategories.map((cat) => {
                const active = selectedCategory === cat
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    aria-pressed={active}
                    className={[
                      'inline-flex min-h-[44px] items-center justify-center rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-foreground hover:bg-muted',
                    ].join(' ')}
                  >
                    {cat}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Daftar Barang */}
            <div className={showForm ? 'lg:col-span-2' : 'lg:col-span-3'}>
              <Card title="Daftar Barang">
                {displayedProducts.length === 0 ? (
                  <p className="py-4 text-sm text-muted-foreground">
                    Tidak ada barang ditemukan.
                  </p>
                ) : (
                  <>
                    {/* Desktop: Tabel */}
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border text-muted-foreground">
                            <th className="p-2 text-left font-medium">Nama Barang</th>
                            <th className="p-2 text-left font-medium">Kategori</th>
                            <th className="p-2 text-right font-medium">Harga Jual</th>
                            <th className="p-2 text-right font-medium">Harga Modal</th>
                            <th className="p-2 text-right font-medium">Stok</th>
                            <th className="p-2 text-center font-medium">Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {displayedProducts.map((product) => (
                            <tr
                              key={product.id}
                              className="border-b border-border last:border-b-0"
                            >
                              <td className="p-2 font-medium">{product.name}</td>
                              <td className="p-2 text-muted-foreground">{product.category}</td>
                              <td className="p-2 text-right tabular-nums">
                                {formatRupiah(product.hargaJual)}
                              </td>
                              <td className="p-2 text-right tabular-nums">
                                {formatRupiah(product.hargaModal)}
                              </td>
                              <td className="p-2 text-right tabular-nums">{product.stok}</td>
                              <td className="p-2">
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleEdit(product.id)}
                                    aria-label={`Edit ${product.name}`}
                                    className="inline-flex min-h-[44px] items-center justify-center rounded-md px-3 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(product.id)}
                                    aria-label={`Hapus ${product.name}`}
                                    className="inline-flex min-h-[44px] items-center justify-center rounded-md px-3 text-sm font-medium text-destructive hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  >
                                    Hapus
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile: Kartu */}
                    <div className="space-y-3 md:hidden">
                      {displayedProducts.map((product) => (
                        <div
                          key={product.id}
                          className="rounded-lg border border-border bg-background p-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-semibold">{product.name}</div>
                              <div className="text-xs text-muted-foreground">
                                {product.category}
                              </div>
                            </div>
                            <span className="text-xs font-medium text-muted-foreground">
                              Stok: {product.stok}
                            </span>
                          </div>

                          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-2 text-xs">
                            <div>
                              <div className="text-muted-foreground">Harga Jual</div>
                              <div className="font-semibold tabular-nums">
                                {formatRupiah(product.hargaJual)}
                              </div>
                            </div>
                            <div>
                              <div className="text-muted-foreground">Harga Modal</div>
                              <div className="font-medium tabular-nums">
                                {formatRupiah(product.hargaModal)}
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleEdit(product.id)}
                              aria-label={`Edit ${product.name}`}
                              className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(product.id)}
                              aria-label={`Hapus ${product.name}`}
                              className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-md border border-border bg-card px-3 text-sm font-medium text-destructive hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </Card>
            </div>

            {/* Form Tambah / Edit Barang */}
            {showForm && (
              <div>
                <Card title={editingId !== null ? 'Edit Barang' : 'Tambah Barang'}>
                  <form onSubmit={handleSubmit} className="space-y-3" noValidate>
                    <div>
                      <label
                        htmlFor="barang-name"
                        className="mb-1 block text-sm font-medium"
                      >
                        Nama barang
                      </label>
                      <Input
                        id="barang-name"
                        placeholder="Contoh: Beras Premium"
                        value={form.name}
                        onChange={(e) => {
                          setForm((prev) => ({ ...prev, name: e.target.value }))
                          if (errorMsg) setErrorMsg('')
                        }}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="barang-category"
                        className="mb-1 block text-sm font-medium"
                      >
                        Kategori
                      </label>
                      <select
                        id="barang-category"
                        value={form.category}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, category: e.target.value }))
                        }
                        className="block min-h-[44px] w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {productCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="barang-modal"
                          className="mb-1 block text-sm font-medium"
                        >
                          Harga modal (Rp)
                        </label>
                        <Input
                          id="barang-modal"
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          value={form.hargaModal}
                          onChange={(e) => handleNumberChange('hargaModal', e.target.value)}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="barang-jual"
                          className="mb-1 block text-sm font-medium"
                        >
                          Harga jual (Rp)
                        </label>
                        <Input
                          id="barang-jual"
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          value={form.hargaJual}
                          onChange={(e) => handleNumberChange('hargaJual', e.target.value)}
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="barang-stok"
                        className="mb-1 block text-sm font-medium"
                      >
                        Stok
                      </label>
                      <Input
                        id="barang-stok"
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={form.stok}
                        onChange={(e) => handleNumberChange('stok', e.target.value)}
                      />
                    </div>

                    {errorMsg && (
                      <p role="alert" className="text-sm font-medium text-destructive">
                        {errorMsg}
                      </p>
                    )}

                    <div className="flex gap-2 pt-1">
                      <Button type="submit" variant="primary" className="flex-1">
                        {editingId !== null ? 'Simpan Perubahan' : 'Simpan'}
                      </Button>
                      <Button type="button" variant="ghost" onClick={handleCancelForm}>
                        Batal
                      </Button>
                    </div>
                  </form>
                </Card>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}

export default BarangPage


