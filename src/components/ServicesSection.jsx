import { useEffect, useState } from "react"
import { API_BASE_URL } from "../config/api"

function ServicesSection() {
  const [services, setServices] = useState([])
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false
    async function loadServices() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/services`)
        const data = await res.json().catch(() => [])
        if (!res.ok) throw new Error("Failed to load services")
        if (cancelled) return
        setServices(data)
        setError("")
      } catch (err) {
        if (!cancelled) {
          setServices([])
          setError("Services gagal dimuat. Coba refresh.")
        }
      }
    }
    loadServices()
    return () => {
      cancelled = true
    }
  }, [])

  const formatPrice = (price) => {
    if (price === null || price === undefined || Number.isNaN(Number(price))) return "IDR -"
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(
      Number(price),
    )
  }

  return (
    <section id="services" className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">Service</p>
          <h2 className="text-3xl font-bold text-white">Featured Packages</h2>
        </div>
        {error && <p className="text-sm text-amber-200">{error}</p>}
      </div>
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {services.map((service) => (
          <article key={service.service_id} className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <p className="text-xs uppercase tracking-[0.4em] text-amber-400">
              {service.duration_minutes ? `${service.duration_minutes} min` : "On request"}
            </p>
            <h3 className="mt-2 text-xl font-semibold text-white">{service.service_name}</h3>
            <p className="mt-3 text-sm text-white/70">{service.description || "Detailed service description coming soon."}</p>
            <p className="mt-6 text-lg font-bold text-amber-300">{formatPrice(service.price)}</p>
          </article>
        ))}
        {!services.length && (
          <div className="col-span-full rounded-2xl border border-white/10 bg-white/5 p-6 text-sm text-slate-200">
            No services available.
          </div>
        )}
      </div>
    </section>
  )
}

export default ServicesSection
