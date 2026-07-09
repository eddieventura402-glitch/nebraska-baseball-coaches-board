import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { NavLink, Navigate, useNavigate } from 'react-router-dom'
import { useAppData } from '../context/AppDataContext'
import { Label, TextInput, HelperText } from '../components/FormField'

const ADMIN_EMAILS = (import.meta.env.VITE_ADMIN_EMAILS || '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean)

export default function SignIn() {
  const { user, myProfile, authLoading, signInWithPassword, isAdmin } = useAppData()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setSubmitting(true)
    setErrorMessage('')

    try {
      const result = await signInWithPassword({ email, password })
      const nextUser = result?.user || result?.session?.user || null

      if (!nextUser) {
        throw new Error('Sign-in did not complete. Check your email/password and try again.')
      }

      const normalizedEmail = email.trim().toLowerCase()
      navigate(ADMIN_EMAILS.includes(normalizedEmail) ? '/admin' : '/profile', { replace: true })
    } catch (error) {
      setErrorMessage(error.message || 'Could not sign you in.')
    } finally {
      setSubmitting(false)
    }
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <div className="panel rounded-xl p-8">
          <h1 className="text-3xl font-extrabold text-[var(--color-fg)]">Loading access</h1>
          <p className="mt-3 text-gray-600">Checking your sign-in status.</p>
        </div>
      </div>
    )
  }

  if (user && isAdmin) {
    return <Navigate to="/admin" replace />
  }

  if (user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <div className="panel rounded-xl p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-[var(--color-primary)]/10">
            <CheckCircle2 size={28} className="text-[var(--color-primary)]" />
          </div>
          <h1 className="mt-4 text-3xl font-extrabold text-[var(--color-fg)]">You are signed in</h1>
          <p className="mt-3 text-gray-600">
            Signed in as <strong>{user.email}</strong>
            {myProfile?.teamName ? <> for <strong>{myProfile.teamName}</strong></> : null}.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <NavLink to="/profile" className="btn-primary px-5 py-3 text-base">
              My profile
            </NavLink>
            {!myProfile && (
              <NavLink to="/signup" className="btn-secondary px-5 py-3 text-base">
                Finish setup
              </NavLink>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--color-primary)]">Member access</p>
      <h1 className="mt-1 text-3xl font-extrabold text-[var(--color-fg)] sm:text-4xl">Sign in</h1>
      <p className="mt-2 leading-7 text-gray-600">
        Sign in with your email and password.
      </p>

      <form onSubmit={handleSubmit} className="panel mt-8 space-y-5 rounded-xl p-6 sm:p-8" noValidate>
        <div>
          <Label htmlFor="signinEmail" required>Email address</Label>
          <TextInput
            id="signinEmail"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <HelperText>Use the same email tied to your coach, director, or admin account.</HelperText>
        </div>

        <div>
          <Label htmlFor="signinPassword" required>Password</Label>
          <TextInput
            id="signinPassword"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
          />
        </div>

        {errorMessage && <p className="rounded-lg bg-[var(--color-destructive)]/10 px-4 py-3 text-sm text-[var(--color-destructive)]">{errorMessage}</p>}

        <button type="submit" disabled={submitting} className="btn-primary w-full py-3 text-base disabled:opacity-60">
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </div>
  )
}
