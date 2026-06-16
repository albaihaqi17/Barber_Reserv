const pool = require("../db");

const BASE_START_HOUR = 10;
const BASE_END_HOUR = 21; // exclusive for start_time, inclusive for end_time

function toTimeString(hour) {
  return `${hour.toString().padStart(2, "0")}:00:00`;
}

function buildBaseSlots() {
  const slots = [];
  for (let hour = BASE_START_HOUR; hour < BASE_END_HOUR; hour += 1) {
    slots.push({
      start_time: toTimeString(hour),
      end_time: toTimeString(hour + 1),
    });
  }
  return slots;
}

function formatResponseTime(timeVal) {
  // Normalizes MySQL TIME (HH:MM:SS) or Date to HH:MM
  if (!timeVal) return "";
  if (typeof timeVal === "string") return timeVal.slice(0, 5);
  if (timeVal instanceof Date) {
    const hh = timeVal.getHours().toString().padStart(2, "0");
    const mm = timeVal.getMinutes().toString().padStart(2, "0");
    return `${hh}:${mm}`;
  }
  return String(timeVal).slice(0, 5);
}

async function ensureBaseSlotsForBarberAndDate(barber_id, slot_date, connection = pool) {
  const baseSlots = buildBaseSlots();
  const placeholders = baseSlots.map(() => "(?, ?, ?, ?, 1, 1, 0)").join(", ");
  const values = baseSlots.flatMap(({ start_time, end_time }) => [
    barber_id,
    slot_date,
    start_time,
    end_time,
  ]);

  if (!placeholders) return;

  await connection.query(
    `
      INSERT IGNORE INTO Time_Slots (barber_id, slot_date, start_time, end_time, is_available, max_bookings, current_bookings)
      VALUES ${placeholders}
    `,
    values,
  );
}

async function getSlotsWithState(barber_id, slot_date) {
  const [rows] = await pool.query(
    `
      SELECT
        ts.slot_id,
        TIME_FORMAT(ts.start_time, '%H:%i') AS start_time,
        TIME_FORMAT(ts.end_time, '%H:%i') AS end_time,
        ts.is_available,
        ts.max_bookings,
        ts.current_bookings,
        0 AS active_bookings
      FROM Time_Slots ts
      WHERE ts.barber_id = ? AND ts.slot_date = ? AND ts.start_time >= ? AND ts.start_time < ?
      ORDER BY ts.start_time
    `,
    [barber_id, slot_date, toTimeString(BASE_START_HOUR), toTimeString(BASE_END_HOUR)],
  );

  const slotByStart = new Map(
    rows.map((row) => [formatResponseTime(row.start_time), row]),
  );

  const slots = buildBaseSlots().map(({ start_time }) => {
    const key = formatResponseTime(start_time);
    const row = slotByStart.get(key);
    const currentBookings = row?.current_bookings ?? 0;
    const maxBookings = row?.max_bookings ?? 1;
    const isAvailableFlag = row?.is_available ?? 0;
    let state = "closed";

    if (currentBookings > 0) {
      state = "booked";
    } else if (maxBookings === 0 || isAvailableFlag === 0) {
      state = "closed";
    } else if (currentBookings === 0 && maxBookings > 0 && isAvailableFlag === 1) {
      state = "available";
    }

    return { time: key, state };
  });

  return slots;
}

async function getSlotByBarberAndDateTime(barber_id, slot_date, start_time) {
  const [rows] = await pool.query(
    `
      SELECT *
      FROM Time_Slots
      WHERE barber_id = ? AND slot_date = ? AND start_time = ?
      LIMIT 1
    `,
    [barber_id, slot_date, start_time],
  );
  return rows[0] || null;
}

async function getAvailableSlotsForBarberAndDate(barber_id, slot_date) {
  const [rows] = await pool.query(
    `
      SELECT *
      FROM Time_Slots
      WHERE barber_id = ? AND slot_date = ? AND is_available = 1 AND current_bookings < max_bookings
      ORDER BY start_time
    `,
    [barber_id, slot_date],
  );
  return rows;
}

async function createTimeSlot(barber_id, slot_date, start_time, end_time, max_bookings = 1) {
  const [result] = await pool.query(
    `
      INSERT INTO Time_Slots (barber_id, slot_date, start_time, end_time, is_available, max_bookings, current_bookings)
      VALUES (?, ?, ?, ?, 1, ?, 0)
    `,
    [barber_id, slot_date, start_time, end_time, max_bookings],
  );
  const [rows] = await pool.query(`SELECT * FROM Time_Slots WHERE slot_id = ?`, [result.insertId]);
  return rows[0] || null;
}

async function updateTimeSlot(slot_id, fields) {
  const { slot_date, start_time, end_time, is_available, max_bookings, current_bookings, barber_id } = fields;
  await pool.query(
    `
      UPDATE Time_Slots
      SET slot_date = COALESCE(?, slot_date),
          start_time = COALESCE(?, start_time),
          end_time = COALESCE(?, end_time),
          is_available = COALESCE(?, is_available),
          max_bookings = COALESCE(?, max_bookings),
          current_bookings = COALESCE(?, current_bookings),
          barber_id = COALESCE(?, barber_id)
      WHERE slot_id = ?
    `,
    [
      slot_date ?? null,
      start_time ?? null,
      end_time ?? null,
      is_available ?? null,
      max_bookings ?? null,
      current_bookings ?? null,
      barber_id ?? null,
      slot_id,
    ],
  );
  const [rows] = await pool.query(`SELECT * FROM Time_Slots WHERE slot_id = ?`, [slot_id]);
  return rows[0] || null;
}

async function markSlotBooked(slot_id) {
  await pool.query(
    `
      UPDATE Time_Slots
      SET current_bookings = 1, is_available = 0
      WHERE slot_id = ?
    `,
    [slot_id],
  );
}

async function markSlotFree(slot_id) {
  await pool.query(
    `
      UPDATE Time_Slots
      SET current_bookings = 0, is_available = 1
      WHERE slot_id = ?
    `,
    [slot_id],
  );
}

async function clearSlotIfNoActiveBookings(slot_id, connection = pool) {
  const [activeRows] = await connection.query(
    `SELECT COUNT(*) AS active_count FROM Bookings WHERE slot_id = ? AND status IN ('pending','confirmed')`,
    [slot_id],
  );
  const activeCount = activeRows?.[0]?.active_count || 0;
  if (activeCount === 0) {
    await connection.query(
      `
        UPDATE Time_Slots
        SET current_bookings = 0,
            is_available = CASE WHEN max_bookings > 0 THEN 1 ELSE is_available END
        WHERE slot_id = ?
      `,
      [slot_id],
    );
  } else {
    await connection.query(
      `
        UPDATE Time_Slots
        SET current_bookings = ?
        WHERE slot_id = ?
      `,
      [activeCount, slot_id],
    );
  }
}

module.exports = {
  ensureBaseSlotsForBarberAndDate,
  getSlotsWithState,
  getSlotByBarberAndDateTime,
  getAvailableSlotsForBarberAndDate,
  createTimeSlot,
  updateTimeSlot,
  markSlotBooked,
  markSlotFree,
  clearSlotIfNoActiveBookings,
};
