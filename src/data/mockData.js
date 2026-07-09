export const AGE_GROUPS = ['8U', '9U', '10U', '11U', '12U', '13U', '14U']

export const DIVISIONS = ['Rec', 'A', 'AA', 'AAA', 'Major']

export const REGIONS = [
  'Omaha Metro',
  'Lincoln/Southeast',
  'Central',
  'Panhandle/West',
  'Northeast',
]

export const CONTACT_METHODS = ['call', 'text', 'email']

export const PROFILE_COLORS = [
  { name: 'Royal Blue', hex: '#1D4ED8' },
  { name: 'Legends Navy', hex: '#1E3A8A' },
  { name: 'Sluggers Red', hex: '#DC2626' },
  { name: 'Cyclones Orange', hex: '#EA580C' },
  { name: 'Nitro Green', hex: '#16A34A' },
  { name: 'Prospects Gold', hex: '#CA8A04' },
  { name: 'Storm Teal', hex: '#0D9488' },
  { name: 'Grit Black', hex: '#18181B' },
]

export const EXISTING_TEAMS = []

let idCounter = 1000
export function nextId() {
  idCounter += 1
  return idCounter
}

export const initialApprovedProfiles = []

export const initialPendingProfiles = []

export const initialGamePosts = []

export const initialTryoutPosts = []

export const initialTournamentPosts = []

export const initialFallBallPosts = []
