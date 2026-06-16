const pool = require("../db");

async function createUser({
  full_name,
  email,
  password_hash = null,
  phone_number = null,
  auth_provider = "local",
  google_id = null,
  avatar_url = null,
}) {
  const [result] = await pool.query(
    `
      INSERT INTO Users (
        full_name,
        email,
        password_hash,
        auth_provider,
        google_id,
        avatar_url,
        phone_number,
        is_member,
        membership_start,
        membership_end,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL, NOW(), NOW())
    `,
    [full_name, email, password_hash, auth_provider, google_id, avatar_url, phone_number],
  );
  return getUserById(result.insertId);
}

async function getUserByEmail(email) {
  const [rows] = await pool.query(`SELECT * FROM Users WHERE email = ? LIMIT 1`, [email]);
  return rows[0] || null;
}

async function getUserByGoogleId(google_id) {
  const [rows] = await pool.query(`SELECT * FROM Users WHERE google_id = ? LIMIT 1`, [google_id]);
  return rows[0] || null;
}

async function getUserById(user_id) {
  const [rows] = await pool.query(`SELECT * FROM Users WHERE user_id = ? LIMIT 1`, [user_id]);
  return rows[0] || null;
}

async function updateMembership(user_id, is_member, membership_start, membership_end) {
  await pool.query(
    `
      UPDATE Users
      SET is_member = ?, membership_start = ?, membership_end = ?, updated_at = NOW()
      WHERE user_id = ?
    `,
    [is_member ? 1 : 0, membership_start, membership_end, user_id],
  );
  return getUserById(user_id);
}

async function updateUserProfile(user_id, { full_name, email, phone_number, password_hash, auth_provider, google_id, avatar_url }) {
  const fields = [];
  const values = [];

  if (full_name !== undefined) {
    fields.push("full_name = ?");
    values.push(full_name);
  }
  if (email !== undefined) {
    fields.push("email = ?");
    values.push(email);
  }
  if (phone_number !== undefined) {
    fields.push("phone_number = ?");
    values.push(phone_number);
  }
  if (password_hash !== undefined) {
    fields.push("password_hash = ?");
    values.push(password_hash);
  }
  if (auth_provider !== undefined) {
    fields.push("auth_provider = ?");
    values.push(auth_provider);
  }
  if (google_id !== undefined) {
    fields.push("google_id = ?");
    values.push(google_id);
  }
  if (avatar_url !== undefined) {
    fields.push("avatar_url = ?");
    values.push(avatar_url);
  }

  if (!fields.length) {
    return getUserById(user_id);
  }

  fields.push("updated_at = NOW()");
  const setClause = fields.join(", ");
  await pool.query(`UPDATE Users SET ${setClause} WHERE user_id = ?`, [...values, user_id]);
  return getUserById(user_id);
}

async function getAllUsers() {
  const [rows] = await pool.query(
    `
      SELECT
        user_id,
        full_name,
        email,
        phone_number,
        auth_provider,
        google_id,
        avatar_url,
        is_member,
        membership_start,
        membership_end,
        created_at,
        updated_at
      FROM Users
      ORDER BY created_at DESC
    `,
  );
  return rows;
}

async function updateUserBasic(user_id, { full_name, email, phone_number }) {
  const fields = [];
  const values = [];
  if (full_name !== undefined) {
    fields.push("full_name = ?");
    values.push(full_name);
  }
  if (email !== undefined) {
    fields.push("email = ?");
    values.push(email);
  }
  if (phone_number !== undefined) {
    fields.push("phone_number = ?");
    values.push(phone_number);
  }
  if (!fields.length) return getUserById(user_id);
  fields.push("updated_at = NOW()");
  const setClause = fields.join(", ");
  await pool.query(`UPDATE Users SET ${setClause} WHERE user_id = ?`, [...values, user_id]);
  return getUserById(user_id);
}

async function deleteUserById(user_id) {
  await pool.query(`DELETE FROM Payments WHERE user_id = ? AND payment_for = 'membership'`, [user_id]);
  await pool.query(`DELETE FROM Users WHERE user_id = ?`, [user_id]);
}

module.exports = {
  createUser,
  getUserByEmail,
  getUserByGoogleId,
  getUserById,
  updateMembership,
  updateUserProfile,
  getAllUsers,
  updateUserBasic,
  deleteUserById,
};
