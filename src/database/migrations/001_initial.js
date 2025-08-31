export const migration001 = {
  version: 1,
  name: "This is initial Setup of file",
  description: "This is Initial setup of Database",
  async up(db) {
    console.log(`Running the up function of ${this.version}`)
    try {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS notes(
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            content TEXT,
            created_at INTEGER DEFAULT ${Date.now()},
            updated_at INTEGER DEFAULT ${Date.now()},
            is_deleted INTEGER DEFAULT 0
        )
        
        `)
    } catch (err) {
      console.error(`Error while running ${this.version} migration:`, err)
    }
  },
}
