import * as BackgroundFetch from "expo-background-fetch"
import * as SQLite from "expo-sqlite"
import * as TaskManager from "expo-task-manager"
import { NotesRepository } from "../../database/repositories/NotesRepository"
import { generateUUID } from "../../utils/uuid"
import { notesApiService } from "../api/NotesApiService"
import { OperationQueue } from "./OperationQueue"

// Background task name
const BACKGROUND_SYNC_TASK = "background-sync-notes"

// Define what happens when background task runs
TaskManager.defineTask(BACKGROUND_SYNC_TASK, async () => {
  console.log("🔄 [Background] Background sync task started...")

  try {
    // Open database in background (app might be closed)
    const db = SQLite.openDatabaseSync("notes.db")
    const syncManager = new BackgroundSyncManager(db)

    // Perform sync silently
    await syncManager.performSilentSync()

    console.log("✅ [Background] Background sync completed")
    return BackgroundFetch.BackgroundFetchResult.NewData
  } catch (error) {
    console.error("❌ [Background] Background sync failed:", error)
    return BackgroundFetch.BackgroundFetchResult.Failed
  }
})

export class BackgroundSyncManager {
  constructor(db) {
    this.db = db
    this.notesRepo = new NotesRepository(db)
    this.operationQueue = new OperationQueue(db)
  }

  // Register background sync with the system
  static async registerBackgroundSync() {
    try {
      const isRegistered = await TaskManager.isTaskRegisteredAsync(
        BACKGROUND_SYNC_TASK
      )

      if (!isRegistered) {
        console.log("📱 Registering background sync task...")

        await BackgroundFetch.registerTaskAsync(BACKGROUND_SYNC_TASK, {
          minimumInterval: 15, // Check every 15 seconds minimum
          stopOnTerminate: false, // Continue after app closes
          startOnBoot: true, // Start when device boots
        })

        console.log("✅ Background sync registered")
      }
    } catch (error) {
      console.error("❌ Failed to register background sync:", error)
    }
  }

  // Main sync method - runs silently in background
  async performSilentSync() {
    console.log("🤐 [Background] Starting silent sync...")

    try {
      // Step 1: Send local changes to server
      await this.pushLocalChangesToServer()

      // Step 2: Get changes from server
      await this.pullChangesFromServer()

      // Step 3: Clean up completed operations
      await this.operationQueue.clearCompleted()

      console.log("🤐 [Background] Silent sync completed - user never knew!")
    } catch (error) {
      console.error("❌ [Background] Silent sync failed:", error)
      throw error
    }
  }

  // Step 1: Send our local changes to the server
  async pushLocalChangesToServer() {
    console.log("📤 [Background] Pushing local changes to server...")

    // Get all operations from our to-do list
    const pendingOps = await this.operationQueue.getPendingOperations()
    console.log(`📋 [Background] Found ${pendingOps.length} operations to sync`)

    // Process each operation
    for (const operation of pendingOps) {
      try {
        await this.processOperation(operation)
        await this.operationQueue.markCompleted(operation.id)
        console.log(
          `✅ [Background] Processed operation: ${operation.operation_type}`
        )
      } catch (error) {
        console.error(`❌ [Background] Operation failed: ${error.message}`)
        await this.operationQueue.markFailed(operation.id, error.message)
      }
    }
  }

  // Process individual operation based on type
  async processOperation(operation) {
    const { operation_type, note_data } = operation

    switch (operation_type) {
      case "CREATE":
        console.log(
          `🆕 [Background] Creating note on server: ${note_data.title}`
        )
        const cloudNote = await notesApiService.createNote(note_data)
        await this.notesRepo.markAsSynced(note_data.id, cloudNote.id)
        break

      case "UPDATE":
        console.log(
          `✏️ [Background] Updating note on server: ${note_data.title}`
        )
        await notesApiService.updateNote(note_data.cloud_id, note_data)
        await this.notesRepo.markAsSynced(note_data.id)
        break

      case "DELETE":
        console.log(
          `🗑️ [Background] Deleting note from server: ${note_data.id}`
        )
        if (note_data.cloud_id) {
          await notesApiService.deleteNote(note_data.cloud_id)
        }
        // Actually remove from local database
        await this.db.runSync(`DELETE FROM notes WHERE id = ?`, [note_data.id])
        break
    }
  }

  // Step 2: Get changes from server and apply locally
  async pullChangesFromServer() {
    console.log("📥 [Background] Getting changes from server...")

    try {
      // Get timestamp of last sync
      const lastSyncTime = await this.getLastSyncTime()

      // Ask server for notes changed after that time
      const serverNotes = await notesApiService.getNotesAfter(lastSyncTime)

      // Apply each change locally
      for (const serverNote of serverNotes) {
        await this.handleServerNote(serverNote)
      }

      // Remember when we last synced
      await this.updateLastSyncTime(Date.now())
    } catch (error) {
      console.error("❌ [Background] Failed to pull server changes:", error)
    }
  }

  // Handle a note that came from the server
  async handleServerNote(serverNote) {
    // Do we already have this note locally?
    const localNote = await this.notesRepo.findByCloudId(serverNote.id)

    if (!localNote) {
      // New note from server - create it locally
      console.log(
        `📝 [Background] Creating local note from server: ${serverNote.title}`
      )
      await this.createLocalNoteFromServer(serverNote)
    } else {
      // We have this note - check if server version is newer
      console.log(`🔄 [Background] Checking for conflicts: ${serverNote.title}`)
      await this.handlePossibleConflict(localNote, serverNote)
    }
  }

  // Create a new local note from server data
  async createLocalNoteFromServer(serverNote) {
    await this.db.runSync(
      `INSERT INTO notes (id, title, content, created_at, updated_at, cloud_id, sync_status, version, last_synced)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        generateUUID(), // New local ID
        serverNote.title,
        serverNote.content,
        serverNote.created_at,
        serverNote.updated_at,
        serverNote.id, // Server ID as cloud_id
        "synced", // It's now synced
        serverNote.version || 1,
        Date.now(), // Just synced
      ]
    )
    console.log("✅ [Background] Local note created from server")
  }

  // Handle conflicts between local and server versions
  async handlePossibleConflict(localNote, serverNote) {
    // Simple conflict resolution: newer timestamp wins
    if (serverNote.updated_at > localNote.updated_at) {
      console.log("🔄 [Background] Server version is newer, updating local")

      // Server version is newer - update our local copy
      await this.db.runSync(
        `UPDATE notes 
         SET title = ?, content = ?, updated_at = ?, version = ?, sync_status = 'synced', last_synced = ?
         WHERE id = ?`,
        [
          serverNote.title,
          serverNote.content,
          serverNote.updated_at,
          serverNote.version,
          Date.now(),
          localNote.id,
        ]
      )
    } else {
      console.log(
        "🔄 [Background] Local version is newer, will sync to server later"
      )
      // Local is newer - mark it to be pushed to server
      await this.db.runSync(
        `UPDATE notes SET sync_status = 'pending_update' WHERE id = ?`,
        [localNote.id]
      )
    }
  }

  // Helper methods
  async getLastSyncTime() {
    const result = await this.db.getFirstSync(
      `SELECT MAX(last_synced) as last_sync FROM notes WHERE sync_status = 'synced'`
    )
    return result?.last_sync || 0
  }

  async updateLastSyncTime(timestamp) {
    console.log(`📅 [Background] Last sync time: ${new Date(timestamp)}`)
  }
}
