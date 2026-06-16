const pool = require("../db");

async function getAdminByUsername(username) {
  const [rows] = await pool.query(`SELECT * FROM Admins WHERE username = ? LIMIT 1`, [username]);
  return rows[0] || null;
}

module.exports = { getAdminByUsername };
