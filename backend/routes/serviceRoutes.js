const express = require("express");
const { getActiveServices } = require("../models/servicesModel");

const router = express.Router();

router.get("/services", async (req, res) => {
  try {
    const services = await getActiveServices();
    return res.json(services);
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch services" });
  }
});

module.exports = router;
