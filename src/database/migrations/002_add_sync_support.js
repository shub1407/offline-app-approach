export const migration002 = {
  version: 2,
  name: "Add cloud sync support",

  async up(db) {
    console.log("🔄 Adding sync fields to notes table...")

    await db.execAsync(`
      -- Add sync tracking columns to existing notes table
      ALTER TABLE notes ADD COLUMN cloud_id TEXT;           -- ID from cloud server
      ALTER TABLE notes ADD COLUMN sync_status TEXT DEFAULT 'pending_create';
      ALTER TABLE notes ADD COLUMN last_synced INTEGER DEFAULT 0;
      ALTER TABLE notes ADD COLUMN version INTEGER DEFAULT 1;
      
      -- Create operation queue table (our to-do list)
      CREATE TABLE sync_operations (
        id TEXT PRIMARY KEY,
        operation_type TEXT NOT NULL,     -- CREATE, UPDATE, DELETE
        note_id TEXT NOT NULL,
        note_data TEXT NOT NULL,          -- JSON string of note data
        created_at INTEGER NOT NULL,
        retry_count INTEGER DEFAULT 0,
        status TEXT DEFAULT 'pending'     -- pending, completed, failed
      );
      
      -- Create indexes for faster queries
      CREATE INDEX idx_notes_sync_status ON notes(sync_status);
      CREATE INDEX idx_sync_operations_status ON sync_operations(status);
    `)

    // Update existing notes to have sync status
    await db.execAsync(`
      UPDATE notes 
      SET sync_status = 'pending_create', version = 1 
      WHERE sync_status IS NULL
    `)

    console.log("✅ Sync support added to database")
  },
}
