import { useEffect, useMemo, useState } from "react"
import { NavLink } from "react-router-dom"
import { API_BASE_URL } from "../../config/api"

const navItems = [
  { label: "Overview", to: "/admin/dashboard" },
  { label: "Reservation Management", to: "/admin/reservations" },
  { label: "Barber Management", to: "/admin/barbers" },
  { label: "Member Management", to: "/admin/members" },
]

function AdminShell({
  children,
  title = "Admin Console",
  description = "Manage operations for Six's Seven Barbershop.",
  queueItems = null,
  onNotifyQueue,
}) {
  const [queueData, setQueueData] = useState(() => (Array.isArray(queueItems) ? queueItems : []))
  const adminToken = useMemo(() => localStorage.getItem("adminToken"), [])
  const handleNotify = onNotifyQueue || (() => {})

  useEffect(() => {
    if (Array.isArray(queueItems) && queueItems.length) {
      setQueueData(queueItems)
      return
    }
    let cancelled = false
    async function fetchQueue() {
      if (!adminToken) return
      try {
        const res = await fetch(`${API_BASE_URL}/api/admin/queue/today`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
        const data = await res.json().catch(() => ({}))
        const list = Array.isArray(data.queue) ? data.queue : []
        if (cancelled) return
        setQueueData(
          list
            .map((bk, idx) => ({
              id: bk.booking_id || idx,
              client: bk.user_name || "Guest",
              user_phone: bk.user_phone || "",
              requested: bk.service_name || "Reservation",
              status: "CONFIRMED",
              barber: bk.barber_name || "",
              slot_date: bk.slot_date,
              start_time: bk.start_time,
            }))
            .sort((a, b) => {
              const aDate = `${a.slot_date || ""}T${(a.start_time || "00:00").slice(0, 5)}`
              const bDate = `${b.slot_date || ""}T${(b.start_time || "00:00").slice(0, 5)}`
              return new Date(aDate) - new Date(bDate)
            }),
        )
      } catch {
        if (!cancelled) setQueueData([])
      }
    }
    fetchQueue()
    return () => {
      cancelled = true
    }
  }, [adminToken, queueItems])

  const queueList = useMemo(() => {
    if (Array.isArray(queueItems) && queueItems.length) return queueItems
    return queueData
  }, [queueData, queueItems])
  const nextQueueLabel = queueList[0]?.client ?? "No queue"

  const normalizePhone = (raw = "") => {
    const trimmed = raw.replace(/[\s-]/g, "")
    if (!trimmed) return ""
    if (trimmed.startsWith("+")) return trimmed.slice(1)
    if (trimmed.startsWith("62")) return trimmed
    if (trimmed.startsWith("0")) return `62${trimmed.slice(1)}`
    return trimmed
  }

  const buildWhatsAppLink = (item) => {
    const phone = normalizePhone(item.user_phone || item.phone || "")
    if (!phone) return null
    const text = [
      `Hi ${item.client || "there"}. Your appointment at Six's Seven Barbershop is coming up.`,
      `Service: ${item.requested || "-"}`,
      `Barber: ${item.barber || "-"}`,
      `Date: ${item.slot_date || "-"}`,
      `Time: ${item.start_time || "-"}`,
      `Please arrive 5-10 minutes early.`,
    ].join("\n")
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
    return url
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-8 px-4 py-10 sm:px-6 lg:flex-row lg:px-10 xl:px-14">
        <aside className="lg:w-72 xl:w-80">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 shadow-[0_0_35px_rgba(15,23,42,0.4)]">
            <p className="text-xs uppercase tracking-[0.35em] text-amber-400">Six&apos;s Seven</p>
            <h1 className="mt-2 text-2xl font-semibold">Admin Hub</h1>
            <p className="text-sm text-slate-400">Quick access to operational tools.</p>

            <nav className="mt-6 space-y-2">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  className={({ isActive }) =>
                    [
                      "flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold transition",
                      isActive
                        ? "bg-amber-400/10 text-amber-300 ring-1 ring-amber-400/40"
                        : "text-slate-300 hover:bg-slate-900/50 hover:text-white",
                    ].join(" ")
                  }
                  to={item.to}
                >
                  {item.label}
                  <span aria-hidden>{"\u2192"}</span>
                </NavLink>
              ))}
            </nav>

            <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.3em] text-amber-300">Next Queue</p>
                  <p className="text-base font-semibold text-white">Waiting list</p>
                </div>
                <span className="rounded-full bg-slate-800 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-amber-200">
                  Next: {nextQueueLabel}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-400">Keep walk-ins informed with the upcoming slot.</p>
              <ul className="mt-3 space-y-2">
                {queueList.map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded-xl border border-slate-800/70 bg-slate-900/60 p-3"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs text-slate-400">{entry.requested}</p>
                          <p className="text-sm font-semibold text-white">{entry.client}</p>
                          <p className="text-[11px] text-slate-500">{entry.notes}</p>
                        </div>
                        <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-200">
                          Confirmed
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>{entry.user_phone ? "" : "No phone number"}</span>
                        <button
                          className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                            entry.user_phone
                              ? "border border-emerald-400/60 text-emerald-100 hover:bg-emerald-400/10"
                              : "border border-slate-700 text-slate-500 cursor-not-allowed"
                          }`}
                          disabled={!entry.user_phone}
                          onClick={() => {
                            const url = buildWhatsAppLink(entry)
                            if (url) window.open(url, "_blank", "noreferrer")
                            handleNotify()
                          }}
                          type="button"
                        >
                          Notify
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
                {!queueList.length && (
                  <li className="rounded-xl border border-slate-800/70 bg-slate-900/60 p-3 text-xs text-slate-400">
                    No upcoming confirmed bookings today.
                  </li>
                )}
              </ul>
            </div>
          </div>
        </aside>

        <main className="flex-1 rounded-3xl border border-slate-800 bg-slate-900/40 p-6 shadow-[0_0_35px_rgba(15,23,42,0.4)] lg:p-8">
          <header className="max-w-5xl">
            <p className="text-xs uppercase tracking-[0.35em] text-amber-400">Admin Console</p>
            <h2 className="mt-2 text-3xl font-semibold text-white">{title}</h2>
            <p className="text-sm text-slate-400">{description}</p>
          </header>

          <div className="mt-8">{children}</div>
        </main>
      </div>
    </div>
  )
}

export default AdminShell
