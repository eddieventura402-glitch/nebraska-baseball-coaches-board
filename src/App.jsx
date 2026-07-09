import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import { AppDataProvider } from './context/AppDataContext'
import Navbar from './components/Navbar'
import Home from './pages/Home'
import SignIn from './pages/SignIn'
import SignUp from './pages/SignUp'
import Profile from './pages/Profile'
import AdminQueue from './pages/AdminQueue'
import GamesFeed from './pages/GamesFeed'
import FallBallFeed from './pages/FallBallFeed'
import TryoutsFeed from './pages/TryoutsFeed'
import TournamentFeed from './pages/TournamentFeed'
import HowItWorks from './pages/HowItWorks'
import Directory from './pages/Directory'
import PrivacyPolicy from './pages/PrivacyPolicy'

function App() {
  return (
    <AppDataProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/signin" element={<SignIn />} />
              <Route path="/signup" element={<SignUp />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/admin" element={<AdminQueue />} />
              <Route path="/games" element={<GamesFeed />} />
              <Route path="/fall-ball" element={<FallBallFeed />} />
              <Route path="/tryouts" element={<TryoutsFeed />} />
              <Route path="/tournaments" element={<TournamentFeed />} />
              <Route path="/directory" element={<Directory />} />
              <Route path="/how-it-works" element={<HowItWorks />} />
              <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            </Routes>
          </main>
          <footer className="border-t border-white/45 bg-white/28 backdrop-blur-xl">
            <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 text-sm text-gray-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p>Nebraska Baseball Coaches Board</p>
              <div className="flex flex-wrap items-center gap-4">
                <NavLink to="/how-it-works" className="transition hover:text-[var(--color-fg)]">
                  How It Works
                </NavLink>
                <NavLink to="/privacy-policy" className="transition hover:text-[var(--color-fg)]">
                  Privacy Policy
                </NavLink>
              </div>
            </div>
          </footer>
        </div>
      </BrowserRouter>
    </AppDataProvider>
  )
}

export default App
