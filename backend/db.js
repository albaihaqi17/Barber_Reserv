const path = require("path");
const { createPool } = require("mysql2/promise");
const dotenv = require("dotenv");

// Load env from backend/.env first, then fall back to root .env if present
dotenv.config({ path: path.join(__dirname, ".env") });
dotenv.config();

const pool = createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

module.exports = pool;
