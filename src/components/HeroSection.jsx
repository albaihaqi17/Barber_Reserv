import { Link } from "react-router-dom"
import { useAuth } from "../context/AuthContext"

const heroStats = ["500+ Happy Clients", "4 Master Barbers", "5 Years of Craft"]
const availabilitySlots = ["09:00", "11:30", "14:00", "16:30", "19:00"]

function HeroSection() {
  const { user } = useAuth()
  const isLoggedIn = Boolean(user)
  const reserveTarget = isLoggedIn ? "/reserve" : "/member"
  const reserveState = isLoggedIn ? undefined : { redirectTo: "/member/dashboard" }

  return (
    <section className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
      <div className="space-y-6">
        <p className="text-sm uppercase tracking-[0.4em] text-amber-300/80">
          Experience Barbershop 2.0
        </p>
        <h1 className="text-4xl font-bold leading-tight text-white sm:text-5xl">
          Modern grooming crafted for those who want to stand out.
        </h1>
        <p className="text-lg text-white/70">
          Plan your visit, choose a master barber, and enjoy premium treatments inside an intimate
          studio. Everything is orchestrated through one intuitive dashboard built for reliability.
        </p>
        <div className="flex flex-wrap gap-4">
          <Link
            className="rounded-full bg-amber-400 px-6 py-3 font-semibold text-slate-950 transition hover:bg-amber-300"
            state={reserveState}
            to={reserveTarget}
          >
            Reserve Now
          </Link>
          <button className="rounded-full border border-white/20 px-6 py-3 font-semibold text-white transition hover:border-white/60">
            Explore Services
          </button>
        </div>
        <div className="grid gap-6 sm:grid-cols-3">
          {heroStats.map((stat, index) => (
            <div
              key={stat}
              className="rounded-2xl border border-white/10 bg-white/5 px-4 py-6 text-center text-sm text-white/70"
            >
              <p className="text-2xl font-semibold text-white">0{index + 1}</p>
              <p>{stat}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl shadow-amber-400/10 backdrop-blur">
        <div className="rounded-2xl bg-gradient-to-br from-amber-500 to-slate-900 p-6 text-slate-950">
          <p className="text-sm uppercase tracking-widest text-white/80">Next Slot</p>
          <h3 className="mt-2 text-3xl font-bold text-white">11.30 AM</h3>
          <p className="text-sm text-white/80">Barber Rio Santoso</p>
          <div className="mt-6 space-y-4 text-white">
            <div className="flex justify-between text-sm">
              <span>Client</span>
              <span>Bagus Mahendra</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Service</span>
              <span>Full Grooming</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Duration</span>
              <span>75 minutes</span>
            </div>
          </div>
        </div>
        <div className="mt-6 rounded-2xl border border-white/10 bg-slate-900/60 p-4 text-sm text-white/70">
          <p className="font-semibold text-white">Today's Availability</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {availabilitySlots.map((slot) => (
              <span key={slot} className="rounded-full border border-white/10 px-3 py-1">
                {slot}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export default HeroSection
