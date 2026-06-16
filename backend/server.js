const express = require("express");
const cors = require("cors");
const path = require("path");
const dotenv = require("dotenv");
const pool = require("./db");

const serviceRoutes = require("./routes/serviceRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const barberRoutes = require("./routes/barberRoutes");
const membershipRoutes = require("./routes/membershipRoutes");

// Load env from backend/.env first, then root .env if present
dotenv.config({ path: path.join(__dirname, ".env") });
dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/health", async (_req, res) => {
  try {
    const [rows] = await pool.query("SELECT 1 AS test");
    res.json({ ok: true, db: rows[0].test });
  } catch (err) {
    res.status(500).json({ ok: false, error: "Database connection failed" });
  }
});

app.use("/api", serviceRoutes);
app.use("/api", bookingRoutes);
app.use("/api", authRoutes);
app.use("/api", adminRoutes);
app.use("/api", barberRoutes);
app.use("/api", membershipRoutes);

const port = process.env.PORT || 5000;
app.listen(port, () => {
  console.log(`API server running on port ${port}`);
});
