import { useCallback, useEffect, useMemo, useState } from "react"
import { useDatabase } from "../database/providers/DatabaseProvider"
import { NotesRepository } from "../database/repositories/NotesRepository"
import { OperationQueue } from "../services/sync/OperationQueue"
import { useForegroundSync } from "./useForegroundSync"

export function useNotes() {
  const { db, isReady } = useDatabase()
  const { syncState, triggerSync } = useForegroundSync()
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // ✅ Stable repository instances using useMemo
  const repository = useMemo(() => {
    return isReady && db ? new NotesRepository(db) : null
  }, [isReady, db])

  const operationQueue = useMemo(() => {
    return isReady && db ? new OperationQueue(db) : null
  }, [isReady, db])

  // ✅ Memoized loadNotes function
  const loadNotes = useCallback(async () => {
    if (!repository) return

    setLoading(true)
    setError(null)
    try {
      const loadedNotes = await repository.getAllNotes()
      setNotes(loadedNotes.sort((a, b) => b.updated_at - a.updated_at))
      console.log(`📱 Loaded ${loadedNotes.length} notes from database`)
    } catch (err) {
      console.error("Failed to load notes:", err)
      setError(err.message || "Failed to load notes")
    } finally {
      setLoading(false)
    }
  }, [repository])

  // Load notes when repository is ready
  useEffect(() => {
    if (repository) {
      loadNotes()
    }
  }, [repository, loadNotes])

  // Refresh notes after sync completes (but not while syncing)
  useEffect(() => {
    if (repository && syncState.lastSyncTime && !syncState.isSyncing) {
      const timer = setTimeout(() => {
        loadNotes()
      }, 500) // Small delay to ensure sync is complete

      return () => clearTimeout(timer)
    }
  }, [syncState.lastSyncTime, syncState.isSyncing, loadNotes])

  const createNote = useCallback(
    async (input) => {
      if (!repository || !operationQueue) {
        throw new Error("Database not ready")
      }

      try {
        const note = {
          ...input,
          sync_status: "pending_create",
          version: 1,
          is_deleted: 0,
        }

        const createdNote = await repository.createNote(note)
        setNotes((prev) => [createdNote, ...prev])

        await operationQueue.addOperation("CREATE", createdNote.id, createdNote)

        console.log("📝 Note created and queued for sync")

        // 🚀 Try syncing immediately if online
        if (syncState.isConnected && !syncState.isSyncing) {
          triggerSync()
        }

        return createdNote
      } catch (err) {
        console.error("Failed to create note:", err)
        setError(err.message || "Failed to create note")
        throw err
      }
    },
    [repository, operationQueue, syncState, triggerSync]
  )

  const updateNote = useCallback(
    async (input) => {
      if (!repository || !operationQueue) {
        throw new Error("Database not ready")
      }

      try {
        const updatedNote = await repository.updateNote(input.id, {
          ...input,
          sync_status: "pending_update",
        })

        if (updatedNote) {
          setNotes((prev) =>
            prev.map((note) =>
              note.id === updatedNote.id ? updatedNote : note
            )
          )
          await operationQueue.addOperation(
            "UPDATE",
            updatedNote.id,
            updatedNote
          )
          console.log("✏️ Note updated and queued for foreground sync")
        }
        if (syncState.isConnected && !syncState.isSyncing) {
          triggerSync()
        }
        return updatedNote
      } catch (err) {
        console.error("Failed to update note:", err)
        setError(err.message || "Failed to update note")
        throw err
      }
    },
    [repository, operationQueue]
  )

  const deleteNote = useCallback(
    async (id) => {
      if (!repository || !operationQueue) {
        throw new Error("Database not ready")
      }

      try {
        const success = await repository.deleteNote(id)
        if (success) {
          const noteToDelete = notes.find((n) => n.id === id)
          setNotes((prev) => prev.filter((note) => note.id !== id))
          await operationQueue.addOperation(
            "DELETE",
            id,
            noteToDelete || { id }
          )
          console.log("🗑️ Note deleted and queued for foreground sync")
        }

        if (syncState.isConnected && !syncState.isSyncing) {
          triggerSync()
        }

        return success
      } catch (err) {
        console.error("Failed to delete note:", err)
        setError(err.message || "Failed to delete note")
        throw err
      }
    },
    [repository, operationQueue, notes]
  )

  const getSyncStats = useCallback(async () => {
    if (!repository) return null

    try {
      return await repository.getSyncStats()
    } catch (err) {
      console.error("Failed to get sync stats:", err)
      return null
    }
  }, [repository])

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  return {
    // Data
    notes,
    loading,
    error,
    isReady,
    syncState,
    total: notes.length,

    // Actions
    createNote,
    updateNote,
    deleteNote,
    refreshNotes: loadNotes,
    getSyncStats,
    clearError,

    // Computed values
    hasPendingNotes: notes.some((note) =>
      ["pending_create", "pending_update", "pending_delete"].includes(
        note.sync_status
      )
    ),
    syncedNotesCount: notes.filter((note) => note.sync_status === "synced")
      .length,
    pendingNotesCount: notes.filter((note) =>
      ["pending_create", "pending_update", "pending_delete"].includes(
        note.sync_status
      )
    ).length,
  }
}
