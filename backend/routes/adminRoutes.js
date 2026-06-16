const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const authAdmin = require("../middleware/authAdmin");
const pool = require("../db");
const {
  getAllBarbers,
  createBarber,
  deleteBarber,
  getBarberById,
  updateBarberPhoto,
} = require("../models/barbersModel");
const {
  getAllServices,
  createService,
  updateService,
  deleteService,
} = require("../models/servicesModel");
const {
  getAllUsers,
  getUserById,
  updateUserBasic,
  deleteUserById,
} = require("../models/usersModel");
const {
  createTimeSlot,
  updateTimeSlot,
  ensureBaseSlotsForBarberAndDate,
  getSlotsWithState,
  clearSlotIfNoActiveBookings,
} = require("../models/timeSlotsModel");
const { getBookingById } = require("../models/bookingsModel");
const { isSlotExpired, deriveBookingStatus, getTodayJakarta } = require("../utils/timeRules");

const router = express.Router();
const barberUploadsDir = path.join(__dirname, "..", "uploads", "barbers");
fs.mkdirSync(barberUploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, barberUploadsDir),
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/\s+/g, "_");
    cb(null, `${Date.now()}-${safeName}`);
  },
});

const upload = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "image/jpeg" || file.mimetype === "image/png") {
      cb(null, true);
    } else {
      cb(new Error("Only JPEG and PNG files are allowed"));
    }
  },
});

const uploadBarberPhoto = (req, res, next) => {
  upload.single("photo")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || "Upload failed" });
    }
    return next();
  });
};

function normalizeStartTime(startTime) {
  const trimmed = (startTime || "").slice(0, 5);
  return `${trimmed}:00`;
}

function computeEndTime(startTime) {
  const hour = Number((startTime || "00:00").slice(0, 2));
  const nextHour = hour + 1;
  return `${nextHour.toString().padStart(2, "0")}:00:00`;
}

function isWithinBusinessHours(startTime) {
  const hour = Number((startTime || "00:00").slice(0, 2));
  return Number.isFinite(hour) && hour >= 10 && hour < 21;
}

function isValidDateInput(dateStr) {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr || "");
}

async function hasActiveBookingsBy(field, value) {
  const [rows] = await pool.query(
    `
      SELECT b.status, ts.slot_date, ts.start_time
      FROM Bookings b
      JOIN Time_Slots ts ON b.slot_id = ts.slot_id
      WHERE b.${field} = ? AND b.status IN ('pending','confirmed')
    `,
    [value],
  );
  return rows.length > 0;
}

async function deleteBookingsCascadeBy(field, value, connection) {
  const conn = connection || (await pool.getConnection());
  const releaseAfter = !connection;
  try {
    const [bookingRows] = await conn.query(
      `
        SELECT booking_id, slot_id
        FROM Bookings
        WHERE ${field} = ?
      `,
      [value],
    );
    if (!bookingRows.length) return;

    const bookingIds = bookingRows.map((b) => b.booking_id);
    const slotIds = [...new Set(bookingRows.map((b) => b.slot_id).filter(Boolean))];

    if (bookingIds.length) {
      await conn.query(`DELETE FROM Payments WHERE booking_id IN (${bookingIds.map(() => "?").join(",")})`, bookingIds);
      await conn.query(`DELETE FROM Bookings WHERE booking_id IN (${bookingIds.map(() => "?").join(",")})`, bookingIds);
    }

    if (slotIds.length) {
      await conn.query(
        `UPDATE Time_Slots SET current_bookings = 0, is_available = 1 WHERE slot_id IN (${slotIds
          .map(() => "?")
          .join(",")})`,
        slotIds,
      );
    }
  } finally {
    if (releaseAfter) conn.release();
  }
}

