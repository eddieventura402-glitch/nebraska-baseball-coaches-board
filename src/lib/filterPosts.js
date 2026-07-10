export function filterPosts(posts, { query, filters, profileById }) {
  const q = query?.trim().toLowerCase()

  return posts.filter((post) => {
    const profile = profileById(post.profileId)
    // Tryout/tournament posts don't collect their own division/region/city — fall back to the poster's
    // profile so those filters aren't silent no-ops on feeds where the post itself lacks the field.
    const division = post.division ?? profile?.division
    const region = post.region ?? profile?.region
    const city = post.city ?? profile?.city

    if (filters.ageGroup && post.ageGroup !== filters.ageGroup) return false
    if (filters.division && division !== filters.division) return false
    if (filters.region && region !== filters.region) return false
    if (filters.city && !(city ?? '').toLowerCase().includes(filters.city.toLowerCase())) return false

    if (q) {
      const haystack = `${profile?.teamName ?? ''} ${profile?.name ?? ''}`.toLowerCase()
      if (!haystack.includes(q)) return false
    }

    return true
  })
}

export function filterProfiles(profiles, { query, filters }) {
  const q = query?.trim().toLowerCase()

  return profiles.filter((profile) => {
    if (filters.ageGroup && profile.ageGroup !== filters.ageGroup) return false
    if (filters.division && profile.division !== filters.division) return false
    if (filters.region && profile.region !== filters.region) return false
    if (filters.city && !profile.city.toLowerCase().includes(filters.city.toLowerCase())) return false

    if (q) {
      const haystack = `${profile.teamName} ${profile.name} ${profile.city}`.toLowerCase()
      if (!haystack.includes(q)) return false
    }

    return true
  })
}

export function daysUntil(dateStr) {
  const target = new Date(`${dateStr}T00:00:00`)
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const diffMs = target.getTime() - now.getTime()
  return Math.round(diffMs / (1000 * 60 * 60 * 24))
}

export function formatVenue(post) {
  const complexAndField = post.fieldLabel ? `${post.complexName} — ${post.fieldLabel}` : post.complexName
  return post.city ? `${complexAndField}, ${post.city}` : complexAndField
}

export function formatDateTime(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return d.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}
