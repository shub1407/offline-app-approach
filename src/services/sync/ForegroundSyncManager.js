import NetInfo from "@react-native-community/netinfo"
import { AppState } from "react-native"
import { NotesRepository } from "../../database/repositories/NotesRepository"
import { Logger } from "../../utils/logger"
import { generateUUID } from "../../utils/uuid"
import { notesApiService } from "../api/NotesApiService"
import { OperationQueue } from "./OperationQueue"

export class ForegroundSyncManager {
  constructor(db) {
    this.db = db
    this.notesRepo = new NotesRepository(db)
    this.operationQueue = new OperationQueue(db)
    this.isSyncing = false
    this.isAppForeground = AppState.currentState === "active"
    this.isConnected = false

    // ✅ Store subscriptions for proper cleanup
    this.appStateSubscription = null
    this.netInfoSubscription = null

    // Callbacks for UI updates
    this.onSyncStart = null
    this.onSyncComplete = null
    this.onSyncError = null
    this.onNetworkChange = null

    this.setupListeners()
  }

  // ✅ Modern subscription-based listeners
  setupListeners() {
    try {
      // Monitor app state - Modern way
      this.appStateSubscription = AppState.addEventListener(
        "change",
        this.handleAppStateChange
      )

      // Monitor network state
      this.netInfoSubscription = NetInfo.addEventListener(
        this.handleNetworkChange
      )

      // Get initial network state
      NetInfo.fetch()
        .then((state) => {
          this.isConnected = state.isConnected
          console.log(
            `📡 [ForegroundSync] Initial network: ${
              this.isConnected ? "ONLINE" : "OFFLINE"
            }`
          )

          // Try initial sync if conditions are met
          this.checkAndSync()
        })
        .catch((error) => {
          console.error("❌ Failed to fetch initial network state:", error)
        })
    } catch (error) {
      console.error("❌ Failed to setup listeners:", error)
    }
  }

  handleAppStateChange = (nextAppState) => {
    console.log(
      `📱 [ForegroundSync] App state: ${this.isAppForeground} → ${nextAppState}`
    )

    const wasBackground = !this.isAppForeground
    this.isAppForeground = nextAppState === "active"

    // App came to foreground from background
    if (wasBackground && this.isAppForeground) {
      console.log(
        "🌅 [ForegroundSync] App returned to foreground - checking sync..."
      )
      setTimeout(() => this.checkAndSync(), 1000)
    }
  }

  handleNetworkChange = (state) => {
    const wasConnected = this.isConnected
    this.isConnected = state.isConnected
    this.onNetworkChange?.(this.isConnected)

    console.log(
      `📡 [ForegroundSync] Network: ${wasConnected ? "ONLINE" : "OFFLINE"} → ${
        this.isConnected ? "ONLINE" : "OFFLINE"
      }`
    )

    // Auto-sync when network comes online (only if app is foreground)
    if (!wasConnected && this.isConnected && this.isAppForeground) {
      console.log("🌐 [ForegroundSync] Network restored - auto-syncing...")
      setTimeout(() => this.checkAndSync(), 2000)
    }
  }

  // 🎯 Main sync trigger - checks conditions and syncs
  checkAndSync() {
    if (this.shouldSync()) {
      this.performSync().catch((error) => {
        console.error("❌ Auto-sync failed:", error)
      })
    }
  }

  shouldSync() {
    const conditions = {
      appForeground: this.isAppForeground,
      connected: this.isConnected,
      notSyncing: !this.isSyncing,
      dbReady: !!this.db,
    }

    const shouldSync = Object.values(conditions).every(Boolean)

    console.log(
      "🔍 [ForegroundSync] Sync conditions:",
      conditions,
      "→",
      shouldSync ? "✅ SYNC" : "❌ SKIP"
    )
    return shouldSync
  }