async function cancelActiveBookingsForBarber(barberId, connection) {
  const conn = connection || (await pool.getConnection());
  const releaseAfter = !connection;
  try {
    const [rows] = await conn.query(
      `
        SELECT
          b.booking_id,
          b.slot_id,
          b.status,
          DATE_FORMAT(ts.slot_date, '%Y-%m-%d') AS slot_date,
          TIME_FORMAT(ts.start_time, '%H:%i') AS start_time
        FROM Bookings b
        JOIN Time_Slots ts ON b.slot_id = ts.slot_id
        WHERE b.barber_id = ? AND b.status IN ('pending','confirmed')
        FOR UPDATE
      `,
      [barberId],
    );

    if (!rows.length) {
      return { cancelledCount: 0, slotIds: [] };
    }

    const bookingIds = rows.map((b) => b.booking_id);
    await conn.query(
      `UPDATE Bookings SET status = 'cancelled', updated_at = NOW() WHERE booking_id IN (${bookingIds
        .map(() => "?")
        .join(",")})`,
      bookingIds,
    );

    const slotIds = [...new Set(rows.map((b) => b.slot_id).filter(Boolean))];
    for (const slotId of slotIds) {
      await clearSlotIfNoActiveBookings(slotId, conn);
    }

    return { cancelledCount: rows.length, slotIds };
  } finally {
    if (releaseAfter) conn.release();
  }
}

router.post("/admin/login", async (req, res) => {
  try {
    const { username, password } = req.body

    const [rows] = await pool.query(
      "SELECT admin_id, username, password_hash, role FROM admins WHERE username = ? LIMIT 1",
      [username],
    )
    const admin = rows[0]
    if (!admin) {
      return res.status(401).json({ message: "Username atau password salah" })
    }

    const passwordValid = await bcrypt.compare(password, admin.password_hash)
    if (!passwordValid) {
      return res.status(401).json({ message: "Username atau password salah" })
    }

    const token = jwt.sign(
      {
        admin_id: admin.admin_id,
        username: admin.username,
        role: admin.role || "admin",
      },
      process.env.JWT_SECRET || "devsecret",
      { expiresIn: "1h" },
    )

    return res.json({
      message: "Login berhasil",
      token,
      admin: {
        admin_id: admin.admin_id,
        username: admin.username,
        role: admin.role,
      },
    })
  } catch (err) {
    console.error("Admin login error:", err)
    return res.status(500).json({ message: "Terjadi kesalahan server" })
  }
})

router.use("/admin", authAdmin)

router.post("/admin/barbers/:id/photo", uploadBarberPhoto, async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Photo file is required" });
    const photoUrl = `/uploads/barbers/${req.file.filename}`;
    await updateBarberPhoto(req.params.id, photoUrl);
    return res.json({ success: true, photo_url: photoUrl });
  } catch (err) {
    console.error("Failed to upload barber photo:", err);
    return res.status(500).json({ message: "Failed to upload photo" });
  }
});

router.get("/admin/bookings", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `
        SELECT
          b.*,
          u.full_name AS user_name,
          u.email,
          br.full_name AS barber_name,
          s.service_name,
          DATE_FORMAT(ts.slot_date, '%Y-%m-%d') AS slot_date,
          TIME_FORMAT(ts.start_time, '%H:%i') AS start_time,
          TIME_FORMAT(ts.end_time, '%H:%i') AS end_time
        FROM Bookings b
        JOIN Users u ON b.user_id = u.user_id
        JOIN Barbers br ON b.barber_id = br.barber_id
        JOIN Services s ON b.service_id = s.service_id
        JOIN Time_Slots ts ON b.slot_id = ts.slot_id
        ORDER BY ts.slot_date DESC, ts.start_time DESC
      `,
    )
    const data = rows.map((row) => ({
      ...row,
      derived_status: deriveBookingStatus(row.status, row.slot_date, row.start_time),
    }))
    return res.json(data)
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch bookings" })
  }
})

router.get("/admin/queue/today", async (_req, res) => {
  try {
    const today = getTodayJakarta()
    const [rows] = await pool.query(
      `
        SELECT
          b.booking_id,
          b.user_id,
          b.status,
          u.full_name AS user_name,
          u.phone_number AS user_phone,
          s.service_name,
          br.full_name AS barber_name,
          DATE_FORMAT(ts.slot_date, '%Y-%m-%d') AS slot_date,
          TIME_FORMAT(ts.start_time, '%H:%i') AS start_time
        FROM Bookings b
        JOIN Users u ON b.user_id = u.user_id
        JOIN Services s ON b.service_id = s.service_id
        JOIN Barbers br ON b.barber_id = br.barber_id
        JOIN Time_Slots ts ON b.slot_id = ts.slot_id
        WHERE DATE(ts.slot_date) = ?
          AND b.status <> 'cancelled'
        ORDER BY ts.start_time ASC
      `,
      [today],
    )

    const queue = rows
      .map((row) => ({
        ...row,
        derived_status: deriveBookingStatus(row.status, row.slot_date, row.start_time),
      }))
      .filter((row) => row.derived_status === "confirmed")

    return res.json({ queue })
  } catch (err) {
    console.error("Failed to load queue:", err)
    return res.status(500).json({ message: "Failed to load queue" })
  }
})

