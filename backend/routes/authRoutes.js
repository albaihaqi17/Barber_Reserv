const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const {
  createUser,
  getUserByEmail,
  getUserById,
  getUserByGoogleId,
  updateUserProfile,
} = require("../models/usersModel");
const authUser = require("../middleware/authUser");

const router = express.Router();
const jwtSecret = process.env.JWT_SECRET || "devsecret";
const googleClientId = process.env.GOOGLE_CLIENT_ID || "";
const googleClient = googleClientId ? new OAuth2Client(googleClientId) : null;

function sanitizeUser(user) {
  if (!user) return null;
  const { password_hash, ...rest } = user;
  return { ...rest, has_password: !!user.password_hash };
}

async function handleGetProfile(req, res) {
  try {
    const user = await getUserById(req.user.user_id);
    if (!user) return res.status(404).json({ error: "User not found" });
    return res.json(sanitizeUser(user));
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch user" });
  }
}

router.post("/auth/register", async (req, res) => {
  try {
    const { full_name, email, password, phone_number } = req.body;
    if (!full_name || !email || !password) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await getUserByEmail(normalizedEmail);
    if (existing) {
      return res.status(400).json({ error: "Email already registered" });
    }
    const password_hash = await bcrypt.hash(password, 10);
    const user = await createUser({
      full_name,
      email: normalizedEmail,
      password_hash,
      phone_number: phone_number || null,
      auth_provider: "local",
    });
    return res.status(201).json(sanitizeUser(user));
  } catch (err) {
    return res.status(500).json({ error: "Registration failed" });
  }
});

router.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = (email || "").trim().toLowerCase();
    const user = await getUserByEmail(normalizedEmail);
    if (!user || !user.password_hash) return res.status(401).json({ error: "Invalid credentials" });
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: "Invalid credentials" });
    const token = jwt.sign(
      { user_id: user.user_id, email: user.email, full_name: user.full_name, is_member: !!user.is_member },
      jwtSecret,
      { expiresIn: "7d" },
    );
    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    return res.status(500).json({ error: "Login failed" });
  }
});

router.post("/auth/google", async (req, res) => {
  try {
    if (!googleClient) {
      return res.status(500).json({ error: "Google Sign-In is not configured on the server" });
    }

    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ error: "Missing Google credential" });
    }

    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: googleClientId,
      });
      payload = ticket.getPayload();
    } catch (err) {
      return res.status(401).json({ error: "Google token could not be verified" });
    }

    if (!payload) {
      return res.status(401).json({ error: "Invalid Google token" });
    }

    const emailVerified = payload.email_verified === true || payload.email_verified === "true";
    if (!emailVerified) {
      return res.status(401).json({ error: "Google account email is not verified" });
    }

    const google_id = payload.sub;
    const email = (payload.email || "").trim().toLowerCase();
    const name = payload.name || payload.given_name || "Google User";
    const avatar_url = payload.picture || null;

    if (!email) {
      return res.status(400).json({ error: "Google account email is missing" });
    }

    let user = await getUserByGoogleId(google_id);
    if (!user && email) {
      const existingByEmail = await getUserByEmail(email);
      if (existingByEmail) {
        user = await updateUserProfile(existingByEmail.user_id, {
          google_id,
          avatar_url,
          auth_provider: "google",
          full_name: existingByEmail.full_name || name,
        });
      }
    }

    if (!user) {
      user = await createUser({
        full_name: name,
        email,
        password_hash: null,
        phone_number: null,
        auth_provider: "google",
        google_id,
        avatar_url,
      });
    }

    // Always refresh avatar/auth provider when user signs in with Google
    if (user && user.user_id) {
      user = await updateUserProfile(user.user_id, {
        avatar_url,
        auth_provider: "google",
      });
    }

    const token = jwt.sign(
      { user_id: user.user_id, email: user.email, full_name: user.full_name, is_member: !!user.is_member },
      jwtSecret,
      { expiresIn: "1h" },
    );

    return res.json({
      message: "Signed in with Google",
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return res.status(500).json({ error: "Google sign-in failed" });
  }
});

router.get("/auth/me", authUser, handleGetProfile);
router.get("/users/me", authUser, handleGetProfile);

router.put("/auth/me", authUser, async (req, res) => {
  try {
    const { full_name, email, phone_number, password } = req.body;

    if (password !== undefined) {
      return res
        .status(400)
        .json({ error: "Use /api/users/set-password or /api/users/change-password to update password" });
    }

    let normalizedEmail;
    if (email !== undefined) {
      normalizedEmail = email.trim().toLowerCase();
      const existing = await getUserByEmail(normalizedEmail);
      if (existing && existing.user_id !== req.user.user_id) {
        return res.status(400).json({ error: "Email already in use" });
      }
    }

    const updated = await updateUserProfile(req.user.user_id, {
      full_name,
      email: normalizedEmail,
      phone_number,
    });
    if (!updated) return res.status(404).json({ error: "User not found" });

    return res.json(sanitizeUser(updated));
  } catch (err) {
    return res.status(500).json({ error: "Failed to update profile" });
  }
});

router.patch("/users/set-password", authUser, async (req, res) => {
  try {
    const { password } = req.body;
    if (!password) {
      return res.status(400).json({ error: "New password is required" });
    }

    const user = await getUserById(req.user.user_id);
    if (!user) return res.status(404).json({ error: "User not found" });
    if (user.password_hash) {
      return res.status(400).json({ error: "Password already set. Use change-password instead." });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const updated = await updateUserProfile(user.user_id, { password_hash });
    return res.json({ message: "Password set successfully", user: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ error: "Failed to set password" });
  }
});

router.patch("/users/change-password", authUser, async (req, res) => {
  try {
    const { old_password, new_password } = req.body;
    if (!old_password || !new_password) {
      return res.status(400).json({ error: "Current and new password are required" });
    }

    const user = await getUserById(req.user.user_id);
    if (!user) return res.status(404).json({ error: "User not found" });
    if (!user.password_hash) {
      return res.status(400).json({ error: "No password set. Use set-password first." });
    }

    const valid = await bcrypt.compare(old_password, user.password_hash);
    if (!valid) return res.status(401).json({ error: "Current password is incorrect" });

    const password_hash = await bcrypt.hash(new_password, 10);
    const updated = await updateUserProfile(user.user_id, { password_hash });
    return res.json({ message: "Password updated successfully", user: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ error: "Failed to change password" });
  }
});

module.exports = router;
