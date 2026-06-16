const express = require("express");
const authUser = require("../middleware/authUser");
const pool = require("../db");
const {
  getUpcomingBookingsByUserId,
  getPastBookingsByUserId,
  getBookingByIdAndUserId,
  updateBookingStatus,
  getBookingById,
} = require("../models/bookingsModel");
const { getUserById } = require("../models/usersModel");
const { clearSlotIfNoActiveBookings, ensureBaseSlotsForBarberAndDate } = require("../models/timeSlotsModel");
const { createPayment } = require("../models/paymentsModel");
const { isSlotExpired, deriveBookingStatus } = require("../utils/timeRules");
const { generateReceiptPdf } = require("../utils/receiptPdf");

const router = express.Router();

function normalizeStartTime(startTime) {
  const trimmed = (startTime || "").slice(0, 5);
  return `${trimmed}:00`;
}

router.post("/bookings", authUser, async (req, res) => {
  const { barber_id, slot_date, start_time, service_id, total_price, payment_option } = req.body || {};
  if (!barber_id || !slot_date || !start_time || !service_id) {
    return res.status(400).json({ message: "Missing required fields" });
  }
  const paymentOption = payment_option === "gateway" ? "gateway" : "cashier";

  const normalizedStart = normalizeStartTime(start_time);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [slotRows] = await conn.query(
      `
        SELECT * FROM Time_Slots
        WHERE barber_id = ? AND slot_date = ? AND start_time = ? AND is_available = 1 AND current_bookings = 0 AND max_bookings = 1
        FOR UPDATE
      `,
      [barber_id, slot_date, normalizedStart],
    );
    const slot = slotRows[0];
    if (!slot) {
      await conn.rollback();
      return res.status(400).json({ message: "Slot not available" });
    }

    const [bookingResult] = await conn.query(
      `
        INSERT INTO Bookings (user_id, barber_id, service_id, slot_id, status, payment_status, total_price, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'confirmed', ?, ?, NOW(), NOW())
      `,
      [req.user.user_id, barber_id, service_id, slot.slot_id, paymentOption === "gateway" ? "paid" : "unpaid", total_price || 0],
    );
    const bookingId = bookingResult.insertId;

    await conn.query(
      `
        UPDATE Time_Slots
        SET
          current_bookings = 1,
          is_available = 0,
          updated_at = NOW()
        WHERE slot_id = ?
      `,
      [slot.slot_id],
    );

    let payment = null
    if (paymentOption === "gateway") {
      payment = await createPayment(
        {
          booking_id: bookingId,
          user_id: req.user.user_id,
          payment_for: "booking",
          amount: total_price || 0,
          payment_method: "dummy_gateway",
          payment_status: "paid",
          transaction_reference: `DUMMY-${Date.now()}`,
          paid_at: new Date(),
        },
        conn,
      );
    }

    await conn.commit();
    const [bookingRows] = await pool.query(`SELECT * FROM Bookings WHERE booking_id = ?`, [bookingId]);
    return res.status(201).json({
      ...(bookingRows[0] || {}),
      payment_id: payment?.payment_id || null,
      receipt_url: payment ? `/api/me/payments/${payment.payment_id}/receipt` : null,
    });
  } catch (err) {
    await conn.rollback();
    console.error("Failed to create booking:", err);
    return res.status(500).json({ message: "Failed to create booking" });
  } finally {
    conn.release();
  }
});

router.get("/me/bookings/upcoming", authUser, async (req, res) => {
  try {
    const data = await getUpcomingBookingsByUserId(req.user.user_id);
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch bookings" });
  }
});

router.get("/me/bookings/recent", authUser, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `
        SELECT
          b.*, s.service_name, s.duration_minutes, s.price, br.full_name AS barber_name,
          DATE_FORMAT(ts.slot_date, '%Y-%m-%d') AS slot_date,
          TIME_FORMAT(ts.start_time, '%H:%i') AS start_time
        FROM Bookings b
        JOIN Services s ON b.service_id = s.service_id
        JOIN Barbers br ON b.barber_id = br.barber_id
        JOIN Time_Slots ts ON b.slot_id = ts.slot_id
        WHERE b.user_id = ?
        ORDER BY ts.slot_date DESC, ts.start_time DESC
        LIMIT 10
      `,
      [req.user.user_id],
    );
    const data = rows.map((row) => ({
      ...row,
      derived_status: deriveBookingStatus(row.status, row.slot_date, row.start_time),
    }));
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch bookings" });
  }
});

router.get("/me/bookings/history", authUser, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `
        SELECT
          b.*, s.service_name, s.duration_minutes, s.price, br.full_name AS barber_name,
          DATE_FORMAT(ts.slot_date, '%Y-%m-%d') AS slot_date,
          TIME_FORMAT(ts.start_time, '%H:%i') AS start_time
        FROM Bookings b
        JOIN Services s ON b.service_id = s.service_id
        JOIN Barbers br ON b.barber_id = br.barber_id
        JOIN Time_Slots ts ON b.slot_id = ts.slot_id
        WHERE b.user_id = ?
        ORDER BY ts.slot_date DESC, ts.start_time DESC
      `,
      [req.user.user_id],
    );
    const data = rows.map((row) => ({
      ...row,
      derived_status: deriveBookingStatus(row.status, row.slot_date, row.start_time),
    }));
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch bookings" });
  }
});

