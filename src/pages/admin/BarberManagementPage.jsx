import { useEffect, useMemo, useState } from "react"
import { API_BASE_URL } from "../../config/api"
import AdminShell from "./AdminShell"

const placeholderAvatar = "https://via.placeholder.com/120x120?text=Barber"

function BarberManagementPage() {
  const [barbers, setBarbers] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [editor, setEditor] = useState(null)

  const adminToken = useMemo(() => (typeof window !== "undefined" ? localStorage.getItem("adminToken") : null), [])
  const authHeaders = adminToken ? { Authorization: `Bearer ${adminToken}` } : {}

  useEffect(() => {
    if (!adminToken) {
      setError("Admin token tidak ditemukan. Silakan login ulang.")
      setLoading(false)
      return
    }
    fetchBarbers()
  }, [adminToken])

  async function fetchBarbers() {
    setLoading(true)
    setError("")
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/barbers`, { headers: authHeaders })
      const data = await res.json().catch(() => [])
      if (!res.ok) {
        throw new Error(data.error || data.message || "Failed to fetch barbers")
      }
      const normalized = data.map((b) => ({ ...b, is_active: Boolean(b.is_active) }))
      setBarbers(normalized)
    } catch (err) {
      setError(err.message || "Failed to fetch barbers")
    } finally {
      setLoading(false)
    }
  }

  function openEditor(barber) {
    const baseRecord = barber || {
      barber_id: null,
      full_name: "",
      phone_number: "",
      bio: "",
      is_active: true,
      photo_url: null,
    }
    setEditor({ record: { ...baseRecord }, photoFile: null, photoPreview: null })
  }

  function handleEditorChange(field, value) {
    setEditor((prev) => (prev ? { ...prev, record: { ...prev.record, [field]: value } } : null))
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0]
    if (!file) {
      setEditor((prev) => (prev ? { ...prev, photoFile: null, photoPreview: null } : prev))
      return
    }
    setEditor((prev) =>
      prev
        ? {
            ...prev,
            photoFile: file,
            photoPreview: URL.createObjectURL(file),
          }
        : prev,
    )
  }

  async function uploadPhoto(barberId, file) {
    const formData = new FormData()
    formData.append("photo", file)

    const res = await fetch(`${API_BASE_URL}/api/admin/barbers/${barberId}/photo`, {
      method: "POST",
      headers: authHeaders,
      body: formData,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.message || data.error || "Failed to upload photo")
    }
    return data
  }

  async function handleSave(event) {
    event.preventDefault()
    if (!editor) return
    if (!adminToken) {
      setError("Admin token tidak ditemukan. Silakan login ulang.")
      return
    }

    setSaving(true)
    setError("")

    try {
      const payload = {
        full_name: editor.record.full_name,
        phone_number: editor.record.phone_number,
        bio: editor.record.bio,
        is_active: Boolean(editor.record.is_active),
      }

      const isUpdate = Boolean(editor.record.barber_id)
      const endpoint = isUpdate
        ? `${API_BASE_URL}/api/admin/barbers/${editor.record.barber_id}`
        : `${API_BASE_URL}/api/admin/barbers`
      const method = isUpdate ? "PUT" : "POST"

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || data.message || "Failed to save barber")
      }

      let savedBarber = { ...data, is_active: Boolean(data.is_active) }

      if (editor.photoFile) {
        const uploadResult = await uploadPhoto(savedBarber.barber_id, editor.photoFile)
        if (uploadResult?.photo_url) {
          savedBarber.photo_url = uploadResult.photo_url
        }
      }

      setBarbers((prev) => {
        if (isUpdate) {
          return prev.map((barber) => (barber.barber_id === savedBarber.barber_id ? savedBarber : barber))
        }
        return [...prev, savedBarber]
      })
      setEditor(null)
    } catch (err) {
      setError(err.message || "Failed to save barber")
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(barber) {
    setError("")
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/barbers/${barber.barber_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ is_active: !barber.is_active }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || data.message || "Failed to update status")
      }
      const updated = { ...data, is_active: Boolean(data.is_active) }
      setBarbers((prev) => prev.map((item) => (item.barber_id === updated.barber_id ? updated : item)))
    } catch (err) {
      setError(err.message || "Failed to update status")
    }
  }

  async function handleDeleteBarber(barberId) {
    if (!barberId) return
    const confirmDelete = window.confirm("Delete this barber? This cannot be undone.")
    if (!confirmDelete) return
    setError("")
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/barbers/${barberId}`, {
        method: "DELETE",
        headers: authHeaders,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || data.message || "Failed to delete barber")
      }
      setBarbers((prev) => prev.filter((b) => b.barber_id !== barberId))
    } catch (err) {
      setError(err.message || "Failed to delete barber")
    }
  }

  return (
    <AdminShell
      description="Assign stylists, upload profile photos, and keep barbers up to date."
      title="Barber Management"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <button
          className="rounded-full bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-amber-300"
          onClick={() => openEditor(null)}
          type="button"
        >
          Add Barber
        </button>
        {error && <p className="text-sm text-rose-300">{error}</p>}
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">Loading barbers...</p>
      ) : (
        <section className="space-y-4">
          {barbers.map((barber) => {
            const photoSrc = barber.photo_url ? `${API_BASE_URL}${barber.photo_url}` : placeholderAvatar
            return (
              <article
                key={barber.barber_id}
                className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/40 p-5 shadow-[0_0_25px_rgba(15,23,42,0.35)] md:flex-row md:items-center"
              >
                <img
                  alt={barber.full_name}
                  className="h-20 w-20 rounded-2xl border border-slate-800 object-cover"
                  src={photoSrc}
                />
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-semibold text-white">{barber.full_name}</h2>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
                        barber.is_active ? "bg-emerald-500/15 text-emerald-200" : "bg-slate-700 text-slate-200"
                      }`}
                    >
                      {barber.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <p className="text-sm text-slate-400">Phone: {barber.phone_number || "-"}</p>
                  <p className="text-sm text-slate-400">{barber.bio || "No bio yet."}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                      barber.is_active
                        ? "border border-rose-500/60 text-rose-200 hover:bg-rose-500/10"
                        : "border border-emerald-500/60 text-emerald-200 hover:bg-emerald-500/10"
                    }`}
                    onClick={() => toggleActive(barber)}
                    type="button"
                  >
                    {barber.is_active ? "Set Inactive" : "Set Active"}
                  </button>
                  <button
                    className="rounded-full border border-slate-700 px-4 py-2 text-sm font-semibold text-white transition hover:border-amber-400/70"
                    onClick={() => openEditor(barber)}
                    type="button"
                  >
                    Edit barber
                  </button>
                  <button
                    className="rounded-full border border-rose-500/70 px-4 py-2 text-sm font-semibold text-rose-100 transition hover:bg-rose-500/10"
                    onClick={() => handleDeleteBarber(barber.barber_id)}
                    type="button"
                  >
                    Delete
                  </button>
                </div>
              </article>
            )
          })}
          {!barbers.length && <p className="text-sm text-slate-400">No barbers yet.</p>}
        </section>
      )}

      {editor && (
        <section className="mt-8 rounded-2xl border border-amber-500/30 bg-slate-900/70 p-6 shadow-[0_0_40px_rgba(245,158,11,0.2)]">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.35em] text-amber-400">Editor</p>
              <h2 className="text-2xl font-semibold">
                {editor.record.barber_id ? `Edit ${editor.record.full_name}` : "Create Barber"}
              </h2>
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
                onChange={(event) => handleEditorChange("full_name", event.target.value)}
                required
                value={editor.record.full_name}
              />
            </label>
            <label className="text-sm font-medium">
              Phone Number
              <input
                className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                onChange={(event) => handleEditorChange("phone_number", event.target.value)}
                value={editor.record.phone_number}
              />
            </label>
            <label className="md:col-span-2 text-sm font-medium">
              Bio
              <textarea
                className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition focus:border-amber-400"
                onChange={(event) => handleEditorChange("bio", event.target.value)}
                rows={3}
                value={editor.record.bio}
              />
            </label>

            <label className="text-sm font-medium">
              Photo
              <input
                accept="image/png, image/jpeg"
                className="mt-2 w-full rounded-2xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm outline-none transition file:mr-3 file:rounded-xl file:border-0 file:bg-amber-400 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-900 hover:file:bg-amber-300"
                onChange={handleFileChange}
                type="file"
              />
              {(editor.photoPreview || editor.record.photo_url) && (
                <img
                  alt="Preview"
                  className="mt-3 h-24 w-24 rounded-2xl border border-slate-800 object-cover"
                  src={editor.photoPreview || `${API_BASE_URL}${editor.record.photo_url}`}
                />
              )}
            </label>

            <div className="flex items-center gap-3 text-sm font-medium">
              <span>Status:</span>
              <button
                className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                  editor.record.is_active
                    ? "border border-emerald-500/60 text-emerald-200 hover:bg-emerald-500/10"
                    : "border border-slate-700 text-slate-200 hover:border-amber-400/60 hover:text-amber-200"
                }`}
                onClick={() => handleEditorChange("is_active", !editor.record.is_active)}
                type="button"
              >
                {editor.record.is_active ? "Active" : "Inactive"}
              </button>
            </div>

            <div className="col-span-full flex flex-wrap gap-3">
              <button
                className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-amber-300"
                disabled={saving}
                type="submit"
              >
                {saving ? "Saving..." : "Save"}
              </button>
              <button
                className="rounded-2xl border border-slate-800 px-6 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-600"
                onClick={() => setEditor(null)}
                type="button"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}
    </AdminShell>
  )
}

export default BarberManagementPage
