import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { API_BASE_URL } from "../../config/api"
import AdminShell from "./AdminShell"

const quickStats = [
  { label: "Today's Bookings", value: 18, trend: "+12%" },
  { label: "Pending Requests", value: 6, trend: "-2%" },
  { label: "Staff On Duty", value: 4, trend: "100%" },
]

const reservationSeed = [
  {
    id: "RSV-1042",
    client: "Maya Carter",
    service: "Skin Fade & Beard Trim",
    barber: "Nate Cross",
    date: "2025-12-02",
    time: "14:30",
    price: "$65",
    status: "Confirmed",
  },
  {
    id: "RSV-1043",
    client: "Leo Park",
    service: "Classic Cut",
    barber: "Victor Hale",
    date: "2025-12-02",
    time: "15:15",
    price: "$45",
    status: "Pending",
  },
  {
    id: "RSV-1044",
    client: "Sierra Miles",
    service: "Color & Style",
    barber: "Amelia Knox",
    date: "2025-12-02",
    time: "16:00",
    price: "$85",
    status: "Waitlist",
  },
  {
    id: "RSV-1045",
    client: "Derrick West",
    service: "Premium Grooming",
    barber: "Nate Cross",
    date: "2025-12-03",
    time: "11:00",
    price: "$95",
    status: "Confirmed",
  },
]

const queueSeed = [
  { id: "QUE-01", client: "Shelly Park", requested: "Classic Cut", status: "Waiting", notes: "Flexible" },
  { id: "QUE-02", client: "Jonah Reid", requested: "Beard Trim", status: "Alerted", notes: "10 min arrival" },
  { id: "QUE-03", client: "Derrick West", requested: "Skin Fade", status: "Waiting", notes: "Prefers Nate" },
]

const hours = Array.from({ length: 11 }, (_, idx) => 10 + idx) // 10 to 20

const statusOptions = ["Confirmed", "Pending", "Waitlist", "Completed", "Cancelled"]

