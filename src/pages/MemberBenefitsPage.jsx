import { Link } from "react-router-dom"
import { useAuth } from "../context/AuthContext"

function MemberBenefitsPage() {
  const { user } = useAuth()

  return (
    <div className="min-h-screen bg-slate-950 text-white selection:bg-amber-400 selection:text-slate-900">
      <div className="absolute inset-0 overflow-hidden">
        <div className="noise-overlay" />
      </div>
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col gap-10 px-4 pb-16 pt-10 sm:px-6 lg:px-10">
        <header className="space-y-3">
          <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">Membership</p>
          <h1 className="text-4xl font-bold leading-tight text-white sm:text-5xl">
            Unlimited grooming with one monthly fee.
          </h1>
          <p className="text-lg text-white/70">
            Stay fresh all month. Members pay a flat subscription and get unlimited haircuts plus priority booking.
          </p>
        </header>

        <section className="grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
          <h2 className="text-2xl font-semibold text-white">What you get</h2>
          <ul className="space-y-3 text-white/80">
            <li>- Unlimited haircuts, beard trims, and touch-ups all month.</li>
            <li>- Priority scheduling with your preferred barber.</li>
            <li>- Member-only slots during peak hours.</li>
            <li>- Exclusive product perks and early access offers.</li>
          </ul>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-amber-300/20 bg-amber-400/10 p-4 text-sm text-amber-100">
              <p className="font-semibold text-amber-200">Flat monthly rate</p>
              <p>Pay once per month and visit as often as you like.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-4 text-sm text-white/80">
              <p className="font-semibold text-white">Priority access</p>
              <p>Skip the waitlist; members jump to reserved slots.</p>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-3">
            <Link
              className="rounded-full bg-amber-400 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-300"
              state={user ? undefined : { redirectTo: "/member/dashboard" }}
              to={user ? "/reserve" : "/member"}
            >
              {user ? "Start booking" : "Sign in to book"}
            </Link>
            {!user && (
              <Link
                className="rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:border-white/40"
                state={{ redirectTo: "/member/dashboard" }}
                to="/member"
              >
                Sign in to join
              </Link>
            )}
            <Link
              className="rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:border-white/40"
              to="/"
            >
              Back to Home
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}

export default MemberBenefitsPage
