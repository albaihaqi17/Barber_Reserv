import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import Navbar from "../components/Navbar"
import Footer from "../components/Footer"
import { useAuth } from "../context/AuthContext"
import { API_BASE_URL } from "../config/api"
import { downloadBlob } from "../utils/downloadFile"

const BRAND_NAME = "Six's Seven Barbershop"

function MembershipPaymentPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  useEffect(() => {
    if (!user) {
      navigate("/member", { replace: true })
    }
  }, [navigate, user])

  async function handlePay() {
    if (!user?.token) {
      navigate("/member", { replace: true })
      return
    }
    setLoading(true)
    setMessage("")
    setError("")
    try {
      const res = await fetch(`${API_BASE_URL}/api/me/membership/activate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${user.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || "Payment failed")
      }
      setMessage("Membership activated")
      if (data.receipt_url) {
        try {
          await downloadBlob(data.receipt_url, `receipt-membership-${data.payment_id || "latest"}.pdf`, user.token)
        } catch {
          // ignore download failure
        }
      }
      setTimeout(() => navigate("/member/dashboard"), 800)
    } catch (err) {
      setError(err.message || "Payment failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white selection:bg-amber-400 selection:text-slate-900">
      <div className="absolute inset-0 overflow-hidden">
        <div className="noise-overlay" />
      </div>
      <div className="relative z-10 mx-auto flex w-full max-w-screen-2xl flex-col gap-12 px-4 pb-16 pt-8 sm:px-6 lg:px-10 xl:px-14 2xl:px-20">
        <Navbar brandName={BRAND_NAME} />
        <main className="space-y-10">
          <section className="rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
            <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">Membership</p>
            <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">Dummy payment</h1>
            <p className="mt-2 text-white/70">Payment is simulated. Click Pay now to activate membership.</p>

            <div className="mt-6 rounded-2xl border border-white/10 bg-slate-900/60 p-5">
              <h3 className="text-xl font-semibold text-white">Summary</h3>
              <div className="mt-3 space-y-2 text-sm text-white/80">
                <div className="flex justify-between">
                  <span>Plan</span>
                  <span>Monthly Membership</span>
                </div>
                <div className="flex justify-between">
                  <span>Price</span>
                  <span className="text-amber-200">IDR 150,000</span>
                </div>
                <div className="flex justify-between">
                  <span>Validity</span>
                  <span>1 month</span>
                </div>
              </div>
              {message && <p className="mt-3 text-sm text-emerald-300">{message}</p>}
              {error && <p className="mt-3 text-sm text-rose-300">{error}</p>}
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  className="rounded-full border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:border-white/40"
                  onClick={() => navigate("/membership")}
                  type="button"
                >
                  Back
                </button>
                <button
                  className="rounded-full bg-amber-400 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={loading}
                  onClick={handlePay}
                  type="button"
                >
                  {loading ? "Processing..." : "Pay now"}
                </button>
              </div>
            </div>
          </section>
        </main>
        <Footer brandName={BRAND_NAME} />
      </div>
    </div>
  )
}

export default MembershipPaymentPage