router.get("/admin/users", async (_req, res) => {
  try {
    const users = await getAllUsers()
    return res.json(users)
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch users" })
  }
})

router.put("/admin/users/:id", async (req, res) => {
  const userId = req.params.id
  const { full_name, phone_number, email } = req.body || {}
  try {
    const existing = await getUserById(userId)
    if (!existing) return res.status(404).json({ message: "User not found" })
    const updated = await updateUserBasic(userId, { full_name, phone_number, email })
    return res.json(updated)
  } catch (err) {
    return res.status(500).json({ message: "Failed to update user" })
  }
})

router.delete("/admin/users/:id", async (req, res) => {
  const userId = req.params.id
  try {
    const user = await getUserById(userId)
    if (!user) return res.status(404).json({ message: "User not found" })
    const today = new Date().toISOString().slice(0, 10)
    if (user.is_member && user.membership_end && user.membership_end >= today) {
      return res.status(400).json({ message: "User is an active member and cannot be deleted" })
    }
    if (await hasActiveBookingsBy("user_id", userId)) {
      return res.status(400).json({ message: "Sorry, this data is currently in use" })
    }
    await deleteUserById(userId)
    return res.json({ message: "Deleted" })
  } catch (err) {
    return res.status(500).json({ message: "Failed to delete user" })
  }
})

router.get("/admin/users/:id/membership", async (req, res) => {
  const userId = req.params.id
  try {
    const user = await getUserById(userId)
    if (!user) return res.status(404).json({ message: "User not found" })
    const today = new Date().toISOString().slice(0, 10)
    const active = !!(user.is_member && user.membership_end && user.membership_end >= today)
    return res.json({
      is_member: !!user.is_member,
      membership_start: user.membership_start,
      membership_end: user.membership_end,
      member_status: active ? "active" : "not_member",
    })
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch membership info" })
  }
})

router.get("/admin/barbers/:id/time-slots", async (req, res) => {
  const barberId = Number(req.params.id)
  const slotDate = req.query.date
  if (!barberId || !slotDate) {
    return res.status(400).json({ message: "barberId and date are required" })
  }
  if (!isValidDateInput(slotDate)) {
    return res.status(400).json({ message: "date must be in YYYY-MM-DD format" })
  }

  try {
    await ensureBaseSlotsForBarberAndDate(barberId, slotDate)
    const slotsWithState = await getSlotsWithState(barberId, slotDate)
    const slots = slotsWithState.map((slot) => ({
      ...slot,
      expired: isSlotExpired(slotDate, slot.time),
    }))
    const nextAvailableTime = slots.find((slot) => slot.state === "available" && !slot.expired)?.time || null

    return res.json({
      barberId,
      date: slotDate,
      slots,
      nextAvailableTime,
    })
  } catch (err) {
    console.error("Failed to fetch admin time slots:", err)
    return res.status(500).json({ message: err.message || "Failed to fetch time slots" })
  }
})

