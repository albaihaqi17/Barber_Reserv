const pool = require("../db");

async function createBooking(user_id, barber_id, service_id, slot_id, total_price) {
  const [result] = await pool.query(
    `
      INSERT INTO Bookings (user_id, barber_id, service_id, slot_id, status, payment_status, total_price, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'confirmed', 'unpaid', ?, NOW(), NOW())
    `,
    [user_id, barber_id, service_id, slot_id, total_price],
  );
  const [rows] = await pool.query(`SELECT * FROM Bookings WHERE booking_id = ?`, [result.insertId]);
  return rows[0] || null;
}

async function getBookingsByUserId(user_id) {
  const [rows] = await pool.query(`SELECT * FROM Bookings WHERE user_id = ? ORDER BY created_at DESC`, [user_id]);
  return rows;
}

async function getUpcomingBookingsByUserId(user_id) {
  const [rows] = await pool.query(
    `
      SELECT b.*, s.service_name, s.duration_minutes, s.price, br.full_name AS barber_name, ts.slot_date, ts.start_time, ts.end_time
      FROM Bookings b
      JOIN Services s ON b.service_id = s.service_id
      JOIN Barbers br ON b.barber_id = br.barber_id
      JOIN Time_Slots ts ON b.slot_id = ts.slot_id
      WHERE b.user_id = ? AND TIMESTAMP(ts.slot_date, ts.start_time) >= NOW()
      ORDER BY ts.slot_date, ts.start_time
    `,
    [user_id],
  );
  return rows;
}

async function getPastBookingsByUserId(user_id) {
  const [rows] = await pool.query(
    `
      SELECT b.*, s.service_name, s.duration_minutes, s.price, br.full_name AS barber_name, ts.slot_date, ts.start_time, ts.end_time
      FROM Bookings b
      JOIN Services s ON b.service_id = s.service_id
      JOIN Barbers br ON b.barber_id = br.barber_id
      JOIN Time_Slots ts ON b.slot_id = ts.slot_id
      WHERE b.user_id = ? AND TIMESTAMP(ts.slot_date, ts.start_time) < NOW()
      ORDER BY ts.slot_date DESC, ts.start_time DESC
    `,
    [user_id],
  );
  return rows;
}

async function getBookingByIdAndUserId(booking_id, user_id) {
  const [rows] = await pool.query(
    `SELECT * FROM Bookings WHERE booking_id = ? AND user_id = ? LIMIT 1`,
    [booking_id, user_id],
  );
  return rows[0] || null;
}

async function getBookingById(booking_id) {
  const [rows] = await pool.query(`SELECT * FROM Bookings WHERE booking_id = ? LIMIT 1`, [booking_id]);
  return rows[0] || null;
}

async function updateBookingStatus(booking_id, status) {
  await pool.query(
    `
      UPDATE Bookings
      SET status = ?, updated_at = NOW()
      WHERE booking_id = ?
    `,
    [status, booking_id],
  );
  return getBookingById(booking_id);
}

async function updateBookingSlotAndBarber(booking_id, barber_id, slot_id) {
  await pool.query(
    `
      UPDATE Bookings
      SET barber_id = ?, slot_id = ?, updated_at = NOW()
      WHERE booking_id = ?
    `,
    [barber_id, slot_id, booking_id],
  );
  return getBookingById(booking_id);
}

module.exports = {
  createBooking,
  getBookingsByUserId,
  getUpcomingBookingsByUserId,
  getPastBookingsByUserId,
  getBookingByIdAndUserId,
  getBookingById,
  updateBookingStatus,
  updateBookingSlotAndBarber,
};
