const jwt = require("jsonwebtoken");

function authAdmin(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Unauthorized" });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || "devsecret");
    const role = typeof payload.role === "string" ? payload.role.toLowerCase() : "admin";
    if (role !== "admin") {
      return res.status(403).json({ error: "Forbidden" });
    }
    req.user = { admin_id: payload.admin_id, role };
    return next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid token" });
  }
}

module.exports = authAdmin;
