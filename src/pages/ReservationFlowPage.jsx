import { useEffect, useMemo, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { API_BASE_URL } from "../config/api"
import { useAuth } from "../context/AuthContext"
import { downloadBlob } from "../utils/downloadFile"

const steps = [
  { id: 1, label: "Select Service" },
  { id: 2, label: "Choose Barber" },
  { id: 3, label: "Date & Time" },
  { id: 4, label: "Details & Confirm" },
]

function ReservationFlowPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [step, setStep] = useState(1)
  const [services, setServices] = useState([])
  const [serviceError, setServiceError] = useState("")
  const [selectedService, setSelectedService] = useState(null)
  const [selectedBarber, setSelectedBarber] = useState(null)
  const [selectedDate, setSelectedDate] = useState("")
  const [selectedTime, setSelectedTime] = useState("")
  const [timeSlots, setTimeSlots] = useState([])
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [slotError, setSlotError] = useState("")
  const [details, setDetails] = useState({ name: "", email: "", phone: "" })
  const [barbers, setBarbers] = useState([])
  const [barberError, setBarberError] = useState("")
  const [profile, setProfile] = useState({ loading: true, data: null, error: "" })
  const [paymentOption, setPaymentOption] = useState("cashier")
  const backHomeTarget = user ? "/member/dashboard" : "/"
  const backHomeLabel = user ? "Back to Dashboard" : "Back to Home"

  const formatPrice = (price) => {
    if (price === null || price === undefined || Number.isNaN(Number(price))) return "IDR -"
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(
      Number(price),
    )
  }

  useEffect(() => {
    if (!user) {
      navigate("/member", { replace: true, state: { redirectTo: "/member/dashboard" } })
    }
  }, [navigate, user])

  useEffect(() => {
    if (!user?.token) {
      setProfile({ loading: false, data: null, error: "Not authenticated" })
      return
    }
    let cancelled = false
    async function loadProfile() {
      setProfile((prev) => ({ ...prev, loading: true, error: "" }))
      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${user.token}` },
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.error || "Failed to load profile")
        if (!cancelled) {
          setProfile({ loading: false, data: data, error: "" })
          setDetails({
            name: data.full_name || "",
            email: data.email || "",
            phone: data.phone_number || "",
          })
        }
      } catch (err) {
        if (!cancelled) setProfile({ loading: false, data: null, error: err.message || "Failed to load profile" })
      }
    }
    loadProfile()
    return () => {
      cancelled = true
    }
  }, [user?.token])

  useEffect(() => {
    let cancelled = false
    async function loadServices() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/services`)
        const data = await res.json().catch(() => [])
        if (!res.ok) throw new Error("Failed to fetch services")
        if (cancelled) return
        setServices(data)
        setServiceError("")
      } catch (err) {
        if (!cancelled) {
          setServices([])
          setServiceError("Services gagal dimuat.")
        }
      }
    }
    loadServices()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function loadBarbers() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/barbers`)
        const data = await res.json().catch(() => [])
        if (!res.ok) {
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
          setBarberError("Barbers gagal dimuat.")
        }
      }
    }
    loadBarbers()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    setSelectedTime("")
  }, [selectedBarber, selectedDate])

  useEffect(() => {
    let cancelled = false
    async function loadSlots() {
      if (!selectedBarber?.id || !selectedDate) {
        setTimeSlots([])
        setSlotError("")
        return
      }
      setLoadingSlots(true)
      setSlotError("")
      try {
        const res = await fetch(`${API_BASE_URL}/api/barbers/${selectedBarber.id}/time-slots?date=${selectedDate}`)
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error("Failed to fetch time slots")
        if (cancelled) return
        setTimeSlots(Array.isArray(data.slots) ? data.slots : [])
      } catch (err) {
        if (!cancelled) {
          setTimeSlots([])
          setSlotError("Jam tersedia gagal dimuat.")
        }
      } finally {
        if (!cancelled) setLoadingSlots(false)
      }
    }
    loadSlots()
    return () => {
      cancelled = true
    }
  }, [selectedBarber?.id, selectedDate])

  const canProceed = useMemo(() => {
    if (step === 1) return Boolean(selectedService)
    if (step === 2) return Boolean(selectedBarber)
    if (step === 3) return Boolean(selectedDate && selectedTime)
    return Boolean(selectedService && selectedBarber && selectedDate && selectedTime && profile.data)
  }, [profile.data, selectedBarber, selectedDate, selectedService, selectedTime, step])

  const goNext = () => {
    if (step < steps.length && canProceed) {
      setStep((prev) => prev + 1)
    }
  }

  const goBack = () => {
    setStep((prev) => Math.max(1, prev - 1))
  }

  const handleSubmit = async () => {
    if (!user?.token) {
      navigate("/member", { replace: true })
      return
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          barber_id: selectedBarber?.id,
          service_id: selectedService?.service_id,
          slot_date: selectedDate,
          start_time: selectedTime,
          total_price: selectedService?.price ?? 0,
          payment_option: paymentOption,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || data.error || "Failed to create booking")
      if (data.receipt_url) {
        try {
          await downloadBlob(data.receipt_url, `receipt-booking-${data.payment_id || data.booking_id || "latest"}.pdf`, user.token)
        } catch {
          // ignore download failure
        }
      }
      alert("Reservation confirmed.")
      navigate("/member/dashboard")
    } catch (err) {
      alert(err.message || "Failed to create booking")
    }
  }

  const groupedSlots = useMemo(() => {
    const groups = { morning: [], afternoon: [], evening: [] }
    timeSlots.forEach((slot) => {
      const hour = Number(slot.time.split(":")[0])
      if (hour >= 9 && hour < 12) groups.morning.push(slot)
      else if (hour >= 12 && hour < 17) groups.afternoon.push(slot)
      else if (hour >= 17 && hour <= 21) groups.evening.push(slot)
    })
    return groups
  }, [timeSlots])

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
                {serviceError && <p className="text-sm text-amber-200">{serviceError}</p>}
              </div>
              <div className="grid gap-6 md:grid-cols-2">
                {services.map((service) => {
                  const active = selectedService?.service_id === service.service_id
                  return (
                    <article
                      key={service.service_id}
                      className={`group overflow-hidden rounded-2xl border transition ${
                        active
                          ? "border-amber-300/70 shadow-lg shadow-amber-400/20"
                          : "border-white/10 hover:border-white/30"
                      }`}
                    >
                      <div className="space-y-3 p-5">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-xs uppercase tracking-[0.3em] text-amber-300/80">
                              {service.duration_minutes ? `${service.duration_minutes} min` : "On request"}
                            </p>
                            <h3 className="text-xl font-semibold text-white">{service.service_name}</h3>
                          </div>
                          <span className="rounded-full bg-amber-400/20 px-3 py-1 text-sm font-semibold text-amber-200">
                            {formatPrice(service.price)}
                          </span>
                        </div>
                        <p className="text-sm text-white/70">
                          {service.description || "Detailed service description coming soon."}
                        </p>
                        <button
                          className={`w-full rounded-xl px-4 py-2 text-sm font-semibold transition ${
                            active
                              ? "bg-amber-400 text-slate-950"
                              : "border border-white/20 text-white hover:border-amber-300 hover:text-amber-200"
                          }`}
                          onClick={() => setSelectedService(service)}
                          type="button"
                        >
                          {active ? "Selected" : "Choose Service"}
                        </button>
                      </div>
                    </article>
                  )
                })}
                {!services.length && (
                  <div className="col-span-full rounded-2xl border border-white/10 bg-slate-900/40 p-5 text-sm text-slate-300">
                    No services available.
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">Step 2</p>
                <h2 className="text-3xl font-semibold text-white">Choose your barber</h2>
                <p className="text-white/70">Tap a profile to lock in your preferred stylist.</p>
                {barberError && <p className="text-sm text-amber-200">{barberError}</p>}
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                {barbers.map((barber) => {
                  const active = selectedBarber?.id === barber.id
                  return (
                    <article
                      key={barber.id}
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
                          <p className="text-sm text-amber-200">* {barber.rating.toFixed(1)} / 5.0</p>
                        </div>
                      </div>
                      <button
                        className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                          active
                            ? "bg-amber-400 text-slate-950"
                            : "border border-white/20 text-white hover:border-amber-300 hover:text-amber-200"
                        }`}
                        onClick={() => setSelectedBarber(barber)}
                        type="button"
                      >
                        {active ? "Selected" : "Choose Barber"}
                      </button>
                    </article>
                  )
                })}
                {!barbers.length && (
                  <div className="col-span-full rounded-2xl border border-white/10 bg-slate-900/50 p-5 text-sm text-slate-300">
                    No barbers available.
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
                    <p className="text-sm text-white/60">Choose a barber first to see their availability.</p>
                  ) : !selectedDate ? (
                    <p className="text-sm text-white/60">Pick a date to see available time slots.</p>
                  ) : (
                    <div className="space-y-4">
                      {slotError && <p className="text-sm text-amber-200">{slotError}</p>}
                      {loadingSlots && <p className="text-sm text-white/60">Loading slots...</p>}
                      {!loadingSlots && !slotError && !timeSlots.length ? (
                        <p className="text-sm text-white/60">No slots available for this date.</p>
                      ) : null}
                      {["morning", "afternoon", "evening"].map((period) => {
                        const slots = groupedSlots[period]
                        if (!slots.length) return null
                        return (
                          <div key={period} className="space-y-2">
                            <p className="text-xs uppercase tracking-[0.3em] text-amber-300/80">{period}</p>
                            <div className="flex flex-wrap gap-2">
                              {slots.map((slot) => {
                                const active = selectedTime === slot.time
                                const isExpired = !!slot.expired
                                const disabled = isExpired || !slot.available
                                return (
                                  <button
                                    key={slot.time}
                                    className={`rounded-full border px-3 py-2 text-sm transition ${
                                      isExpired
                                        ? "border-white/10 text-white/30"
                                        : active
                                        ? "border-amber-300 bg-amber-400 text-slate-950"
                                        : disabled
                                        ? "border-white/10 text-white/30"
                                        : "border-white/15 text-white hover:border-amber-300 hover:text-amber-200"
                                    }`}
                                    disabled={disabled}
                                    onClick={() => !disabled && setSelectedTime(slot.time)}
                                    type="button"
                                  >
                                    {slot.time}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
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
                <div className="space-y-4 rounded-2xl border border-white/10 bg-slate-900/50 p-6">
                  {profile.loading ? (
                    <p className="text-sm text-white/70">Loading profile...</p>
                  ) : profile.error ? (
                    <p className="text-sm text-rose-300">{profile.error}</p>
                  ) : (
                    <>
                      <label className="form-field">
                        <span>Name</span>
                        <input disabled placeholder="Your full name" type="text" value={details.name} readOnly />
                      </label>
                      <label className="form-field">
                        <span>Email</span>
                        <input disabled placeholder="you@email.com" type="email" value={details.email} readOnly />
                      </label>
                      <label className="form-field">
                        <span>Phone / WhatsApp</span>
                        <input disabled placeholder="+62 ..." type="tel" value={details.phone} readOnly />
                      </label>
                    </>
                  )}
                </div>
                <div className="space-y-3 rounded-2xl border border-white/10 bg-slate-900/50 p-6">
                  <h3 className="text-lg font-semibold text-white">Reservation summary</h3>
                  <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-slate-900/60 p-3 text-sm text-white/80">
                    <p className="font-semibold text-white">Payment method</p>
                    <div className="flex flex-wrap gap-3">
                      <label className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold ${paymentOption === "cashier" ? "border-amber-300 bg-amber-400/10 text-amber-100" : "border-white/10 text-white/70"}`}>
                        <input
                          checked={paymentOption === "cashier"}
                          className="accent-amber-400"
                          name="paymentOption"
                          onChange={() => setPaymentOption("cashier")}
                          type="radio"
                        />
                        Pay at cashier
                      </label>
                      <label className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold ${paymentOption === "gateway" ? "border-amber-300 bg-amber-400/10 text-amber-100" : "border-white/10 text-white/70"}`}>
                        <input
                          checked={paymentOption === "gateway"}
                          className="accent-amber-400"
                          name="paymentOption"
                          onChange={() => setPaymentOption("gateway")}
                          type="radio"
                        />
                        Pay online (dummy)
                      </label>
                    </div>
                  </div>
                  <div className="space-y-3 text-sm text-white/80">
                    <SummaryRow label="Service" value={selectedService?.service_name || "Not set"} />
                    <SummaryRow label="Duration" value={selectedService?.duration_minutes ? `${selectedService.duration_minutes} min` : "Not set"} />
                    <SummaryRow label="Price" value={selectedService ? formatPrice(selectedService.price) : "Not set"} />
                    <SummaryRow label="Barber" value={selectedBarber?.name || "Not set"} />
                    <SummaryRow label="Date" value={selectedDate || "Not set"} />
                    <SummaryRow label="Time" value={selectedTime || "Not set"} />
                  </div>
                  <div className="rounded-xl border border-amber-300/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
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
                disabled={!canProceed}
                onClick={handleSubmit}
                type="button"
              >
                Confirm Reservation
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

export default ReservationFlowPage