router.get("/me/bookings/:id", authUser, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `
        SELECT
          b.*, s.service_name, s.duration_minutes, s.price, br.full_name AS barber_name,
          DATE_FORMAT(ts.slot_date, '%Y-%m-%d') AS slot_date,
          TIME_FORMAT(ts.start_time, '%H:%i') AS start_time
        FROM Bookings b
        JOIN Services s ON b.service_id = s.service_id
        JOIN Barbers br ON b.barber_id = br.barber_id
        JOIN Time_Slots ts ON b.slot_id = ts.slot_id
        WHERE b.user_id = ? AND b.booking_id = ?
        LIMIT 1
      `,
      [req.user.user_id, req.params.id],
    );
    if (!rows.length) return res.status(404).json({ message: "Booking not found" });
    const booking = rows[0];
    return res.json({
      ...booking,
      derived_status: deriveBookingStatus(booking.status, booking.slot_date, booking.start_time),
    });
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch booking" });
  }
});

router.post("/me/bookings/:id/cancel", authUser, async (req, res) => {
  try {
    const user = await getUserById(req.user.user_id);
    if (!isMembershipActive(user)) {
      return res.status(403).json({ message: "Membership required to cancel bookings" });
    }

    const booking = await getBookingByIdAndUserId(req.params.id, req.user.user_id);
    if (!booking) return res.status(404).json({ message: "Booking not found" });
    if (["cancelled", "completed"].includes(booking.status)) {
      return res.status(400).json({ message: "Booking cannot be cancelled" });
    }

    await updateBookingStatus(booking.booking_id, "cancelled");
    await clearSlotIfNoActiveBookings(booking.slot_id);

    return res.json({ message: "Booking cancelled" });
  } catch (err) {
    return res.status(500).json({ message: "Failed to cancel booking" });
  }
});

