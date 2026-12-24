import React from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/Button'
import { Input } from '@/components/Input'

export const LoginPage = () => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault()
    // Placeholder: auth will be integrated in Tahap 2
    if (!email || !password) {
      setError('Harap isi email dan kata sandi')
      return
    }
    setError(null)
    // Navigate to kasir page after successful dummy login
    navigate('/kasir')
  }

  return (
    <div className="min-h-screen bg-background p-6 flex items-center justify-center">
      <div className="bg-white rounded-lg border border-border p-8 max-w-md w-full shadow-sm">
        <h2 className="text-2xl font-bold mb-6">Masuk ke Kasir</h2>

        {error && (
          <div className="bg-red-100 text-red-800 rounded px-3 py-2 mb-4">
            {error}
          </div>
        )}

        <form className="space-y-4" onSubmit={handleLogin}>
          <div>
            <label className="block text-sm font-medium mb-2">Email</label>
            <Input
              type="email"
              placeholder="Masukkan email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Kata Sandi</label>
            <Input
              type="password"
              placeholder="Masukkan kata sandi"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <Button type="submit" className="w-full">
            Masuk
          </Button>
        </form>
      </div>
    </div>
  )
}