router.put("/admin/bookings/:id", async (req, res) => {
  const booking_id = req.params.id
  const { status, payment_status, barber_id, slot_date, start_time, service_id, new_barber_id, new_slot_date, new_start_time } = req.body

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [rows] = await conn.query(`SELECT * FROM Bookings WHERE booking_id = ? FOR UPDATE`, [booking_id])
    const booking = rows[0]
    if (!booking) {
      await conn.rollback()
      conn.release()
      return res.status(404).json({ error: "Booking not found" })
    }

    const targetBarber = new_barber_id || barber_id
    const targetDate = new_slot_date || slot_date
    const targetTime = new_start_time || start_time
    const wantsReschedule = Boolean(targetBarber && targetDate && targetTime)

    if (wantsReschedule) {
      if (isSlotExpired(targetDate, targetTime)) {
        await conn.rollback()
        conn.release()
        return res.status(400).json({ error: "Target slot is expired" })
      }

      const normalizedTime = normalizeStartTime(targetTime)
      await ensureBaseSlotsForBarberAndDate(targetBarber, targetDate, conn)
      const [slotRows] = await conn.query(
        `SELECT * FROM Time_Slots WHERE barber_id = ? AND slot_date = ? AND start_time = ? FOR UPDATE`,
        [targetBarber, targetDate, normalizedTime],
      )
      const newSlot = slotRows[0]
      if (!newSlot || !newSlot.is_available || newSlot.current_bookings >= newSlot.max_bookings) {
        await conn.rollback()
        conn.release()
        return res.status(400).json({ error: "New slot not available" })
      }

      const oldSlotId = booking.slot_id

      await conn.query(
        `UPDATE Bookings SET barber_id = ?, slot_id = ?, updated_at = NOW(), service_id = COALESCE(?, service_id) WHERE booking_id = ?`,
        [targetBarber, newSlot.slot_id, service_id ?? null, booking_id],
      )

      await conn.query(
        `UPDATE Time_Slots
         SET current_bookings = current_bookings + 1, is_available = 0, updated_at = NOW()
         WHERE slot_id = ?`,
        [newSlot.slot_id],
      )

      await conn.query(
        `UPDATE Time_Slots
         SET current_bookings = CASE WHEN current_bookings > 0 THEN current_bookings - 1 ELSE 0 END,
             is_available = 1,
             updated_at = NOW()
         WHERE slot_id = ?`,
        [oldSlotId],
      )
      await clearSlotIfNoActiveBookings(oldSlotId, conn)
    } else {
      await conn.query(
        `
          UPDATE Bookings
          SET status = COALESCE(?, status),
              payment_status = COALESCE(?, payment_status),
              service_id = COALESCE(?, service_id),
              updated_at = NOW()
          WHERE booking_id = ?
        `,
        [status ?? null, payment_status ?? null, service_id ?? null, booking_id],
      )

      if (status === "cancelled") {
        await conn.query(`UPDATE Time_Slots SET is_available = 1, current_bookings = 0 WHERE slot_id = ?`, [
          booking.slot_id,
        ])
        await clearSlotIfNoActiveBookings(booking.slot_id, conn)
      }
    }

    await conn.commit()
    conn.release()
    const updated = await getBookingById(booking_id)
    return res.json(updated)
  } catch (err) {
    await conn.rollback()
    conn.release()
    return res.status(500).json({ error: "Failed to update booking" })
  }
})

router.delete("/admin/bookings/:id", async (req, res) => {
  const booking_id = req.params.id
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [rows] = await conn.query(`SELECT slot_id FROM Bookings WHERE booking_id = ? FOR UPDATE`, [booking_id])
    const booking = rows[0]
    await conn.query(`UPDATE Bookings SET status = 'cancelled', updated_at = NOW() WHERE booking_id = ?`, [booking_id])
    if (booking?.slot_id) {
      await conn.query(`UPDATE Time_Slots SET is_available = 1, current_bookings = 0 WHERE slot_id = ?`, [
        booking.slot_id,
      ])
      await clearSlotIfNoActiveBookings(booking.slot_id, conn)
    }
    await conn.commit()
    conn.release()
    return res.json({ message: "Cancelled" })
  } catch (err) {
    await conn.rollback()
    conn.release()
    return res.status(500).json({ error: "Failed to cancel booking" })
  }
})

