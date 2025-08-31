import { apiClient } from "./ApiClient"

export class NotesApiService {
  // Create a new note on the server
  async createNote(note) {
    console.log(`📤 [API] Creating note on server: "${note.title}"`)

    try {
      const response = await apiClient.post("/notes", {
        // Send our local note data to server
        title: note.title,
        content: note.content,
        client_id: note.id, // Our local ID (for tracking)
        created_at: note.created_at,
        updated_at: note.updated_at,
      })

      console.log(`✅ [API] Note created on server with ID: ${response.id}`)
      return response
    } catch (error) {
      console.error(`❌ [API] Failed to create note: ${error.message}`)
      throw error
    }
  }

  // Update an existing note on the server
  async updateNote(cloudId, note) {
    console.log(`📤 [API] Updating note on server: ${cloudId}`)

    try {
      const response = await apiClient.put(`/notes/${cloudId}`, {
        title: note.title,
        content: note.content,
        version: note.version, // For conflict detection
        updated_at: note.updated_at,
      })

      console.log(`✅ [API] Note updated on server`)
      return response
    } catch (error) {
      console.error(`❌ [API] Failed to update note: ${error.message}`)
      throw error
    }
  }

  // Delete a note from the server
  async deleteNote(cloudId) {
    console.log(`📤 [API] Deleting note from server: ${cloudId}`)

    try {
      await apiClient.delete(`/notes/${cloudId}`)
      console.log(`✅ [API] Note deleted from server`)
    } catch (error) {
      console.error(`❌ [API] Failed to delete note: ${error.message}`)
      throw error
    }
  }

  // Get notes that changed after a certain time
  async getNotesAfter(timestamp) {
    console.log(`📥 [API] Fetching notes changed after: ${new Date(timestamp)}`)

    try {
      const response = await apiClient.get(`/notes?since=${timestamp}`)
      console.log(`✅ [API] Received ${response.length} notes from server`)
      return response
    } catch (error) {
      console.error(`❌ [API] Failed to fetch notes: ${error.message}`)
      throw error
    }
  }
}

export const notesApiService = new NotesApiService()