function AdminDashboard() {
  const [managementData, setManagementData] = useState(() => ({
    reservations: reservationSeed,
    queue: queueSeed,
  }))
  const [editorState, setEditorState] = useState(null)
  const [packageEditor, setPackageEditor] = useState(null)
  const [services, setServices] = useState([])
  const [servicesLoading, setServicesLoading] = useState(false)
  const [servicesError, setServicesError] = useState("")
  const [capacityBarbers, setCapacityBarbers] = useState([])
  const [capacityDate, setCapacityDate] = useState(() => new Date().toISOString().split("T")[0])
  const [slotsByBarber, setSlotsByBarber] = useState({})
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [capacityError, setCapacityError] = useState("")
  const [slotSaving, setSlotSaving] = useState("")

  const adminToken = useMemo(() => localStorage.getItem("adminToken"), [])
  const authHeaders = adminToken ? { Authorization: `Bearer ${adminToken}` } : {}

  function openEditor(record) {
    setEditorState({ record: { ...record } })
  }

  function handleEditorChange(field, value) {
    setEditorState((prev) => (prev ? { ...prev, record: { ...prev.record, [field]: value } } : prev))
  }

  function handleSaveEditor(event) {
    event?.preventDefault()
    if (!editorState) return
    setManagementData((prev) => ({
      ...prev,
      reservations: prev.reservations.map((r) => (r.id === editorState.record.id ? editorState.record : r)),
    }))
    setEditorState(null)
  }

  function handleCancelReservation(id) {
    setManagementData((prev) => ({
      ...prev,
      reservations: prev.reservations.map((r) =>
        r.id === id ? { ...r, status: "Cancelled" } : r,
      ),
    }))
  }

  useEffect(() => {
    loadServices()
    loadCapacityBarbers()
  }, [])

  useEffect(() => {
    if (!capacityBarbers.length || !capacityDate) return
    let cancelled = false
    const loadAllSlots = async () => {
      setSlotsLoading(true)
      setCapacityError("")
      try {
        await Promise.all(
          capacityBarbers.map((barber) =>
            loadSlotsForBarber(barber.barber_id, capacityDate, { silent: true }).catch((err) => {
              if (!cancelled) {
                setCapacityError(err.message || "Failed to load time slots")
              }
            }),
          ),
        )
      } finally {
        if (!cancelled) {
          setSlotsLoading(false)
        }
      }
    }
    loadAllSlots()
    return () => {
      cancelled = true
    }
  }, [capacityBarbers, capacityDate])

  async function loadServices() {
    setServicesLoading(true)
    setServicesError("")
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/services`, { headers: authHeaders })
      const data = await res.json().catch(() => [])
      if (!res.ok) throw new Error(data.error || data.message || "Failed to load services")
      setServices(data)
    } catch (err) {
      setServicesError(err.message || "Failed to load services")
    } finally {
      setServicesLoading(false)
    }
  }

  async function loadCapacityBarbers() {
    setCapacityError("")
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/barbers`, { headers: authHeaders })
      const data = await res.json().catch(() => [])
      if (!res.ok) throw new Error(data.error || data.message || "Failed to load barbers")
      const activeBarbers = data.filter((b) => b.is_active)
      setCapacityBarbers(activeBarbers)
      if (!activeBarbers.length) {
        setSlotsByBarber({})
      }
    } catch (err) {
      setCapacityBarbers([])
      setCapacityError(err.message || "Failed to load barbers")
    }
  }

  async function loadSlotsForBarber(barberId, date, { silent = false } = {}) {
    if (!barberId || !date) return
    if (!silent) setSlotsLoading(true)
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/barbers/${barberId}/time-slots?date=${date}`, {
        headers: authHeaders,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || data.error || "Failed to load time slots")
      setSlotsByBarber((prev) => ({
        ...prev,
        [barberId]: {
          slots: data.slots || [],
          nextAvailableTime: data.nextAvailableTime ?? null,
        },
      }))
    } finally {
      if (!silent) setSlotsLoading(false)
    }
  }

  async function handleToggleSlot(barberId, time) {
    if (!capacityDate) return
    setCapacityError("")
    setSlotSaving(`${barberId}-${time}`)
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/time-slots/toggle`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ barberId, slotDate: capacityDate, startTime: time }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || data.error || "Failed to toggle slot")
      await loadSlotsForBarber(barberId, capacityDate, { silent: true })
    } catch (err) {
      setCapacityError(err.message || "Failed to toggle slot")
    } finally {
      setSlotSaving("")
    }
  }

  function getSlotInfo(barberId, time) {
    const timeLabel = typeof time === "number" ? `${time.toString().padStart(2, "0")}:00` : (time || "").slice(0, 5)
    const slots = slotsByBarber[barberId]?.slots || []
    return slots.find((slot) => slot.time === timeLabel) || { state: "closed", expired: false }
  }

  function handleNotifyQueue() {
    alert("All queued clients have been notified via WhatsApp from the assigned barber number.")
  }

  function openPackageEditor(pkg) {
    if (pkg) {
      setPackageEditor({
        record: {
          ...pkg,
          description: pkg.description ?? "",
          duration_minutes: pkg.duration_minutes ?? "",
          price: pkg.price ?? "",
          is_active: pkg.is_active ?? true,
        },
        isNew: false,
      })
    } else {
      setPackageEditor({
        record: {
          service_id: null,
          service_name: "",
          description: "",
          duration_minutes: "",
          price: "",
          is_active: true,
        },
        isNew: true,
      })
    }
  }

  function handlePackageChange(field, value) {
    setPackageEditor((prev) => (prev ? { ...prev, record: { ...prev.record, [field]: value } } : prev))
  }

  async function handleSavePackage(event) {
    event?.preventDefault()
    if (!packageEditor) return
    try {
      const payload = {
        service_name: packageEditor.record.service_name,
        description: packageEditor.record.description,
        duration_minutes: packageEditor.record.duration_minutes || null,
        price: packageEditor.record.price || null,
        is_active: !!packageEditor.record.is_active,
      }
      const isUpdate = Boolean(packageEditor.record.service_id)
      const endpoint = isUpdate
        ? `${API_BASE_URL}/api/admin/services/${packageEditor.record.service_id}`
        : `${API_BASE_URL}/api/admin/services`
      const method = isUpdate ? "PUT" : "POST"
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || data.message || "Failed to save service")
      const saved = { ...data }
      setServices((prev) => {
        if (isUpdate) return prev.map((svc) => (svc.service_id === saved.service_id ? saved : svc))
        return [...prev, saved]
      })
      setPackageEditor(null)
    } catch (err) {
      setServicesError(err.message || "Failed to save service")
    }
  }

  async function handleDeleteService(id) {
    if (!id) return
    const confirmed = window.confirm("Hapus service ini? Tindakan tidak bisa dibatalkan.")
    if (!confirmed) return
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/services/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || data.message || "Failed to delete service")
      }
      setServices((prev) => prev.filter((svc) => svc.service_id !== id))
    } catch (err) {
      setServicesError(err.message || "Failed to delete service")
    }
  }

  return (
    <AdminShell
      onNotifyQueue={handleNotifyQueue}
      description="Monitor bookings, capacity, and queue. Edit reservations inline or adjust per-barber availability."
      title="Operational Overview"
    >
      <section className="grid gap-4 sm:grid-cols-3">
        {quickStats.map((stat) => (
          <article
            key={stat.label}
            className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4 shadow-[0_0_35px_rgba(15,23,42,0.4)]"
          >
            <p className="text-xs uppercase tracking-[0.25em] text-slate-400">{stat.label}</p>
            <p className="mt-3 text-3xl font-semibold">{stat.value}</p>
            <p className="text-sm text-emerald-400">{stat.trend} vs yesterday</p>
          </article>
        ))}
      </section>

      <section className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.35em] text-amber-400">Reservations</p>
            <h2 className="text-xl font-semibold">Reservation management</h2>
            <p className="text-sm text-slate-400">Open the dedicated page to manage bookings.</p>
          </div>
          <Link
            className="rounded-full bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-amber-300"
            to="/admin/reservations"
          >
            Go to Reservation Management
          </Link>
        </div>
      </section>

      <section className="mt-8">
        <article className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <header className="flex flex-col gap-1">
            <p className="text-xs uppercase tracking-[0.35em] text-amber-400">Capacity Planning</p>
            <h2 className="text-xl font-semibold">Per-barber time slots</h2>
            <p className="text-sm text-slate-400">
              Toggle availability from 10:00 AM to 9:00 PM. Waiting list stays pinned under Admin Hub.
            </p>
          </header>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="text-sm text-white/80">
              Date
              <input
                className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/80 px-4 py-3 text-white outline-none transition focus:border-amber-300 focus:ring-2 focus:ring-amber-300/30"
                min={new Date().toISOString().split("T")[0]}
                onChange={(e) => setCapacityDate(e.target.value)}
                type="date"
                value={capacityDate}
              />
            </label>
            {slotsLoading && <p className="text-sm text-amber-200">Loading slots...</p>}
          </div>
          {capacityError && <p className="mt-2 text-sm text-amber-200">{capacityError}</p>}

          <div className="mt-4 space-y-4">
            {capacityBarbers.map((barber) => {
              const slotData = slotsByBarber[barber.barber_id] || { slots: [], nextAvailableTime: null }
              return (
                <div
                  key={barber.barber_id}
                  className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-4"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs uppercase tracking-[0.25em] text-amber-300">Barber</p>
                      <p className="text-lg font-semibold text-white">{barber.full_name}</p>
                      <p className="text-xs text-slate-400">{barber.bio || "On schedule"}</p>
                    </div>
                    <div className="text-sm text-slate-400">
                      Next available:{" "}
                      <span className="text-amber-200">
                        {slotData.nextAvailableTime ? displayHour(slotData.nextAvailableTime) : "No slots"}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-3 sm:gap-4">
                    {hours.map((hour) => {
                      const timeLabel = `${hour.toString().padStart(2, "0")}:00`
                      const slotInfo = getSlotInfo(barber.barber_id, timeLabel)
                      const state = slotInfo.state || "closed"
                      const expired = !!slotInfo.expired
                      const isBooked = state === "booked"
                      const isSaving = slotSaving === `${barber.barber_id}-${timeLabel}`
                      const buttonClass = expired
                        ? "border-slate-800 bg-slate-900/50 text-slate-500 cursor-not-allowed"
                        : state === "available"
                        ? "border-emerald-400/60 bg-emerald-400/15 text-emerald-100 hover:border-emerald-300"
                        : state === "booked"
                        ? "border-rose-500/40 bg-rose-500/10 text-rose-100 cursor-not-allowed"
                        : "border-slate-800 bg-slate-900/40 text-slate-400 hover:border-white/20"
                      const disabled = isBooked || isSaving || expired

                      return (
                        <button
                          key={`${barber.barber_id}-${timeLabel}`}
                          className={`relative flex h-12 w-full min-w-[110px] flex-col items-center justify-center gap-1 rounded-xl border px-4 text-center text-xs font-semibold leading-none transition ${buttonClass} ${
                            isSaving ? "opacity-70" : ""
                          }`}
                          disabled={disabled}
                          onClick={() => {
                            if (!disabled) {
                              handleToggleSlot(barber.barber_id, timeLabel)
                            }
                          }}
                          type="button"
                          >
                            <span className="whitespace-nowrap text-[13px] font-semibold leading-none">{displayHour(timeLabel)}</span>
                            {expired ? (
                              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase leading-none">Expired</span>
                            ) : state === "booked" ? (
                              <span className="rounded-full bg-rose-500/25 px-2 py-0.5 text-[10px] font-semibold uppercase leading-none">Booked</span>
                            ) : state === "closed" ? (
                              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase leading-none">Closed</span>
                            ) : (
                              <span className="invisible h-3" />
                            )}
                          </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
            {!capacityBarbers.length && (
              <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 text-sm text-slate-300">
                No active barbers. Activate a barber to manage capacity.
              </div>
            )}
          </div>
        </article>
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <header className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.35em] text-amber-400">Feature Packages</p>
              <h2 className="text-xl font-semibold">Package editor</h2>
              <p className="text-sm text-slate-400">Curate offerings that appear on the member app.</p>
            </div>
            <button
              className="text-sm font-medium text-amber-400 transition hover:text-amber-300"
              onClick={() => openPackageEditor(null)}
            >
              Add package
            </button>
          </header>
            {servicesError && <p className="mt-3 text-sm text-amber-200">{servicesError}</p>}
            {servicesLoading ? (
              <p className="mt-3 text-sm text-slate-400">Loading services...</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {services.map((svc) => (
                  <li key={svc.service_id} className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm text-slate-400">
                          {svc.duration_minutes ? `${svc.duration_minutes} min` : "On request"}
                        </p>
                        <p className="text-base font-semibold text-white">
                          {svc.service_name} -{" "}
                          <span className="text-amber-300">
                            {svc.price != null
                              ? new Intl.NumberFormat("id-ID", {
                                  style: "currency",
                                  currency: "IDR",
                                  maximumFractionDigits: 0,
                                }).format(Number(svc.price))
                              : "IDR -"}
                          </span>
                        </p>
                        <p className="text-sm text-slate-400">{svc.description || "No description."}</p>
                        <p className="mt-1 text-xs text-slate-500">{svc.is_active ? "Active" : "Inactive"}</p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <button
                          className="text-sm font-semibold text-amber-400 transition hover:text-amber-300"
                          onClick={() => openPackageEditor(svc)}
                        >
                          Edit
                        </button>
                        <button
                          className="text-xs text-rose-300 hover:text-rose-200"
                          onClick={() => handleDeleteService(svc.service_id)}
                          type="button"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
                {!services.length && (
                  <li className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 text-sm text-slate-300">
                    No services yet.
                  </li>
                )}
              </ul>
            )}
        </article>

        <article className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <p className="text-xs uppercase tracking-[0.35em] text-amber-400">Barbers</p>
          <h2 className="text-xl font-semibold">Need more screen real estate?</h2>
          <p className="mt-2 text-sm text-slate-400">
            Jump into the dedicated barber management page for schedules and staffing.
          </p>
          <Link
            className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-amber-300"
            to="/admin/barbers"
          >
            Go to Barber Management
            <span aria-hidden>{"\u2192"}</span>
          </Link>
        </article>
      </section>

      {editorState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-amber-400/30 bg-slate-900 p-6 shadow-[0_0_40px_rgba(245,158,11,0.2)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-amber-400">Editor</p>
                <h2 className="text-2xl font-semibold text-white">Edit reservation</h2>
                <p className="text-sm text-slate-400">Change client, schedule, service, or cancel.</p>
              </div>
              <button
                className="text-sm font-semibold text-slate-400 transition hover:text-white"
                onClick={() => setEditorState(null)}
              >
                Close
              </button>
            </div>

            <form className="mt-6 grid gap-4 md:grid-cols-2" onSubmit={handleSaveEditor}>
              <label className="text-sm font-medium text-white">
                Client Name
                <input
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                  value={editorState.record.client}
                  onChange={(e) => handleEditorChange("client", e.target.value)}
                  type="text"
                />
              </label>
              <label className="text-sm font-medium text-white">
                Service
                <input
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                  value={editorState.record.service}
                  onChange={(e) => handleEditorChange("service", e.target.value)}
                  type="text"
                />
              </label>
              <label className="text-sm font-medium text-white">
                Barber
                <input
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                  value={editorState.record.barber}
                  onChange={(e) => handleEditorChange("barber", e.target.value)}
                  type="text"
                />
              </label>
              <label className="text-sm font-medium text-white">
                Price
                <input
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                  value={editorState.record.price}
                  onChange={(e) => handleEditorChange("price", e.target.value)}
                  type="text"
                />
              </label>
              <label className="text-sm font-medium text-white">
                Date
                <input
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                  value={editorState.record.date}
                  onChange={(e) => handleEditorChange("date", e.target.value)}
                  type="date"
                />
              </label>
              <label className="text-sm font-medium text-white">
                Time
                <input
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                  value={editorState.record.time}
                  onChange={(e) => handleEditorChange("time", e.target.value)}
                  type="time"
                />
              </label>
              <label className="text-sm font-medium text-white">
                Status
                <select
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                  value={editorState.record.status}
                  onChange={(e) => handleEditorChange("status", e.target.value)}
                >
                  {statusOptions.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>

              <div className="col-span-full flex flex-wrap gap-3 pt-2">
                <button
                  className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-amber-300"
                  type="submit"
                >
                  Save changes
                </button>
                <button
                  className="rounded-2xl border border-slate-700 px-6 py-3 text-sm font-semibold text-white transition hover:border-slate-500"
                  type="button"
                  onClick={() => setEditorState(null)}
                >
                  Close
                </button>
                <button
                  className="rounded-2xl border border-rose-500/70 px-6 py-3 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/10"
                  type="button"
                  onClick={() => {
                    handleCancelReservation(editorState.record.id)
                    setEditorState(null)
                  }}
                >
                  Cancel reservation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {packageEditor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-xl rounded-3xl border border-amber-400/30 bg-slate-900 p-6 shadow-[0_0_40px_rgba(245,158,11,0.2)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-amber-400">Service</p>
                <h2 className="text-2xl font-semibold text-white">
                  {packageEditor.isNew ? "Add service" : "Edit service"}
                </h2>
                <p className="text-sm text-slate-400">Update service name, description, and price.</p>
              </div>
              <button
                className="text-sm font-semibold text-slate-400 transition hover:text-white"
                onClick={() => setPackageEditor(null)}
              >
                Close
              </button>
            </div>

            <form className="mt-6 space-y-4" onSubmit={handleSavePackage}>
              <label className="text-sm font-medium text-white">
                Service Name
                <input
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                  value={packageEditor.record.service_name}
                  onChange={(e) => handlePackageChange("service_name", e.target.value)}
                  type="text"
                />
              </label>
              <label className="text-sm font-medium text-white">
                Description
                <textarea
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                  rows={3}
                  value={packageEditor.record.description}
                  onChange={(e) => handlePackageChange("description", e.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-white">
                Price
                <input
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                  value={packageEditor.record.price}
                  onChange={(e) => handlePackageChange("price", e.target.value)}
                  type="number"
                />
              </label>
              <label className="text-sm font-medium text-white">
                Duration (minutes)
                <input
                  className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                  value={packageEditor.record.duration_minutes}
                  onChange={(e) => handlePackageChange("duration_minutes", e.target.value)}
                  type="number"
                />
              </label>
              <label className="flex items-center gap-3 text-sm font-medium text-white">
                <input
                  checked={!!packageEditor.record.is_active}
                  className="h-4 w-4 accent-amber-400"
                  onChange={(e) => handlePackageChange("is_active", e.target.checked)}
                  type="checkbox"
                />
                Active
              </label>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-amber-300"
                  type="submit"
                >
                  Save service
                </button>
                <button
                  className="rounded-2xl border border-slate-700 px-6 py-3 text-sm font-semibold text-white transition hover:border-slate-500"
                  onClick={() => setPackageEditor(null)}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  )
}

function displayHour(value) {
  if (value == null || value === "") return "-"
  const parsed = typeof value === "number" ? value : Number(String(value).slice(0, 2))
  if (!Number.isFinite(parsed)) return "-"
  const suffix = parsed >= 12 ? "PM" : "AM"
  const normalized = ((parsed + 11) % 12) + 1
  return `${normalized}:00 ${suffix}`
}

export default AdminDashboard



