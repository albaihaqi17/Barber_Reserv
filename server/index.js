import fs from "fs"
import path from "path"
import express from "express"
import bcrypt from "bcryptjs"
import { fileURLToPath } from "url"
import { findAdminByUsername, seedDefaultAdmin } from "./adminStore.js"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const clientDistPath = path.resolve(__dirname, "../dist")
const hasClientBuild = fs.existsSync(path.join(clientDistPath, "index.html"))

const app = express()
const PORT = process.env.PORT || 4000

app.use(express.json())

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" })
})

app.post("/api/admin/login", async (req, res) => {
  const { username, password } = req.body ?? {}
  if (!username || !password) {
    return res.status(400).json({ message: "Username and password are required." })
  }

  const admin = await findAdminByUsername(username)
  if (!admin) {
    return res.status(401).json({ message: "Invalid credentials." })
  }

  const isValid = await bcrypt.compare(password, admin.passwordHash)
  if (!isValid) {
    return res.status(401).json({ message: "Invalid credentials." })
  }

  return res.json({
    message: "Authentication successful.",
    user: { username: admin.username },
    token: "mock-admin-token",
  })
})

const QUEUE_SAMPLE = [
  {
    booking_id: 1,
    user_id: 10,
    user_name: "Sample User",
    user_phone: "+62 81234567890",
    service_name: "Haircut",
    barber_name: "Bang Dimas",
    slot_date: new Date().toISOString().slice(0, 10),
    start_time: "10:00",
  },
]

// Reference SQL for a real database implementation:
// SELECT
//   b.booking_id,
//   b.user_id,
//   u.full_name AS user_name,
//   u.phone_number AS user_phone,
//   s.service_name,
//   br.full_name AS barber_name,
//   ts.slot_date,
//   ts.start_time
// FROM bookings b
// JOIN users u ON u.user_id = b.user_id
// JOIN services s ON s.service_id = b.service_id
// JOIN barbers br ON br.barber_id = b.barber_id
// JOIN time_slots ts ON ts.slot_id = b.slot_id
// WHERE ts.slot_date = CURRENT_DATE
//   AND b.status <> 'cancelled'
//   AND (ts.slot_date > CURRENT_DATE OR (ts.slot_date = CURRENT_DATE AND ts.start_time > CURRENT_TIME))
// ORDER BY ts.start_time ASC;

app.get("/api/admin/queue/today", (req, res) => {
  const auth = req.headers.authorization || ""
  if (!auth.startsWith("Bearer")) {
    return res.status(401).json({ message: "Unauthorized" })
  }

  const today = new Date().toISOString().slice(0, 10)
  const filtered = QUEUE_SAMPLE.filter((q) => q.slot_date === today)
  return res.json({ queue: filtered })
})

if (hasClientBuild) {
  // Serve the Vite-built client when present (useful for production deploys)
  app.use(express.static(clientDistPath))
  app.get("*", (req, res) => {
    if (req.path.startsWith("/api")) {
      return res.status(404).json({ message: "Not found" })
    }
    return res.sendFile(path.join(clientDistPath, "index.html"))
  })
} else {
  console.warn("Skipping static client serving because dist/ build was not found.")
}

async function startServer() {
  try {
    const seeded = await seedDefaultAdmin()
    if (seeded) {
      console.log("Seeded default admin user.")
    }

    app.listen(PORT, () => {
      console.log(`Admin auth server listening on http://localhost:${PORT}`)
    })
  } catch (error) {
    console.error("Failed to start server", error)
    process.exit(1)
  }
}

startServer()
