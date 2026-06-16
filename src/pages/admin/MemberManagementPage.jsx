import { useEffect, useMemo, useState } from "react"
import { API_BASE_URL } from "../../config/api"
import AdminShell from "./AdminShell"

function MemberManagementPage() {
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [editor, setEditor] = useState(null)
  const [saving, setSaving] = useState(false)

  const adminToken = useMemo(() => (typeof window !== "undefined" ? localStorage.getItem("adminToken") : null), [])
  const authHeaders = adminToken ? { Authorization: `Bearer ${adminToken}` } : {}

  useEffect(() => {
    if (!adminToken) {
      setError("Admin token tidak ditemukan. Silakan login ulang.")
      setLoading(false)
      return
    }
    fetchMembers()
  }, [adminToken])

  async function fetchMembers() {
    setLoading(true)
    setError("")
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/users`, { headers: authHeaders })
      const data = await res.json().catch(() => [])
      if (!res.ok) throw new Error(data.message || data.error || "Failed to fetch users")
      setMembers(data)
    } catch (err) {
      setError(err.message || "Failed to fetch users")
    } finally {
      setLoading(false)
    }
  }

  function openEditor(member) {
    setEditor({
      record: {
        user_id: member.user_id,
        full_name: member.full_name,
        email: member.email,
        phone_number: member.phone_number,
      },
      original: member,
    })
  }

  function handleChange(field, value) {
    setEditor((prev) => (prev ? { ...prev, record: { ...prev.record, [field]: value } } : null))
  }

  async function handleSave(event) {
    event.preventDefault()
    if (!editor?.record.user_id) return
    setSaving(true)
    setError("")
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/users/${editor.record.user_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          full_name: editor.record.full_name,
          phone_number: editor.record.phone_number,
          email: editor.record.email,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || data.error || "Failed to update user")
      setMembers((prev) => prev.map((m) => (m.user_id === data.user_id ? data : m)))
      setEditor(null)
    } catch (err) {
      setError(err.message || "Failed to update user")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id) {
    if (!id) return
    const confirmDelete = window.confirm("Delete this user?")
    if (!confirmDelete) return
    setError("")
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/users/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (res.status === 400 && data?.message) {
          alert(data.message)
          return
        }
        throw new Error(data.message || data.error || "Failed to delete user")
      }
      setMembers((prev) => prev.filter((m) => m.user_id !== id))
      if (editor?.record.user_id === id) setEditor(null)
    } catch (err) {
      setError(err.message || "Failed to delete user")
    }
  }

  const memberStatusLabel = (member) => {
    const today = new Date().toISOString().slice(0, 10)
    const active = member.is_member && member.membership_end && member.membership_end >= today
    return active ? "Active member" : "Not a member"
  }

  return (
    <AdminShell description="Manage member accounts and contact info." title="Member Management">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        {error && <p className="text-sm text-rose-300">{error}</p>}
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">Loading members...</p>
      ) : (
        <section className="space-y-4">
          {members.map((member) => (
            <article key={member.user_id} className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-sm text-slate-400">ID: {member.user_id}</p>
                  <h2 className="text-xl font-semibold text-white">{member.full_name}</h2>
                  <p className="text-sm text-slate-400">
                    Member status:{" "}
                    <span
                      className={
                        memberStatusLabel(member) === "Active member" ? "text-emerald-300" : "text-rose-300"
                      }
                    >
                      {memberStatusLabel(member)}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">Email: {member.email}</p>
                  <p className="text-xs text-slate-500">Phone: {member.phone_number || "-"}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    className="rounded-full border border-slate-700 px-4 py-2 text-sm font-semibold text-white transition hover:border-amber-400/70"
                    onClick={() => openEditor(member)}
                  >
                    Edit member
                  </button>
                  <button
                    className="rounded-full border border-rose-500/60 px-4 py-2 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/10"
                    onClick={() => handleDelete(member.user_id)}
                    type="button"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
          {!members.length && <p className="text-sm text-slate-400">No members found.</p>}
        </section>
      )}

      {editor && (
        <section className="mt-8 rounded-2xl border border-amber-500/30 bg-slate-900/70 p-6 shadow-[0_0_40px_rgba(245,158,11,0.2)]">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.35em] text-amber-400">Editor</p>
              <h2 className="text-2xl font-semibold">Edit {editor.record.full_name}</h2>
            </div>
            <button className="text-sm font-semibold text-slate-400 transition hover:text-white" onClick={() => setEditor(null)}>
              Close
            </button>
          </div>

          <form className="mt-6 grid gap-4 md:grid-cols-2" onSubmit={handleSave}>
            <label className="text-sm font-medium">
              Full Name
              <input
                className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                value={editor.record.full_name}
                onChange={(event) => handleChange("full_name", event.target.value)}
                required
              />
            </label>
            <label className="text-sm font-medium">
              Email
              <input
                className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                type="email"
                value={editor.record.email}
                onChange={(event) => handleChange("email", event.target.value)}
                required
              />
            </label>
            <label className="text-sm font-medium">
              Phone Number
              <input
                className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                value={editor.record.phone_number || ""}
                onChange={(event) => handleChange("phone_number", event.target.value)}
              />
            </label>

            <div className="col-span-full flex flex-wrap gap-3">
              <button
                className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-amber-300"
                disabled={saving}
                type="submit"
              >
                {saving ? "Saving..." : "Save changes"}
              </button>
              <button
                className="rounded-2xl border border-slate-800 px-6 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-600"
                onClick={() => setEditor({ ...editor, record: { ...editor.original } })}
                type="button"
              >
                Reset
              </button>
              <button
                className="rounded-2xl border border-rose-500/60 px-6 py-3 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/10"
                onClick={() => handleDelete(editor.record.user_id)}
                type="button"
              >
                Delete user
              </button>
            </div>
          </form>
        </section>
      )}
    </AdminShell>
  )
}

export default MemberManagementPage