router.post("/me/bookings/:id/reschedule", authUser, async (req, res) => {
  const { new_barber_id, new_slot_date, new_start_time } = req.body;
  if (!new_barber_id || !new_slot_date || !new_start_time) {
    return res.status(400).json({ message: "Missing reschedule fields" });
  }

  const normalizedStart = normalizeStartTime(new_start_time);
  const user = await getUserById(req.user.user_id);
  if (!isMembershipActive(user)) {
    return res.status(403).json({ message: "Membership required to reschedule bookings" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [bookingRows] = await conn.query(
      `SELECT b.*,
              DATE_FORMAT(ts.slot_date, '%Y-%m-%d') AS current_slot_date,
              TIME_FORMAT(ts.start_time, '%H:%i') AS current_start_time
       FROM Bookings b
       JOIN Time_Slots ts ON b.slot_id = ts.slot_id
       WHERE b.booking_id = ? AND b.user_id = ?
       FOR UPDATE`,
      [req.params.id, req.user.user_id],
    );
    const booking = bookingRows[0];
    if (!booking) {
      await conn.rollback();
      return res.status(404).json({ message: "Booking not found" });
    }
    if (booking.status === "cancelled") {
      await conn.rollback();
      return res.status(400).json({ message: "Booking already cancelled" });
    }
    const derived = deriveBookingStatus(booking.status, booking.current_slot_date, booking.current_start_time);
    if (derived !== "confirmed") {
      await conn.rollback();
      return res.status(400).json({ message: "Booking cannot be rescheduled" });
    }

    if (isSlotExpired(new_slot_date, normalizedStart)) {
      await conn.rollback();
      return res.status(400).json({ message: "New slot is expired" });
    }

    await ensureBaseSlotsForBarberAndDate(new_barber_id, new_slot_date, conn);

    const [newSlotRows] = await conn.query(
      `
        SELECT * FROM Time_Slots
        WHERE barber_id = ? AND slot_date = ? AND start_time = ? AND is_available = 1 AND current_bookings < max_bookings
        FOR UPDATE
      `,
      [new_barber_id, new_slot_date, normalizedStart],
    );
    const newSlot = newSlotRows[0];
    if (!newSlot) {
      await conn.rollback();
      return res.status(400).json({ message: "New slot not available" });
    }

    await conn.query(
      `UPDATE Bookings SET barber_id = ?, slot_id = ?, updated_at = NOW(), status = 'confirmed' WHERE booking_id = ?`,
      [new_barber_id, newSlot.slot_id, booking.booking_id],
    );
    await conn.query(
      `
        UPDATE Time_Slots
        SET
          current_bookings = current_bookings + 1,
          is_available = 0,
          updated_at = NOW()
        WHERE slot_id = ?
      `,
      [newSlot.slot_id],
    );

    await conn.query(
      `
        UPDATE Time_Slots
        SET current_bookings = 0, is_available = 1, updated_at = NOW()
        WHERE slot_id = ?
      `,
      [booking.slot_id],
    );

    await conn.commit();
    const updated = await getBookingById(booking.booking_id);
    return res.json(updated);
  } catch (err) {
    if (conn) {
      await conn.rollback();
    }
    console.error("Failed to reschedule booking:", err);
    return res.status(500).json({ message: "Failed to reschedule booking" });
  } finally {
    conn.release();
  }
});

router.post("/me/bookings/:id/pay", authUser, async (req, res) => {
  const paymentMethod = req.body?.payment_method || "cashier";
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query(
      `
        SELECT b.*, ts.slot_date, TIME_FORMAT(ts.start_time, '%H:%i') AS start_time
        FROM Bookings b
        JOIN Time_Slots ts ON b.slot_id = ts.slot_id
        WHERE b.booking_id = ? AND b.user_id = ?
        FOR UPDATE
      `,
      [req.params.id, req.user.user_id],
    );
    const booking = rows[0];
    if (!booking) {
      await conn.rollback();
      return res.status(404).json({ message: "Booking not found" });
    }
    if (booking.status === "cancelled") {
      await conn.rollback();
      return res.status(400).json({ message: "Booking is cancelled and cannot be paid" });
    }
    if (booking.payment_status === "paid") {
      await conn.rollback();
      return res.status(400).json({ message: "Booking already paid" });
    }

    await conn.query(
      `UPDATE Bookings SET payment_status = 'paid', updated_at = NOW() WHERE booking_id = ?`,
      [booking.booking_id],
    );

    const payment = await createPayment(
      {
        booking_id: booking.booking_id,
        user_id: booking.user_id,
        payment_for: "booking",
        amount: booking.total_price || 0,
        payment_method: paymentMethod,
        payment_status: "paid",
        transaction_reference: `${paymentMethod.toUpperCase()}-${Date.now()}`,
        paid_at: new Date(),
      },
      conn,
    );

    await conn.commit();
    const updated = await getBookingById(booking.booking_id);
    return res.json({
      ...updated,
      payment_id: payment?.payment_id || null,
      receipt_url: payment ? `/api/me/payments/${payment.payment_id}/receipt` : null,
    });
  } catch (err) {
    if (conn) await conn.rollback();
    console.error("Failed to confirm payment:", err);
    return res.status(500).json({ message: "Failed to confirm payment" });
  } finally {
    conn.release();
  }
});

router.get("/me/payments/:id/receipt", authUser, async (req, res) => {
  try {
    const paymentId = req.params.id
    const [rows] = await pool.query(
      `
        SELECT
          p.*,
          u.full_name AS user_name,
          u.email AS user_email,
          u.phone_number AS user_phone,
          b.booking_id,
          s.service_name,
          br.full_name AS barber_name,
          DATE_FORMAT(ts.slot_date, '%Y-%m-%d') AS slot_date,
          TIME_FORMAT(ts.start_time, '%H:%i') AS start_time
        FROM Payments p
        JOIN Users u ON p.user_id = u.user_id
        LEFT JOIN Bookings b ON p.booking_id = b.booking_id
        LEFT JOIN Services s ON b.service_id = s.service_id
        LEFT JOIN Barbers br ON b.barber_id = br.barber_id
        LEFT JOIN Time_Slots ts ON b.slot_id = ts.slot_id
        WHERE p.payment_id = ? AND p.user_id = ?
        LIMIT 1
      `,
      [paymentId, req.user.user_id],
    )
    const payment = rows[0]
    if (!payment) return res.status(404).json({ message: "Payment not found" })

    const payload = {
      receipt_type: payment.payment_for === "membership" ? "membership" : "booking",
      payment_id: payment.payment_id,
      transaction_reference: payment.transaction_reference,
      payment_method: payment.payment_method,
      amount: payment.amount,
      paid_at: payment.paid_at,
      user_name: payment.user_name,
      user_email: payment.user_email,
      user_phone: payment.user_phone,
    }
    if (payment.payment_for === "booking") {
      payload.booking_id = payment.booking_id
      payload.service_name = payment.service_name
      payload.barber_name = payment.barber_name
      payload.slot_date = payment.slot_date
      payload.start_time = payment.start_time
    }

    const pdfBuffer = await generateReceiptPdf(payload)
    res.setHeader("Content-Type", "application/pdf")
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="receipt-${payment.payment_for || "payment"}-${payment.payment_id}.pdf"`,
    )
    return res.send(pdfBuffer)
  } catch (err) {
    console.error("Failed to generate receipt:", err)
    return res.status(500).json({ message: "Failed to generate receipt" })
  }
})

function isMembershipActive(user) {
  const today = new Date();
  const end = user?.membership_end ? new Date(user.membership_end) : null;
  return !!(user && user.is_member && end && end >= today);
}

module.exports = router;
