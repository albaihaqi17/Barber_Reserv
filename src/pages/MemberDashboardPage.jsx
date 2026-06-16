import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AboutSection from "../components/AboutSection";
import Footer from "../components/Footer";
import Navbar from "../components/Navbar";
import ReservationSection from "../components/ReservationSection";
import ServicesSection from "../components/ServicesSection";
import { useAuth } from "../context/AuthContext";
import { API_BASE_URL } from "../config/api";

const BRAND_NAME = "Six's Seven Barbershop";
const PHONE_OPTIONS = [
  { value: "+62", label: "+62 (ID)" },
  { value: "+60", label: "+60 (MY)" },
  { value: "+65", label: "+65 (SG)" },
  { value: "+1", label: "+1 (US)" },
  { value: "+44", label: "+44 (UK)" },
];

function MemberDashboardPage() {
  const { user, updateProfile, setPassword, changePassword } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState(() => {
    const parsed = parsePhone(user?.phone)
    return {
      name: user?.name ?? "",
      email: user?.email ?? "",
      phoneCountry: parsed.code,
      phoneNumber: parsed.number,
      password: "",
    }
  });
  const [profileError, setProfileError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [changePasswordMode, setChangePasswordMode] = useState(false);
  const [changePasswordDraft, setChangePasswordDraft] = useState({ current: "", next: "", confirm: "" });
  const [changePasswordError, setChangePasswordError] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [membership, setMembership] = useState({ active: false, membership_end: null, days_left: 0 });
  const [membershipLoading, setMembershipLoading] = useState(false);
  const [recentBookings, setRecentBookings] = useState([]);
  const [recentLoading, setRecentLoading] = useState(false);
  const [recentError, setRecentError] = useState("");
  const [rescheduleModal, setRescheduleModal] = useState({ open: false, booking: null });
  const [resBarbers, setResBarbers] = useState([]);
  const [resBarberId, setResBarberId] = useState("");
  const [resDate, setResDate] = useState("");
  const [resTime, setResTime] = useState("");
  const [slotOptions, setSlotOptions] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [savingReschedule, setSavingReschedule] = useState(false);
  const isMember = membership.active;
  const hasPassword = !!user?.has_password;
  const avatarUrl = user?.avatar_url || user?.picture || "";
  const avatarFallback = (user?.name || user?.email || "U").slice(0, 1).toUpperCase();

  useEffect(() => {
    if (!user) {
      navigate("/member", { replace: true });
    }
  }, [navigate, user]);

  useEffect(() => {
    if (searchParams.get("editProfile") === "1") {
      setProfileModalOpen(true);
    }
  }, [searchParams]);

  useEffect(() => {
    const parsed = parsePhone(user?.phone)
    setProfileDraft({
      name: user?.name ?? "",
      email: user?.email ?? "",
      phoneCountry: parsed.code,
      phoneNumber: parsed.number,
      password: "",
    });
  }, [user]);

  const maskedEmail = useMemo(() => user?.email ?? "Member", [user]);
  const visibleBookings = useMemo(() => recentBookings.slice(0, 10), [recentBookings]);

  useEffect(() => {
    if (!user?.token) return;
    fetchMembership();
    fetchRecentBookings();
    fetchBarbers();
  }, [user?.token]);

  async function fetchBarbers() {
    try {
      const res = await fetch(`${API_BASE_URL}/api/barbers`);
      const data = await res.json().catch(() => []);
      if (res.ok) setResBarbers(data);
    } catch {
      // ignore
    }
  }

  async function fetchMembership() {
    setMembershipLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/me/membership`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setMembership({
          active: !!data.active,
          membership_end: data.membership_end,
          days_left: data.days_left ?? 0,
        });
      }
    } catch {
      // noop
    } finally {
      setMembershipLoading(false);
    }
  }

  async function fetchRecentBookings() {
    setRecentLoading(true);
    setRecentError("");
    try {
      const res = await fetch(`${API_BASE_URL}/api/me/bookings/recent`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      const data = await res.json().catch(() => []);
      if (res.ok) {
        setRecentBookings(data);
      } else {
        throw new Error(data.message || data.error || "Failed to load recent bookings");
      }
    } catch (err) {
      setRecentError(err.message || "Failed to load recent bookings");
    } finally {
      setRecentLoading(false);
    }
  }

  async function cancelBooking(id) {
    if (!id) return;
    if (!isMember) {
      alert("Only members can cancel reservations.");
      return;
    }
    const confirmCancel = window.confirm("Cancel this booking?");
    if (!confirmCancel) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/me/bookings/${id}/cancel`, {
        method: "POST",
        headers: { Authorization: `Bearer ${user.token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || "Failed to cancel booking");
      fetchRecentBookings();
    } catch (err) {
      alert(err.message || "Failed to cancel booking");
    }
  }

  function openReschedule(booking) {
    if (!isMember) {
      alert("Only members can reschedule reservations.");
      return;
    }
    setActionError("");
    setRescheduleModal({ open: true, booking });
    setResBarberId(booking.barber_id || "");
    setResDate(booking.slot_date || "");
    setResTime((booking.start_time || "").slice(0, 5));
    if (booking.barber_id && booking.slot_date) {
      loadSlots(booking.barber_id, booking.slot_date);
    }
  }

  async function loadSlots(barberId, date) {
    if (!barberId || !date) {
      setSlotOptions([]);
      return;
    }
    setSlotsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/barbers/${barberId}/time-slots?date=${date}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || "Failed to load time slots");
      const slots = Array.isArray(data.slots) ? data.slots : [];
      setSlotOptions(slots.filter((s) => s.available && !s.expired));
    } catch (err) {
      setActionError(err.message || "Failed to load time slots");
      setSlotOptions([]);
    } finally {
      setSlotsLoading(false);
    }
  }

  async function submitReschedule() {
    if (!isMember) {
      setActionError("Only members can reschedule bookings.");
      return;
    }
    if (!rescheduleModal.booking?.booking_id || !resBarberId || !resDate || !resTime) {
      setActionError("Please select barber, date, and time");
      return;
    }
    setSavingReschedule(true);
    setActionError("");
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
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || "Failed to reschedule booking");
      setRescheduleModal({ open: false, booking: null });
      fetchRecentBookings();
    } catch (err) {
      setActionError(err.message || "Failed to reschedule");
    } finally {
      setSavingReschedule(false);
    }
  }

  const handleProfileSave = async (e) => {
    e?.preventDefault();
    setSavingProfile(true);
    const result = await updateProfile({
      name: profileDraft.name,
      email: profileDraft.email,
      phone: `${profileDraft.phoneCountry} ${profileDraft.phoneNumber}`.trim(),
    });
    setSavingProfile(false);
    if (result.success) {
      setProfileError("");
      setProfileModalOpen(false);
      setSearchParams((prev) => {
        prev.delete("editProfile");
        return prev;
      });
    } else {
      setProfileError(result.message || "Failed to update profile");
    }
  };

  const handlePasswordSave = async (e) => {
    e?.preventDefault();
    setChangePasswordError("");
    const requiresCurrent = hasPassword;
    if (
      (requiresCurrent && !changePasswordDraft.current) ||
      !changePasswordDraft.next ||
      !changePasswordDraft.confirm
    ) {
      setChangePasswordError("Please fill out the required password fields.");
      return;
    }
    if (changePasswordDraft.next !== changePasswordDraft.confirm) {
      setChangePasswordError("New password confirmation does not match.");
      return;
    }
    if (requiresCurrent && changePasswordDraft.current === changePasswordDraft.next) {
      setChangePasswordError("New password must be different from the current password.");
      return;
    }
    setChangingPassword(true);
    const result = requiresCurrent
      ? await changePassword({ oldPassword: changePasswordDraft.current, newPassword: changePasswordDraft.next })
      : await setPassword(changePasswordDraft.next);
    setChangingPassword(false);
    if (result.success) {
      setChangePasswordError("");
      setChangePasswordDraft({ current: "", next: "", confirm: "" });
      setChangePasswordMode(false);
    } else {
      setChangePasswordError(result.message || "Password could not be updated.");
    }
  };

  return (
    <div id="top" className="min-h-screen bg-slate-950 text-white selection:bg-amber-400 selection:text-slate-900">
      <div className="absolute inset-0 overflow-hidden">
        <div className="noise-overlay" />
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-screen-2xl flex-col gap-12 px-4 pb-16 pt-8 sm:px-6 lg:px-10 xl:px-14 2xl:px-20">
        <Navbar brandName={BRAND_NAME} />

        <main className="space-y-16">
          <section className="grid gap-6 rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="space-y-4">
              <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">Dashboard</p>
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border border-amber-300/60 bg-amber-100/10 text-lg font-semibold text-amber-100">
                  {avatarUrl ? (
                    <img alt="Avatar" className="h-full w-full object-cover" src={avatarUrl} />
                  ) : (
                    avatarFallback
                  )}
                </span>
                <h1 className="text-3xl font-bold text-white sm:text-4xl">
                  Welcome back{user?.name ? `, ${user.name}` : ""}.
                </h1>
              </div>
              <p className="text-white/70">
                Review your recent reservations and jump back into booking with your preferred barber.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  className="rounded-full bg-amber-400 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-300"
                  state={user ? undefined : { redirectTo: "/member/dashboard" }}
                  to={user ? "/reserve" : "/member"}
                >
                  Reserve a Seat
                </Link>
                {!membership.active && (
                  <Link
                    className="rounded-full border border-emerald-300/70 px-5 py-3 text-sm font-semibold text-emerald-100 transition hover:border-emerald-200 hover:text-emerald-50"
                    to="/membership"
                  >
                    Be a member
                  </Link>
                )}
                <Link
                  className="rounded-full border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:border-white/40"
                  to="#history"
                >
                  View History
                </Link>
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-300/30 bg-emerald-400/10 p-4 text-sm text-emerald-100">
              <p className="font-semibold text-emerald-200">Signed in</p>
              <p className="text-emerald-50/80">Signed in as {maskedEmail}.</p>
              {membershipLoading ? (
                <p className="text-emerald-50/60">Checking membership...</p>
              ) : membership.active ? (
                <p className="text-emerald-50/90">
                  Membership active until {membership.membership_end} ({membership.days_left} days left)
                </p>
              ) : (
                <p className="text-emerald-50/80">Not a member yet. Tap ƒ?oBe a memberƒ?? to start.</p>
              )}
            </div>
          </section>

          <section id="history" className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-6 sm:p-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">History</p>
                <h2 className="text-2xl font-semibold text-white">Recent reservations</h2>
              </div>
              <Link
                className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:border-amber-300 hover:text-amber-200"
                state={user ? undefined : { redirectTo: "/member/dashboard" }}
                to={user ? "/reserve" : "/member"}
              >
                Book Again
              </Link>
            </div>
            <div className="overflow-hidden rounded-2xl border border-white/10">
              {recentLoading ? (
                <p className="p-4 text-sm text-white/70">Loading...</p>
              ) : recentError ? (
                <p className="p-4 text-sm text-rose-300">{recentError}</p>
              ) : visibleBookings.length === 0 ? (
                <p className="p-4 text-sm text-white/70">No recent reservations.</p>
              ) : (
                <div className="max-h-[520px] overflow-y-auto">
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
                      {visibleBookings.map((item) => (
                        <tr key={item.booking_id} className="hover:bg-white/5">
                          <td className="px-4 py-3 text-white">
                            <div className="font-semibold">{item.service_name}</div>
                            <div className="text-xs text-white/50">#{item.booking_id}</div>
                          </td>
                          <td className="px-4 py-3 text-white/80">{item.barber_name}</td>
                          <td className="px-4 py-3 text-white/80">{item.slot_date}</td>
                          <td className="px-4 py-3 text-white/80">{item.start_time?.slice(0, 5)}</td>
                          <td className="px-4 py-3 text-amber-200">{item.total_price || item.price || "-"}</td>
                          <td className="px-4 py-3">{renderStatusBadge(item.derived_status || item.status)}</td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-2 text-xs font-semibold">
                              {(item.payment_status === "unpaid" || item.payment_status === "unpaid ") &&
                                (item.derived_status || item.status) === "confirmed" && (
                                  <Link
                                    className="rounded-full border border-emerald-300/60 px-3 py-1 text-emerald-100 transition hover:bg-emerald-400/10"
                                    to={`/member/payment/${item.booking_id}`}
                                  >
                                    Pay
                                  </Link>
                                )}
                              {(item.derived_status || item.status) === "confirmed" && (
                                <>
                                  <button
                                    className="rounded-full border border-amber-300/60 px-3 py-1 text-amber-200 transition hover:bg-amber-400/10 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                                    disabled={!isMember}
                                    onClick={() => openReschedule(item)}
                                    title={!isMember ? "Members only" : ""}
                                    type="button"
                                  >
                                    Reschedule
                                  </button>
                                  <button
                                    className="rounded-full border border-rose-400/50 px-3 py-1 text-rose-200 transition hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                                    disabled={!isMember}
                                    onClick={() => cancelBooking(item.booking_id)}
                                    title={!isMember ? "Members only" : ""}
                                    type="button"
                                  >
                                    Cancel
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <ReservationSection />
          <ServicesSection />
          <AboutSection />
        </main>

        <Footer brandName={BRAND_NAME} />
      </div>

      {profileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-xl rounded-3xl border border-amber-400/30 bg-slate-900 p-8 shadow-[0_0_60px_rgba(245,158,11,0.25)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-amber-400">Profile</p>
                <h3 className="text-2xl font-semibold text-white">Edit your details</h3>
                <p className="text-sm text-slate-400">Update your name, email, phone, or password.</p>
              </div>
              <button
                className="text-sm font-semibold text-slate-400 transition hover:text-white"
                onClick={() => {
                  setProfileError("");
                  setChangePasswordMode(false);
                  setChangePasswordDraft({ current: "", next: "", confirm: "" });
                  setChangePasswordError("");
                  setProfileModalOpen(false);
                  setSearchParams((prev) => {
                    prev.delete("editProfile");
                    return prev;
                  });
                }}
              >
                Close
              </button>
            </div>
            {!changePasswordMode ? (
              <form className="mt-6 grid gap-4 md:grid-cols-2" onSubmit={handleProfileSave}>
                <label className="text-sm font-medium text-white">
                  Full Name
                  <input
                    className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                    value={profileDraft.name}
                    onChange={(e) => setProfileDraft((prev) => ({ ...prev, name: e.target.value }))}
                    type="text"
                  />
                </label>
                <label className="text-sm font-medium text-white">
                  Email
                  <input
                    className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                    value={profileDraft.email}
                    onChange={(e) => setProfileDraft((prev) => ({ ...prev, email: e.target.value }))}
                    type="email"
                  />
                </label>
                <label className="text-sm font-medium text-white">
                  Phone
                  <div className="mt-2 flex gap-2">
                    <select
                      className="w-28 rounded-2xl border border-slate-800 bg-slate-900 text-sm text-white outline-none transition focus:border-amber-400"
                      value={profileDraft.phoneCountry}
                      onChange={(e) => setProfileDraft((prev) => ({ ...prev, phoneCountry: e.target.value }))}
                      style={{ colorScheme: "dark" }}
                    >
                      {PHONE_OPTIONS.map((opt) => (
                        <option
                          key={opt.value}
                          value={opt.value}
                          style={{ backgroundColor: "#0f172a", color: "#e5e7eb" }}
                        >
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      className="flex-1 min-w-0 rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                      value={profileDraft.phoneNumber}
                      onChange={(e) => setProfileDraft((prev) => ({ ...prev, phoneNumber: e.target.value }))}
                      placeholder="812 3456 7890"
                      type="tel"
                    />
                  </div>
                </label>
                <div className="flex flex-col justify-end">
                  <span className="text-sm font-medium text-white">Password</span>
                  <button
                    className="mt-2 w-full rounded-2xl border border-amber-300/60 px-4 py-3 text-sm font-semibold text-amber-200 transition hover:bg-amber-400/10"
                    type="button"
                  onClick={() => {
                    setChangePasswordMode(true);
                    setChangePasswordError("");
                    setChangePasswordDraft({ current: "", next: "", confirm: "" });
                  }}
                  >
                    {hasPassword ? "Change password" : "Set password"}
                  </button>
                </div>
                {profileError && <div className="col-span-full text-sm text-red-300">{profileError}</div>}
                <div className="col-span-full flex flex-wrap gap-3 pt-2">
                  <button
                    className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-amber-300"
                    disabled={savingProfile}
                    type="submit"
                  >
                    {savingProfile ? "Saving..." : "Save profile"}
                  </button>
                  <button
                    className="rounded-2xl border border-slate-700 px-6 py-3 text-sm font-semibold text-white transition hover:border-slate-500"
                    type="button"
                    onClick={() => {
                      setProfileError("");
                      const parsed = parsePhone(user?.phone);
                      setProfileDraft({
                        name: user?.name ?? "",
                        email: user?.email ?? "",
                        phoneCountry: parsed.code,
                        phoneNumber: parsed.number,
                        password: "",
                      });
                    }}
                  >
                    Reset
                  </button>
                </div>
              </form>
            ) : (
              <form className="mt-6 space-y-4" onSubmit={handlePasswordSave}>
                <div className="grid gap-4 sm:grid-cols-2">
                  {hasPassword && (
                    <label className="text-sm font-medium text-white">
                      Current password
                      <input
                        className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                        type="password"
                        value={changePasswordDraft.current}
                        onChange={(e) =>
                          setChangePasswordDraft((prev) => ({ ...prev, current: e.target.value }))
                        }
                        placeholder="********"
                      />
                    </label>
                  )}
                  <label className="text-sm font-medium text-white">
                    New password
                    <input
                      className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                      type="password"
                      value={changePasswordDraft.next}
                      onChange={(e) =>
                        setChangePasswordDraft((prev) => ({ ...prev, next: e.target.value }))
                      }
                      placeholder="********"
                    />
                  </label>
                  <label className="text-sm font-medium text-white sm:col-span-2">
                    Confirm new password
                    <input
                      className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                      type="password"
                      value={changePasswordDraft.confirm}
                      onChange={(e) =>
                        setChangePasswordDraft((prev) => ({ ...prev, confirm: e.target.value }))
                      }
                      placeholder="********"
                    />
                  </label>
                </div>
                {changePasswordError && <p className="text-sm text-rose-300">{changePasswordError}</p>}
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-amber-300 disabled:opacity-60"
                    disabled={changingPassword}
                    type="submit"
                  >
                    {changingPassword ? "Saving..." : "Save password"}
                  </button>
                  <button
                    className="rounded-2xl border border-slate-700 px-6 py-3 text-sm font-semibold text-white transition hover:border-slate-500"
                    type="button"
                    onClick={() => {
                      setChangePasswordMode(false);
                      setChangePasswordError("");
                      setChangePasswordDraft({ current: "", next: "", confirm: "" });
                    }}
                  >
                    Back
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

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
                    setResBarberId(e.target.value);
                    setResTime("");
                    loadSlots(e.target.value, resDate);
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
                    setResDate(e.target.value);
                    setResTime("");
                    loadSlots(resBarberId, e.target.value);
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
                      const active = resTime === slot.time;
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
                      );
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
    </div>
  );
}

function parsePhone(raw) {
  const value = (raw || "").trim();
  const match = value.match(/^(\+\d{1,4})\s*(.*)$/);
  if (match) {
    return { code: match[1], number: match[2] || "" };
  }
  return { code: "+62", number: value || "" };
}

function renderStatusBadge(statusRaw) {
  const status = (statusRaw || "").toString().toLowerCase();
  const tone =
    status === "confirmed"
      ? "bg-emerald-400/15 text-emerald-200 border border-emerald-400/40"
      : status === "completed"
      ? "bg-amber-400/15 text-amber-200 border border-amber-300/40"
      : status === "cancelled"
      ? "bg-rose-500/15 text-rose-200 border border-rose-400/40"
      : "bg-white/10 text-white/70 border border-white/15";

  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold capitalize ${tone}`}>
      {status || "-"}
    </span>
  );
}

export default MemberDashboardPage;
