import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { API_BASE_URL } from "../../config/api"

function AdminLoginPage() {
  const navigate = useNavigate()
  const [formState, setFormState] = useState({ username: "", password: "" })
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target
    setFormState((prev) => ({ ...prev, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError("")
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formState),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.token) {
        throw new Error(data.message || data.error || "Login gagal")
      }
      localStorage.setItem("adminToken", data.token)
      navigate("/admin/dashboard")
    } catch (err) {
      setError(err.message || "Login gagal")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-100">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/60 p-8 shadow-[0_0_45px_rgba(15,23,42,0.7)]">
        <p className="text-xs uppercase tracking-[0.35em] text-amber-400">Admin Access</p>
        <h1 className="mt-3 text-3xl font-semibold">Dashboard Login</h1>
        <p className="text-sm text-slate-400">Secure area for Six&apos;s Seven Barbershop staff.</p>

        <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
          <label className="block text-sm font-medium">
            Username
            <input
              className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/20 px-4 py-3 text-base outline-none transition focus:border-amber-400"
              name="username"
              onChange={handleChange}
              placeholder="admin"
              required
              value={formState.username}
            />
          </label>

          <label className="block text-sm font-medium">
            Password
            <input
              className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/20 px-4 py-3 text-base outline-none transition focus:border-amber-400"
              name="password"
              onChange={handleChange}
              placeholder="********"
              required
              type="password"
              value={formState.password}
            />
          </label>

          <button
            className="w-full rounded-2xl bg-amber-400 py-3 text-base font-semibold text-slate-900 transition hover:bg-amber-300"
            disabled={loading}
            type="submit"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
          {error && <p className="text-center text-sm text-rose-300">{error}</p>}
        </form>

        <p className="mt-6 text-center text-xs text-slate-500">
          Dashboard access is restricted. Contact the owner to reset credentials.
        </p>
      </div>
    </div>
  )
}

export default AdminLoginPage
