import { useEffect, useMemo, useState } from "react"
import { API_BASE_URL } from "../../config/api"
import AdminShell from "./AdminShell"

const statusOptions = ["confirmed", "pending", "cancelled", "completed"]
const paymentOptions = ["unpaid", "paid", "refunded"]

function ReservationManagementPage() {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [barbers, setBarbers] = useState([])
  const [slotOptions, setSlotOptions] = useState([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [editModal, setEditModal] = useState({ open: false, booking: null })
  const [editState, setEditState] = useState({
    barberId: "",
    date: "",
    time: "",
    status: "",
    payment_status: "",
    service_id: null,
  })
  const [savingEdit, setSavingEdit] = useState(false)
  const [actionError, setActionError] = useState("")

  const adminToken = useMemo(() => localStorage.getItem("adminToken"), [])
  const authHeaders = adminToken ? { Authorization: `Bearer ${adminToken}` } : {}

  useEffect(() => {
    fetchBookings()
    fetchBarbers()
  }, [])

  async function fetchBookings() {
    setLoading(true)
    setError("")
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/bookings`, { headers: authHeaders })
      const data = await res.json().catch(() => [])
      if (!res.ok) throw new Error(data.error || data.message || "Failed to load bookings")
      setBookings(data)
    } catch (err) {
      setError(err.message || "Failed to load bookings")
    } finally {
      setLoading(false)
    }
  }

  async function fetchBarbers() {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/barbers`, { headers: authHeaders })
      const data = await res.json().catch(() => [])
      if (!res.ok) throw new Error(data.error || data.message || "Failed to load barbers")
      setBarbers(data)
    } catch {
      // ignore minor errors; modal will show fallback
    }
  }

  async function handleCancel(id) {
    if (!id) return
    const confirmCancel = window.confirm("Cancel this booking?")
    if (!confirmCancel) return
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/bookings/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || data.message || "Failed to cancel booking")
      }
      fetchBookings()
    } catch (err) {
      alert(err.message)
    }
  }

  function openEditModal(booking) {
    const currentStatus = (booking.derived_status || booking.status || "").toString().toLowerCase()
    if (currentStatus === "completed" || currentStatus === "cancelled") {
      alert("Completed or cancelled bookings cannot be edited or rescheduled.")
      return
    }
    setActionError("")
    setEditModal({ open: true, booking })
    setEditState({
      barberId: booking.barber_id,
      date: booking.slot_date,
      time: (booking.start_time || "").slice(0, 5),
      status: booking.status,
      payment_status: booking.payment_status,
      service_id: booking.service_id,
    })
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
      const res = await fetch(`${API_BASE_URL}/api/admin/barbers/${barberId}/time-slots?date=${date}`, {
        headers: authHeaders,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || data.error || "Failed to load time slots")
      const slots = Array.isArray(data.slots) ? data.slots : []
      setSlotOptions(slots.filter((s) => s.state === "available" && !s.expired))
    } catch (err) {
      setActionError(err.message || "Failed to load time slots")
      setSlotOptions([])
    } finally {
      setSlotsLoading(false)
    }
  }

  async function submitEdit() {
    if (!editModal.booking?.booking_id) return
    setSavingEdit(true)
    setActionError("")
    try {
      const payload = { service_id: editState.service_id }
      if (editState.barberId && editState.date && editState.time) {
        payload.new_barber_id = editState.barberId
        payload.new_slot_date = editState.date
        payload.new_start_time = editState.time
      }
      const res = await fetch(`${API_BASE_URL}/api/admin/bookings/${editModal.booking.booking_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || data.message || "Failed to update booking")
      setEditModal({ open: false, booking: null })
      fetchBookings()
    } catch (err) {
      setActionError(err.message || "Failed to update booking")
    } finally {
      setSavingEdit(false)
    }
  }

  function renderStatusBadge(statusRaw) {
    const status = (statusRaw || "").toString().toLowerCase()
    const tone =
      status === "confirmed"
        ? "bg-emerald-400/15 text-emerald-200 border border-emerald-400/40"
        : status === "completed"
        ? "bg-amber-400/15 text-amber-200 border border-amber-300/40"
        : status === "cancelled"
        ? "bg-rose-500/15 text-rose-200 border border-rose-400/40"
        : "bg-white/10 text-white/70 border border-white/15"

    return (
      <span
        className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide ${tone}`}
      >
        {status || "-"}
      </span>
    )
  }

  function renderPaymentBadge(paymentRaw) {
    const payment = (paymentRaw || "").toString().toLowerCase()
    const tone =
      payment === "paid"
        ? "bg-emerald-400/15 text-emerald-200 border border-emerald-400/40"
        : payment === "unpaid"
        ? "bg-slate-700/60 text-slate-100 border border-slate-500/50"
        : payment === "refunded"
        ? "bg-amber-400/15 text-amber-200 border border-amber-300/40"
        : "bg-white/10 text-white/70 border border-white/15"

    return (
      <span
        className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide ${tone}`}
      >
        {payment || "-"}
      </span>
    )
  }

  return (
    <AdminShell description="Review, edit, and cancel reservations across all users." title="Reservation Management">
      {error && <p className="mb-3 text-sm text-rose-300">{error}</p>}
      {loading ? (
        <p className="text-sm text-slate-400">Loading bookings...</p>
      ) : (
        <div className="overflow-auto rounded-2xl border border-slate-800/80">
          <table className="min-w-full divide-y divide-slate-800 text-sm">
            <thead className="bg-slate-900/70 text-slate-300">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">ID</th>
                <th className="px-4 py-3 text-left font-semibold">Client</th>
                <th className="px-4 py-3 text-left font-semibold">Service</th>
                <th className="px-4 py-3 text-left font-semibold">Barber</th>
                <th className="px-4 py-3 text-left font-semibold">Date</th>
                <th className="px-4 py-3 text-left font-semibold">Time</th>
                <th className="px-4 py-3 text-left font-semibold">Price</th>
                <th className="px-4 py-3 text-left font-semibold">Status</th>
                <th className="px-4 py-3 text-left font-semibold">Payment</th>
                <th className="px-4 py-3 text-left font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {bookings.map((booking) => (
                <tr key={booking.booking_id} className="hover:bg-white/5">
                  <td className="px-4 py-3 text-white/70">#{booking.booking_id}</td>
                  <td className="px-4 py-3 text-white">{booking.user_name || booking.full_name}</td>
                  <td className="px-4 py-3 text-white/80">{booking.service_name}</td>
                  <td className="px-4 py-3 text-white/80">{booking.barber_name}</td>
                  <td className="px-4 py-3 text-white/80">{booking.slot_date}</td>
                  <td className="px-4 py-3 text-white/80">{booking.start_time?.slice(0, 5)}</td>
                  <td className="px-4 py-3 text-amber-200">{booking.total_price || booking.price || "-"}</td>
                  <td className="px-4 py-3">{renderStatusBadge(booking.derived_status || booking.status)}</td>
                  <td className="px-4 py-3">{renderPaymentBadge(booking.payment_status)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {(() => {
                        const status = (booking.derived_status || booking.status || "").toString().toLowerCase()
                        const disabled = status === "completed" || status === "cancelled"
                        return (
                          <>
                            <button
                              className={`text-xs font-semibold transition ${
                                disabled
                                  ? "cursor-not-allowed text-slate-500"
                                  : "text-amber-300 hover:text-amber-200"
                              }`}
                              disabled={disabled}
                              onClick={() => !disabled && openEditModal(booking)}
                              title={disabled ? "Completed or cancelled bookings cannot be edited" : "Edit or reschedule"}
                              type="button"
                            >
                              Edit/Reschedule
                            </button>
                            <button
                              className={`text-xs font-semibold transition ${
                                disabled ? "cursor-not-allowed text-slate-500" : "text-rose-300 hover:text-rose-200"
                              }`}
                              disabled={disabled}
                              onClick={() => !disabled && handleCancel(booking.booking_id)}
                              title={disabled ? "Completed bookings cannot be cancelled" : "Cancel booking"}
                              type="button"
                            >
                              Cancel
                            </button>
                          </>
                        )
                      })()}
                    </div>
                  </td>
                </tr>
              ))}
              {!bookings.length && (
                <tr>
                  <td className="px-4 py-3 text-white/70" colSpan={10}>
                    No bookings found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {editModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-amber-400/30 bg-slate-900 p-6 shadow-[0_0_40px_rgba(245,158,11,0.2)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-amber-400">Edit</p>
                <h2 className="text-2xl font-semibold text-white">Edit / Reschedule</h2>
                <p className="text-sm text-slate-400">Update status or move to a new slot.</p>
              </div>
              <button
                className="text-sm font-semibold text-slate-400 transition hover:text-white"
                onClick={() => setEditModal({ open: false, booking: null })}
              >
                Close
              </button>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <label className="text-sm font-medium text-white">
                Status
                <div className="mt-2 flex items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-sm text-slate-400">
                  <span className="rounded-full border border-slate-700 px-3 py-1 text-[12px] font-semibold uppercase text-slate-300">
                    Status
                  </span>
                  <span className="text-slate-200">{editState.status || "-"}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">Status is managed by the system.</p>
              </label>
              <label className="text-sm font-medium text-white">
                Payment Status
                <div className="mt-2 flex items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-sm text-slate-400">
                  <span className="rounded-full border border-slate-700 px-3 py-1 text-[12px] font-semibold uppercase text-slate-300">
                    Payment
                  </span>
                  <span className="text-slate-200">{editState.payment_status || "-"}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">Payment status is managed by the system.</p>
              </label>
              <label className="text-sm font-medium text-white">
                Barber
                <select
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                  value={editState.barberId}
                  onChange={(e) => {
                    const value = e.target.value
                    setEditState((prev) => ({ ...prev, barberId: value, time: "" }))
                    loadSlots(value, editState.date)
                  }}
                >
                  <option value="">Select barber</option>
                  {barbers.map((b) => (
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
                  value={editState.date}
                  onChange={(e) => {
                    const value = e.target.value
                    setEditState((prev) => ({ ...prev, date: value, time: "" }))
                    loadSlots(editState.barberId, value)
                  }}
                />
              </label>
              <div className="md:col-span-2">
                <p className="text-sm font-medium text-white">Time</p>
                {slotsLoading ? (
                  <p className="mt-2 text-xs text-slate-400">Loading slots...</p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {slotOptions.map((slot) => {
                      const active = editState.time === slot.time
                      return (
                        <button
                          key={slot.time}
                          className={`rounded-full border px-3 py-2 text-xs font-semibold transition ${
                            active
                              ? "border-amber-300 bg-amber-400 text-slate-900"
                              : "border-white/15 text-white hover:border-amber-300 hover:text-amber-200"
                          }`}
                          onClick={() => setEditState((prev) => ({ ...prev, time: slot.time }))}
                          type="button"
                        >
                          {slot.time}
                        </button>
                      )
                    })}
                    {!slotOptions.length && <p className="text-xs text-slate-400">Select barber/date to load slots.</p>}
                  </div>
                )}
              </div>
            </div>

            {actionError && <p className="mt-3 text-sm text-rose-300">{actionError}</p>}

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-amber-300 disabled:opacity-60"
                disabled={savingEdit}
                onClick={submitEdit}
                type="button"
              >
                {savingEdit ? "Saving..." : "Save changes"}
              </button>
              <button
                className="rounded-2xl border border-slate-700 px-6 py-3 text-sm font-semibold text-white transition hover:border-slate-500"
                onClick={() => setEditModal({ open: false, booking: null })}
                type="button"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  )
}

export default ReservationManagementPage
