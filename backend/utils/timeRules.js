const JAKARTA_TZ = "Asia/Jakarta";

function getJakartaParts() {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: JAKARTA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(new Date());
  return parts.reduce((acc, part) => {
    if (part.type !== "literal") {
      acc[part.type] = part.value;
    }
    return acc;
  }, {});
}

function normalizeDate(dateVal) {
  if (dateVal instanceof Date) {
    return dateVal.toISOString().slice(0, 10);
  }
  return (dateVal || "").toString().slice(0, 10);
}

function normalizeTime(timeStr) {
  if (timeStr instanceof Date) {
    const hours = timeStr.getHours().toString().padStart(2, "0");
    const minutes = timeStr.getMinutes().toString().padStart(2, "0");
    return `${hours}:${minutes}`;
  }

  const raw = (timeStr || "").toString().trim();
  if (!raw) return "";
  const [hour, minute] = raw.split(":");
  if (!hour || minute === undefined) return "";
  return `${hour.padStart(2, "0")}:${minute.padStart(2, "0").slice(0, 2)}`;
}

function getTodayJakarta() {
  const parts = getJakartaParts();
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function getCurrentTimeJakarta() {
  const parts = getJakartaParts();
  return `${parts.hour}:${parts.minute}`;
}

function isPastDate(dateStr) {
  const normalized = normalizeDate(dateStr);
  if (!normalized) return false;
  return normalized < getTodayJakarta();
}

function isToday(dateStr) {
  const normalized = normalizeDate(dateStr);
  if (!normalized) return false;
  return normalized === getTodayJakarta();
}

function isSlotExpired(slotDate, startTime) {
  const normalizedDate = normalizeDate(slotDate);
  const normalizedTime = normalizeTime(startTime);
  if (!normalizedDate || !normalizedTime) return false;

  const today = getTodayJakarta();
  if (normalizedDate < today) return true;
  if (normalizedDate > today) return false;

  const nowTime = getCurrentTimeJakarta();
  return normalizedTime <= nowTime;
}

function deriveBookingStatus(status, slotDate, startTime) {
  if (status === "cancelled") return "cancelled";
  return isSlotExpired(slotDate, startTime) ? "completed" : "confirmed";
}

module.exports = {
  isPastDate,
  isToday,
  isSlotExpired,
  deriveBookingStatus,
  getTodayJakarta,
};
