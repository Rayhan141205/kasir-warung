import React, { useState } from 'react'
import { useSearch } from '@/hooks/useSearch'
import { Card, Button, Input, Sidebar, TopNavbar } from '@/components'
import { useStore, type Product, type CheckoutItem as CartItem } from '@/context/StoreContext'

const categories = ['Semua', 'Beras', 'Minyak', 'Gula', 'Telur', 'Mie & Bumbu', 'Minuman', 'Lain-lain']

const formatRupiah = (value: number) => `Rp ${value.toLocaleString('id-ID')}`

export const KasirPage: React.FC = () => {
  const { products, completeCheckout } = useStore()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [cart, setCart] = useState<CartItem[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua')
  const [paymentMethod, setPaymentMethod] = useState<'tunai' | 'qris' | 'kasbon'>('tunai')
  const [uangBayar, setUangBayar] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const searchedProducts = useSearch(products, searchTerm, ['name', 'category'])
  const availableProducts =
    selectedCategory === 'Semua'
      ? searchedProducts
      : searchedProducts.filter((p) => p.category === selectedCategory)

  const subtotal = cart.reduce((sum, item) => sum + item.total, 0)
  const bayarNumber = Number(uangBayar) || 0
  const kembalian =
    paymentMethod === 'tunai' && uangBayar ? Math.max(0, bayarNumber - subtotal) : 0

  const addToCart = (product: Product) => {
    setErrorMsg('')
    setSuccessMsg('')

    const existing = cart.find((item) => item.product.id === product.id)
    const nextQty = existing ? existing.qty + 1 : 1
    if (nextQty > product.stok) {
      setErrorMsg(`Stok ${product.name} tidak cukup (tersisa ${product.stok}).`)
      return
    }

    setCart((prev) => {
      const found = prev.find((item) => item.product.id === product.id)
      if (found) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, qty: item.qty + 1, total: item.product.hargaJual * (item.qty + 1) }
            : item
        )
      }
      return [...prev, { product, qty: 1, total: product.hargaJual }]
    })
  }

  const removeFromCart = (productId: number) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId))
  }

  const incrementQty = (item: CartItem) => {
    const latest = products.find((p) => p.id === item.product.id)
    const maxStok = latest ? latest.stok : item.product.stok
    if (item.qty + 1 > maxStok) {
      setErrorMsg(`Stok ${item.product.name} maksimal ${maxStok}.`)
      return
    }
    setErrorMsg('')
    setCart((prev) =>
      prev.map((c) =>
        c.product.id === item.product.id
          ? { ...c, qty: c.qty + 1, total: c.product.hargaJual * (c.qty + 1) }
          : c
      )
    )
  }

  const decrementQty = (item: CartItem) => {
    setErrorMsg('')
    if (item.qty <= 1) {
      removeFromCart(item.product.id)
      return
    }
    setCart((prev) =>
      prev.map((c) =>
        c.product.id === item.product.id
          ? { ...c, qty: c.qty - 1, total: c.product.hargaJual * (c.qty - 1) }
          : c
      )
    )
  }

  const handleUangBayarChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
    setUangBayar(digitsOnly)
    if (errorMsg) setErrorMsg('')
  }

  const handleBayar = () => {
    setSuccessMsg('')
    if (cart.length === 0) {
      setErrorMsg('Keranjang masih kosong.')
      return
    }
    if (paymentMethod === 'tunai') {
      if (!uangBayar || bayarNumber <= 0) {
        setErrorMsg('Masukkan jumlah uang bayar.')
        return
      }
      if (bayarNumber < subtotal) {
        setErrorMsg('Uang bayar kurang dari total belanja.')
        return
      }
    } else if (paymentMethod === 'kasbon' && !customerName.trim()) {
      setErrorMsg('Nama pelanggan wajib diisi untuk kasbon.')
      return
    }

    const metodeLabel =
      paymentMethod === 'tunai' ? 'Tunai' : paymentMethod === 'qris' ? 'QRIS' : 'Kasbon'
    completeCheckout(cart, metodeLabel, customerName)

    const pesan =
      paymentMethod === 'tunai'
        ? `Transaksi tunai berhasil. Stok & laporan diperbarui. Kembalian ${formatRupiah(kembalian)}.`
        : paymentMethod === 'qris'
        ? `Transaksi QRIS sebesar ${formatRupiah(subtotal)} berhasil dicatat. Stok & laporan diperbarui.`
        : `Kasbon untuk ${customerName.trim()} sebesar ${formatRupiah(subtotal)} berhasil dicatat. Stok, laporan & kasbon diperbarui.`

    setCart([])
    setSearchTerm('')
    setSelectedCategory('Semua')
    setPaymentMethod('tunai')
    setUangBayar('')
    setCustomerName('')
    setErrorMsg('')
    setSuccessMsg(pesan)
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <TopNavbar
        title="Kasir"
        onMenuClick={() => setIsMenuOpen((prev) => !prev)}
        isMenuOpen={isMenuOpen}
      />

      <div className="flex min-h-0 flex-1">
        <Sidebar isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <div className="mb-4">
            <h1 className="text-2xl font-bold tracking-tight">Kasir</h1>
            <p className="text-sm text-muted-foreground">Warung Sembako</p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <div className="rounded-lg border border-border bg-card p-4">
                <div className="mb-3 flex gap-2">
                  <Input
                    type="text"
                    placeholder="Cari barang..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="flex-1"
                    aria-label="Cari barang"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-border px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => setSearchTerm('')}
                      aria-label="Bersihkan pencarian"
                    >
                      Batal
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => {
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

              {availableProducts.length === 0 ? (
                <div className="rounded-lg border border-border bg-card p-6 text-center text-sm text-muted-foreground">
                  Barang tidak ditemukan.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {availableProducts.map((product) => {
                    const habis = product.stok <= 0
                    return (
                      <div
                        key={product.id}
                        className="flex flex-col justify-between rounded-lg border border-border bg-card p-4"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h2 className="text-sm font-semibold">{product.name}</h2>
                            <span className="shrink-0 text-xs text-muted-foreground">
                              {product.category}
                            </span>
                          </div>
                          <div className="mt-2 text-lg font-bold tabular-nums text-foreground">
                            {formatRupiah(product.hargaJual)}
                          </div>
                          <div
                            className={`mt-0.5 text-xs ${
                              habis ? 'font-medium text-destructive' : 'text-muted-foreground'
                            }`}
                          >
                            {habis ? 'Stok habis' : `Stok: ${product.stok}`}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={habis}
                          onClick={() => addToCart(product)}
                          aria-label={`Tambah ${product.name} ke keranjang`}
                          className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {habis ? 'Stok Habis' : '+ Tambah'}
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <Card title="Keranjang Belanja">
                {cart.length === 0 ? (
                  <p className="py-4 text-sm text-muted-foreground">
                    Keranjang masih kosong.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                      {cart.map((item) => (
                        <div
                          key={item.product.id}
                          className="rounded-md border border-border bg-background p-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-medium">
                              {item.product.name}
                            </span>
                            <span className="shrink-0 text-sm font-semibold tabular-nums">
                              {formatRupiah(item.total)}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => decrementQty(item)}
                                aria-label={`Kurangi jumlah ${item.product.name}`}
                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-border bg-card text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                −
                              </button>
                              <span className="w-8 text-center text-sm font-medium tabular-nums">
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => incrementQty(item)}
                                aria-label={`Tambah jumlah ${item.product.name}`}
                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-border bg-card text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                +
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.product.id)}
                              aria-label={`Hapus ${item.product.name} dari keranjang`}
                              className="inline-flex min-h-[44px] items-center justify-center rounded-md px-3 text-xs font-medium text-destructive hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between border-t border-border pt-3">
                      <span className="text-sm font-medium">Total Belanja</span>
                      <span className="text-lg font-bold tabular-nums text-primary">
                        {formatRupiah(subtotal)}
                      </span>
                    </div>
                  </div>
                )}

                <div className="mt-4 space-y-3 border-t border-border pt-4">
                  <div>
                    <span className="mb-2 block text-sm font-medium">
                      Metode Pembayaran
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('tunai')
                          setErrorMsg('')
                        }}
                        aria-pressed={paymentMethod === 'tunai'}
                        className={[
                          'inline-flex min-h-[44px] items-center justify-center rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          paymentMethod === 'tunai'
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background text-foreground hover:bg-muted',
                        ].join(' ')}
                      >
                        Tunai
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('qris')
                          setErrorMsg('')
                        }}
                        aria-pressed={paymentMethod === 'qris'}
                        className={[
                          'inline-flex min-h-[44px] items-center justify-center rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          paymentMethod === 'qris'
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background text-foreground hover:bg-muted',
                        ].join(' ')}
                      >
                        QRIS
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('kasbon')
                          setErrorMsg('')
                        }}
                        aria-pressed={paymentMethod === 'kasbon'}
                        className={[
                          'inline-flex min-h-[44px] items-center justify-center rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          paymentMethod === 'kasbon'
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background text-foreground hover:bg-muted',
                        ].join(' ')}
                      >
                        Kasbon
                      </button>
                    </div>
                  </div>

                  {paymentMethod === 'tunai' ? (
                    <div>
                      <label
                        htmlFor="kasir-uang-bayar"
                        className="mb-1 block text-sm font-medium"
                      >
                        Uang Bayar (Rp)
                      </label>
                      <Input
                        id="kasir-uang-bayar"
                        type="text"
                        inputMode="numeric"
                        placeholder="Contoh: 50000"
                        value={uangBayar}
                        onChange={(e) => handleUangBayarChange(e.target.value)}
                      />
                      <div className="mt-2 flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Kembalian</span>
                        <span className="font-semibold tabular-nums">
                          {formatRupiah(kembalian)}
                        </span>
                      </div>
                    </div>
                  ) : paymentMethod === 'qris' ? (
                    <div className="rounded-md border border-border bg-background p-3 text-sm text-muted-foreground">
                      Pastikan pelanggan sudah scan QRIS warung dan pembayaran diterima sebesar{' '}
                      <span className="font-semibold tabular-nums text-foreground">
                        {formatRupiah(subtotal)}
                      </span>
                      .
                    </div>
                  ) : (
                    <div>
                      <label
                        htmlFor="kasir-customer-name"
                        className="mb-1 block text-sm font-medium"
                      >
                        Nama Pelanggan
                      </label>
                      <Input
                        id="kasir-customer-name"
                        type="text"
                        placeholder="Contoh: Budi Santoso"
                        value={customerName}
                        onChange={(e) => {
                          setCustomerName(e.target.value)
                          if (errorMsg) setErrorMsg('')
                        }}
                      />
                    </div>
                  )}

                  {errorMsg && (
                    <p role="alert" className="text-sm font-medium text-destructive">
                      {errorMsg}
                    </p>
                  )}

                  {successMsg && (
                    <p role="status" className="text-sm font-medium text-primary">
                      {successMsg}
                    </p>
                  )}

                  <Button onClick={handleBayar} width="100%" variant="primary">
                    {paymentMethod === 'tunai'
                      ? 'Bayar Tunai'
                      : paymentMethod === 'qris'
                      ? 'Konfirmasi QRIS'
                      : 'Simpan Kasbon'}
                  </Button>
                </div>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

export default KasirPage
