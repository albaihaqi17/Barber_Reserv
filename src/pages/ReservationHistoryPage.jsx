import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import Navbar from "../components/Navbar"
import Footer from "../components/Footer"
import { useAuth } from "../context/AuthContext"
import { API_BASE_URL } from "../config/api"

const BRAND_NAME = "Six's Seven Barbershop"

function ReservationHistoryPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [rescheduleModal, setRescheduleModal] = useState({ open: false, booking: null })
  const [resBarbers, setResBarbers] = useState([])
  const [resBarberId, setResBarberId] = useState("")
  const [resDate, setResDate] = useState("")
  const [resTime, setResTime] = useState("")
  const [slotOptions, setSlotOptions] = useState([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [actionError, setActionError] = useState("")
  const [savingReschedule, setSavingReschedule] = useState(false)

  useEffect(() => {
    if (!user) {
      navigate("/member", { replace: true })
      return
    }
    loadHistory()
    loadBarbers()
  }, [navigate, user])

  async function loadBarbers() {
    try {
      const res = await fetch(`${API_BASE_URL}/api/barbers`)
      const data = await res.json().catch(() => [])
      if (res.ok) {
        setResBarbers(data)
      }
    } catch {
      // ignore
    }
  }

  async function loadHistory() {
    setLoading(true)
    setError("")
    try {
      const res = await fetch(`${API_BASE_URL}/api/me/bookings/history`, {
        headers: { Authorization: `Bearer ${user.token}` },
      })
      const data = await res.json().catch(() => [])
      if (!res.ok) throw new Error(data.message || data.error || "Failed to load history")
      setHistory(data)
    } catch (err) {
      setError(err.message || "Failed to load history")
    } finally {
      setLoading(false)
    }
  }

  async function handleCancel(id) {
    if (!id) return
    const confirmCancel = window.confirm("Cancel this booking?")
    if (!confirmCancel) return
    try {
      const res = await fetch(`${API_BASE_URL}/api/me/bookings/${id}/cancel`, {
        method: "POST",
        headers: { Authorization: `Bearer ${user.token}` },
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.message || data.error || "Failed to cancel booking")
      }
      loadHistory()
    } catch (err) {
      alert(err.message || "Failed to cancel booking")
    }
  }

  function openReschedule(booking) {
    setActionError("")
    setRescheduleModal({ open: true, booking })
    setResBarberId(booking.barber_id || "")
    setResDate(booking.slot_date || "")
    setResTime((booking.start_time || "").slice(0, 5))
    if (booking.barber_id && booking.slot_date) {
      loadSlots(booking.barber_id, booking.slot_date)
    }
  }

  async function loadSlots(barberId, date) {
    if (!barberId || !date) {
      setSlotOptions([])
      return
    }
    setSlotsLoading(true)
    try {
      const res = await fetch(`${API_BASE_URL}/api/barbers/${barberId}/time-slots?date=${date}`)
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || data.error || "Failed to load time slots")
      const slots = Array.isArray(data.slots) ? data.slots : []
      setSlotOptions(slots.filter((s) => s.available && !s.expired))
    } catch (err) {
      setActionError(err.message || "Failed to load time slots")
      setSlotOptions([])
    } finally {
      setSlotsLoading(false)
    }
  }

  async function submitReschedule() {
    if (!rescheduleModal.booking?.booking_id || !resBarberId || !resDate || !resTime) {
      setActionError("Please select barber, date, and time")
      return
    }
    setSavingReschedule(true)
    setActionError("")
    try {
      const res = await fetch(`${API_BASE_URL}/api/me/bookings/${rescheduleModal.booking.booking_id}/reschedule`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          new_barber_id: resBarberId,
          new_slot_date: resDate,
          new_start_time: resTime,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || data.error || "Failed to reschedule booking")
      setRescheduleModal({ open: false, booking: null })
      loadHistory()
    } catch (err) {
      setActionError(err.message || "Failed to reschedule")
    } finally {
      setSavingReschedule(false)
    }
  }

  return (
    <>
      <div className="min-h-screen bg-slate-950 text-white selection:bg-amber-400 selection:text-slate-900">
        <div className="absolute inset-0 overflow-hidden">
          <div className="noise-overlay" />
        </div>
        <div className="relative z-10 mx-auto flex w-full max-w-screen-2xl flex-col gap-12 px-4 pb-16 pt-8 sm:px-6 lg:px-10 xl:px-14 2xl:px-20">
          <Navbar brandName={BRAND_NAME} />

          <main className="space-y-6 rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">History</p>
                <h1 className="text-3xl font-bold text-white">All reservations</h1>
              </div>
              <Link
                className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:border-amber-300 hover:text-amber-200"
                to="/member/dashboard"
              >
                Back to dashboard
              </Link>
            </div>
            {loading ? (
              <p className="text-sm text-white/70">Loading...</p>
            ) : error ? (
              <p className="text-sm text-rose-300">{error}</p>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-white/10">
                <table className="min-w-full divide-y divide-white/10 text-sm">
                  <thead className="bg-slate-900/60 text-white/70">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold">Service</th>
                      <th className="px-4 py-3 text-left font-semibold">Barber</th>
                      <th className="px-4 py-3 text-left font-semibold">Date</th>
                      <th className="px-4 py-3 text-left font-semibold">Time</th>
                      <th className="px-4 py-3 text-left font-semibold">Price</th>
                      <th className="px-4 py-3 text-left font-semibold">Status</th>
                      <th className="px-4 py-3 text-left font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {history.map((item) => (
                      <tr key={item.booking_id} className="hover:bg-white/5">
                        <td className="px-4 py-3 text-white">
                          <div className="font-semibold">{item.service_name}</div>
                          <div className="text-xs text-white/50">#{item.booking_id}</div>
                        </td>
                        <td className="px-4 py-3 text-white/80">{item.barber_name}</td>
                        <td className="px-4 py-3 text-white/80">{item.slot_date}</td>
                        <td className="px-4 py-3 text-white/80">{item.start_time?.slice(0, 5)}</td>
                        <td className="px-4 py-3 text-amber-200">{item.total_price || item.price || "-"}</td>
                        <td className="px-4 py-3">{renderStatusPill(item.derived_status || item.status)}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-2 text-xs font-semibold">
                            <button
                              className="rounded-full border border-rose-400/50 px-3 py-1 text-rose-200 transition hover:bg-rose-500/10"
                              disabled={(item.derived_status || item.status) === "cancelled"}
                              onClick={() => handleCancel(item.booking_id)}
                              type="button"
                            >
                              Cancel
                            </button>
                            {(item.derived_status || item.status) === "confirmed" && (
                              <button
                                className="rounded-full border border-amber-300/60 px-3 py-1 text-amber-200 transition hover:bg-amber-400/10"
                                onClick={() => openReschedule(item)}
                                type="button"
                              >
                                Reschedule
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!history.length && (
                      <tr>
                        <td className="px-4 py-3 text-white/70" colSpan={7}>
                          No reservations yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </main>
          <Footer brandName={BRAND_NAME} />
        </div>
      </div>

      {rescheduleModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-3xl border border-amber-400/30 bg-slate-900 p-6 shadow-[0_0_50px_rgba(251,191,36,0.25)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-amber-400">Reschedule</p>
                <h3 className="text-2xl font-semibold text-white">Pick new slot</h3>
              </div>
              <button
                className="text-sm font-semibold text-slate-400 transition hover:text-white"
                onClick={() => setRescheduleModal({ open: false, booking: null })}
                type="button"
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <label className="text-sm font-medium text-white">
                Barber
                <select
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                  value={resBarberId}
                  onChange={(e) => {
                    setResBarberId(e.target.value)
                    setResTime("")
                    loadSlots(e.target.value, resDate)
                  }}
                >
                  <option value="">Select barber</option>
                  {resBarbers.map((b) => (
                    <option key={b.barber_id} value={b.barber_id}>
                      {b.full_name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-sm font-medium text-white">
                Date
                <input
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                  type="date"
                  min={new Date().toISOString().split("T")[0]}
                  value={resDate}
                  onChange={(e) => {
                    setResDate(e.target.value)
                    setResTime("")
                    loadSlots(resBarberId, e.target.value)
                  }}
                />
              </label>

              <div>
                <p className="text-sm font-medium text-white">Time</p>
                {slotsLoading ? (
                  <p className="mt-2 text-xs text-white/60">Loading slots...</p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {slotOptions.map((slot) => {
                      const active = resTime === slot.time
                      return (
                        <button
                          key={slot.time}
                          className={`rounded-full border px-3 py-2 text-xs font-semibold transition ${
                            active
                              ? "border-amber-300 bg-amber-400 text-slate-900"
                              : "border-white/15 text-white hover:border-amber-300 hover:text-amber-200"
                          }`}
                          onClick={() => setResTime(slot.time)}
                          type="button"
                        >
                          {slot.time}
                        </button>
                      )
                    })}
                    {!slotOptions.length && <p className="text-xs text-white/60">No available slots.</p>}
                  </div>
                )}
              </div>

              {actionError && <p className="text-sm text-rose-300">{actionError}</p>}

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-amber-300 disabled:opacity-60"
                  disabled={savingReschedule}
                  onClick={submitReschedule}
                  type="button"
                >
                  {savingReschedule ? "Saving..." : "Confirm reschedule"}
                </button>
                <button
                  className="rounded-2xl border border-slate-700 px-6 py-3 text-sm font-semibold text-white transition hover:border-slate-500"
                  onClick={() => setRescheduleModal({ open: false, booking: null })}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default ReservationHistoryPage

function renderStatusPill(statusRaw) {
  const status = (statusRaw || "").toString().toLowerCase()
  const styles = {
    confirmed: "bg-emerald-500/15 text-emerald-100 border-emerald-400/50",
    completed: "bg-blue-500/15 text-blue-100 border-blue-400/50",
    cancelled: "bg-rose-500/15 text-rose-100 border-rose-400/50",
    pending: "bg-amber-500/15 text-amber-100 border-amber-400/50",
  }
  const cls = styles[status] || "bg-slate-800 text-slate-200 border-slate-700"
  const label = status || "n/a"
  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold capitalize ${cls}`}>
      {label}
    </span>
  )
}
