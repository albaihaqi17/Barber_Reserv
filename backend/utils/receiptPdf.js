const PDFDocument = require("pdfkit")

function formatMoney(value) {
  const num = Number(value || 0)
  if (!Number.isFinite(num)) return "-"
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(num)
}

function formatDateTime(dateVal) {
  if (!dateVal) return "-"
  try {
    return new Date(dateVal).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })
  } catch {
    return String(dateVal)
  }
}

function sectionTitle(doc, label) {
  doc.moveDown(0.6)
  doc.fontSize(11.5).fillColor("#111827").text(label.toUpperCase(), { underline: true })
  doc.moveDown(0.2)
  doc.fillColor("#111827")
}

function kv(doc, label, value) {
  doc.fontSize(10.5).fillColor("#4B5563").text(label, { continued: true, width: 140 })
  doc.fillColor("#111827").text(value ?? "-", { continued: false })
}

async function generateReceiptPdf(data) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 })
    const chunks = []
    doc.on("data", (c) => chunks.push(c))
    doc.on("end", () => resolve(Buffer.concat(chunks)))
    doc.on("error", reject)

    // Header bar
    doc.rect(doc.page.margins.left, 40, doc.page.width - doc.page.margins.left * 2, 36).fill("#0f172a")
    doc.fillColor("#fcd34d").fontSize(12).text("Six's Seven Barbershop", doc.page.margins.left + 12, 50, {
      align: "left",
    })

    // Title
    doc.moveDown(2)
    doc.fillColor("#111827").fontSize(20).text("Payment Receipt")
    doc.moveDown(0.5)
    doc.fillColor("#6B7280").fontSize(11).text("Thank you for your payment.", { align: "left" })
    doc.moveDown(1)

    // Payment summary card
    const startY = doc.y
    doc.roundedRect(doc.page.margins.left, startY, doc.page.width - doc.page.margins.left * 2, 160, 12).fill("#f8fafc")
    doc.y = startY + 12
    doc.x = doc.page.margins.left + 16

    sectionTitle(doc, "Payment")
    kv(doc, "Receipt type", data.receipt_type || "-")
    kv(doc, "Payment ID", data.payment_id || "-")
    kv(doc, "Transaction ref", data.transaction_reference || "-")
    kv(doc, "Payment method", data.payment_method || "-")
    kv(doc, "Amount", formatMoney(data.amount))
    kv(doc, "Paid at", formatDateTime(data.paid_at))

    doc.moveDown(1)
    sectionTitle(doc, "Customer")
    kv(doc, "Name", data.user_name || "-")
    kv(doc, "Email", data.user_email || "-")
    kv(doc, "Phone", data.user_phone || "-")

    doc.moveDown(1)
    sectionTitle(doc, data.receipt_type === "membership" ? "Membership" : "Booking")
    if (data.receipt_type === "membership") {
      kv(doc, "Membership", "Active")
    } else {
      kv(doc, "Booking ID", data.booking_id || "-")
      kv(doc, "Service", data.service_name || "-")
      kv(doc, "Barber", data.barber_name || "-")
      kv(doc, "Date", data.slot_date || "-")
      kv(doc, "Time", data.start_time || "-")
    }

    // Footer
    doc.moveDown(3)
    doc.fillColor("#6B7280").fontSize(10).text("Six's Seven Barbershop", { align: "center" })
    doc.text("Jl. Merdeka No. 17, Bandung", { align: "center" })
    doc.text("Open daily 09:00 - 21:00", { align: "center" })

    doc.end()
  })
}

module.exports = { generateReceiptPdf }
