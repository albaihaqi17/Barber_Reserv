const bcrypt = require("bcryptjs")
const mysql = require("mysql2/promise")
require("dotenv").config()

async function seedAdmin() {
  const pool = await mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "barber_booking_db",
    waitForConnections: true,
    connectionLimit: 5,
  })

  try {
    const username = "admin"
    const password = "admin123"
    const role = "admin"

    const passwordHash = await bcrypt.hash(password, 10)
    await pool.execute(
      "INSERT INTO admins (username, password_hash, role) VALUES (?, ?, ?)",
      [username, passwordHash, role],
    )

    console.log("Admin inserted")
  } catch (err) {
    console.error("Failed to seed admin:", err)
  } finally {
    await pool.end()
  }
}

seedAdmin()
