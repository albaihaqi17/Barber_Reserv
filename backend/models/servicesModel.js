const pool = require("../db");

async function getActiveServices() {
  const [rows] = await pool.query(
    `
      SELECT service_id, service_name, description, duration_minutes, price
      FROM Services
      WHERE is_active = 1
    `,
  );
  return rows;
}

async function getAllServices() {
  const [rows] = await pool.query(
    `
      SELECT service_id, service_name, description, duration_minutes, price, is_active
      FROM Services
    `,
  );
  return rows;
}

async function getServiceById(service_id) {
  const [rows] = await pool.query(
    `
      SELECT service_id, service_name, description, duration_minutes, price, is_active
      FROM Services
      WHERE service_id = ?
      LIMIT 1
    `,
    [service_id],
  );
  return rows[0] || null;
}

async function createService(service_name, description, duration_minutes, price, is_active = true) {
  const [result] = await pool.query(
    `
      INSERT INTO Services (service_name, description, duration_minutes, price, is_active)
      VALUES (?, ?, ?, ?, ?)
    `,
    [service_name, description, duration_minutes, price, is_active ? 1 : 0],
  );
  return getServiceById(result.insertId);
}

async function updateService(service_id, fields) {
  const { service_name, description, duration_minutes, price, is_active } = fields;
  await pool.query(
    `
      UPDATE Services
      SET service_name = COALESCE(?, service_name),
          description = COALESCE(?, description),
          duration_minutes = COALESCE(?, duration_minutes),
          price = COALESCE(?, price),
          is_active = COALESCE(?, is_active)
      WHERE service_id = ?
    `,
    [service_name ?? null, description ?? null, duration_minutes ?? null, price ?? null, is_active ?? null, service_id],
  );
  return getServiceById(service_id);
}

async function deleteService(service_id) {
  await pool.query(`DELETE FROM Services WHERE service_id = ?`, [service_id]);
}

module.exports = {
  getActiveServices,
  getAllServices,
  getServiceById,
  createService,
  updateService,
  deleteService,
};
