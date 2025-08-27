export class NotesRepository {
  constructor(db) {
    this.db = db
  }

  //CRUD operataion

  //Create
  async create(input) {
    try {
      const note = {
        title: input.title,
        content: input.content,
        created_at: Date.now(),
        updated_at: Date.now(),
      }

      const result = await this.db.runAsync(
        `
        INSERT INTO notes (title,content,created_at,updated_at) VALUES (?,?,?,?);
        `,
        [note.title, note.content, note.created_at, note.updated_at]
      )
      return note
    } catch (err) {
      console.log("Error in notes repository(creating notes):: ", err)
    }
  }
  //read
  async getAllNotes() {
    try {
      const notes = await this.db.getAllAsync(`
            SELECT * FROM notes;
            `)
      return notes || []
    } catch (error) {
      console.log("Error in notes repository(reading notes):: ", err)
    }
  }
  //update
  async updateNote(input) {
    try {
      note = {
        id: input.id,
        title: input.title,
        content: input.content,
        updated_at: Date.now(),
      }
      const update = await this.db.runAsync(
        `
        UPDATE notes SET title=?, content=?, updated_at=? 
        WHERE id=?;
        `,
        [note.title, note.content, note.updated_at]
      )
      return note
    } catch (error) {
      console.log("Error in notes repository(updating notes):: ", error)
    }
  }
  //delete
  async deleteNotesByID(id) {
    try {
      console.log("id is(inside notes repo):: ", id)
      await this.db.runAsync(
        `
            DELETE FROM notes WHERE id=?;
            `,
        [id]
      )
      console.log("Notes deleetd")

      return {
        success: true,
        message: "Notes deleted successfully",
      }
    } catch (error) {
      console.log("Error in notes repository(deleting notes):: ", error)
    }
  }
}
