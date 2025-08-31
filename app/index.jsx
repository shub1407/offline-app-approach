import { useState } from "react"
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"
import { useForegroundSync } from "../src/hooks/useForegroundSync"
import { useNotes } from "../src/hooks/useNotes"
import { generateUUID } from "../src/utils/uuid"

const NotesPage = () => {
  // Modal state
  const [isModalVisible, setIsModalVisible] = useState(false)
  const [editingNote, setEditingNote] = useState(null)
  const [title, setTitle] = useState("")
  const [content, setContent] = useState("")

  // Use custom hook
  const {
    notes,
    loading,
    error,
    isReady,
    syncState,
    createNote,
    updateNote,
    deleteNote,
    refreshNotes,
    total,
  } = useNotes()

  const { triggerSync } = useForegroundSync()

  const openCreateModal = () => {
    setEditingNote(null)
    setTitle("")
    setContent("")
    setIsModalVisible(true)
  }

  const openEditModal = (note) => {
    setEditingNote(note)
    setTitle(note.title)
    setContent(note.content)
    setIsModalVisible(true)
  }

  const closeModal = () => {
    setIsModalVisible(false)
    setEditingNote(null)
    setTitle("")
    setContent("")
  }

  const saveNote = async () => {
    if (!title.trim()) {
      Alert.alert("Error", "Please enter a title")
      return
    }

    try {
      if (editingNote) {
        // Update existing note
        const updatedData = {
          ...editingNote,
          title: title.trim(),
          content: content.trim(),
          updated_at: Date.now(),
        }

        await updateNote(updatedData)
        console.log(`✏️ Updated note: ${updatedData.title}`)
      } else {
        // Create new note
        const newNoteData = {
          id: generateUUID(),
          title: title.trim(),
          content: content.trim(),
          created_at: Date.now(),
          updated_at: Date.now(),
        }

        await createNote(newNoteData)
        console.log(`📝 Created note: ${newNoteData.title}`)
      }

      closeModal()

      // Auto-sync if possible
      if (syncState.isConnected && !syncState.isSyncing) {
        setTimeout(() => {
          triggerSync().catch((error) => {
            console.error("Auto-sync failed:", error)
          })
        }, 1000)
      }
    } catch (error) {
      console.error("Failed to save note:", error)
      Alert.alert("Error", "Failed to save note")
    }
  }

  const handleDeleteNote = async (note) => {
    Alert.alert(
      "Delete Note",
      `Are you sure you want to delete "${note.title}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => performDelete(note),
        },
      ]
    )
  }

  const performDelete = async (note) => {
    try {
      await deleteNote(note.id)
      console.log(`🗑️ Deleted note: ${note.title}`)

      // Auto-sync if possible
      if (syncState.isConnected && !syncState.isSyncing) {
        setTimeout(() => {
          triggerSync().catch((error) => {
            console.error("Auto-sync failed:", error)
          })
        }, 1000)
      }
    } catch (error) {
      console.error("Failed to delete note:", error)
      Alert.alert("Error", "Failed to delete note")
    }
  }

  const getSyncStatusIcon = (note) => {
    switch (note.sync_status) {
      case "synced":
        return "✅"
      case "pending_create":
        return "📤"
      case "pending_update":
        return "🔄"
      case "pending_delete":
        return "🗑️"
      default:
        return "⏳"
    }
  }

  const formatDate = (timestamp) => {
    const date = new Date(timestamp)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const minutes = Math.floor(diff / 60000)
    const hours = Math.floor(diff / 3600000)
    const days = Math.floor(diff / 86400000)

    if (minutes < 1) return "Just now"
    if (minutes < 60) return `${minutes}m ago`
    if (hours < 24) return `${hours}h ago`
    if (days < 30) return `${days}d ago`
    return date.toLocaleDateString()
  }

  const renderNote = ({ item: note }) => (
    <View style={styles.noteCard}>
      <TouchableOpacity
        style={styles.noteContent}
        onPress={() => openEditModal(note)}
        activeOpacity={0.7}
      >
        <View style={styles.noteHeader}>
          <Text style={styles.noteTitle} numberOfLines={1}>
            {note.title}
          </Text>
          <View style={styles.noteActions}>
            <Text style={styles.syncIcon}>{getSyncStatusIcon(note)}</Text>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => handleDeleteNote(note)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.deleteIcon}>🗑️</Text>
            </TouchableOpacity>
          </View>
        </View>

        {note.content ? (
          <Text style={styles.notePreview} numberOfLines={2}>
            {note.content}
          </Text>
        ) : (
          <Text style={styles.noContent}>No content</Text>
        )}

        <View style={styles.noteFooter}>
          <Text style={styles.noteDate}>{formatDate(note.updated_at)}</Text>
          {note.cloud_id && <Text style={styles.cloudIcon}>☁️</Text>}
        </View>
      </TouchableOpacity>
    </View>
  )

  // Loading state
  if (!isReady) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading notes...</Text>
      </View>
    )
  }

  // Error state
  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorIcon}>⚠️</Text>
        <Text style={styles.errorTitle}>Something went wrong</Text>
        <Text style={styles.errorMessage}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={refreshNotes}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>My Notes</Text>
          <Text style={styles.headerSubtitle}>
            {total} note{total !== 1 ? "s" : ""}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <View
            style={[
              styles.syncIndicator,
              {
                backgroundColor: syncState.isConnected ? "#34C759" : "#FF3B30",
              },
            ]}
          />
          <TouchableOpacity style={styles.addButton} onPress={openCreateModal}>
            <Text style={styles.addButtonText}>+ Add</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Notes List */}
      <FlatList
        data={notes}
        keyExtractor={(item) => item.id}
        renderItem={renderNote}
        refreshing={loading}
        onRefresh={refreshNotes}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📝</Text>
            <Text style={styles.emptyTitle}>No notes yet</Text>
            <Text style={styles.emptySubtitle}>
              Tap the + button to create your first note
            </Text>
          </View>
        }
      />

      {/* Sync Status Bar */}
      {syncState.isSyncing && (
        <View style={styles.syncStatus}>
          <ActivityIndicator size="small" color="#FFFFFF" />
          <Text style={styles.syncStatusText}>🔄 Syncing notes...</Text>
        </View>
      )}

      {/* Create/Edit Modal */}
      <Modal
        visible={isModalVisible}
        animationType="slide"
        presentationStyle="formSheet"
      >
        <KeyboardAvoidingView
          style={styles.modalContainer}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={closeModal}>
              <Text style={styles.modalCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {editingNote ? "Edit Note" : "New Note"}
            </Text>
            <TouchableOpacity onPress={saveNote}>
              <Text style={styles.modalSave}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            <TextInput
              style={styles.titleInput}
              placeholder="Note title..."
              value={title}
              onChangeText={setTitle}
              autoFocus={!editingNote}
              maxLength={100}
            />

            <TextInput
              style={styles.contentInput}
              placeholder="Start writing..."
              value={content}
              onChangeText={setContent}
              multiline
              textAlignVertical="top"
            />
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F2F2F7",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F2F2F7",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#8E8E93",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F2F2F7",
    padding: 20,
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#000000",
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 16,
    color: "#8E8E93",
    textAlign: "center",
    marginBottom: 24,
  },
  retryButton: {
    backgroundColor: "#007AFF",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingTop: Platform.OS === "ios" ? 60 : 20,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5EA",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#000000",
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#8E8E93",
    marginTop: 2,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  syncIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  addButton: {
    backgroundColor: "#007AFF",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  addButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 16,
  },
  listContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  noteCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  noteContent: {
    padding: 16,
  },
  noteHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  noteTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#000000",
    flex: 1,
    marginRight: 12,
  },
  noteActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  syncIcon: {
    fontSize: 16,
  },
  deleteButton: {
    padding: 4,
  },
  deleteIcon: {
    fontSize: 16,
  },
  notePreview: {
    fontSize: 14,
    color: "#8E8E93",
    lineHeight: 20,
    marginBottom: 12,
  },
  noContent: {
    fontSize: 14,
    color: "#C7C7CC",
    fontStyle: "italic",
    marginBottom: 12,
  },
  noteFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  noteDate: {
    fontSize: 12,
    color: "#8E8E93",
  },
  cloudIcon: {
    fontSize: 12,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "600",
    color: "#000000",
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    color: "#8E8E93",
    textAlign: "center",
    paddingHorizontal: 32,
  },
  syncStatus: {
    position: "absolute",
    bottom: 100,
    left: 20,
    right: 20,
    backgroundColor: "#007AFF",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  syncStatusText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingTop: Platform.OS === "ios" ? 60 : 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5EA",
  },
  modalCancel: {
    fontSize: 16,
    color: "#8E8E93",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#000000",
  },
  modalSave: {
    fontSize: 16,
    fontWeight: "600",
    color: "#007AFF",
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  titleInput: {
    fontSize: 24,
    fontWeight: "600",
    color: "#000000",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5EA",
    paddingVertical: 16,
    marginBottom: 20,
  },
  contentInput: {
    flex: 1,
    fontSize: 16,
    color: "#000000",
    lineHeight: 24,
    minHeight: 400,
  },
})

export default NotesPage
