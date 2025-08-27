import { useSQLiteContext } from "expo-sqlite"
import { useEffect, useState } from "react"
import { NotesRepository } from "../database/repositories/NotesRepository"
export default function useNotes() {
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const db = useSQLiteContext()
  const repo = new NotesRepository(db)
  const fetchNotes = async () => {
    setLoading(true)
    const notes = await repo.getAllNotes()
    setNotes(notes)
    setLoading(false)
  }

  useEffect(() => {
    fetchNotes()
  }, [db])

  const createNotes = async (input) => {
    console.log("Inside create note")
    console.log("Creating notes::", input)
    const result = await repo.create(input)
    fetchNotes()
    return result
  }
  const updateNotes = async (input) => {
    await repo.updateNote(input)
  }
  const deleteNoteByID = async (id) => {
    await repo.deleteNotesByID(id)
    await fetchNotes()
  }
  const test = async () => {
    console.log("Testing")
  }

  return {
    //data
    notes,
    loading,
    //actions
    fetchNotes,
    createNotes,
    updateNotes,
    deleteNoteByID,
    test,
  }
}
