// What's happening here?

// When user creates/updates/deletes a note offline, we add it to the queue

// When online, we process the queue one by one

// Failed operations are retried up to 3 times

// Completed operations are cleaned up to save space
import { generateUUID } from "../../utils/uuid"
export class OperationQueue {
  constructor(db) {
    this.db = db
  }

  async addOperation(operationType, noteId, noteData) {
    const operation = {
      id: generateUUID(),
      operation_type: operationType,
      note_id: String(noteId), // ✅ Ensure string
      note_data: JSON.stringify(noteData),
      created_at: Date.now(), // ✅ Integer timestamp
      status: "pending",
      retry_count: 0,
    }

    await this.db.runAsync(
      `INSERT INTO sync_operations (id, operation_type, note_id, note_data, created_at, status, retry_count)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        String(operation.id),
        String(operation.operation_type),
        String(operation.note_id),
        String(operation.note_data),
        parseInt(operation.created_at), // ✅ Ensure integer
        String(operation.status),
        parseInt(operation.retry_count), // ✅ Ensure integer
      ]
    )
  }

  // Get all pending operations (our to-do list)
  async getPendingOperations() {
    const operations = await this.db.getAllAsync(
      `SELECT * FROM sync_operations 
       WHERE status = 'pending' 
       ORDER BY created_at ASC` // Process oldest first
    )

    // Convert JSON strings back to objects
    return operations.map((op) => ({
      ...op,
      note_data: JSON.parse(op.note_data),
    }))
  }

  // Mark operation as completed (remove from to-do list)
  async markCompleted(operationId) {
    await this.db.runAsync(
      `UPDATE sync_operations SET status = 'completed' WHERE id = ?`,
      [operationId]
    )
    console.log(`✅ Operation ${operationId} completed`)
  }

  // Mark operation as failed (we'll retry it later)
  async markFailed(operationId, errorMessage) {
    await this.db.runAsync(
      `UPDATE sync_operations SET status = 'failed', retry_count = retry_count + 1 WHERE id = ?`,
      [operationId]
    )
    console.log(`❌ Operation ${operationId} failed: ${errorMessage}`)
  }

  // Clean up completed operations
  async clearCompleted() {
    const result = await this.db.runAsync(
      `DELETE FROM sync_operations WHERE status = 'completed'`
    )
    console.log(`🧹 Cleaned up ${result.changes} completed operations`)
  }

  // Retry failed operations (up to 3 times)
  async retryFailedOperations() {
    await this.db.runAsync(
      `UPDATE sync_operations 
       SET status = 'pending' 
       WHERE status = 'failed' AND retry_count < 3`
    )
    console.log("🔄 Reset failed operations for retry")
  }
}