router.post("/admin/time-slots/toggle", async (req, res) => {
  const { barberId, slotDate, startTime } = req.body
  if (!barberId || !slotDate || !startTime) {
    return res.status(400).json({ message: "barberId, slotDate, and startTime are required" })
  }
  if (!isValidDateInput(slotDate)) {
    return res.status(400).json({ message: "slotDate must be in YYYY-MM-DD format" })
  }

  const normalizedStart = normalizeStartTime(startTime)
  if (!isWithinBusinessHours(normalizedStart)) {
    return res.status(400).json({ message: "Start time must be between 10:00 and 20:00" })
  }

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    await ensureBaseSlotsForBarberAndDate(barberId, slotDate, conn)

    const [rows] = await conn.query(
      `SELECT * FROM Time_Slots WHERE barber_id = ? AND slot_date = ? AND start_time = ? FOR UPDATE`,
      [barberId, slotDate, normalizedStart],
    )
    let slot = rows[0]

    if (!slot) {
      const endTime = computeEndTime(normalizedStart)
      const [result] = await conn.query(
        `
          INSERT INTO Time_Slots (barber_id, slot_date, start_time, end_time, is_available, max_bookings, current_bookings)
          VALUES (?, ?, ?, ?, 1, 1, 0)
        `,
        [barberId, slotDate, normalizedStart, endTime],
      )
      slot = { slot_id: result.insertId, is_available: 1, current_bookings: 0, max_bookings: 1 }
    } else if (slot.current_bookings > 0) {
      await conn.rollback()
      return res.status(400).json({ message: "Slot has an active booking. Edit booking instead." })
    } else if (slot.is_available === 1) {
      await conn.query(
        `
          UPDATE Time_Slots
          SET is_available = 0, max_bookings = 1, current_bookings = 0, updated_at = NOW()
          WHERE slot_id = ?
        `,
        [slot.slot_id],
      )
      slot.is_available = 0
      slot.max_bookings = 1
      slot.current_bookings = 0
    } else {
      await conn.query(
        `
          UPDATE Time_Slots
          SET is_available = 1, max_bookings = 1, current_bookings = 0, updated_at = NOW()
          WHERE slot_id = ?
        `,
        [slot.slot_id],
      )
      slot.is_available = 1
      slot.max_bookings = 1
      slot.current_bookings = 0
    }

    await conn.commit()
    return res.json({
      barberId: Number(barberId),
      slotDate,
      startTime: normalizedStart.slice(0, 5),
      is_available: slot.is_available,
      max_bookings: slot.max_bookings,
      current_bookings: slot.current_bookings,
    })
  } catch (err) {
    await conn.rollback()
    console.error("Failed to toggle time slot:", err)
    return res.status(500).json({ message: err.message || "Failed to toggle time slot" })
  } finally {
    conn.release()
  }
})

router.get("/admin/time-slots", async (req, res) => {
  try {
    const { barber_id, slot_date } = req.query
    let sql = `
      SELECT ts.*, b.full_name AS barber_name
      FROM Time_Slots ts
      JOIN Barbers b ON ts.barber_id = b.barber_id
      WHERE 1=1
    `
    const params = []
    if (barber_id) {
      sql += " AND ts.barber_id = ?"
      params.push(barber_id)
    }
    if (slot_date) {
      sql += " AND ts.slot_date = ?"
      params.push(slot_date)
    }
    sql += " ORDER BY ts.slot_date, ts.start_time"
    const [rows] = await pool.query(sql, params)
    return res.json(rows)
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch time slots" })
  }
})

router.post("/admin/time-slots", async (req, res) => {
  try {
    const { barber_id, slot_date, start_time, end_time, max_bookings } = req.body
    if (!barber_id || !slot_date || !start_time || !end_time) {
      return res.status(400).json({ error: "Missing fields" })
    }
    const slot = await createTimeSlot(barber_id, slot_date, start_time, end_time, max_bookings || 1)
    return res.status(201).json(slot)
  } catch (err) {
    return res.status(500).json({ error: "Failed to create time slot" })
  }
})

router.put("/admin/time-slots/:id", async (req, res) => {
  const slot_id = req.params.id
  const { is_available } = req.body
  try {
    if (is_available === false) {
      const [bookings] = await pool.query(
        `SELECT booking_id FROM Bookings WHERE slot_id = ? AND status IN ('pending','confirmed')`,
        [slot_id],
      )
      if (bookings.length) return res.status(400).json({ error: "Slot has active bookings" })
    }
    const updated = await updateTimeSlot(slot_id, req.body)
    return res.json(updated)
  } catch (err) {
    return res.status(500).json({ error: "Failed to update slot" })
  }
})

router.delete("/admin/time-slots/:id", async (req, res) => {
  const slot_id = req.params.id
  try {
    const [bookings] = await pool.query(
      `SELECT booking_id FROM Bookings WHERE slot_id = ? AND status IN ('pending','confirmed')`,
      [slot_id],
    )
    if (bookings.length) return res.status(400).json({ error: "Cannot delete slot with active bookings" })
    await pool.query(`DELETE FROM Time_Slots WHERE slot_id = ?`, [slot_id])
    return res.json({ message: "Deleted" })
  } catch (err) {
    return res.status(500).json({ error: "Failed to delete slot" })
  }
})

router.get("/admin/barbers", async (req, res) => {
  try {
    const barbers = await getAllBarbers()
    return res.json(barbers)
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch barbers" })
  }
})

router.post("/admin/barbers", async (req, res) => {
  try {
    const { full_name, phone_number, bio, is_active } = req.body
    const barber = await createBarber(full_name, phone_number, bio, is_active ?? true)
    return res.status(201).json(barber)
  } catch (err) {
    return res.status(500).json({ error: "Failed to create barber" })
  }
})

