import { useEffect } from "react"
import { useNavigate } from "react-router-dom"
import Navbar from "../components/Navbar"
import Footer from "../components/Footer"
import { useAuth } from "../context/AuthContext"

const BRAND_NAME = "Six's Seven Barbershop"

function MembershipInfoPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!user) {
      navigate("/member", { replace: true })
    }
  }, [navigate, user])

  return (
    <div className="min-h-screen bg-slate-950 text-white selection:bg-amber-400 selection:text-slate-900">
      <div className="absolute inset-0 overflow-hidden">
        <div className="noise-overlay" />
      </div>
      <div className="relative z-10 mx-auto flex w-full max-w-screen-2xl flex-col gap-12 px-4 pb-16 pt-8 sm:px-6 lg:px-10 xl:px-14 2xl:px-20">
        <Navbar brandName={BRAND_NAME} />
        <main className="space-y-10">
          <section className="rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
            <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">Membership</p>
            <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">Unlock member perks</h1>
            <p className="mt-2 text-white/70">
              One simple monthly plan. Priority booking, personalized stylist notes, and member-only promos.
            </p>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-5">
                <h3 className="text-xl font-semibold text-emerald-200">What you get</h3>
                <ul className="mt-3 space-y-2 text-sm text-emerald-50/80">
                  <li>• Priority scheduling with your favorite barber</li>
                  <li>• Saved preferences and style notes</li>
                  <li>• Member-only offers and early drops</li>
                  <li>• Faster checkouts with saved details</li>
                </ul>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
                <h3 className="text-xl font-semibold text-white">Plan details</h3>
                <p className="mt-3 text-sm text-white/70">One plan, 1-month validity.</p>
                <p className="mt-4 text-3xl font-bold text-amber-300">IDR 150,000</p>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                className="rounded-full border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:border-white/40"
                onClick={() => navigate("/member/dashboard")}
                type="button"
              >
                Back to dashboard
              </button>
              <button
                className="rounded-full bg-amber-400 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-300"
                onClick={() => navigate("/membership/payment")}
                type="button"
              >
                Continue to payment
              </button>
            </div>
          </section>
        </main>
        <Footer brandName={BRAND_NAME} />
      </div>
    </div>
  )
}

export default MembershipInfoPage
