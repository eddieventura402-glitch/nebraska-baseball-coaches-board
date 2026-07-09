import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { NavLink, Navigate } from 'react-router-dom'
import { useAppData } from '../context/AppDataContext'
import { AGE_GROUPS, DIVISIONS, REGIONS, CONTACT_METHODS, PROFILE_COLORS } from '../data/mockData'
import { Label, TextInput, Select, HelperText } from '../components/FormField'
import TeamAutocomplete from '../components/TeamAutocomplete'
import ColorPicker from '../components/ColorPicker'

const emptyDraft = {
  name: '',
  teamName: '',
  ageGroup: '',
  division: '',
  region: '',
  city: '',
  phone: '',
  email: '',
  contactPref: [],
  profileColor: PROFILE_COLORS[0].hex,
  role: 'coach',
  verificationLink: '',
  password: '',
  confirmPassword: '',
}

const ADMIN_EMAILS = (import.meta.env.VITE_ADMIN_EMAILS || '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean)

export default function SignUp() {
  const { user, myProfile, authLoading, signUpWithPassword, submitSignup, isApprovedMember, isPending, isAdmin } = useAppData()
  const [draft, setDraft] = useState(emptyDraft)
  const [submitted, setSubmitted] = useState(null)
  const [needsEmailConfirmation, setNeedsEmailConfirmation] = useState(false)
  const [infoMessage, setInfoMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const isBootstrapAdmin = ADMIN_EMAILS.includes((user?.email || '').toLowerCase())

  function set(field, value) {
    setDraft((d) => ({ ...d, [field]: value }))
  }

  function toggleContactPref(method) {
    setDraft((d) => ({
      ...d,
      contactPref: d.contactPref.includes(method)
        ? d.contactPref.filter((m) => m !== method)
        : [...d.contactPref, method],
    }))
  }

  async function handleCreateAccount(e) {
    e.preventDefault()
    setSubmitting(true)
    setErrorMessage('')
    setInfoMessage('')
    setNeedsEmailConfirmation(false)

    if (!draft.email.trim()) {
      setErrorMessage('Enter your email address.')
      setSubmitting(false)
      return
    }

    if ((draft.password || '').length < 8) {
      setErrorMessage('Use a password with at least 8 characters.')
      setSubmitting(false)
      return
    }

    if (draft.password !== draft.confirmPassword) {
      setErrorMessage('Your passwords do not match.')
      setSubmitting(false)
      return
    }

    try {
      const result = await signUpWithPassword({ email: draft.email, password: draft.password })
      if (result?.needsEmailConfirmation) {
        setNeedsEmailConfirmation(true)
        setInfoMessage(`Account created for ${draft.email}. Confirm your email if Supabase requires it, then sign in with your password.`)
      }
    } catch (error) {
      setErrorMessage(error.message || 'Could not create your account right now.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSubmitting(true)
    setErrorMessage('')

    try {
      const result = await submitSignup({
        ...draft,
        email: user?.email || draft.email,
        role: isBootstrapAdmin ? 'admin' : draft.role,
        teamName: isBootstrapAdmin ? (draft.teamName || 'Nebraska Baseball Coaches Board') : draft.teamName,
        ageGroup: isBootstrapAdmin ? 'Admin' : draft.ageGroup,
        division: isBootstrapAdmin ? 'Admin' : draft.division,
        region: isBootstrapAdmin ? 'Admin' : draft.region,
        city: isBootstrapAdmin ? (draft.city || 'Nebraska') : draft.city,
        phone: isBootstrapAdmin ? (draft.phone || 'Hidden') : draft.phone,
        contactPref: isBootstrapAdmin ? ['email'] : draft.contactPref,
      })
      setSubmitted(result)
    } catch (error) {
      setErrorMessage(error.message || 'Could not submit your profile.')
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

  if (submitted || isPending) {
    const activeProfile = submitted || myProfile
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <div className="panel rounded-xl p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-[var(--color-primary)]/10">
            <CheckCircle2 size={28} className="text-[var(--color-primary)]" />
          </div>
          <h1 className="mt-4 text-3xl font-extrabold text-[var(--color-fg)]">
            {activeProfile?.role === 'admin' ? 'Admin account created' : 'Submitted for approval'}
          </h1>
          <p className="mt-3 text-gray-600">
            {activeProfile?.role === 'admin'
              ? <>Thanks, {activeProfile?.name}. Your admin account for <strong>{activeProfile?.teamName}</strong> is ready.</>
              : <>Thanks, {activeProfile?.name}. Your profile for <strong>{activeProfile?.teamName}</strong> is now in the admin queue. You'll be able to post and appear in search once it's approved.</>}
          </p>
          <p className="mt-4 text-sm text-gray-500">
            {activeProfile?.role === 'admin'
              ? 'This account is treated as the initial board administrator and does not appear in the coach directory.'
              : 'An admin will review the team link you submitted, like a USSSA page, Facebook page, or team website, before approving. Your contact info stays hidden from anyone who is not approved.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            {activeProfile?.role === 'admin' ? (
              <NavLink to="/admin" className="btn-primary px-5 py-3 text-base">
                Open admin
              </NavLink>
            ) : (
              <NavLink to="/profile" className="btn-primary px-5 py-3 text-base">
                View profile
              </NavLink>
            )}
            <NavLink to="/games" className="btn-secondary px-5 py-3 text-base">
              Browse board
            </NavLink>
          </div>
        </div>
      </div>
    )
  }

  if (isApprovedMember && myProfile) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <div className="panel rounded-xl p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-[var(--color-primary)]/10">
            <CheckCircle2 size={28} className="text-[var(--color-primary)]" />
          </div>
          <h1 className="mt-4 text-3xl font-extrabold text-[var(--color-fg)]">
            {myProfile.role === 'admin' ? 'Admin account active' : 'You are approved'}
          </h1>
          <p className="mt-3 text-gray-600">
            {myProfile.role === 'admin'
              ? <>Your admin account for <strong>{myProfile.teamName}</strong> is already active.</>
              : <>Your coach profile for <strong>{myProfile.teamName}</strong> is already active. You can post to the board and use approved-member areas now.</>}
          </p>
          <p className="mt-4 text-sm text-gray-500">
            There is nothing else to fill out here because this account has already been set up.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            {myProfile.role === 'admin' ? (
              <NavLink to="/admin" className="btn-primary px-5 py-3 text-base">
                Open admin
              </NavLink>
            ) : (
              <NavLink to="/profile" className="btn-primary px-5 py-3 text-base">
                My profile
              </NavLink>
            )}
            <NavLink to="/games" className="btn-secondary px-5 py-3 text-base">
              Browse board
            </NavLink>
          </div>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--color-primary)]">Coach access</p>
        <h1 className="mt-1 text-3xl font-extrabold text-[var(--color-fg)] sm:text-4xl">Verify your email first</h1>
        <p className="mt-2 leading-7 text-gray-600">
          Create your account with an email and password first, then finish your profile.
        </p>

        <form onSubmit={handleCreateAccount} className="panel mt-8 space-y-5 rounded-xl p-6 sm:p-8">
          <div>
            <Label htmlFor="accessEmail" required>Email address</Label>
            <TextInput
              id="accessEmail"
              type="email"
              required
              value={draft.email}
              onChange={(e) => set('email', e.target.value)}
              placeholder="coach@example.com"
            />
          </div>

          <div>
            <Label htmlFor="signupPassword" required>Password</Label>
            <TextInput
              id="signupPassword"
              type="password"
              required
              value={draft.password || ''}
              onChange={(e) => set('password', e.target.value)}
              placeholder="Create a password"
            />
            <HelperText>Use at least 8 characters.</HelperText>
          </div>

          <div>
            <Label htmlFor="signupPasswordConfirm" required>Confirm password</Label>
            <TextInput
              id="signupPasswordConfirm"
              type="password"
              required
              value={draft.confirmPassword || ''}
              onChange={(e) => set('confirmPassword', e.target.value)}
              placeholder="Re-enter your password"
            />
          </div>

          {infoMessage && <p className="rounded-lg bg-[var(--color-primary)]/8 px-4 py-3 text-sm text-[var(--color-primary)]">{infoMessage}</p>}
          {errorMessage && <p className="rounded-lg bg-[var(--color-destructive)]/10 px-4 py-3 text-sm text-[var(--color-destructive)]">{errorMessage}</p>}

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3 text-base disabled:opacity-60">
            {submitting ? 'Creating account...' : 'Create account'}
          </button>

          {(needsEmailConfirmation || infoMessage) && (
            <p className="text-center text-sm text-gray-500">
              Already created it?{' '}
              <NavLink to="/signin" className="font-bold text-[var(--color-primary)] hover:underline">
                Sign in
              </NavLink>
            </p>
          )}
        </form>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--color-primary)]">Coach access</p>
      <h1 className="mt-1 text-3xl font-extrabold text-[var(--color-fg)] sm:text-4xl">
        {isBootstrapAdmin ? 'Create your admin account' : 'Create your coach profile'}
      </h1>
      <p className="mt-2 leading-7 text-gray-600">
        {isBootstrapAdmin
          ? 'Set up the board owner account. This admin account will not appear in the public coach directory.'
          : 'Fill this out once. An admin reviews new signups before you can post or appear in search, and your contact info stays hidden from anyone who is not approved.'}
      </p>

      <form onSubmit={handleSubmit} className="panel mt-8 space-y-6 rounded-xl p-6 sm:p-8">
        {isBootstrapAdmin ? (
          <>
            <div>
              <Label htmlFor="name" required>Your name</Label>
              <TextInput id="name" required value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="Eddie Ventura" />
            </div>

            <div>
              <Label htmlFor="teamName" required>Board / organization name</Label>
              <TextInput
                id="teamName"
                required
                value={draft.teamName}
                onChange={(e) => set('teamName', e.target.value)}
                placeholder="Nebraska Baseball Coaches Board"
              />
              <HelperText>This label is for your admin account only and will not show in the public coach directory.</HelperText>
            </div>

            <div>
              <Label htmlFor="city" required>Base city</Label>
              <TextInput id="city" required value={draft.city} onChange={(e) => set('city', e.target.value)} placeholder="Omaha" />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="phone" required>Admin phone</Label>
                <TextInput id="phone" type="tel" required value={draft.phone} onChange={(e) => set('phone', e.target.value)} placeholder="402-555-0100" />
              </div>
              <div>
                <Label htmlFor="email" required>Email</Label>
                <TextInput id="email" type="email" required value={user.email || draft.email} disabled placeholder="eddie.ventura402@gmail.com" />
              </div>
            </div>

            <div>
              <Label htmlFor="verificationLink" required>Verification link</Label>
              <TextInput
                id="verificationLink"
                type="url"
                required
                value={draft.verificationLink}
                onChange={(e) => set('verificationLink', e.target.value)}
                placeholder="https://facebook.com/yourteam or https://usssa.com/..."
              />
              <HelperText>Use any real reference tied to you, your team, or the board so the admin account is backed by a real source.</HelperText>
            </div>
          </>
        ) : (
          <>
        {!isBootstrapAdmin && (
          <div>
            <Label htmlFor="role" required>I am a</Label>
            <div className="flex gap-2" role="radiogroup" aria-label="Role">
              {['coach', 'director'].map((r) => (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={draft.role === r}
                  onClick={() => set('role', r)}
                  className={`flex-1 cursor-pointer rounded-lg border px-4 py-2.5 text-sm font-bold capitalize transition-colors duration-200 ${
                    draft.role === r
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
                      : 'border-[var(--color-border)] text-gray-500 hover:bg-[var(--color-muted)]'
                  }`}
                >
                  {r === 'coach' ? 'Coach' : 'Org Director'}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <Label htmlFor="name" required>Your name</Label>
          <TextInput id="name" required value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="Jane Coach" />
        </div>

        <div>
          <Label htmlFor="teamName" required>{isBootstrapAdmin ? 'Organization / board name' : 'Team name'}</Label>
          <TeamAutocomplete
            value={draft.teamName}
            onChange={(v) => set('teamName', v)}
            placeholder={isBootstrapAdmin ? 'Nebraska Baseball Coaches Board' : 'Start typing your team name...'}
          />
          <HelperText>
            {isBootstrapAdmin
              ? 'This is just the admin account label. It will not be shown in the public coach directory.'
              : "Start typing — matching existing teams will suggest below so we don't create duplicates."}
          </HelperText>
        </div>

        {!isBootstrapAdmin && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="ageGroup" required>Age group</Label>
              <Select id="ageGroup" required value={draft.ageGroup} onChange={(e) => set('ageGroup', e.target.value)}>
                <option value="" disabled>Select...</option>
                {AGE_GROUPS.map((a) => <option key={a} value={a}>{a}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="division" required>Division</Label>
              <Select id="division" required value={draft.division} onChange={(e) => set('division', e.target.value)}>
                <option value="" disabled>Select...</option>
                {DIVISIONS.map((d) => <option key={d} value={d}>{d}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="region" required>Region</Label>
              <Select id="region" required value={draft.region} onChange={(e) => set('region', e.target.value)}>
                <option value="" disabled>Select...</option>
                {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </Select>
            </div>
          </div>
        )}

        <div>
          <Label htmlFor="city" required>{isBootstrapAdmin ? 'Base city' : 'City'}</Label>
          <TextInput id="city" required value={draft.city} onChange={(e) => set('city', e.target.value)} placeholder={isBootstrapAdmin ? 'Omaha' : 'Lincoln'} />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="phone" required>{isBootstrapAdmin ? 'Admin phone' : 'Phone'}</Label>
            <TextInput id="phone" type="tel" required value={draft.phone} onChange={(e) => set('phone', e.target.value)} placeholder="402-555-0100" />
          </div>
          <div>
            <Label htmlFor="email" required>Email</Label>
            <TextInput id="email" type="email" required value={user.email || draft.email} disabled placeholder="jane@example.com" />
          </div>
        </div>

        {!isBootstrapAdmin && (
          <div>
            <Label required>Preferred contact method(s)</Label>
            <div className="flex flex-wrap gap-2">
              {CONTACT_METHODS.map((m) => {
                const active = draft.contactPref.includes(m)
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleContactPref(m)}
                    className={`cursor-pointer rounded-lg border px-4 py-2 text-sm font-bold capitalize transition-colors duration-200 ${
                      active
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
                        : 'border-[var(--color-border)] text-gray-500 hover:bg-[var(--color-muted)]'
                    }`}
                  >
                    {m}
                  </button>
                )
              })}
            </div>
            <HelperText>This is your default. You can override it on individual posts.</HelperText>
          </div>
        )}

        <div>
          <Label required>{isBootstrapAdmin ? 'Account color' : 'Profile color'}</Label>
          <ColorPicker value={draft.profileColor} onChange={(v) => set('profileColor', v)} />
          <HelperText>
            {isBootstrapAdmin
              ? 'This is only for your internal admin account badge.'
              : 'Shows up as your visual identifier on every post — no team logo needed.'}
          </HelperText>
        </div>

        <div>
          <Label htmlFor="verificationLink" required>Verification link</Label>
          <TextInput
            id="verificationLink"
            type="url"
            required
            value={draft.verificationLink}
            onChange={(e) => set('verificationLink', e.target.value)}
            placeholder="https://usssa.com/teams/yourteam"
          />
          <HelperText>
            {isBootstrapAdmin
              ? 'Submit a link tied to you or the board, like a team site, organization page, Facebook page, or similar reference so this admin account is tied to a real source.'
              : 'Submit a link tied to your actual team, like your USSSA page, GameChanger, Facebook page, or team website, so an admin can verify you are who you say you are.'}
          </HelperText>
        </div>
          </>
        )}

        {errorMessage && <p className="rounded-lg bg-[var(--color-destructive)]/10 px-4 py-3 text-sm text-[var(--color-destructive)]">{errorMessage}</p>}

        <button type="submit" disabled={submitting} className="btn-primary w-full py-3 text-base disabled:opacity-60">
          {submitting ? 'Submitting...' : isBootstrapAdmin ? 'Create admin account' : 'Submit for approval'}
        </button>
      </form>
    </div>
  )
}
