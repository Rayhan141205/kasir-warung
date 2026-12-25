import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Minus, Plus, RotateCcw, Search, ShoppingBag, Trash2 } from 'lucide-react'
import { useSearch } from '@/hooks/useSearch'
import { Button, Input, Sidebar, TopNavbar } from '@/components'
import { useStore, type Product, type CheckoutItem as CartItem } from '@/context/StoreContext'

const defaultCategories = ['Semua', 'Beras', 'Minyak', 'Gula', 'Telur', 'Mie & Bumbu', 'Minuman', 'Lain-lain']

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
  const [submitting, setSubmitting] = useState(false)

  const catScrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const categoryList = useMemo(() => {
    const seen = new Set(defaultCategories.map((c) => c.toLowerCase()))
    const extras: string[] = []
    for (const p of products) {
      const cat = p.category.trim()
      if (cat && !seen.has(cat.toLowerCase())) {
        seen.add(cat.toLowerCase())
        extras.push(cat)
      }
    }
    return [...defaultCategories, ...extras]
  }, [products])

  const updateCategoryScroll = useCallback(() => {
    const el = catScrollRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 2)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2)
  }, [])

  useEffect(() => {
    updateCategoryScroll()
    const el = catScrollRef.current
    if (!el) return
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateCategoryScroll) : null
    ro?.observe(el)
    window.addEventListener('resize', updateCategoryScroll)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', updateCategoryScroll)
    }
  }, [updateCategoryScroll, categoryList])

  const scrollCategories = (direction: 'left' | 'right') => {
    const el = catScrollRef.current
    if (!el) return
    const amount = Math.max(160, el.clientWidth * 0.6)
    el.scrollBy({ left: direction === 'left' ? -amount : amount, behavior: 'smooth' })
  }

  const searchedProducts = useSearch(products, searchTerm, ['name', 'category'])
  const availableProducts =
    selectedCategory === 'Semua'
      ? searchedProducts
      : searchedProducts.filter(
          (p) => p.category.trim().toLowerCase() === selectedCategory.toLowerCase()
        )

  const subtotal = cart.reduce((sum, item) => sum + item.total, 0)
  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0)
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

  const handleCancelOrder = () => {
    if (cart.length === 0 && !uangBayar && !customerName) return
    if (cart.length > 0 && !window.confirm('Batalkan dan kosongkan pesanan saat ini?')) {
      return
    }
    setCart([])
    setUangBayar('')
    setCustomerName('')
    setPaymentMethod('tunai')
    setErrorMsg('')
    setSuccessMsg('')
  }

  const handleBayar = async () => {
    if (submitting) return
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

    setSubmitting(true)
    setErrorMsg('')
    try {
      const tx = await completeCheckout(
        cart,
        metodeLabel,
        customerName,
        paymentMethod === 'tunai' ? { uangBayar: bayarNumber } : undefined
      )

      const pesan =
        paymentMethod === 'tunai'
          ? `Transaksi tunai berhasil. Kembalian ${formatRupiah(tx.kembalian ?? kembalian)}.`
          : paymentMethod === 'qris'
          ? `Transaksi QRIS sebesar ${formatRupiah(tx.total)} berhasil dicatat.`
          : `Kasbon ${customerName.trim()} sebesar ${formatRupiah(tx.total)} berhasil dicatat.`

      setCart([])
      setSearchTerm('')
      setSelectedCategory('Semua')
      setPaymentMethod('tunai')
      setUangBayar('')
      setCustomerName('')
      setSuccessMsg(pesan)
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memproses transaksi ke server.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const scrollToCheckout = () => {
    document.getElementById('checkout-panel')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <TopNavbar
        title="Kasir"
        onMenuClick={() => setIsMenuOpen((prev) => !prev)}
        isMenuOpen={isMenuOpen}
      />

      <Sidebar isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />

      <main className={`flex-1 p-3 md:p-5 ${cart.length > 0 ? 'pb-24 lg:pb-5' : ''}`}>
        <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-4 lg:min-h-[calc(100vh-6rem)] lg:grid-cols-12">
          <section className="flex min-w-0 flex-col gap-4 lg:col-span-7 xl:col-span-8">
            <div className="order-1 rounded-xl border border-border bg-[#FFFDF9] p-3 shadow-sm md:p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Link
                  to="/barang"
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-secondary px-4 text-sm font-semibold text-foreground transition-colors hover:bg-[#E2D6C2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Tambah Barang</span>
                </Link>

                <div className="relative flex w-full items-center sm:max-w-sm">
                  <input
                    type="text"
                    placeholder="Cari nama barang atau kategori..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    aria-label="Cari barang"
                    className="min-h-[44px] w-full rounded-full border border-input bg-background py-2 pl-4 pr-12 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  {searchTerm ? (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      aria-label="Bersihkan pencarian"
                      className="absolute right-1 inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                  ) : (
                    <span
                      className="pointer-events-none absolute right-1 inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground"
                      aria-hidden="true"
                    >
                      <Search className="h-4 w-4" />
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="order-3 flex-1 rounded-xl border border-border bg-[#FFFDF9] p-3 shadow-sm md:p-4 lg:order-2">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {selectedCategory === 'Semua' ? 'Semua Barang' : selectedCategory} ({availableProducts.length})
                </span>
                <span className="text-xs text-muted-foreground">
                  Klik barang untuk masuk keranjang
                </span>
              </div>

              {availableProducts.length === 0 ? (
                <div className="flex min-h-[200px] items-center justify-center rounded-lg border border-dashed border-border bg-background/60 p-6 text-center text-sm text-muted-foreground">
                  Barang tidak ditemukan.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                  {availableProducts.map((product) => {
                    const habis = product.stok <= 0
                    const inCart = cart.find((item) => item.product.id === product.id)?.qty ?? 0

                    return (
                      <button
                        key={product.id}
                        type="button"
                        disabled={habis}
                        onClick={() => addToCart(product)}
                        aria-label={`Tambah ${product.name}, harga ${formatRupiah(product.hargaJual)}, stok ${product.stok}`}
                        className={[
                          'relative flex min-h-[116px] flex-col justify-between rounded-xl border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          habis
                            ? 'cursor-not-allowed border-border bg-muted/60 opacity-60'
                            : inCart > 0
                            ? 'border-[#8B6240] bg-[#FAF3E8] shadow-sm hover:border-primary'
                            : 'border-border bg-background/50 hover:border-[#8B6240] hover:bg-[#FAF3E8] active:scale-[0.98]',
                        ].join(' ')}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <span className="text-[11px] font-medium text-muted-foreground">
                            {product.category}
                          </span>
                          {inCart > 0 && (
                            <span className="inline-flex min-w-[22px] items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary-foreground">
                              {inCart}
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 text-sm font-semibold leading-snug text-foreground">
                          {product.name}
                        </div>

                        <div className="mt-3 flex flex-col gap-0.5 border-t border-border/70 pt-2">
                          <span className="text-sm font-bold tabular-nums text-primary">
                            {formatRupiah(product.hargaJual)}
                          </span>
                          <span
                            className={`text-[11px] tabular-nums ${
                              habis
                                ? 'font-semibold text-destructive'
                                : product.stok <= 5
                                ? 'font-medium text-[#8B6240]'
                                : 'text-muted-foreground'
                            }`}
                          >
                            {habis ? 'Stok habis' : `Stok: ${product.stok}`}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            <div
              className="order-2 rounded-xl border border-border bg-[#FFFDF9] p-2 shadow-sm lg:order-3"
              role="group"
              aria-label="Filter kategori barang"
            >
              <div className="relative flex items-center gap-1">
                {canScrollLeft && (
                  <button
                    type="button"
                    onClick={() => scrollCategories('left')}
                    aria-label="Geser kategori ke kiri"
                    className="z-10 hidden h-[44px] w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-[#FFFDF9] text-foreground shadow-sm transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}

                <div className="relative min-w-0 flex-1">
                  {canScrollLeft && (
                    <div
                      className="pointer-events-none absolute inset-y-0 left-0 z-[1] w-6 bg-gradient-to-r from-[#FFFDF9] to-transparent"
                      aria-hidden="true"
                    />
                  )}

                  <div
                    ref={catScrollRef}
                    onScroll={updateCategoryScroll}
                    className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto scroll-smooth py-0.5 pr-1"
                  >
                    {categoryList.map((cat) => {
                      const active = selectedCategory.toLowerCase() === cat.toLowerCase()
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={(e) => {
                            setSelectedCategory(cat)
                            e.currentTarget.scrollIntoView({
                              behavior: 'smooth',
                              inline: 'nearest',
                              block: 'nearest',
                            })
                          }}
                          aria-pressed={active}
                          className={[
                            'inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            active
                              ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                              : 'border-border bg-background/60 text-foreground hover:border-[#8B6240] hover:bg-secondary',
                          ].join(' ')}
                        >
                          {cat}
                        </button>
                      )
                    })}
                  </div>

                  {canScrollRight && (
                    <div
                      className="pointer-events-none absolute inset-y-0 right-0 z-[1] w-8 bg-gradient-to-l from-[#FFFDF9] to-transparent"
                      aria-hidden="true"
                    />
                  )}
                </div>

                {canScrollRight && (
                  <button
                    type="button"
                    onClick={() => scrollCategories('right')}
                    aria-label="Geser kategori ke kanan"
                    className="z-10 hidden h-[44px] w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-[#FFFDF9] text-foreground shadow-sm transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </section>

          <aside
            id="checkout-panel"
            className="flex flex-col rounded-xl border border-border bg-[#FFFDF9] shadow-sm lg:sticky lg:top-[4.75rem] lg:col-span-5 lg:max-h-[calc(100vh-6rem)] lg:self-start xl:col-span-4"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-primary" aria-hidden="true" />
                <h1 className="text-base font-bold tracking-tight text-foreground">
                  Checkout
                </h1>
              </div>
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold tabular-nums text-foreground">
                {totalItems} item
              </span>
            </div>

            <div className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-2 border-b border-border bg-background/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <span className="w-9" aria-hidden="true" />
              <span>Nama</span>
              <span className="w-[104px] text-center">QTY</span>
              <span className="w-[74px] text-right">Harga</span>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-2 lg:min-h-[180px]">
              {cart.length === 0 ? (
                <div className="flex min-h-[150px] flex-col items-center justify-center gap-1.5 text-center text-sm text-muted-foreground">
                  <ShoppingBag className="h-7 w-7 text-border" aria-hidden="true" />
                  <span>Keranjang masih kosong.</span>
                </div>
              ) : (
                <div className="divide-y divide-border/70">
                  {cart.map((item) => (
                    <div
                      key={item.product.id}
                      className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-2 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.product.id)}
                        aria-label={`Hapus ${item.product.name} dari keranjang`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>

                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-foreground">
                          {item.product.name}
                        </div>
                        <div className="text-[11px] tabular-nums text-muted-foreground">
                          {formatRupiah(item.product.hargaJual)}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => decrementQty(item)}
                          aria-label={`Kurangi jumlah ${item.product.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-foreground transition-colors hover:border-[#8B6240] hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm font-semibold tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => incrementQty(item)}
                          aria-label={`Tambah jumlah ${item.product.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-foreground transition-colors hover:border-[#8B6240] hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="w-[74px] text-right text-sm font-semibold tabular-nums text-foreground">
                        {formatRupiah(item.total)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3 border-t border-border bg-background/50 p-4">
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Metode pembayaran">
                {(
                  [
                    { key: 'tunai', label: 'Tunai' },
                    { key: 'qris', label: 'QRIS' },
                    { key: 'kasbon', label: 'Kasbon' },
                  ] as const
                ).map(({ key, label }) => {
                  const active = paymentMethod === key
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setPaymentMethod(key)
                        setErrorMsg('')
                      }}
                      aria-pressed={active}
                      className={[
                        'inline-flex min-h-[44px] items-center justify-center rounded-lg border px-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-[#FFFDF9] text-foreground hover:bg-secondary',
                      ].join(' ')}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>

              {paymentMethod === 'tunai' ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <label
                      htmlFor="kasir-uang-bayar"
                      className="shrink-0 text-sm font-medium text-foreground"
                    >
                      Uang Bayar
                    </label>
                    <Input
                      id="kasir-uang-bayar"
                      type="text"
                      inputMode="numeric"
                      placeholder="Contoh: 50000"
                      value={uangBayar}
                      onChange={(e) => handleUangBayarChange(e.target.value)}
                      className="text-right font-semibold tabular-nums"
                    />
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Kembalian</span>
                    <span className="font-semibold tabular-nums text-[#8B6240]">
                      {formatRupiah(kembalian)}
                    </span>
                  </div>
                </div>
              ) : paymentMethod === 'qris' ? (
                <div className="rounded-lg border border-[#DDD1BE] bg-[#FAF3E8] p-3 text-xs leading-relaxed text-foreground">
                  Pastikan pelanggan sudah scan QRIS warung dan dana masuk sebesar{' '}
                  <span className="font-bold tabular-nums text-primary">
                    {formatRupiah(subtotal)}
                  </span>
                  .
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="kasir-customer-name"
                    className="mb-1 block text-xs font-medium text-foreground"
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

              <div className="flex items-center justify-between border-t border-border pt-3">
                <span className="text-base font-bold text-foreground">Total</span>
                <span className="text-2xl font-bold tabular-nums text-primary">
                  {formatRupiah(subtotal)}
                </span>
              </div>

              {errorMsg && (
                <p role="alert" className="text-xs font-semibold text-destructive">
                  {errorMsg}
                </p>
              )}

              {successMsg && (
                <p role="status" className="text-xs font-semibold text-[#8B6240]">
                  {successMsg}
                </p>
              )}

              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCancelOrder}
                  disabled={cart.length === 0 && !uangBayar && !customerName}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-lg border border-destructive/40 bg-[#FFFDF9] px-3 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Batal
                </button>
                <Button
                  onClick={() => void handleBayar()}
                  disabled={submitting}
                  variant="primary"
                  size="lg"
                  className="col-span-2 w-full"
                >
                  {paymentMethod === 'tunai'
                    ? `Bayar (${formatRupiah(subtotal)})`
                    : paymentMethod === 'qris'
                    ? `Konfirmasi QRIS (${formatRupiah(subtotal)})`
                    : `Simpan Kasbon (${formatRupiah(subtotal)})`}
                </Button>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-[#FFFDF9] p-3 shadow-lg lg:hidden">
          <button
            type="button"
            onClick={scrollToCheckout}
            className="flex min-h-[48px] w-full items-center justify-between rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm active:bg-[#2E1F16]"
          >
            <span>Lihat Keranjang ({totalItems} item)</span>
            <span className="tabular-nums">{formatRupiah(subtotal)}</span>
          </button>
        </div>
      )}
    </div>
  )
}

export default KasirPage
