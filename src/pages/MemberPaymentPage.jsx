import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import Navbar from "../components/Navbar"
import Footer from "../components/Footer"
import { useAuth } from "../context/AuthContext"
import { API_BASE_URL } from "../config/api"
import { downloadBlob } from "../utils/downloadFile"

const BRAND_NAME = "Six's Seven Barbershop"

function MemberPaymentPage() {
  const { bookingId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState("")

  useEffect(() => {
    if (!user?.token) {
      navigate("/member", { replace: true, state: { redirectTo: `/member/payment/${bookingId}` } })
      return
    }
    const controller = new AbortController()
    async function loadBooking() {
      setLoading(true)
      setError("")
      try {
        const res = await fetch(`${API_BASE_URL}/api/me/bookings/${bookingId}`, {
          headers: { Authorization: `Bearer ${user.token}` },
          signal: controller.signal,
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.message || data.error || "Failed to load booking")
        setBooking(data)
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message || "Failed to load booking")
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    loadBooking()
    return () => controller.abort()
  }, [bookingId, navigate, user?.token])

  const handleConfirm = async () => {
    if (!booking) return
    setSaving(true)
    setError("")
    setSuccess("")
    try {
      const res = await fetch(`${API_BASE_URL}/api/me/bookings/${booking.booking_id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${user.token}` },
        body: JSON.stringify({ payment_method: "cashier" }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || data.error || "Failed to confirm payment")
      setSuccess("Payment confirmed. Thank you!")
      if (data.receipt_url) {
        try {
          await downloadBlob(data.receipt_url, `receipt-booking-${data.payment_id || booking.booking_id}.pdf`, user.token)
        } catch {
          // silent download failure
        }
      }
      setTimeout(() => navigate("/member/dashboard"), 1200)
    } catch (err) {
      setError(err.message || "Failed to confirm payment")
    } finally {
      setSaving(false)
    }
  }

  const canPay = booking && booking.payment_status === "unpaid" && (booking.derived_status || booking.status) === "confirmed"

  return (
    <div className="min-h-screen bg-slate-950 text-white selection:bg-amber-400 selection:text-slate-900">
      <div className="absolute inset-0 overflow-hidden">
        <div className="noise-overlay" />
      </div>
      <div className="relative z-10 mx-auto flex w-full max-w-screen-2xl flex-col gap-12 px-4 pb-16 pt-8 sm:px-6 lg:px-10 xl:px-14 2xl:px-20">
        <Navbar brandName={BRAND_NAME} />
        <main className="space-y-8 rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">Payment</p>
              <h1 className="text-3xl font-bold text-white sm:text-4xl">Confirm payment</h1>
              <p className="text-white/70">Finish your booking payment you chose to pay at cashier.</p>
            </div>
            <Link className="text-sm font-semibold text-amber-200 hover:text-amber-100" to="/member/dashboard">
              Back to Dashboard
            </Link>
          </div>

          {loading ? (
            <p className="text-sm text-white/70">Loading booking...</p>
          ) : error ? (
            <p className="text-sm text-rose-300">{error}</p>
          ) : !booking ? (
            <p className="text-sm text-white/70">Booking not found.</p>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <InfoRow label="Service" value={booking.service_name} />
                <InfoRow label="Barber" value={booking.barber_name} />
                <InfoRow label="Date" value={booking.slot_date} />
                <InfoRow label="Time" value={booking.start_time} />
                <InfoRow label="Price" value={formatPrice(booking.total_price || booking.price)} />
                <InfoRow label="Payment status" value={booking.payment_status || "-"} />
              </div>
              {success && <p className="text-sm text-emerald-200">{success}</p>}
              {error && <p className="text-sm text-rose-300">{error}</p>}
              <div className="flex flex-wrap gap-3">
                <button
                  className={`rounded-2xl px-6 py-3 text-sm font-semibold transition ${
                    canPay ? "bg-amber-400 text-slate-900 hover:bg-amber-300" : "bg-white/10 text-white/60"
                  }`}
                  disabled={!canPay || saving}
                  onClick={handleConfirm}
                  type="button"
                >
                  {saving ? "Confirming..." : "Confirm Payment"}
                </button>
                <Link
                  className="rounded-2xl border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:border-white/40"
                  to="/member/dashboard"
                >
                  Cancel
                </Link>
              </div>
            </div>
          )}
        </main>
        <Footer brandName={BRAND_NAME} />
      </div>
    </div>
  )
}

function InfoRow({ label, value }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/40 px-4 py-3">
      <p className="text-xs uppercase tracking-[0.2em] text-white/50">{label}</p>
      <p className="text-sm font-semibold text-white">{value || "-"}</p>
    </div>
  )
}

function formatPrice(value) {
  const num = Number(value || 0)
  if (!Number.isFinite(num)) return value || "-"
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(num)
}

export default MemberPaymentPage
