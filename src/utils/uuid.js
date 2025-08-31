/**
 * Generate a simple UUID v4 (random UUID)
 * This implementation is lightweight and works perfectly for React Native
 */
export function generateUUID() {
  // Use crypto.randomUUID() if available (modern browsers/Node.js)
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID()
  }

  // Fallback implementation for React Native
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0
    const v = c === "x" ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/**
 * Generate a short UUID (for cases where you need shorter IDs)
 * Example: "k2j4h8s9"
 */
export function generateShortUUID() {
  return (
    Math.random().toString(36).substring(2, 15) +
    Math.random().toString(36).substring(2, 15)
  )
}

/**
 * Generate a timestamp-based UUID (useful for sorting)
 * Format: timestamp + random suffix
 */
export function generateTimestampUUID() {
  const timestamp = Date.now().toString(36)
  const random = Math.random().toString(36).substring(2, 15)
  return `${timestamp}-${random}`
}

/**
 * Validate if a string is a valid UUID format
 */
export function isValidUUID(uuid) {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  return uuidRegex.test(uuid)
}

// Export default generator
export default generateUUID
