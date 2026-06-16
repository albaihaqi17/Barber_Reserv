const express = require("express");
const { getActiveBarbers, getBarberById } = require("../models/barbersModel");
const { ensureBaseSlotsForBarberAndDate, getSlotsWithState } = require("../models/timeSlotsModel");
const { isSlotExpired } = require("../utils/timeRules");

const router = express.Router();

router.get("/barbers", async (req, res) => {
  try {
    const barbers = await getActiveBarbers();
    return res.json(barbers);
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch barbers" });
  }
});

router.get("/barbers/:id", async (req, res) => {
  try {
    const barber = await getBarberById(req.params.id);
    if (!barber || !barber.is_active) return res.status(404).json({ error: "Barber not found" });
    return res.json(barber);
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch barber" });
  }
});

router.get("/barbers/:id/time-slots", async (req, res) => {
  try {
    const barberId = Number(req.params.id);
    const { date } = req.query;
    if (!barberId || !date) return res.status(400).json({ error: "barberId and date are required" });

    await ensureBaseSlotsForBarberAndDate(barberId, date);
    const slotsWithState = await getSlotsWithState(barberId, date);
    const slots = slotsWithState.map((slot) => {
      const expired = isSlotExpired(date, slot.time);
      return {
        time: slot.time,
        expired,
        available: slot.state === "available" && !expired,
      };
    });

    return res.json({
      barberId,
      date,
      slots,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch time slots" });
  }
});

module.exports = router;
