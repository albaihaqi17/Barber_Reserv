import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext"

const navItems = [
  { label: "Home", href: "#top" },
  { label: "Our Barber", href: "#reservation" },
  { label: "Service", href: "#services" },
  { label: "About", href: "#about" },
]

function Navbar({ brandName }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false)

  const isLoggedIn = Boolean(user)
  const profileLabel = isLoggedIn ? "Edit Profile" : "Sign In"
  const profileTarget = isLoggedIn ? "/member/dashboard?editProfile=1" : "/member"
  const profileState = isLoggedIn ? undefined : { redirectTo: "/member/dashboard" }
  const ctaLabel = isLoggedIn ? "Log Out" : "Book Now"
  const reserveTarget = isLoggedIn ? "/reserve" : "/member"
  const reserveState = isLoggedIn ? undefined : { redirectTo: "/member/dashboard" }

  const handleLogout = () => {
    logout()
    navigate("/member", { replace: true })
    setConfirmLogoutOpen(false)
  }

  return (
    <>
      <header
        id="home"
        className="sticky top-4 z-40 flex flex-col gap-6 rounded-3xl border border-white/15 bg-slate-950/80 px-6 py-4 shadow-2xl shadow-black/40 backdrop-blur-xl supports-[backdrop-filter:blur(0px)]:bg-slate-900/70"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-2xl font-semibold tracking-wide text-amber-400">
            {brandName}
          </div>
          <nav className="flex flex-wrap gap-4 text-sm uppercase tracking-wide text-white/80">
            {navItems.map((item) =>
              item.path ? (
                <Link
                  key={item.label}
                  className="nav-link text-white/80 hover:text-amber-300 transition-colors"
                  to={item.path}
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.href}
                  className="nav-link text-white/80 hover:text-amber-300 transition-colors"
                  href={item.href}
                >
                  {item.label}
                </a>
              ),
            )}
            <Link
              className="nav-link text-white/80 transition-colors hover:text-amber-300"
              state={profileState}
              to={profileTarget}
            >
              {profileLabel}
            </Link>
          </nav>
          {isLoggedIn ? (
            <button
              className="rounded-full bg-amber-400 px-5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-300"
              onClick={() => setConfirmLogoutOpen(true)}
              type="button"
            >
              {ctaLabel}
            </button>
          ) : (
            <Link
              className="rounded-full bg-amber-400 px-5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-300"
              state={reserveState}
              to={reserveTarget}
            >
              {ctaLabel}
            </Link>
          )}
        </div>
        <div className="grid gap-4 text-xs text-white/60 sm:grid-cols-3">
          <div>
            <p className="font-semibold text-white">Open Hours</p>
            <p>Mon - Sun | 09.00 - 21.00</p>
          </div>
          <div>
            <p className="font-semibold text-white">Location</p>
            <p>Jl. Merdeka No. 17, Bandung</p>
          </div>
          <div>
            <p className="font-semibold text-white">Contact</p>
            <p>+62 812 3456 7890</p>
          </div>
        </div>
      </header>

      {confirmLogoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl shadow-black/40">
            <p className="text-xs uppercase tracking-[0.3em] text-amber-300/80">Confirm</p>
            <h3 className="mt-2 text-xl font-semibold text-white">Log out of your account?</h3>
            <p className="mt-2 text-sm text-white/70">
              You can sign back in anytime. Reservations and history stay saved.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                className="rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:border-white/40"
                onClick={() => setConfirmLogoutOpen(false)}
                type="button"
              >
                Stay Logged In
              </button>
              <button
                className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-300"
                onClick={handleLogout}
                type="button"
              >
                Log Out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default Navbar
