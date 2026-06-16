import { useEffect, useState } from "react"

function ServicesList() {
  const [services, setServices] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchServices = async () => {
      try {
        const res = await fetch("http://localhost:5000/api/services")
        if (!res.ok) {
          throw new Error(`Request failed with status ${res.status}`)
        }
        const data = await res.json()
        setServices(data)
      } catch (err) {
        setError(err.message || "Failed to load services")
      } finally {
        setLoading(false)
      }
    }

    fetchServices()
  }, [])

  if (loading) return <div>Loading services…</div>
  if (error) return <div>Error: {error}</div>

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {services.map((service) => (
        <div key={service.service_id} className="border rounded-xl p-4">
          <h3 className="text-lg font-semibold">{service.service_name}</h3>
          <p className="text-sm text-slate-400">{service.description}</p>
          <p className="text-sm text-slate-500">Duration: {service.duration_minutes} minutes</p>
          <p className="text-sm font-semibold">Rp {service.price}</p>
        </div>
      ))}
    </div>
  )
}

export default ServicesList
