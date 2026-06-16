import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { API_BASE_URL } from "../config/api"
import { useAuth } from "../context/AuthContext"

const serviceSeed = [
  {
    service_id: null,
    id: "premium-haircut",
    name: "Premium Haircut",
    description: "Signature cut with hot towel finish and styling consultation.",
    duration: "45 min",
    price: "IDR 75K",
    image:
      "https://images.unsplash.com/photo-1503951458645-643d53bfd90f?auto=format&fit=crop&w=900&q=80",
  },
  {
    service_id: null,
    id: "beard-detail",
    name: "Beard Detail",
    description: "Sharp lines, nourishing oil treatment, and hot towel service.",
    duration: "30 min",
    price: "IDR 55K",
    image:
      "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=900&q=80",
  },
  {
    service_id: null,
    id: "full-grooming",
    name: "Full Grooming",
    description: "Complete package: haircut, beard trim, and facial cleanse.",
    duration: "75 min",
    price: "IDR 120K",
    image:
      "https://images.unsplash.com/photo-1507048331197-7d4ac70811cf?auto=format&fit=crop&w=900&q=80",
  },
  {
    service_id: null,
    id: "express-style",
    name: "Express Style",
    description: "Quick refresh for busy days with styling product finish.",
    duration: "25 min",
    price: "IDR 45K",
    image:
      "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=80",
  },
]

const steps = [
  { id: 1, label: "Select Service" },
  { id: 2, label: "Choose Barber" },
  { id: 3, label: "Date & Time" },
  { id: 4, label: "Details & Confirm" },
]

function ReservationFlowPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [selectedService, setSelectedService] = useState(null)
  const [selectedBarber, setSelectedBarber] = useState(null)
  const [selectedDate, setSelectedDate] = useState("")
  const [selectedTime, setSelectedTime] = useState("")
  const [details, setDetails] = useState({ name: "", email: "", phone: "" })
  const [services, setServices] = useState(serviceSeed)
  const [servicesLoading, setServicesLoading] = useState(false)
  const [servicesError, setServicesError] = useState("")
  const [barbers, setBarbers] = useState([])
  const [barberError, setBarberError] = useState("")
  const [barberLoading, setBarberLoading] = useState(false)
  const [availableSlots, setAvailableSlots] = useState([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [slotsError, setSlotsError] = useState("")
  const [bookingError, setBookingError] = useState("")
  const [bookingSuccess, setBookingSuccess] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const backHomeTarget = user ? "/member/dashboard" : "/"
  const backHomeLabel = user ? "Back to Dashboard" : "Back to Home"
  const availableTimes = useMemo(() => {
    return (availableSlots || [])
      .filter((slot) => slot.available)
      .map((slot) => (slot.time || "").slice(0, 5))
      .sort()
  }, [availableSlots])

  useEffect(() => {
    if (!user) {
      navigate("/member", { replace: true, state: { redirectTo: "/member/dashboard" } })
    }
  }, [navigate, user])

  useEffect(() => {
    let cancelled = false
    async function loadServicesFromApi() {
      setServicesLoading(true)
      setServicesError("")
      try {
        const res = await fetch(`${API_BASE_URL}/api/services`)
        const data = await res.json().catch(() => [])
        if (!res.ok || !Array.isArray(data)) {
          throw new Error("Failed to fetch services")
        }
        if (cancelled) return
        const visuals = serviceSeed
        const mapped = data.map((svc, idx) => ({
          service_id: svc.service_id,
          name: svc.service_name,
          description: svc.description || "No description yet.",
          duration: svc.duration_minutes ? `${svc.duration_minutes} min` : "On request",
          price: svc.price ?? 0,
          image: visuals[idx % visuals.length]?.image || visuals[0]?.image,
        }))
        setServices(mapped)
      } catch (err) {
        if (!cancelled) {
          setServicesError(err.message || "Services gagal dimuat.")
        }
      } finally {
        if (!cancelled) setServicesLoading(false)
      }
    }
    loadServicesFromApi()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function loadBarbers() {
      setBarberLoading(true)
      try {
        const res = await fetch(`${API_BASE_URL}/api/barbers`)
        const data = await res.json().catch(() => [])
        if (!res.ok || !Array.isArray(data) || !data.length) {
          throw new Error("Failed to fetch barbers")
        }
        if (cancelled) return
        const mapped = data.map((b) => ({
          id: b.barber_id,
          name: b.full_name,
          specialty: b.bio || "Available barber",
          rating: 4.8,
          avatar: b.photo_url ? `${API_BASE_URL}${b.photo_url}` : "https://via.placeholder.com/120?text=Barber",
        }))
        setBarbers(mapped)
        setBarberError("")
      } catch (err) {
        if (!cancelled) {
          setBarbers([])
          setBarberError(err.message || "Barbers gagal dimuat.")
          setSelectedBarber(null)
          setSelectedTime("")
        }
      } finally {
        if (!cancelled) setBarberLoading(false)
      }
    }
    loadBarbers()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!selectedBarber?.id || !selectedDate) {
      setAvailableSlots([])
      setSlotsError("")
      return
    }
    let cancelled = false
    const loadSlots = async () => {
      setSlotsLoading(true)
      setSlotsError("")
      try {
        const slots = await fetchSlots(selectedBarber.id, selectedDate)
        if (cancelled) return
        setAvailableSlots(slots)
      } catch (err) {
        if (cancelled) return
        setSlotsError(err.message || "Failed to load time slots")
        setAvailableSlots([])
      } finally {
        if (!cancelled) setSlotsLoading(false)
      }
    }
    loadSlots()
    return () => {
      cancelled = true
    }
  }, [selectedBarber?.id, selectedDate])

  async function fetchSlots(barberId, date) {
    const res = await fetch(`${API_BASE_URL}/api/barbers/${barberId}/time-slots?date=${date}`)
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.message || data.error || "Failed to load time slots")
    return data.slots || []
  }

  const canProceed = useMemo(() => {
    const hasService = Boolean(selectedService?.service_id)
    const hasBarber = Boolean(selectedBarber?.id)
    if (step === 1) return hasService
    if (step === 2) return hasBarber
    if (step === 3) return Boolean(hasBarber && selectedDate && selectedTime)
    return Boolean(
      details.name &&
        details.email &&
        details.phone &&
        hasService &&
        hasBarber &&
        selectedDate &&
        selectedTime,
    )
  }, [
    details.email,
    details.name,
    details.phone,
    selectedBarber,
    selectedDate,
    selectedService,
    selectedTime,
    step,
  ])

  const goNext = () => {
    if (step < steps.length && canProceed) {
      setStep((prev) => prev + 1)
    }
  }

  const goBack = () => {
    setStep((prev) => Math.max(1, prev - 1))
  }

  const handleSubmit = async () => {
    setBookingError("")
    setBookingSuccess("")
    if (!user?.token) {
      setBookingError("Silakan login terlebih dahulu.")
      return
    }
    if (!selectedService?.service_id || !selectedBarber?.id || !selectedDate || !selectedTime) {
      setBookingError("Lengkapi pilihan service, barber, tanggal, dan waktu.")
      return
    }

    setIsSubmitting(true)
    try {
      const payload = {
        barber_id: selectedBarber.id,
        slot_date: selectedDate,
        start_time: selectedTime,
        service_id: selectedService.service_id,
        total_price: Number(selectedService.price ?? 0) || 0,
      }
      const res = await fetch(`${API_BASE_URL}/api/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || data.error || "Failed to confirm booking")

      setBookingSuccess("Booking confirmed! We saved your slot.")
      setBookingError("")
      setSelectedTime("")
      const refreshedSlots = await fetchSlots(payload.barber_id, payload.slot_date).catch(() => null)
      if (refreshedSlots) {
        setAvailableSlots(refreshedSlots)
      }
    } catch (err) {
      setBookingError(err.message || "Failed to confirm booking")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white selection:bg-amber-400 selection:text-slate-900">
      <div className="absolute inset-0 overflow-hidden">
        <div className="noise-overlay" />
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 pb-16 pt-10 sm:px-6 lg:px-10">
        <header className="space-y-3">
          <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">Reservation Flow</p>
          <h1 className="text-4xl font-bold leading-tight text-white sm:text-5xl">
            Book your session in four guided steps.
          </h1>
          <p className="text-white/70">
            Move through the steps to choose your service, pick your barber, and confirm the exact date and time.
          </p>
        </header>

        <nav className="grid gap-3 sm:grid-cols-4">
          {steps.map(({ id, label }) => {
            const isActive = id === step
            const isComplete = id < step
            return (
              <div
                key={id}
                className={`rounded-2xl border px-4 py-3 text-sm transition ${
                  isActive
                    ? "border-amber-300/70 bg-amber-400/10 text-amber-200"
                    : isComplete
                    ? "border-white/10 bg-white/5 text-white"
                    : "border-white/10 bg-slate-900/60 text-white/60"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl text-base font-semibold ${
                      isActive
                        ? "bg-amber-400 text-slate-950"
                        : isComplete
                        ? "bg-emerald-400/80 text-slate-950"
                        : "bg-white/10 text-white"
                    }`}
                  >
                    {id}
                  </span>
                  <span className="font-medium">{label}</span>
                </div>
              </div>
            )
          })}
        </nav>

        <section className="rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">Step 1</p>
                <h2 className="text-3xl font-semibold text-white">Select your service</h2>
                <p className="text-white/70">Choose the package that fits your visit today.</p>
              </div>
              <div className="grid gap-6 md:grid-cols-2">
                {services.map((service, idx) => {
                  const key = service.service_id ?? service.id ?? idx
                  const active = selectedService?.service_id === service.service_id
                  return (
                    <article
                      key={key}
                      className={`group overflow-hidden rounded-2xl border transition ${
                        active
                          ? "border-amber-300/70 shadow-lg shadow-amber-400/20"
                          : "border-white/10 hover:border-white/30"
                      }`}
                    >
                      <div className="relative h-44 overflow-hidden">
                        <img
                          alt={service.name}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          src={service.image}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/20 to-transparent" />
                        <div className="absolute bottom-3 left-3 rounded-full bg-slate-950/80 px-3 py-1 text-xs text-white">
                          {service.duration}
                        </div>
                      </div>
                      <div className="space-y-3 p-5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xl font-semibold text-white">{service.name}</h3>
                          <span className="rounded-full bg-amber-400/20 px-3 py-1 text-sm font-semibold text-amber-200">
                            {displayPrice(service.price)}
                          </span>
                        </div>
                        <p className="text-sm text-white/70">{service.description}</p>
                        <button
                          className={`w-full rounded-xl px-4 py-2 text-sm font-semibold transition ${
                            active
                              ? "bg-amber-400 text-slate-950"
                              : "border border-white/20 text-white hover:border-amber-300 hover:text-amber-200"
                          }`}
                          disabled={!service.service_id}
                          onClick={() => {
                            setBookingError("")
                            setBookingSuccess("")
                            setSelectedService(service)
                          }}
                          type="button"
                        >
                          {service.service_id ? (active ? "Selected" : "Choose Service") : "Unavailable"}
                        </button>
                      </div>
                    </article>
                  )
                })}
                {!services.length && (
                  <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 text-sm text-white/70">
                    No services found.
                  </div>
                )}
              </div>
              {servicesLoading && <p className="text-sm text-white/60">Loading services...</p>}
              {servicesError && <p className="text-sm text-amber-200">{servicesError}</p>}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">Step 2</p>
                <h2 className="text-3xl font-semibold text-white">Choose your barber</h2>
                <p className="text-white/70">Tap a profile to lock in your preferred stylist.</p>
                {barberError && <p className="text-sm text-amber-200">{barberError}</p>}
                {barberLoading && <p className="text-sm text-white/60">Loading barbers...</p>}
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                {barbers.map((barber) => {
                  const active = selectedBarber?.id === barber.id
                  return (
                    <article
                      key={barber.id || barber.name}
                      className={`flex flex-col gap-4 rounded-2xl border p-5 transition ${
                        active
                          ? "border-amber-300/70 bg-amber-400/5 shadow-lg shadow-amber-400/20"
                          : "border-white/10 bg-slate-900/40 hover:border-white/30"
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <img
                          alt={barber.name}
                          className="h-16 w-16 rounded-full object-cover ring-2 ring-amber-300/60"
                          src={barber.avatar}
                        />
                        <div>
                          <h3 className="text-xl font-semibold text-white">{barber.name}</h3>
                          <p className="text-sm text-white/60">{barber.specialty}</p>
                          <p className="text-sm text-amber-200">* {Number(barber.rating ?? 4.8).toFixed(1)} / 5.0</p>
                        </div>
                      </div>
                      <button
                        className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                          active
                            ? "bg-amber-400 text-slate-950"
                            : "border border-white/20 text-white hover:border-amber-300 hover:text-amber-200"
                        }`}
                        disabled={!barber.id}
                        onClick={() => {
                          setBookingError("")
                          setBookingSuccess("")
                          setSelectedBarber(barber)
                          setSelectedTime("")
                        }}
                        type="button"
                      >
                        {barber.id ? (active ? "Selected" : "Choose Barber") : "Unavailable"}
                      </button>
                    </article>
                  )
                })}
                {!barbers.length && (
                  <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 text-sm text-white/70">
                    No barbers found.
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div>
                <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">Step 3</p>
                <h2 className="text-3xl font-semibold text-white">Pick date & time</h2>
                <p className="text-white/70">
                  Select a date first, then choose an available time slot that works for you.
                </p>
              </div>
              <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
                <div className="space-y-3 rounded-2xl border border-white/10 bg-slate-900/50 p-5">
                  <label className="text-sm text-white/80">
                    Date
                    <input
                      className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/80 px-4 py-3 text-white outline-none transition focus:border-amber-300 focus:ring-2 focus:ring-amber-300/30"
                      min={new Date().toISOString().split("T")[0]}
                      onChange={(e) => {
                        setBookingError("")
                        setBookingSuccess("")
                        setSlotsError("")
                        setSelectedDate(e.target.value)
                        setSelectedTime("")
                      }}
                      type="date"
                      value={selectedDate}
                    />
                  </label>
                </div>
                <div className="space-y-3 rounded-2xl border border-white/10 bg-slate-900/50 p-5">
                  <p className="text-sm font-semibold text-white">Available times</p>
                  {!selectedBarber ? (
                    <p className="text-sm text-white/60">Pick a barber to see time slots.</p>
                  ) : !selectedDate ? (
                    <p className="text-sm text-white/60">Pick a date to see available time slots.</p>
                  ) : slotsLoading ? (
                    <p className="text-sm text-white/60">Loading slots...</p>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                        {availableTimes.map((time) => {
                          const active = selectedTime === time
                          return (
                            <button
                              key={time}
                              className={`rounded-full border px-3 py-2 text-sm transition ${
                                active
                                  ? "border-amber-300 bg-amber-400 text-slate-950"
                                  : "border-white/15 text-white hover:border-amber-300 hover:text-amber-200"
                              }`}
                              disabled={false}
                              onClick={() => {
                                setBookingError("")
                                setBookingSuccess("")
                                setSelectedTime(time)
                              }}
                              type="button"
                            >
                              {displayHour(time)}
                            </button>
                          )
                        })}
                      </div>
                      {!availableTimes.length && !slotsError && (
                        <p className="text-sm text-white/60">All times are closed for this date.</p>
                      )}
                    </div>
                  )}
                  {slotsError && <p className="text-sm text-amber-200">{slotsError}</p>}
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <div>
                <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">Step 4</p>
                <h2 className="text-3xl font-semibold text-white">Your details & summary</h2>
                <p className="text-white/70">Confirm your booking info. We will send updates to your WhatsApp/email.</p>
              </div>
              <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
                <form className="space-y-4 rounded-2xl border border-white/10 bg-slate-900/50 p-6">
                  <label className="form-field">
                    <span>Name</span>
                    <input
                      onChange={(e) => setDetails((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="Your full name"
                      type="text"
                      value={details.name}
                    />
                  </label>
                  <label className="form-field">
                    <span>Email</span>
                    <input
                      onChange={(e) => setDetails((prev) => ({ ...prev, email: e.target.value }))}
                      placeholder="you@email.com"
                      type="email"
                      value={details.email}
                    />
                  </label>
                  <label className="form-field">
                    <span>Phone / WhatsApp</span>
                    <input
                      onChange={(e) => setDetails((prev) => ({ ...prev, phone: e.target.value }))}
                      placeholder="+62 ..."
                      type="tel"
                      value={details.phone}
                    />
                  </label>
                </form>
                <div className="space-y-3 rounded-2xl border border-white/10 bg-slate-900/50 p-6">
                  <h3 className="text-lg font-semibold text-white">Reservation summary</h3>
                  <div className="space-y-3 text-sm text-white/80">
                    <SummaryRow label="Service" value={selectedService?.name || "Not set"} />
                    <SummaryRow label="Duration" value={selectedService?.duration || "Not set"} />
                    <SummaryRow
                      label="Price"
                      value={selectedService ? displayPrice(selectedService.price) : "Not set"}
                    />
                    <SummaryRow label="Barber" value={selectedBarber?.name || "Not set"} />
                    <SummaryRow label="Date" value={selectedDate || "Not set"} />
                    <SummaryRow label="Time" value={selectedTime || "Not set"} />
                  </div>
                  {bookingError && <p className="text-sm text-amber-200">{bookingError}</p>}
                  {bookingSuccess && <p className="text-sm text-emerald-200">{bookingSuccess}</p>}                  <div className="rounded-xl border border-amber-300/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
                    Need adjustments? Use Back to change any detail before confirming.
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-white/60">
            Step {step} of {steps.length}
          </div>
          <div className="flex flex-wrap gap-3">
            {step > 1 && (
              <button
                className="rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:border-white/40"
                onClick={goBack}
                type="button"
              >
                Back
              </button>
            )}
            {step < steps.length && (
              <button
                className={`rounded-xl px-6 py-3 text-sm font-semibold transition ${
                  canProceed
                    ? "bg-amber-400 text-slate-950 hover:bg-amber-300"
                    : "cursor-not-allowed bg-white/10 text-white/60"
                }`}
                disabled={!canProceed}
                onClick={goNext}
                type="button"
              >
                Continue
              </button>
            )}
            {step === steps.length && (
              <button
                className={`rounded-xl px-6 py-3 text-sm font-semibold transition ${
                  canProceed
                    ? "bg-emerald-400 text-slate-950 hover:bg-emerald-300"
                    : "cursor-not-allowed bg-white/10 text-white/60"
                }`}
                disabled={!canProceed || isSubmitting}
                onClick={handleSubmit}
                type="button"
              >
                {isSubmitting ? "Confirming..." : "Confirm Reservation"}
              </button>
            )}
            <Link
              className="rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:border-white/40"
              to={backHomeTarget}
            >
              {backHomeLabel}
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

function SummaryRow({ label, value }) {
  return (
    <div className="flex justify-between rounded-lg bg-white/5 px-3 py-2">
      <span className="text-white/60">{label}</span>
      <span className="text-white font-medium">{value}</span>
    </div>
  )
}

function displayPrice(value) {
  if (value == null) return "IDR -"
  const numeric = Number(value)
  if (Number.isFinite(numeric)) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(numeric)
  }
  return value
}

function displayHour(time) {
  const parsed = typeof time === "number" ? time : Number((time || "0").toString().slice(0, 2))
  if (!Number.isFinite(parsed)) return time
  const hourValue = parsed
  const suffix = hourValue >= 12 ? "PM" : "AM"
  const normalized = ((hourValue + 11) % 12) + 1
  return `${normalized}:00 ${suffix}`
}

export default ReservationFlowPage

