const express = require("express");
const authUser = require("../middleware/authUser");
const { getUserById, updateMembership } = require("../models/usersModel");
const { createPayment } = require("../models/paymentsModel");
const { generateReceiptPdf } = require("../utils/receiptPdf");

const router = express.Router();

router.get("/me/membership", authUser, async (req, res) => {
  try {
    const user = await getUserById(req.user.user_id);
    if (!user) return res.status(404).json({ error: "User not found" });
    const today = new Date();
    const endDate = user.membership_end ? new Date(user.membership_end) : null;
    const active = !!(user.is_member && endDate && endDate >= today);
    const days_left = active ? Math.max(0, Math.ceil((endDate - today) / (1000 * 60 * 60 * 24))) : 0;
    return res.json({
      is_member: !!user.is_member,
      membership_start: user.membership_start,
      membership_end: user.membership_end,
      days_left,
      active,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch membership" });
  }
});

router.post("/me/membership/activate", authUser, async (req, res) => {
  try {
    const user = await getUserById(req.user.user_id);
    if (!user) return res.status(404).json({ error: "User not found" });

    const today = new Date();
    const currentEnd = user.membership_end ? new Date(user.membership_end) : null;
    const hasActive = user.is_member && currentEnd && currentEnd >= today;

    const startDate = hasActive ? addDays(currentEnd, 1) : today;
    const endDate = addDays(startDate, 30);

    const updated = await updateMembership(
      user.user_id,
      true,
      formatDate(startDate),
      formatDate(endDate),
    );

    const payment = await createPayment({
      booking_id: null,
      user_id: user.user_id,
      payment_for: "membership",
      amount: req.body.amount || 150000,
      payment_method: req.body.payment_method || "dummy_gateway",
      payment_status: "paid",
      transaction_reference: req.body.transaction_reference || `DUMMY-${Date.now()}`,
      paid_at: new Date(),
    });

    return res.json({
      message: "Membership activated",
      membership_start: updated.membership_start,
      membership_end: updated.membership_end,
      active: true,
      payment_id: payment?.payment_id || null,
      receipt_url: payment ? `/api/me/payments/${payment.payment_id}/receipt` : null,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to activate membership" });
  }
});

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

module.exports = router;
