import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { KeyRound, ShieldCheck, Store } from 'lucide-react'
import { Button, Input } from '@/components'
import { useAuth } from '@/context/AuthContext'

type Mode = 'login' | 'setup' | 'recover'

export const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const { user, needsSetup, loading, setupOwner, login, recoverOwner, logout } = useAuth()

  const [manualMode, setManualMode] = useState<Mode | null>(null)
  const mode: Mode = needsSetup ? 'setup' : manualMode ?? 'login'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [email, setEmail] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [generatedRecoveryCode, setGeneratedRecoveryCode] = useState<string | null>(null)

  const resetMessages = () => {
    setErrorMsg('')
  }

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    resetMessages()

    if (password !== confirmPassword) {
      setErrorMsg('Konfirmasi password tidak cocok.')
      return
    }

    setSubmitting(true)
    try {
      const code = await setupOwner({
        username: username.trim(),
        password,
        email: email.trim() || undefined,
      })
      setGeneratedRecoveryCode(code)
      setPassword('')
      setConfirmPassword('')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat akun Owner.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    resetMessages()
    setSubmitting(true)
    try {
      await login({ username: username.trim(), password })
      navigate('/kasir', { replace: true })
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Login gagal.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRecoverSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    resetMessages()
    setSubmitting(true)
    try {
      const nextCode = await recoverOwner({
        username: username.trim(),
        recoveryCode: recoveryCode.trim(),
        newPassword,
      })
      setGeneratedRecoveryCode(nextCode)
      setRecoveryCode('')
      setNewPassword('')
      setManualMode('login')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Pemulihan password gagal.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
      <div className="w-full max-w-md rounded-2xl border border-border bg-[#FFFDF9] p-6 shadow-sm sm:p-7">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Store className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-foreground">Kasir Warung</h1>
            <p className="text-xs text-muted-foreground">
              {mode === 'setup'
                ? 'Setup awal akun Owner (hanya sekali)'
                : mode === 'recover'
                ? 'Pulihkan password Owner dengan kode cadangan'
                : 'Masuk memakai username & password'}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            Memeriksa status sesi...
          </div>
        ) : generatedRecoveryCode ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#DDD1BE] bg-[#FAF3E8] p-4">
              <div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-primary">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Simpan Kode Pemulihan Owner</span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Kode ini hanya ditampilkan sekali. Simpan di catatan aman untuk reset password
                Owner jika lupa di kemudian hari.
              </p>
              <div className="mt-3 rounded-lg border border-border bg-[#FFFDF9] px-3 py-2.5 text-center font-mono text-sm font-bold tracking-wider text-foreground select-all">
                {generatedRecoveryCode}
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => {
                setGeneratedRecoveryCode(null)
                navigate('/kasir', { replace: true })
              }}
            >
              Lanjut ke Kasir
            </Button>
          </div>
        ) : (
          <>
            {user && mode === 'login' && (
              <div className="mb-4 flex items-center justify-between rounded-xl border border-border bg-background/70 px-3.5 py-2.5 text-xs">
                <span>
                  Sudah login sebagai <strong className="font-semibold">{user.username}</strong> (
                  {user.role})
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('/kasir')}
                    className="font-semibold text-primary underline"
                  >
                    Kasir
                  </button>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="text-muted-foreground underline"
                  >
                    Keluar
                  </button>
                </div>
              </div>
            )}

            {mode === 'setup' && (
              <form onSubmit={handleSetupSubmit} className="space-y-3.5">
                <div>
                  <label htmlFor="setup-username" className="mb-1 block text-xs font-semibold">
                    Username Owner
                  </label>
                  <Input
                    id="setup-username"
                    type="text"
                    autoComplete="username"
                    placeholder="Contoh: owner_warung"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="setup-password" className="mb-1 block text-xs font-semibold">
                    Password (min. 8 karakter)
                  </label>
                  <Input
                    id="setup-password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="setup-confirm" className="mb-1 block text-xs font-semibold">
                    Konfirmasi Password
                  </label>
                  <Input
                    id="setup-confirm"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="setup-email" className="mb-1 block text-xs font-semibold">
                    Email Cadangan (opsional)
                  </label>
                  <Input
                    id="setup-email"
                    type="email"
                    placeholder="opsional@contoh.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                {errorMsg && (
                  <p role="alert" className="text-xs font-semibold text-destructive">
                    {errorMsg}
                  </p>
                )}

                <Button type="submit" variant="primary" size="lg" className="w-full" disabled={submitting}>
                  {submitting ? 'Menyimpan...' : 'Buat Akun Owner'}
                </Button>
              </form>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                <div>
                  <label htmlFor="login-username" className="mb-1 block text-xs font-semibold">
                    Username
                  </label>
                  <Input
                    id="login-username"
                    type="text"
                    autoComplete="username"
                    placeholder="Masukkan username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="login-password" className="mb-1 block text-xs font-semibold">
                    Password
                  </label>
                  <Input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Masukkan password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>

                {errorMsg && (
                  <p role="alert" className="text-xs font-semibold text-destructive">
                    {errorMsg}
                  </p>
                )}

                <Button type="submit" variant="primary" size="lg" className="w-full" disabled={submitting}>
                  {submitting ? 'Memproses...' : 'Masuk'}
                </Button>

                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages()
                      setManualMode('recover')
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Lupa password Owner? Pakai kode pemulihan</span>
                  </button>
                </div>
              </form>
            )}

            {mode === 'recover' && (
              <form onSubmit={handleRecoverSubmit} className="space-y-3.5">
                <div>
                  <label htmlFor="recover-username" className="mb-1 block text-xs font-semibold">
                    Username Owner
                  </label>
                  <Input
                    id="recover-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="recover-code" className="mb-1 block text-xs font-semibold">
                    Kode Pemulihan
                  </label>
                  <Input
                    id="recover-code"
                    type="text"
                    placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="recover-new-pass" className="mb-1 block text-xs font-semibold">
                    Password Baru (min. 8 karakter)
                  </label>
                  <Input
                    id="recover-new-pass"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>

                {errorMsg && (
                  <p role="alert" className="text-xs font-semibold text-destructive">
                    {errorMsg}
                  </p>
                )}

                <Button type="submit" variant="primary" size="lg" className="w-full" disabled={submitting}>
                  {submitting ? 'Memulihkan...' : 'Reset Password Owner'}
                </Button>

                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages()
                      setManualMode('login')
                    }}
                    className="min-h-[36px] text-xs font-medium text-muted-foreground hover:text-primary"
                  >
                    Kembali ke login
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default LoginPage