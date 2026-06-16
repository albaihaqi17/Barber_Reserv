const fs = require("fs")
const path = require("path")
const PDFDocument = require("pdfkit")

const outDir = path.join(__dirname, "..", "tmp")
const outFile = path.join(outDir, "test-receipt.pdf")

fs.mkdirSync(outDir, { recursive: true })

const doc = new PDFDocument({ size: "A4", margin: 50 })
doc.pipe(fs.createWriteStream(outFile))

doc.fontSize(20).text("Six's Seven Barbershop", { align: "center" })
doc.moveDown()
doc.fontSize(12).text("Test Receipt PDF", { align: "center" })
doc.moveDown(2)

doc.fontSize(11).text("Customer: Test User")
doc.text("Service : Sample Haircut")
doc.text("Price   : IDR 90.000")
doc.moveDown()
doc.text("Thank you for testing PDFKit integration.")

doc.end()

console.log(`PDF written to ${outFile}`)
