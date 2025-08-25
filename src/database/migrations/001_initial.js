export const migration001 = {
  version: 1,
  name: "This is initial Setup of file",
  description: "This is Initial setup of Database",
  async up(db) {
    console.log(`Running the up function of ${this.version}`)
    try {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS notes(
            id INTEGER PRIMARY KEY,
            title TEXT NOT NULL,
            content TEXT,
            created_at INTEGER DEFAULT ${Date.now()},
            updated_at INTEGER DEFAULT ${Date.now()}
        )
        
        `)
    } catch (err) {
      console.error(`Error while running ${this.version} migration:`, err)
    }
  },
}
