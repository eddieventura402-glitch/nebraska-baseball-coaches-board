import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  initialApprovedProfiles,
  initialPendingProfiles,
  initialGamePosts,
  initialTryoutPosts,
  initialTournamentPosts,
  initialFallBallPosts,
} from '../data/mockData'
import { supabase, supabaseConfigured } from '../lib/supabase'

const AppDataContext = createContext(null)

const ADMIN_EMAILS = (import.meta.env.VITE_ADMIN_EMAILS || '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean)

function isBootstrapAdminEmail(email) {
  return ADMIN_EMAILS.includes((email || '').trim().toLowerCase())
}

function buildVirtualAdminProfile(user) {
  return {
    id: user.id,
    email: user.email,
    name: 'Admin',
    teamName: 'Nebraska Baseball Coaches Board',
    ageGroup: 'Admin',
    division: 'Admin',
    region: 'Admin',
    city: 'Hidden',
    phone: 'Hidden',
    contactPref: ['email'],
    profileColor: '#1E3A8A',
    role: 'admin',
    status: 'approved',
    verificationLink: window.location.origin,
    createdAt: null,
    updatedAt: null,
  }
}

function camelizeProfile(profile) {
  if (!profile) return null
  return {
    ...profile,
    teamName: profile.team_name,
    ageGroup: profile.age_group,
    profileColor: profile.profile_color,
    contactPref: profile.contact_pref || [],
    verificationLink: profile.verification_link,
    createdAt: profile.created_at,
    updatedAt: profile.updated_at,
  }
}

function camelizePost(post) {
  if (!post) return null
  return {
    ...post,
    profileId: post.profile_id,
    postType: post.post_type,
    complexName: post.complex_name,
    fieldLabel: post.field_label,
    fieldAddress: post.field_address,
    eventDate: post.event_date,
    expirationDate: post.expiration_date,
    teamsNeeded: post.teams_needed,
    contactOverride: post.contact_override,
    signupLink: post.signup_link,
    createdAt: post.created_at,
    updatedAt: post.updated_at,
  }
}

function decamelizeProfileInput(profile, user, existingProfile) {
  const isBootstrapAdmin = isBootstrapAdminEmail(user?.email || profile.email)

  return {
    id: user.id,
    email: user.email || profile.email,
    name: profile.name.trim(),
    team_name: profile.teamName.trim(),
    age_group: profile.ageGroup,
    division: profile.division,
    region: profile.region,
    city: profile.city.trim(),
    phone: profile.phone.trim(),
    contact_pref: profile.contactPref,
    profile_color: profile.profileColor,
    role: existingProfile?.role || (isBootstrapAdmin ? 'admin' : profile.role || 'coach'),
    status: existingProfile?.status || (isBootstrapAdmin ? 'approved' : 'pending'),
    verification_link: profile.verificationLink.trim(),
  }
}

function decamelizePostInput(post, currentProfileId) {
  return {
    profile_id: currentProfileId,
    type: post.type,
    post_type: post.postType || null,
    title: post.title || null,
    age_group: post.ageGroup,
    division: post.division || null,
    region: post.region || null,
    city: post.city || null,
    complex_name: post.complexName || null,
    field_label: post.fieldLabel || null,
    field_address: post.fieldAddress || null,
    event_date: post.eventDate || null,
    expiration_date: post.expirationDate || null,
    teams_needed: Number.isFinite(post.teamsNeeded) ? post.teamsNeeded : null,
    contact_override: post.contactOverride || null,
    signup_link: post.signupLink || null,
    notes: post.notes || '',
    status: post.status || 'active',
  }
}

function buildMockState() {
  const approvedProfiles = initialApprovedProfiles
  const pendingProfiles = initialPendingProfiles
  const bannedProfiles = []
  const currentProfileId = null

  const profileLookup = new Map(
    [...approvedProfiles, ...pendingProfiles, ...bannedProfiles].map((profile) => [profile.id, profile])
  )

  return {
    session: null,
    user: null,
    myProfile: null,
    approvedProfiles,
    pendingProfiles,
    bannedProfiles,
    currentProfileId,
    gamePosts: initialGamePosts,
    tryoutPosts: initialTryoutPosts,
    tournamentPosts: initialTournamentPosts,
    fallBallPosts: initialFallBallPosts,
    isApprovedMember: false,
    isAdmin: false,
    isPending: false,
    authLoading: false,
    dataLoading: false,
    lastError: '',
    profileById: (id) => profileLookup.get(id) || null,
  }
}

export function AppDataProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [myProfile, setMyProfile] = useState(null)
  const [approvedProfiles, setApprovedProfiles] = useState([])
  const [pendingProfiles, setPendingProfiles] = useState([])
  const [bannedProfiles, setBannedProfiles] = useState([])
  const [gamePosts, setGamePosts] = useState([])
  const [tryoutPosts, setTryoutPosts] = useState([])
  const [tournamentPosts, setTournamentPosts] = useState([])
  const [fallBallPosts, setFallBallPosts] = useState([])
  const [authLoading, setAuthLoading] = useState(supabaseConfigured)
  const [dataLoading, setDataLoading] = useState(supabaseConfigured)
  const [lastError, setLastError] = useState('')
  const refreshRequestRef = useRef(0)
  const initializedSessionRef = useRef(false)

  const loadPosts = useCallback(async () => {
    if (!supabase) return

    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) throw error

    const posts = (data || []).map(camelizePost)
    setGamePosts(posts.filter((post) => post.type === 'game'))
    setTryoutPosts(posts.filter((post) => post.type === 'tryout'))
    setTournamentPosts(posts.filter((post) => post.type === 'tournament'))
    setFallBallPosts(posts.filter((post) => post.type === 'fallball'))
  }, [])

  const loadDirectoryProfiles = useCallback(async () => {
    if (!supabase) return

    const { data, error } = await supabase
      .from('board_profiles')
      .select('*')
      .order('team_name', { ascending: true })

    if (error) throw error

    setApprovedProfiles(
      (data || [])
        .map(camelizeProfile)
        .filter((profile) => !isBootstrapAdminEmail(profile?.email))
    )
  }, [])

  const loadSelfProfile = useCallback(async (activeUser) => {
    if (!supabase || !activeUser) {
      setMyProfile(null)
      return null
    }

    if (isBootstrapAdminEmail(activeUser.email)) {
      const adminProfile = buildVirtualAdminProfile(activeUser)
      setMyProfile(adminProfile)
      return adminProfile
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', activeUser.id)
      .maybeSingle()

    if (error) throw error

    const profile = camelizeProfile(data)
    setMyProfile(profile)
    return profile
  }, [])

  const loadAdminProfiles = useCallback(async (profile) => {
    if (!supabase || !profile || profile.role !== 'admin' || profile.status !== 'approved') {
      setPendingProfiles([])
      setBannedProfiles([])
      return
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) throw error

    const profiles = (data || []).map(camelizeProfile)
    const visibleProfiles = profiles.filter((entry) => !isBootstrapAdminEmail(entry?.email))
    setPendingProfiles(visibleProfiles.filter((entry) => entry.status === 'pending'))
    setBannedProfiles(visibleProfiles.filter((entry) => entry.status === 'banned'))
  }, [])

  const refreshAllData = useCallback(async (activeUser = user) => {
    if (!supabaseConfigured) return

    const requestId = ++refreshRequestRef.current
    setDataLoading(true)
    setLastError('')

    if (activeUser && isBootstrapAdminEmail(activeUser.email)) {
      setMyProfile((current) => current || buildVirtualAdminProfile(activeUser))
    }

    try {
      const [postsResult, directoryResult, profileResult] = await Promise.allSettled([
        loadPosts(),
        loadDirectoryProfiles(),
        loadSelfProfile(activeUser),
      ])

      const errors = []

      if (postsResult.status === 'rejected') {
        errors.push(postsResult.reason?.message || 'Could not load posts.')
      }

      if (directoryResult.status === 'rejected') {
        errors.push(directoryResult.reason?.message || 'Could not load directory.')
      }

      let profile = null
      if (profileResult.status === 'fulfilled') {
        profile = profileResult.value
      } else {
        errors.push(profileResult.reason?.message || 'Could not load your profile.')
      }

      if (!profile && activeUser && isBootstrapAdminEmail(activeUser.email)) {
        profile = buildVirtualAdminProfile(activeUser)
        setMyProfile(profile)
      }

      if (profile?.role === 'admin' && profile?.status === 'approved') {
        try {
          await loadAdminProfiles(profile)
        } catch (error) {
          setPendingProfiles([])
          setBannedProfiles([])
          errors.push(error.message || 'Could not load admin queue.')
        }
      }

      if (errors.length > 0 && requestId === refreshRequestRef.current) {
        setLastError(errors[0])
      }
    } catch (error) {
      if (requestId === refreshRequestRef.current) {
        setLastError(error.message || 'Unable to load board data.')
      }
    } finally {
      if (requestId === refreshRequestRef.current) {
        setDataLoading(false)
      }
    }
  }, [loadAdminProfiles, loadDirectoryProfiles, loadPosts, loadSelfProfile, user])

  useEffect(() => {
    if (!supabaseConfigured || !supabase) return undefined

    let mounted = true

    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!mounted) return
      if (error) {
        setLastError(error.message || 'Unable to restore your session.')
      }

      initializedSessionRef.current = true
      setSession(data.session || null)
      setUser(data.session?.user || null)
      setAuthLoading(false)
      await refreshAllData(data.session?.user || null)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!initializedSessionRef.current) return
      setSession(nextSession || null)
      setUser(nextSession?.user || null)
      setAuthLoading(false)
      refreshAllData(nextSession?.user || null)
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [refreshAllData])

  const profileLookup = useMemo(() => {
    const allProfiles = [myProfile, ...approvedProfiles, ...pendingProfiles, ...bannedProfiles].filter(Boolean)
    return new Map(allProfiles.map((profile) => [profile.id, profile]))
  }, [approvedProfiles, bannedProfiles, myProfile, pendingProfiles])

  const profileById = useCallback((id) => profileLookup.get(id) || null, [profileLookup])

  const signInWithPassword = useCallback(async ({ email, password }) => {
    if (!supabase) return

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })

    if (error) throw error

    const nextSession = data.session || null
    const nextUser = data.user || nextSession?.user || null

    setSession(nextSession)
    setUser(nextUser)
    setAuthLoading(false)

    await refreshAllData(nextUser)

    return data
  }, [refreshAllData])

  const signUpWithPassword = useCallback(async ({ email, password }) => {
    if (!supabase) return null

    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        emailRedirectTo: window.location.origin,
      },
    })

    if (error) throw error

    return {
      user: data.user || null,
      session: data.session || null,
      needsEmailConfirmation: !data.session,
    }
  }, [])

  const submitSignup = useCallback(async (profileDraft) => {
    if (!supabase || !user) {
      throw new Error('You need to verify your email before submitting a profile.')
    }

    const payload = decamelizeProfileInput(profileDraft, user, myProfile)
    const { data, error } = await supabase
      .from('profiles')
      .upsert(payload, { onConflict: 'id' })
      .select('*')
      .single()

    if (error) throw error

    const profile = camelizeProfile(data)
    setMyProfile(profile)
    await refreshAllData(user)
    return profile
  }, [myProfile, refreshAllData, user])

  const createPost = useCallback(async (post) => {
    if (!supabase || !myProfile) {
      throw new Error('Only approved members can post to the board.')
    }

    if (myProfile.status !== 'approved') {
      throw new Error('Your profile still needs approval before you can post.')
    }

    const { error } = await supabase.from('posts').insert(decamelizePostInput(post, myProfile.id))
    if (error) throw error
    await refreshAllData(user)
  }, [myProfile, refreshAllData, user])

  const updatePostStatus = useCallback(async (id, status) => {
    if (!supabase) return
    const { error } = await supabase.from('posts').update({ status }).eq('id', id)
    if (error) throw error
    await refreshAllData(user)
  }, [refreshAllData, user])

  const deletePost = useCallback(async (id) => {
    if (!supabase) return
    const { error } = await supabase.from('posts').delete().eq('id', id)
    if (error) throw error
    await refreshAllData(user)
  }, [refreshAllData, user])

  const reviewProfile = useCallback(async (id, nextStatus) => {
    if (!supabase) return
    const { error } = await supabase.rpc('review_profile', {
      profile_id: id,
      next_status: nextStatus,
    })
    if (error) throw error
    await refreshAllData(user)
  }, [refreshAllData, user])

  const deleteProfile = useCallback(async (id) => {
    if (!supabase) return
    const { error } = await supabase.from('profiles').delete().eq('id', id)
    if (error) throw error
    await refreshAllData(user)
  }, [refreshAllData, user])

  const logout = useCallback(async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setSession(null)
    setUser(null)
    setMyProfile(null)
    setPendingProfiles([])
    setBannedProfiles([])
    setAuthLoading(false)
    setDataLoading(false)
  }, [])

  const mockValue = useMemo(() => {
    const mock = buildMockState()
    return {
      ...mock,
      signInWithPassword: async () => null,
      signUpWithPassword: async () => ({ user: null, session: null, needsEmailConfirmation: false }),
      refreshAllData: async () => {},
      submitSignup: async (draft) => draft,
      approveProfile: async () => {},
      denyProfile: async () => {},
      banProfile: async () => {},
      addGamePost: async () => {},
      addTryoutPost: async () => {},
      addTournamentPost: async () => {},
      addFallBallPost: async () => {},
      logout: async () => {},
      markGameFilled: async () => {},
      deleteGamePost: async () => {},
      markTryoutFilled: async () => {},
      deleteTryoutPost: async () => {},
      markTournamentFilled: async () => {},
      deleteTournamentPost: async () => {},
      markFallBallFilled: async () => {},
      deleteFallBallPost: async () => {},
    }
  }, [])

  const currentProfileId = myProfile?.id || null
  const hasBootstrapAdminAccess = isBootstrapAdminEmail(user?.email)
  const isApprovedMember = hasBootstrapAdminAccess || (myProfile?.status === 'approved' && ['coach', 'director', 'admin'].includes(myProfile?.role || ''))
  const isAdmin = hasBootstrapAdminAccess || (myProfile?.status === 'approved' && myProfile?.role === 'admin')
  const isPending = myProfile?.status === 'pending'

  const value = useMemo(
    () => ({
      session,
      user,
      myProfile,
      approvedProfiles,
      pendingProfiles,
      bannedProfiles,
      gamePosts,
      tryoutPosts,
      tournamentPosts,
      fallBallPosts,
      currentProfileId,
      authLoading,
      dataLoading,
      lastError,
      isApprovedMember,
      isAdmin,
      isPending,
      profileById,
      signInWithPassword,
      signUpWithPassword,
      refreshAllData,
      submitSignup,
      approveProfile: (id) => reviewProfile(id, 'approved'),
      denyProfile: deleteProfile,
      banProfile: (id) => reviewProfile(id, 'banned'),
      addGamePost: createPost,
      addTryoutPost: createPost,
      addTournamentPost: createPost,
      addFallBallPost: createPost,
      logout,
      markGameFilled: (id) => updatePostStatus(id, 'filled'),
      deleteGamePost: deletePost,
      markTryoutFilled: (id) => updatePostStatus(id, 'filled'),
      deleteTryoutPost: deletePost,
      markTournamentFilled: (id) => updatePostStatus(id, 'filled'),
      deleteTournamentPost: deletePost,
      markFallBallFilled: (id) => updatePostStatus(id, 'filled'),
      deleteFallBallPost: deletePost,
    }),
    [
      session,
      user,
      myProfile,
      approvedProfiles,
      pendingProfiles,
      bannedProfiles,
      gamePosts,
      tryoutPosts,
      tournamentPosts,
      fallBallPosts,
      currentProfileId,
      authLoading,
      dataLoading,
      lastError,
      isApprovedMember,
      isAdmin,
      isPending,
      profileById,
      signInWithPassword,
      signUpWithPassword,
      refreshAllData,
      submitSignup,
      reviewProfile,
      deleteProfile,
      createPost,
      logout,
      updatePostStatus,
      deletePost,
    ]
  )

  if (!supabaseConfigured) {
    return <AppDataContext.Provider value={mockValue}>{children}</AppDataContext.Provider>
  }

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}

export function useAppData() {
  const ctx = useContext(AppDataContext)
  if (!ctx) throw new Error('useAppData must be used within AppDataProvider')
  return ctx
}
