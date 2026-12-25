import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { ApiError, apiFetch } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'

export type Product = {
  id: number
  name: string
  category: string
  hargaModal: number
  hargaJual: number
  stok: number
  satuan?: string
  isActive?: boolean
}

export type Debtor = {
  id: number
  nama: string
  catatan?: string | null
  totalHutang: number
  cicilan: number
  sisa: number
  lunas: boolean
}

export type Transaction = {
  id: number
  tanggal: string
  barang: string
  qty: number
  total: number
  metode: 'Tunai' | 'QRIS' | 'Kasbon'
  status?: 'completed' | 'void'
  kasir?: string
  uangBayar?: number | null
  kembalian?: number | null
}

export type CheckoutItem = {
  product: Product
  qty: number
  total: number
}

interface ApiProduct {
  id: number
  name: string
  category: string
  hargaJual: number
  hargaModal?: number
  stok: number
  satuan: string
  isActive: boolean
}

interface ApiDebtor {
  id: number
  nama: string
  catatan: string | null
  totalHutang: number
  totalCicilan: number
  sisa: number
  status: string
  isActive: boolean
}

interface ApiTransaction {
  id: number
  tanggal: string
  metode: 'Tunai' | 'QRIS' | 'Kasbon'
  total: number
  uangBayar: number | null
  kembalian: number | null
  status: 'completed' | 'void'
  kasir: string
  items: {
    id: number
    productId: number
    productNameSnapshot: string
    qty: number
    subtotal: number
  }[]
}

function mapProduct(p: ApiProduct): Product {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    hargaModal: p.hargaModal ?? 0,
    hargaJual: p.hargaJual,
    stok: p.stok,
    satuan: p.satuan,
    isActive: p.isActive,
  }
}

function mapDebtor(d: ApiDebtor): Debtor {
  return {
    id: d.id,
    nama: d.nama,
    catatan: d.catatan,
    totalHutang: d.totalHutang,
    cicilan: d.totalCicilan,
    sisa: d.sisa,
    lunas: d.status === 'Lunas' || d.sisa === 0,
  }
}

function mapTransaction(t: ApiTransaction): Transaction {
  const barang =
    t.items.length > 0
      ? t.items.map((i) => (i.qty > 1 ? `${i.productNameSnapshot} (${i.qty})` : i.productNameSnapshot)).join(', ')
      : '-'
  const qty = t.items.reduce((sum, i) => sum + i.qty, 0)
  return {
    id: t.id,
    tanggal: t.tanggal,
    barang,
    qty,
    total: t.total,
    metode: t.metode,
    status: t.status,
    kasir: t.kasir,
    uangBayar: t.uangBayar,
    kembalian: t.kembalian,
  }
}

function makeClientTxId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

