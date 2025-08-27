export const migration002 = {
  version: 2,
  name: "Category table added",
  description: "Category table is added for categorising the notes.",
  async up(db) {
    console.log(`Running the up function of ${this.version}`)
    try {
      await db.execAsync(`
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS category(
            id INTEGER PRIMARY KEY,
            title TEXT NOT NULL,
            content TEXT,
            created_at INTEGER DEFAULT ${Date.now()},
            updated_at INTEGER DEFAULT ${Date.now()}
        );
        
        `)
    } catch (err) {
      console.error(`Error while running ${this.version} migration:`, err)
    }
  },
}