router.put("/admin/barbers/:id", async (req, res) => {
  const barberId = req.params.id
  const payload = req.body || {}
  const isActiveFieldProvided = Object.prototype.hasOwnProperty.call(payload, "is_active")
  const requestedInactive =
    isActiveFieldProvided && (payload.is_active === false || payload.is_active === 0 || payload.is_active === "0")
  try {
    const existing = await getBarberById(barberId)
    if (!existing) return res.status(404).json({ error: "Barber not found" })

    const wasActive = existing.is_active === null || existing.is_active === 1 || existing.is_active === true

    let conn
    try {
      conn = await pool.getConnection()
      await conn.beginTransaction()

      let cancelledBookings = 0
      if (requestedInactive && wasActive) {
        const { cancelledCount } = await cancelActiveBookingsForBarber(barberId, conn)
        cancelledBookings = cancelledCount
      }

      const { full_name, phone_number, bio, is_active } = payload
      await conn.query(
        `
          UPDATE Barbers
          SET full_name = COALESCE(?, full_name),
              phone_number = COALESCE(?, phone_number),
              bio = COALESCE(?, bio),
              is_active = COALESCE(?, is_active),
              updated_at = NOW()
          WHERE barber_id = ?
        `,
        [full_name ?? null, phone_number ?? null, bio ?? null, is_active ?? null, barberId],
      )

      await conn.commit()
      conn.release()

      const updated = await getBarberById(barberId)
      return res.json({ ...updated, cancelled_bookings: cancelledBookings })
    } catch (err) {
      if (conn) {
        await conn.rollback()
        conn.release()
      }
      return res.status(500).json({ error: "Failed to update barber" })
    }
  } catch (err) {
    return res.status(500).json({ error: "Failed to update barber" })
  }
})

router.delete("/admin/barbers/:id", async (req, res) => {
  try {
    const barberId = req.params.id
    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()

      if (await hasActiveBookingsBy("barber_id", barberId)) {
        await conn.rollback()
        conn.release()
        return res.status(400).json({ message: "Sorry, this data is currently in use" })
      }

      await deleteBookingsCascadeBy("barber_id", barberId, conn)
      await conn.query(`DELETE FROM Time_Slots WHERE barber_id = ?`, [barberId])
      await conn.query(`DELETE FROM Barbers WHERE barber_id = ?`, [barberId])

      await conn.commit()
      conn.release()
      return res.json({ message: "Deleted" })
    } catch (err) {
      await conn.rollback()
      conn.release()
      return res.status(500).json({ error: "Failed to delete barber" })
    }
  } catch (err) {
    return res.status(500).json({ error: "Failed to delete barber" })
  }
})

router.get("/admin/services", async (req, res) => {
  try {
    const services = await getAllServices()
    return res.json(services)
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch services" })
  }
})

router.post("/admin/services", async (req, res) => {
  try {
    const { service_name, description, duration_minutes, price, is_active } = req.body
    const service = await createService(service_name, description, duration_minutes, price, is_active ?? true)
    return res.status(201).json(service)
  } catch (err) {
    return res.status(500).json({ error: "Failed to create service" })
  }
})

router.put("/admin/services/:id", async (req, res) => {
  try {
    const service = await updateService(req.params.id, req.body)
    return res.json(service)
  } catch (err) {
    return res.status(500).json({ error: "Failed to update service" })
  }
})

router.delete("/admin/services/:id", async (req, res) => {
  try {
    const serviceId = req.params.id
    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()

      // If you want to block deletion when still active, uncomment:
      // if (await hasActiveBookingsBy("service_id", serviceId)) {
      //   await conn.rollback()
      //   conn.release()
      //   return res.status(400).json({ message: "Sorry, this data is currently in use" })
      // }

      await deleteBookingsCascadeBy("service_id", serviceId, conn)
      await conn.query(`DELETE FROM Services WHERE service_id = ?`, [serviceId])

      await conn.commit()
      conn.release()
      return res.json({ message: "Deleted" })
    } catch (err) {
      await conn.rollback()
      conn.release()
      return res.status(500).json({ error: "Failed to delete service" })
    }
  } catch (err) {
    return res.status(500).json({ error: "Failed to delete service" })
  }
})

module.exports = router
