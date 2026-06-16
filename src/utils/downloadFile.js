import { API_BASE_URL } from "../config/api"

export async function downloadBlob(url, filename, token) {
  const fullUrl = url.startsWith("http") ? url : `${API_BASE_URL}${url}`
  const res = await fetch(fullUrl, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  })
  if (!res.ok) throw new Error("Failed to download file")
  const blob = await res.blob()
  const blobUrl = window.URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = blobUrl
  link.download = filename || "download"
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.URL.revokeObjectURL(blobUrl)
}

export default downloadBlob
