import { promises as fs } from "fs"
import path from "path"
import { fileURLToPath } from "url"
import bcrypt from "bcryptjs"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const DATA_DIR = path.join(__dirname, "data")
const ADMIN_FILE = path.join(DATA_DIR, "admins.json")

const DEFAULT_ADMIN = {
  username: "admin",
  password: "admin123",
}

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true })
}

async function readAdmins() {
  try {
    const data = await fs.readFile(ADMIN_FILE, "utf8")
    return JSON.parse(data)
  } catch (error) {
    if (error.code === "ENOENT") {
      return []
    }
    throw error
  }
}

async function writeAdmins(admins) {
  await ensureDataDir()
  await fs.writeFile(ADMIN_FILE, JSON.stringify(admins, null, 2), "utf8")
}

export async function seedDefaultAdmin() {
  const admins = await readAdmins()
  const exists = admins.some((admin) => admin.username === DEFAULT_ADMIN.username)
  if (exists) return false

  const passwordHash = await bcrypt.hash(DEFAULT_ADMIN.password, 12)
  const seededAdmin = {
    username: DEFAULT_ADMIN.username,
    passwordHash,
    createdAt: new Date().toISOString(),
  }
  admins.push(seededAdmin)
  await writeAdmins(admins)
  return true
}

export async function findAdminByUsername(username) {
  const admins = await readAdmins()
  return admins.find((admin) => admin.username === username)
}
