const pool = require("../db");

async function getActiveBarbers() {
  const [rows] = await pool.query(
    `
      SELECT barber_id, full_name, phone_number, bio, is_active, photo_url, created_at, updated_at
      FROM Barbers
      WHERE is_active = 1 OR is_active IS NULL
    `,
  );
  return rows;
}

async function getAllBarbers() {
  const [rows] = await pool.query(
    `SELECT barber_id, full_name, phone_number, bio, is_active, photo_url, created_at, updated_at FROM Barbers`,
  );
  return rows;
}

async function getBarberById(barber_id) {
  const [rows] = await pool.query(
    `SELECT barber_id, full_name, phone_number, bio, is_active, photo_url, created_at, updated_at FROM Barbers WHERE barber_id = ? LIMIT 1`,
    [barber_id],
  );
  return rows[0] || null;
}

async function createBarber(full_name, phone_number, bio, is_active = true) {
  const [result] = await pool.query(
    `
      INSERT INTO Barbers (full_name, phone_number, bio, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, NOW(), NOW())
    `,
    [full_name, phone_number, bio, is_active ? 1 : 0],
  );
  return getBarberById(result.insertId);
}

async function updateBarber(barber_id, fields) {
  const { full_name, phone_number, bio, is_active } = fields;
  await pool.query(
    `
      UPDATE Barbers
      SET full_name = COALESCE(?, full_name),
          phone_number = COALESCE(?, phone_number),
          bio = COALESCE(?, bio),
          is_active = COALESCE(?, is_active),
          updated_at = NOW()
      WHERE barber_id = ?
    `,
    [full_name ?? null, phone_number ?? null, bio ?? null, is_active ?? null, barber_id],
  );
  return getBarberById(barber_id);
}

async function deleteBarber(barber_id) {
  await pool.query(`DELETE FROM Barbers WHERE barber_id = ?`, [barber_id]);
}

async function updateBarberPhoto(barber_id, photo_url) {
  await pool.query(
    `UPDATE Barbers SET photo_url = ?, updated_at = NOW() WHERE barber_id = ?`,
    [photo_url, barber_id],
  );
  return getBarberById(barber_id);
}

module.exports = {
  getActiveBarbers,
  getAllBarbers,
  getBarberById,
  createBarber,
  updateBarber,
  deleteBarber,
  updateBarberPhoto,
};
