import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { useAppData } from '../context/AppDataContext'
import { AGE_GROUPS, DIVISIONS, REGIONS, CONTACT_METHODS, PROFILE_COLORS } from '../data/mockData'
import { Label, TextInput, Select, HelperText } from '../components/FormField'
import ProfileColorTag from '../components/ProfileColorTag'
import ColorPicker from '../components/ColorPicker'

function buildDraft(profile) {
  return {
    name: profile?.name || '',
    teamName: profile?.teamName || '',
    ageGroup: profile?.ageGroup && profile.ageGroup !== 'Admin' ? profile.ageGroup : '',
    division: profile?.division && profile.division !== 'Admin' ? profile.division : '',
    region: profile?.region && profile.region !== 'Admin' ? profile.region : '',
    city: profile?.city && profile.city !== 'Hidden' && profile.city !== 'Nebraska' ? profile.city : '',
    phone: profile?.phone && profile.phone !== 'Hidden' ? profile.phone : '',
    contactPref: Array.isArray(profile?.contactPref) ? profile.contactPref : [],
    profileColor: profile?.profileColor || PROFILE_COLORS[0].hex,
    role: profile?.role || 'coach',
    verificationLink: profile?.verificationLink && profile.verificationLink !== window.location.origin ? profile.verificationLink : '',
    email: profile?.email || '',
  }
}