type StoreContextValue = {
  products: Product[]
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>
  debtors: Debtor[]
  setDebtors: React.Dispatch<React.SetStateAction<Debtor[]>>
  transactions: Transaction[]
  loading: boolean
  error: string | null
  refreshData: () => Promise<void>
  createProduct: (payload: {
    name: string
    category?: string
    hargaJual: number
    hargaModal: number
    stok: number
    satuan?: string
  }) => Promise<Product>
  updateProduct: (
    id: number,
    payload: {
      name?: string
      category?: string
      hargaJual?: number
      hargaModal?: number
      stok?: number
      satuan?: string
      isActive?: boolean
    }
  ) => Promise<Product>
  deleteProduct: (id: number) => Promise<void>
  createDebtor: (payload: { nama: string; catatan?: string }) => Promise<Debtor>
  payDebtor: (
    id: number,
    payload: { jumlahCicilan: number; metodePembayaran?: 'Tunai' | 'QRIS'; catatan?: string }
  ) => Promise<Debtor>
  voidTransaction: (id: number) => Promise<void>
  completeCheckout: (
    items: CheckoutItem[],
    metode: 'Tunai' | 'QRIS' | 'Kasbon',
    customerName?: string,
    options?: {
      uangBayar?: number
      debtorId?: number
      debtorCatatan?: string
      clientTxId?: string
    }
  ) => Promise<Transaction>
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined)

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth()
  const [products, setProducts] = useState<Product[]>([])
  const [debtors, setDebtors] = useState<Debtor[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refreshData = useCallback(async () => {
    if (!user) {
      setProducts([])
      setDebtors([])
      setTransactions([])
      setError(null)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const [prodRes, debtRes, txRes] = await Promise.all([
        apiFetch<{ products: ApiProduct[] }>('/api/products'),
        apiFetch<{ debtors: ApiDebtor[] }>('/api/debtors'),
        apiFetch<{ transactions: ApiTransaction[] }>('/api/transactions?period=semua&limit=200'),
      ])
      setProducts(prodRes.products.map(mapProduct))
      setDebtors(debtRes.debtors.map(mapDebtor))
      setTransactions(txRes.transactions.map(mapTransaction))
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Gagal memuat data dari server.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void refreshData()
  }, [refreshData])

  const createProduct = useCallback(
    async (payload: {
      name: string
      category?: string
      hargaJual: number
      hargaModal: number
      stok: number
      satuan?: string
    }) => {
      const res = await apiFetch<{ product: ApiProduct }>('/api/products', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      const mapped = mapProduct(res.product)
      setProducts((prev) => [...prev, mapped])
      return mapped
    },
    []
  )

  const updateProduct = useCallback(
    async (
      id: number,
      payload: {
        name?: string
        category?: string
        hargaJual?: number
        hargaModal?: number
        stok?: number
        satuan?: string
        isActive?: boolean
      }
    ) => {
      const res = await apiFetch<{ product: ApiProduct }>(`/api/products/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      })
      const mapped = mapProduct(res.product)
      setProducts((prev) => prev.map((p) => (p.id === id ? mapped : p)))
      return mapped
    },
    []
  )

  const deleteProduct = useCallback(async (id: number) => {
    await apiFetch<{ ok: boolean }>(`/api/products/${id}`, {
      method: 'DELETE',
    })
    setProducts((prev) => prev.filter((p) => p.id !== id))
  }, [])

  const createDebtor = useCallback(async (payload: { nama: string; catatan?: string }) => {
    const res = await apiFetch<{ debtor: ApiDebtor }>('/api/debtors', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    const mapped = mapDebtor(res.debtor)
    setDebtors((prev) => [...prev, mapped])
    return mapped
  }, [])

  const payDebtor = useCallback(
    async (
      id: number,
      payload: { jumlahCicilan: number; metodePembayaran?: 'Tunai' | 'QRIS'; catatan?: string }
    ) => {
      const res = await apiFetch<{ debtor: ApiDebtor }>(`/api/debtors/${id}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      const mapped = mapDebtor(res.debtor)
      setDebtors((prev) => prev.map((d) => (d.id === id ? mapped : d)))
      return mapped
    },
    []
  )

  const voidTransaction = useCallback(
    async (id: number) => {
      await apiFetch<{ ok: boolean }>(`/api/transactions/${id}/void`, {
        method: 'POST',
      })
      await refreshData()
    },
    [refreshData]
  )

  const completeCheckout = useCallback(
    async (
      items: CheckoutItem[],
      metode: 'Tunai' | 'QRIS' | 'Kasbon',
      customerName?: string,
      options?: {
        uangBayar?: number
        debtorId?: number
        debtorCatatan?: string
        clientTxId?: string
      }
    ) => {
      const total = items.reduce((sum, item) => sum + item.product.hargaJual * item.qty, 0)
      const body: Record<string, unknown> = {
        clientTxId: options?.clientTxId ?? makeClientTxId(),
        metode,
        items: items.map((i) => ({ productId: i.product.id, qty: i.qty })),
      }

      if (metode === 'Tunai') {
        body.uangBayar = options?.uangBayar ?? total
      } else if (metode === 'Kasbon') {
        if (options?.debtorId) {
          body.debtorId = options.debtorId
        } else if (customerName?.trim()) {
          body.debtorName = customerName.trim()
          if (options?.debtorCatatan?.trim()) {
            body.debtorCatatan = options.debtorCatatan.trim()
          }
        }
      }

      const res = await apiFetch<{ transaction: ApiTransaction }>('/api/transactions', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      const mapped = mapTransaction(res.transaction)
      await refreshData()
      return mapped
    },
    [refreshData]
  )

  return (
    <StoreContext.Provider
      value={{
        products,
        setProducts,
        debtors,
        setDebtors,
        transactions,
        loading,
        error,
        refreshData,
        createProduct,
        updateProduct,
        deleteProduct,
        createDebtor,
        payDebtor,
        voidTransaction,
        completeCheckout,
      }}
    >
      {children}
    </StoreContext.Provider>
  )
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore harus dipakai di dalam StoreProvider.')
  return ctx
}