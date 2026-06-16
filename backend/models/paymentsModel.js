const pool = require("../db");

async function createPayment(
  {
    booking_id = null,
    user_id = null,
    payment_for,
    amount,
    payment_method,
    payment_status,
    transaction_reference = null,
    paid_at = null,
  },
  connection = pool,
) {
  const [result] = await connection.query(
    `
      INSERT INTO Payments
      (booking_id, user_id, payment_for, amount, payment_method, payment_status, transaction_reference, paid_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `,
    [booking_id, user_id, payment_for, amount, payment_method, payment_status, transaction_reference, paid_at],
  );
  const [rows] = await connection.query(`SELECT * FROM Payments WHERE payment_id = ?`, [result.insertId]);
  return rows[0] || null;
}

module.exports = { createPayment };