  // 🚀 Main sync method
  async performSync() {
    if (this.isSyncing) {
      console.log("⚠️ [ForegroundSync] Already syncing, skipping...")
      return { success: false, reason: "already_syncing" }
    }

    try {
      this.isSyncing = true
      console.log("🔄 [ForegroundSync] Starting foreground sync...")

      this.onSyncStart?.()

      // Ensure database is ready
      if (!this.db) {
        throw new Error("Database not initialized")
      }

      // Add timeout wrapper
      const syncPromise = this.executeSyncOperations()
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error("Sync timeout after 30 seconds")),
          30000
        )
      )

      const result = await Promise.race([syncPromise, timeoutPromise])

      console.log("✅ [ForegroundSync] Sync completed:", result)
      this.onSyncComplete?.(result)

      return result
    } catch (error) {
      console.error("❌ [ForegroundSync] Sync failed:", error)

      const errorResult = {
        success: false,
        error: error.message,
        timestamp: Date.now(),
      }

      this.onSyncError?.(error)
      return errorResult
    } finally {
      // Always reset the syncing flag
      this.isSyncing = false
      console.log("🏁 [ForegroundSync] Sync flag reset")
    }
  }

  // Core sync operations
  async executeSyncOperations() {
    const startTime = Date.now()

    const pushResult = await this.pushLocalChanges()
    const pullResult = await this.pullRemoteChanges()
    await this.operationQueue.clearCompleted()

    const duration = Date.now() - startTime

    return {
      success: true,
      pushedOperations: pushResult.successCount,
      failedOperations: pushResult.failureCount,
      pulledNotes: pullResult.notesCount,
      hasChanges: pushResult.successCount > 0 || pullResult.notesCount > 0,
      duration,
      timestamp: Date.now(),
    }
  }

  async pushLocalChanges() {
    console.log("📤 [ForegroundSync] Pushing local changes...")

    try {
      const operations = await this.operationQueue.getPendingOperations()
      console.log(`📤 Found ${operations.length} pending operations`)

      if (operations.length === 0) {
        return { successCount: 0, failureCount: 0 }
      }

      let successCount = 0
      let failureCount = 0

      for (const operation of operations) {
        try {
          console.log(
            `📤 Processing ${operation.operation_type} for note ${operation.note_id}`
          )

          // Add timeout for each operation
          const operationPromise = this.processOperation(operation)
          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Operation timeout")), 10000)
          )

          await Promise.race([operationPromise, timeoutPromise])
          await this.operationQueue.markCompleted(operation.id)
          successCount++

          console.log(`✅ Operation ${operation.id} completed`)
        } catch (error) {
          console.error(`❌ Operation ${operation.id} failed:`, error.message)
          await this.operationQueue.markFailed(operation.id, error.message)
          failureCount++
        }
      }

      console.log(
        `📤 [ForegroundSync] Push complete: ${successCount} success, ${failureCount} failed`
      )
      return { successCount, failureCount }
    } catch (error) {
      console.error("❌ pushLocalChanges failed:", error)
      throw error
    }
  }

  async processOperation(operation) {
    const { operation_type, note_data } = operation

    switch (operation_type) {
      case "CREATE":
        const cloudNote = await notesApiService.createNote(note_data)
        await this.notesRepo.markAsSynced(note_data.id, cloudNote.id)
        break

      case "UPDATE":
        if (!note_data.cloud_id) {
          throw new Error("Cannot update note without cloud_id")
        }
        await notesApiService.updateNote(note_data.cloud_id, note_data)
        await this.notesRepo.markAsSynced(note_data.id)
        break

      case "DELETE":
        if (note_data.cloud_id) {
          await notesApiService.deleteNote(note_data.cloud_id)
        }
        // Remove from local database
        await this.db.runAsync(`DELETE FROM notes WHERE id = ?`, [note_data.id])
        break

      default:
        throw new Error(`Unknown operation type: ${operation_type}`)
    }
  }

  async pullRemoteChanges() {
    console.log("📥 [ForegroundSync] Pulling remote changes...")

    try {
      const lastSync = await this.getLastSyncTime()
      console.log(`📥 Last sync timestamp: ${lastSync}`)

      const remoteNotes = await notesApiService.getNotesAfter(lastSync)
      console.log(`📥 Received ${remoteNotes.length} remote notes`)

      for (const remoteNote of remoteNotes) {
        Logger.info("Processing remote note:", remoteNote)
        await this.handleRemoteNote(remoteNote)
      }

      if (remoteNotes.length > 0) {
        await this.updateLastSyncTime(Date.now())
      }

      console.log(
        `📥 [ForegroundSync] Pull complete: ${remoteNotes.length} notes`
      )
      return { notesCount: remoteNotes.length }
    } catch (error) {
      console.error("❌ pullRemoteChanges failed:", error)
      throw error
    }
  }

  async handleRemoteNote(remoteNote) {
    const localNote = await this.notesRepo.findByCloudId(remoteNote.id)

    if (!localNote) {
      await this.createLocalFromRemote(remoteNote)
    } else {
      await this.resolveConflict(localNote, remoteNote)
    }
  }

  async createLocalFromRemote(remoteNote) {
    await this.db.runAsync(
      `INSERT INTO notes (id, title, content, created_at, updated_at, cloud_id, sync_status, version, last_synced, is_deleted)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        generateUUID(),
        remoteNote.title,
        remoteNote.content,
        parseInt(remoteNote.created_at),
        parseInt(remoteNote.updated_at),
        String(remoteNote.id),
        "synced",
        parseInt(remoteNote.version) || 1,
        Date.now(),
        0, // is_deleted
      ]
    )
    console.log(`📥 Created local note from remote: ${remoteNote.title}`)
  }

  async resolveConflict(localNote, remoteNote) {
    // Simple last-write-wins strategy
    if (remoteNote.updated_at > localNote.updated_at) {
      await this.db.runAsync(
        `UPDATE notes SET title = ?, content = ?, updated_at = ?, version = ?, sync_status = 'synced', last_synced = ?
         WHERE id = ?`,
        [
          remoteNote.title,
          remoteNote.content,
          parseInt(remoteNote.updated_at),
          parseInt(remoteNote.version),
          Date.now(),
          String(localNote.id),
        ]
      )
      console.log(`📥 Updated local note from remote: ${remoteNote.title}`)
    } else {
      console.log(`⏭️ Local note is newer, skipping: ${localNote.title}`)
    }
  }

  async getLastSyncTime() {
    const result = await this.db.getFirstAsync(
      `SELECT MAX(last_synced) as last_sync FROM notes WHERE sync_status = 'synced'`
    )
    return result?.last_sync || 0
  }

  async updateLastSyncTime(timestamp) {
    console.log(`📅 [ForegroundSync] Last sync: ${new Date(timestamp)}`)
  }

  // Manual sync trigger for UI buttons
  async triggerManualSync() {
    if (!this.isConnected) {
      throw new Error("Cannot sync: no network connection")
    }

    console.log("🔄 [ForegroundSync] Manual sync triggered")
    if (this.shouldSync()) {
      return await this.performSync()
    } else {
      console.log("🔄 [ForegroundSync] Manual sync skipped")
    }
  }

  // Force reset method for debugging
  forceResetSync() {
    console.log("🔄 [ForegroundSync] Force resetting sync state")
    this.isSyncing = false
    this.onSyncComplete?.({ success: false, forced: true })
  }

  // Get current sync status
  getSyncStatus() {
    return {
      isSyncing: this.isSyncing,
      isOnline: this.isConnected,
      isAppForeground: this.isAppForeground,
      canSync: this.shouldSync(),
    }
  }

  // ✅ Modern cleanup with proper subscription management
  cleanup() {
    console.log("🧹 [ForegroundSync] Starting cleanup...")

    try {
      // Remove AppState subscription
      if (this.appStateSubscription) {
        this.appStateSubscription.remove()
        this.appStateSubscription = null
        console.log("✅ AppState subscription removed")
      }

      // Remove NetInfo subscription (it returns an unsubscribe function)
      if (this.netInfoSubscription) {
        this.netInfoSubscription()
        this.netInfoSubscription = null
        console.log("✅ NetInfo subscription removed")
      }

      // Reset syncing state
      this.isSyncing = false

      // Clear callbacks
      this.onSyncStart = null
      this.onSyncComplete = null
      this.onSyncError = null
      this.onNetworkChange = null

      console.log("✅ [ForegroundSync] Cleanup completed")
    } catch (error) {
      console.error("❌ Error during cleanup:", error)
    }
  }
}
