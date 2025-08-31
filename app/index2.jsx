import { Ionicons } from "@expo/vector-icons"
import { useEffect, useState } from "react"
import {
  Alert,
  Dimensions,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"
import useNotes from "../src/hooks/useNotes"

const { width } = Dimensions.get("window")

export default function Root() {
  const {
    notes,
    loading,
    fetchNotes,
    createNotes,
    updateNotes,
    deleteNoteByID,
    test,
  } = useNotes()

  const [saving, setSaving] = useState(false)
  const [title, setTitle] = useState("")
  const [content, setContent] = useState("")
  const [showAddModal, setShowAddModal] = useState(false)
  const [selectedNote, setSelectedNote] = useState(null)
  const [showNoteModal, setShowNoteModal] = useState(false)

  async function handleCreateNote() {
    if (!title.trim() || !content.trim()) {
      Alert.alert("Error", "Please fill in both title and content")
      return
    }

    setSaving(true)
    try {
      await createNotes({ title, content })
      setTitle("")
      setContent("")
      setShowAddModal(false)
      Alert.alert("Success", "Note created successfully!")
    } catch (error) {
      Alert.alert("Error", "Failed to create note")
    }
    setSaving(false)
  }

  const handleNotePress = (note) => {
    setSelectedNote(note)
    setShowNoteModal(true)
  }

  const handleDeleteNote = async (noteId) => {
    Alert.alert("Delete Note", "Are you sure you want to delete this note?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            console.log("Notes id:: ", noteId)
            await deleteNoteByID(noteId)
            setShowNoteModal(false)
            Alert.alert("Success", "Note deleted successfully!")
          } catch (error) {
            Alert.alert("Error", "Failed to delete note")
          }
        },
      },
    ])
  }

  const formatDate = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  }

  useEffect(() => {
    console.log("Notes updated:", notes)
  }, [notes])

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#6366f1" />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Notes</Text>
        <Text style={styles.headerSubtitle}>{notes.length} notes</Text>
      </View>

      {/* Notes List */}
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading your notes...</Text>
          </View>
        ) : notes.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="document-outline" size={64} color="#9ca3af" />
            <Text style={styles.emptyTitle}>No notes yet</Text>
            <Text style={styles.emptySubtitle}>
              Tap the + button to create your first note
            </Text>
          </View>
        ) : (
          <View style={styles.notesGrid}>
            {notes.map((note, index) => (
              <TouchableOpacity
                key={note.id}
                style={[
                  styles.noteCard,
                  { backgroundColor: getNoteColor(index) },
                ]}
                onPress={() => handleNotePress(note)}
                activeOpacity={0.8}
              >
                <Text style={styles.noteTitle} numberOfLines={2}>
                  {note.title}
                </Text>
                <Text style={styles.noteContent} numberOfLines={4}>
                  {note.content}
                </Text>
                <View style={styles.noteFooter}>
                  <Text style={styles.noteDate}>
                    {note.created_at ? formatDate(note.created_at) : "Today"}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setShowAddModal(true)}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={28} color="white" />
      </TouchableOpacity>

      {/* Add Note Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => setShowAddModal(false)}
              style={styles.modalCloseButton}
            >
              <Ionicons name="close" size={24} color="#6b7280" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>New Note</Text>
            <TouchableOpacity
              onPress={handleCreateNote}
              style={styles.modalSaveButton}
              disabled={saving}
            >
              <Text style={styles.modalSaveText}>
                {saving ? "Saving..." : "Save"}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.modalContent}>
            <TextInput
              style={styles.titleInput}
              placeholder="Note title"
              placeholderTextColor="#9ca3af"
              value={title}
              onChangeText={setTitle}
              autoFocus
            />
            <TextInput
              style={styles.contentInput}
              placeholder="Start writing your note..."
              placeholderTextColor="#9ca3af"
              value={content}
              onChangeText={setContent}
              multiline
              textAlignVertical="top"
            />
          </View>
        </View>
      </Modal>

      {/* View Note Modal */}
      <Modal
        visible={showNoteModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => setShowNoteModal(false)}
              style={styles.modalCloseButton}
            >
              <Ionicons name="close" size={24} color="#6b7280" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Note</Text>
            <TouchableOpacity
              onPress={() => selectedNote && handleDeleteNote(selectedNote.id)}
              style={styles.modalDeleteButton}
            >
              <Ionicons name="trash-outline" size={20} color="#ef4444" />
            </TouchableOpacity>
          </View>

          {selectedNote && (
            <ScrollView style={styles.modalContent}>
              <Text style={styles.viewNoteTitle}>{selectedNote.title}</Text>
              <Text style={styles.viewNoteDate}>
                {selectedNote.created_at
                  ? formatDate(selectedNote.created_at)
                  : "Today"}
              </Text>
              <Text style={styles.viewNoteContent}>{selectedNote.content}</Text>
            </ScrollView>
          )}
        </View>
      </Modal>
    </View>
  )
}

const getNoteColor = (index) => {
  const colors = [
    "#fef3c7", // yellow
    "#dbeafe", // blue
    "#d1fae5", // green
    "#fce7f3", // pink
    "#e0e7ff", // indigo
    "#fed7d7", // red
    "#f0fff4", // mint
    "#fdf2f8", // rose
  ]
  return colors[index % colors.length]
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9fafb",
  },
  header: {
    backgroundColor: "#6366f1",
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "white",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#c7d2fe",
    opacity: 0.8,
  },
  scrollView: {
    flex: 1,
    paddingTop: 20,
  },
  loadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 60,
  },
  loadingText: {
    fontSize: 16,
    color: "#6b7280",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 60,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#374151",
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: "#6b7280",
    textAlign: "center",
    lineHeight: 20,
  },
  notesGrid: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  noteCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: "#f3f4f6",
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: 8,
    lineHeight: 22,
  },
  noteContent: {
    fontSize: 14,
    color: "#4b5563",
    lineHeight: 20,
    marginBottom: 12,
  },
  noteFooter: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  noteDate: {
    fontSize: 12,
    color: "#9ca3af",
    fontWeight: "500",
  },
  fab: {
    position: "absolute",
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#6366f1",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "white",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  modalCloseButton: {
    padding: 4,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1f2937",
  },
  modalSaveButton: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    backgroundColor: "#6366f1",
    borderRadius: 8,
  },
  modalSaveText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
  },
  modalDeleteButton: {
    padding: 4,
  },
  modalContent: {
    flex: 1,
    padding: 16,
  },
  titleInput: {
    fontSize: 20,
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  contentInput: {
    flex: 1,
    fontSize: 16,
    color: "#374151",
    lineHeight: 24,
    paddingTop: 16,
  },
  viewNoteTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1f2937",
    marginBottom: 8,
    lineHeight: 32,
  },
  viewNoteDate: {
    fontSize: 14,
    color: "#6b7280",
    marginBottom: 24,
  },
  viewNoteContent: {
    fontSize: 16,
    color: "#374151",
    lineHeight: 24,
  },
})
