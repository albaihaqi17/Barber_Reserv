import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { API_BASE_URL } from "../config/api"
import { useAuth } from "../context/AuthContext"

const placeholderAvatar = "https://via.placeholder.com/300x300?text=Barber"

function ReservationSection() {
  const { user } = useAuth()
  const isLoggedIn = Boolean(user)
  const reserveTarget = isLoggedIn ? "/reserve" : "/member"
  const reserveState = isLoggedIn ? undefined : { redirectTo: "/member/dashboard" }
  const [activeBarber, setActiveBarber] = useState(null)
  const [barbers, setBarbers] = useState([])
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false
    async function loadBarbers() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/barbers`)
        const data = await res.json().catch(() => [])
        if (!res.ok) throw new Error("Failed to load barbers")
        if (cancelled) return
        const mapped = data.map((b) => ({
          id: b.barber_id,
          name: b.full_name,
          phone: b.phone_number || "-",
          bio: b.bio || "Master stylist available for your next visit.",
          years: b.years || "",
          rating: "4.8",
          image: b.photo_url ? `${API_BASE_URL}${b.photo_url}` : placeholderAvatar,
        }))
        setBarbers(mapped)
        setError("")
      } catch (err) {
        if (!cancelled) {
          setBarbers([])
          setError("Barbers gagal dimuat. Coba refresh.")
        }
      }
    }
    loadBarbers()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section
      id="reservation"
      className="space-y-8 rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8 xl:p-10"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">Our Barbers</p>
          <h2 className="text-3xl font-bold text-white">Masters behind every cut.</h2>
          <p className="mt-3 text-white/70">
            Get to know the team before you book. Pick the style expertise that fits your visit.
          </p>
          {error && <p className="mt-2 text-sm text-amber-200">{error}</p>}
        </div>
        <Link
          className="inline-flex items-center justify-center rounded-full border border-amber-300/70 px-4 py-2 text-sm font-semibold text-amber-200 transition hover:bg-amber-400 hover:text-slate-950"
          state={reserveState}
          to={reserveTarget}
        >
          Start Reservation
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {barbers.map((barber) => (
          <article
            key={barber.id}
            className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-slate-900/50 shadow-lg shadow-black/30 transition hover:-translate-y-1 hover:border-amber-300/70 hover:shadow-amber-400/10"
          >
            <div className="relative h-40 w-full overflow-hidden">
              <img
                alt={barber.name}
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                src={barber.image}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent" />
              <div className="absolute left-3 top-3 rounded-full bg-amber-400/90 px-3 py-1 text-xs font-semibold text-slate-950">
                Rating {barber.rating}
              </div>
            </div>
            <div className="flex flex-1 flex-col gap-2 p-4">
              <h3 className="text-lg font-semibold text-white">{barber.name}</h3>
              <p className="text-sm text-slate-400 line-clamp-2">{barber.bio}</p>
              <div className="mt-auto grid grid-cols-2 gap-2 pt-3 text-xs">
                <Link
                  className="inline-flex items-center justify-center rounded-xl border border-white/20 px-3 py-2 font-semibold text-white transition hover:border-amber-300 hover:text-amber-200"
                  state={reserveState}
                  to={reserveTarget}
                >
                  Reserve
                </Link>
                <button
                  className="inline-flex items-center justify-center rounded-xl bg-amber-400 px-3 py-2 font-semibold text-slate-950 transition hover:bg-amber-300"
                  onClick={() => setActiveBarber(barber)}
                  type="button"
                >
                  Profile
                </button>
              </div>
            </div>
          </article>
        ))}
        {!barbers.length && (
          <div className="col-span-full rounded-2xl border border-white/10 bg-slate-900/40 p-6 text-sm text-slate-300">
            No barbers available yet.
          </div>
        )}
      </div>

      {activeBarber && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-3xl rounded-3xl border border-amber-400/30 bg-slate-900 p-10 shadow-[0_0_70px_rgba(245,158,11,0.25)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-amber-400">Barber Profile</p>
                <h3 className="text-3xl font-semibold text-white">{activeBarber.name}</h3>
              </div>
              <button
                className="text-sm font-semibold text-slate-400 transition hover:text-white"
                onClick={() => setActiveBarber(null)}
              >
                Close
              </button>
            </div>
            <div className="mt-8 flex flex-col gap-6 md:flex-row">
              <img
                alt={activeBarber.name}
                className="h-56 w-56 rounded-2xl object-cover ring-2 ring-amber-300/60"
                src={activeBarber.image}
              />
              <div className="space-y-3 text-base text-slate-200">
                <p className="text-amber-200 font-semibold">Phone: {activeBarber.phone}</p>
                <p className="text-white/80 leading-relaxed">{activeBarber.bio}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default ReservationSection
