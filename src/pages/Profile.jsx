import { useAppData } from '../context/AppDataContext'
import ProfileColorTag from '../components/ProfileColorTag'

export default function Profile() {
  const { myProfile, authLoading } = useAppData()
  const me = myProfile

  if (authLoading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <div className="panel rounded-xl p-8">
          <h1 className="text-3xl font-extrabold text-[var(--color-fg)]">Loading profile</h1>
          <p className="mt-3 text-gray-600">Checking your board access.</p>
        </div>
      </div>
    )
  }

  if (!me) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <div className="panel rounded-xl p-8">
          <h1 className="text-3xl font-extrabold text-[var(--color-fg)]">No active profile</h1>
          <p className="mt-3 text-gray-600">Sign up to create one, or your account may be pending/banned.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
      <div className="panel rounded-xl p-8">
        <div className="flex justify-center">
          <ProfileColorTag color={me.profileColor} name={me.name} />
        </div>
        <h1 className="mt-3 text-3xl font-extrabold text-[var(--color-fg)]">{me.teamName}</h1>
        <p className="mt-3 text-gray-600">
          {me.ageGroup} {me.division} &middot; {me.region} &middot; {me.city}
        </p>
        <p className="mt-4 text-sm text-gray-500">
          Editing is still a separate pass, but this page now reflects the real signed-in account your posts belong to.
        </p>
      </div>
    </div>
  )
}