export default function Profile() {
  const { user, myProfile, authLoading, submitSignup, isAdmin } = useAppData()
  const [draft, setDraft] = useState(() => buildDraft(myProfile))
  const [saving, setSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  useEffect(() => {
    setDraft(buildDraft(myProfile))
  }, [myProfile])

  const isBootstrapAdminView = useMemo(() => isAdmin && (!myProfile || myProfile.role === 'admin'), [isAdmin, myProfile])

  function set(field, value) {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  function toggleContactPref(method) {
    setDraft((current) => ({
      ...current,
      contactPref: current.contactPref.includes(method)
        ? current.contactPref.filter((entry) => entry !== method)
        : [...current.contactPref, method],
    }))
  }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      if (isBootstrapAdminView) {
        await submitSignup({
          ...draft,
          email: user?.email || draft.email,
          name: draft.name || 'Admin',
          teamName: 'Nebraska Baseball Coaches Board',
          ageGroup: 'Admin',
          division: 'Admin',
          region: 'Admin',
          city: 'Nebraska',
          phone: 'Hidden',
          contactPref: ['email'],
          role: 'admin',
          verificationLink: window.location.origin,
        })
      } else {
        if (!draft.name.trim()) throw new Error('Enter your name.')
        if (!draft.teamName.trim()) throw new Error('Enter your team or organization name.')
        if (!draft.ageGroup) throw new Error('Choose an age group.')
        if (!draft.division) throw new Error('Choose a division.')
        if (!draft.region) throw new Error('Choose a region.')
        if (!draft.city.trim()) throw new Error('Enter your city.')
        if (!draft.phone.trim()) throw new Error('Enter a contact number.')
        if (!draft.contactPref.length) throw new Error('Choose at least one contact method.')
        if (!draft.verificationLink.trim()) throw new Error('Add your team verification link.')

        await submitSignup({
          ...draft,
          email: user?.email || draft.email,
        })
      }

      setSuccessMessage('Profile updated.')
    } catch (error) {
      setErrorMessage(error.message || 'Could not save your profile.')
    } finally {
      setSaving(false)
    }
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <div className="panel rounded-xl p-8">
          <h1 className="text-3xl font-extrabold text-[var(--color-fg)]">Loading profile</h1>
          <p className="mt-3 text-gray-600">Checking your board access.</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/signin" replace />
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--color-primary)]">
            {isBootstrapAdminView ? 'Admin account' : 'My profile'}
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-[var(--color-fg)] sm:text-4xl">
            {isBootstrapAdminView ? 'Board admin access' : 'Edit your profile'}
          </h1>
          <p className="mt-2 text-gray-600">
            {isBootstrapAdminView
              ? 'This account is your internal admin login and does not appear in the public directory.'
              : 'This is the profile attached to your posts and approval status.'}
          </p>
        </div>
        <ProfileColorTag color={draft.profileColor || '#1E3A8A'} name={draft.name || 'Account'} />
      </div>

      <form onSubmit={handleSave} className="panel space-y-6 rounded-xl p-6 sm:p-8">
        {successMessage && (
          <div className="flex items-start gap-3 rounded-lg bg-[var(--color-primary)]/8 px-4 py-3 text-sm text-[var(--color-primary)]">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            <p>{successMessage}</p>
          </div>
        )}

        {errorMessage && <p className="rounded-lg bg-[var(--color-destructive)]/10 px-4 py-3 text-sm text-[var(--color-destructive)]">{errorMessage}</p>}

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="profileName" required>Name</Label>
            <TextInput id="profileName" value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder={isBootstrapAdminView ? 'Admin' : 'Your name'} />
          </div>
          <div>
            <Label htmlFor="profileEmail">Email</Label>
            <TextInput id="profileEmail" value={user.email || draft.email} disabled />
          </div>
        </div>

        {isBootstrapAdminView ? (
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] p-5">
            <p className="text-sm font-bold uppercase tracking-[0.12em] text-[var(--color-fg)]">Admin account details</p>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              This login is reserved for internal board management. It is hidden from the coach directory, hidden from searchable team results, and opens the approval queue when you sign in.
            </p>
          </div>
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <Label htmlFor="teamName" required>Team or organization</Label>
                <TextInput id="teamName" value={draft.teamName} onChange={(e) => set('teamName', e.target.value)} placeholder="Nebraska Baseball Club 13U" />
              </div>
              <div>
                <Label htmlFor="city" required>City</Label>
                <TextInput id="city" value={draft.city} onChange={(e) => set('city', e.target.value)} placeholder="Omaha" />
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              <div>
                <Label htmlFor="ageGroup" required>Age group</Label>
                <Select id="ageGroup" value={draft.ageGroup} onChange={(e) => set('ageGroup', e.target.value)}>
                  <option value="">Select age</option>
                  {AGE_GROUPS.map((age) => <option key={age} value={age}>{age}</option>)}
                </Select>
              </div>
              <div>
                <Label htmlFor="division" required>Division</Label>
                <Select id="division" value={draft.division} onChange={(e) => set('division', e.target.value)}>
                  <option value="">Select division</option>
                  {DIVISIONS.map((division) => <option key={division} value={division}>{division}</option>)}
                </Select>
              </div>
              <div>
                <Label htmlFor="region" required>Region</Label>
                <Select id="region" value={draft.region} onChange={(e) => set('region', e.target.value)}>
                  <option value="">Select region</option>
                  {REGIONS.map((region) => <option key={region} value={region}>{region}</option>)}
                </Select>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <Label htmlFor="phone" required>Phone</Label>
                <TextInput id="phone" value={draft.phone} onChange={(e) => set('phone', e.target.value)} placeholder="402-555-1234" />
              </div>
              <div>
                <Label htmlFor="role">Role</Label>
                <Select id="role" value={draft.role} onChange={(e) => set('role', e.target.value)}>
                  <option value="coach">Coach</option>
                  <option value="director">Director</option>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="verificationLink" required>Team verification link</Label>
              <TextInput
                id="verificationLink"
                type="url"
                value={draft.verificationLink}
                onChange={(e) => set('verificationLink', e.target.value)}
                placeholder="https://..."
              />
              <HelperText>Use a USSSA page, GameChanger page, Facebook team page, or official team website.</HelperText>
            </div>

            <div>
              <Label>Preferred contact methods</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {CONTACT_METHODS.map((method) => {
                  const selected = draft.contactPref.includes(method)
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => toggleContactPref(method)}
                      className={`rounded-md border px-3 py-2 text-sm font-bold uppercase tracking-[0.08em] transition ${
                        selected
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
                          : 'border-[var(--color-border)] bg-white text-gray-600 hover:border-[var(--color-primary)]/35'
                      }`}
                    >
                      {method}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <Label>Profile color</Label>
              <ColorPicker value={draft.profileColor} onChange={(color) => set('profileColor', color)} colors={PROFILE_COLORS} />
            </div>
          </>
        )}

        <div className="flex flex-wrap justify-end gap-3">
          <button type="submit" disabled={saving} className="btn-primary px-5 py-3 text-base disabled:opacity-60">
            {saving ? 'Saving...' : 'Save profile'}
          </button>
        </div>
      </form>
    </div>
  )
}
