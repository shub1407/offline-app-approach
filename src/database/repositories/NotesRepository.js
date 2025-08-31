import { generateUUID } from "../../utils/uuid"

export class NotesRepository {
  constructor(db) {
    this.db = db
  }

  async createNote(input) {
    const now = Date.now()
    const note = {
      id: input.id || generateUUID(), // Use provided ID or generate new one
      title: input.title,
      content: input.content,
      created_at: input.created_at || now,
      updated_at: input.updated_at || now,
      is_deleted: input.is_deleted || 0,

      // NEW SYNC FIELDS
      sync_status: input.sync_status || "pending_create",
      version: input.version || 1,
      last_synced: input.last_synced || 0,
      cloud_id: input.cloud_id || null,
    }

    await this.db.runAsync(
      `INSERT INTO notes (id, title, content, created_at, updated_at, is_deleted, sync_status, version, last_synced, cloud_id) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        note.id,
        note.title,
        note.content,
        note.created_at,
        note.updated_at,
        note.is_deleted,
        note.sync_status,
        note.version,
        note.last_synced,
        note.cloud_id,
      ]
    )

    console.log(`📝 Created note locally with sync_status: ${note.sync_status}`)
    return note
  }

  async updateNote(id, input) {
    const existing = await this.findById(id)
    if (!existing) return null

    const now = Date.now()
    const updatedNote = {
      ...existing,
      title: input.title ?? existing.title,
      content: input.content ?? existing.content,
      updated_at: input.updated_at || now,
      version: input.version || existing.version + 1, // Increment version number

      // Only mark as needing update if it was previously synced
      sync_status:
        input.sync_status ||
        (existing.sync_status === "synced"
          ? "pending_update"
          : existing.sync_status),
    }

    await this.db.runAsync(
      `UPDATE notes SET title = ?, content = ?, updated_at = ?, version = ?, sync_status = ? WHERE id = ?`,
      [
        updatedNote.title,
        updatedNote.content,
        updatedNote.updated_at,
        updatedNote.version,
        updatedNote.sync_status,
        updatedNote.id,
      ]
    )

    console.log(
      `✏️ Updated note ${updatedNote.id}, new version: ${updatedNote.version}, status: ${updatedNote.sync_status}`
    )
    return updatedNote
  }

  async deleteNote(id) {
    const existing = await this.findById(id)
    if (!existing) return false

    // Soft delete with sync status
    await this.db.runAsync(
      `UPDATE notes SET is_deleted = 1, sync_status = ?, updated_at = ? WHERE id = ?`,
      ["pending_delete", Date.now(), id]
    )

    console.log(
      `🗑️ Marked note ${id} for deletion, sync_status: pending_delete`
    )
    return true
  }

  // Method that useNotes hook expects
  async getAllNotes() {
    return await this.db.getAllAsync(
      `SELECT * FROM notes WHERE is_deleted = 0 ORDER BY updated_at DESC`
    )
  }

  // NEW: Find notes that need to be synced
  async findPendingSync() {
    return await this.db.getAllAsync(
      `SELECT * FROM notes WHERE sync_status IN ('pending_create', 'pending_update', 'pending_delete')`
    )
  }

  async markAsSynced(localId, cloudId = null) {
    // Ensure IDs are strings
    const sql = cloudId
      ? `UPDATE notes SET cloud_id = ?, sync_status = 'synced', last_synced = ? WHERE id = ?`
      : `UPDATE notes SET sync_status = 'synced', last_synced = ? WHERE id = ?`

    const params = cloudId
      ? [String(cloudId), Date.now(), String(localId)]
      : [Date.now(), String(localId)]

    await this.db.runAsync(sql, params)
    console.log(
      `✅ Marked note ${localId} as synced${
        cloudId ? ` with cloud_id: ${cloudId}` : ""
      }`
    )
  }

  async findByCloudId(cloudId) {
    const result = await this.db.getFirstAsync(
      `SELECT * FROM notes WHERE cloud_id = ? AND is_deleted = 0`,
      [String(cloudId)]
    )
    return result
  }

  // Existing methods remain the same
  async findAll() {
    return await this.db.getAllAsync(
      `SELECT * FROM notes WHERE is_deleted = 0 ORDER BY updated_at DESC`
    )
  }

  async findById(id) {
    return await this.db.getFirstAsync(
      `SELECT * FROM notes WHERE id = ? AND is_deleted = 0`,
      [id]
    )
  }

  // Additional utility methods
  async getSyncStats() {
    const pending = await this.db.getAllAsync(
      `SELECT sync_status, COUNT(*) as count FROM notes WHERE is_deleted = 0 GROUP BY sync_status`
    )

    const stats = {
      pending_create: 0,
      pending_update: 0,
      pending_delete: 0,
      synced: 0,
    }

    pending.forEach((row) => {
      stats[row.sync_status] = row.count
    })

    return stats
  }

  async getLastSyncTime() {
    const result = await this.db.getFirstAsync(
      `SELECT MAX(last_synced) as last_sync FROM notes WHERE sync_status = 'synced'`
    )
    return result?.last_sync || 0
  }

  // Method for creating local notes from remote data (sync)
  async createFromRemote(remoteNote) {
    const note = {
      id: generateUUID(),
      title: remoteNote.title,
      content: remoteNote.content,
      created_at: remoteNote.created_at,
      updated_at: remoteNote.updated_at,
      is_deleted: 0,
      sync_status: "synced",
      version: remoteNote.version || 1,
      last_synced: Date.now(),
      cloud_id: remoteNote.id,
    }

    await this.db.runAsync(
      `INSERT INTO notes (id, title, content, created_at, updated_at, is_deleted, sync_status, version, last_synced, cloud_id) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        note.id,
        note.title,
        note.content,
        note.created_at,
        note.updated_at,
        note.is_deleted,
        note.sync_status,
        note.version,
        note.last_synced,
        note.cloud_id,
      ]
    )

    console.log(
      `📥 Created local note from remote with cloud_id: ${note.cloud_id}`
    )
    return note
  }

  // Method for updating local notes with remote changes
  async updateFromRemote(localId, remoteNote) {
    await this.db.runAsync(
      `UPDATE notes SET 
        title = ?, 
        content = ?, 
        updated_at = ?, 
        version = ?, 
        sync_status = 'synced', 
        last_synced = ?
       WHERE id = ?`,
      [
        remoteNote.title,
        remoteNote.content,
        remoteNote.updated_at,
        remoteNote.version,
        Date.now(),
        localId,
      ]
    )

    console.log(`📥 Updated local note ${localId} from remote`)
  }
}
