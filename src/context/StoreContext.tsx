import React, { createContext, useContext, useEffect, useState } from 'react'

export type Product = {
  id: number
  name: string
  category: string
  hargaModal: number
  hargaJual: number
  stok: number
}

export type Debtor = {
  id: number
  nama: string
  totalHutang: number
  cicilan: number
  lunas: boolean
}

export type Transaction = {
  id: number
  tanggal: string
  barang: string
  qty: number
  total: number
  metode: 'Tunai' | 'QRIS' | 'Kasbon'
}

export type CheckoutItem = {
  product: Product
  qty: number
  total: number
}

const initialProducts: Product[] = [
  { id: 1, name: 'Beras Premium', category: 'Beras', hargaModal: 9500, hargaJual: 12000, stok: 50 },
  { id: 2, name: 'Minyak Goreng 1L', category: 'Minyak', hargaModal: 12000, hargaJual: 14500, stok: 30 },
  { id: 3, name: 'Gula Pasir 1kg', category: 'Gula', hargaModal: 10500, hargaJual: 13000, stok: 40 },
  { id: 4, name: 'Telur Ayam KG', category: 'Telur', hargaModal: 28000, hargaJual: 32000, stok: 20 },
  { id: 5, name: 'Mie Goreng Instan', category: 'Mie & Bumbu', hargaModal: 1800, hargaJual: 2500, stok: 100 },
  { id: 6, name: 'Coca-Cola 600ml', category: 'Minuman', hargaModal: 5000, hargaJual: 7000, stok: 60 },
  { id: 7, name: 'Sabun Mandi', category: 'Lain-lain', hargaModal: 3500, hargaJual: 4500, stok: 25 },
]

const initialDebtors: Debtor[] = [
  { id: 1, nama: 'Budi Santoso', totalHutang: 150000, lunas: false, cicilan: 0 },
  { id: 2, nama: 'Siti Aminah', totalHutang: 85000, lunas: true, cicilan: 85000 },
  { id: 3, nama: 'Andi Wijaya', totalHutang: 200000, lunas: false, cicilan: 0 },
  { id: 4, nama: 'Rina Fitri', totalHutang: 60000, lunas: true, cicilan: 60000 },
]

const initialTransactions: Transaction[] = [
  { id: 1, tanggal: '2024-01-15', barang: 'Beras Premium', qty: 2, total: 24000, metode: 'Tunai' },
  { id: 2, tanggal: '2024-01-15', barang: 'Minyak Goreng 1L', qty: 1, total: 14500, metode: 'Kasbon' },
  { id: 3, tanggal: '2024-01-14', barang: 'Gula Pasir 1kg', qty: 3, total: 39000, metode: 'Tunai' },
  { id: 4, tanggal: '2024-01-14', barang: 'Telur Ayam KG', qty: 1, total: 32000, metode: 'Kasbon' },
  { id: 5, tanggal: '2024-01-13', barang: 'Mie Goreng Instan', qty: 5, total: 12500, metode: 'Tunai' },
  { id: 6, tanggal: '2024-01-13', barang: 'Coca-Cola 600ml', qty: 2, total: 14000, metode: 'Kasbon' },
]

const STORAGE_KEYS = {
  products: 'kasir_warung_products_v1',
  debtors: 'kasir_warung_debtors_v1',
  transactions: 'kasir_warung_transactions_v1',
}

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

type StoreContextValue = {
  products: Product[]
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>
  debtors: Debtor[]
  setDebtors: React.Dispatch<React.SetStateAction<Debtor[]>>
  transactions: Transaction[]
  completeCheckout: (
    items: CheckoutItem[],
    metode: 'Tunai' | 'QRIS' | 'Kasbon',
    customerName?: string
  ) => void
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined)

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>(() =>
    loadFromStorage(STORAGE_KEYS.products, initialProducts)
  )
  const [debtors, setDebtors] = useState<Debtor[]>(() =>
    loadFromStorage(STORAGE_KEYS.debtors, initialDebtors)
  )
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    loadFromStorage(STORAGE_KEYS.transactions, initialTransactions)
  )

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.products, JSON.stringify(products))
    } catch {
      // ignore storage errors
    }
  }, [products])

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.debtors, JSON.stringify(debtors))
    } catch {
      // ignore storage errors
    }
  }, [debtors])

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(transactions))
    } catch {
      // ignore storage errors
    }
  }, [transactions])

  const completeCheckout = (
    items: CheckoutItem[],
    metode: 'Tunai' | 'QRIS' | 'Kasbon',
    customerName?: string
  ) => {
    const today = new Date().toISOString().slice(0, 10)
    const now = Date.now()
    const totalBelanja = items.reduce((sum, item) => sum + item.total, 0)

    setProducts((prev) =>
      prev.map((product) => {
        const bought = items.find((item) => item.product.id === product.id)
        if (!bought) return product
        return { ...product, stok: Math.max(0, product.stok - bought.qty) }
      })
    )

    const newTransactions: Transaction[] = items.map((item, idx) => ({
      id: now + idx,
      tanggal: today,
      barang: item.product.name,
      qty: item.qty,
      total: item.total,
      metode,
    }))
    setTransactions((prev) => [...newTransactions, ...prev])

    if (metode === 'Kasbon' && customerName && customerName.trim()) {
      const nama = customerName.trim()
      setDebtors((prev) => {
        const idx = prev.findIndex((d) => d.nama.toLowerCase() === nama.toLowerCase())
        if (idx >= 0) {
          return prev.map((d, i) => {
            if (i !== idx) return d
            const newTotal = d.totalHutang + totalBelanja
            return { ...d, totalHutang: newTotal, lunas: newTotal - d.cicilan <= 0 }
          })
        }
        return [
          ...prev,
          {
            id: now,
            nama,
            totalHutang: totalBelanja,
            cicilan: 0,
            lunas: false,
          },
        ]
      })
    }
  }

  return (
    <StoreContext.Provider
      value={{
        products,
        setProducts,
        debtors,
        setDebtors,
        transactions,
        completeCheckout,
      }}
    >
      {children}
    </StoreContext.Provider>
  )
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) {
    throw new Error('useStore harus digunakan di dalam StoreProvider')
  }
  return ctx
}

