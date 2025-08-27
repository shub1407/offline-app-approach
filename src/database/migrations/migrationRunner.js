export class MigrationRunner {
  constructor(db) {
    this.db = db
  }

  async initialiseMigrationTable() {
    //creating the migration table
    console.log("Initialsing the migration table")
    try {
      this.db.execAsync(`

                CREATE TABLE IF NOT EXISTS schema_migrations(
                    version INTEGER PRIMARY KEY,
                    name TEXT,
                    description TEXT,
                    applied_at INTEGER NOT NULL
                )

                `)
      console.log("Migration table ready")
    } catch (err) {
      throw new Error("Error while creating the migration table")
    }
  }

  async getCurrentVersion() {
    try {
      const data = await this.db.getFirstAsync(
        `
            SELECT MAX(version) as version FROM schema_migrations
            `
      )
      return data
    } catch (err) {
      console.error("Error while getting version")
    }
  }
  async isMigrationApplied(version) {
    const data = await this.db.getFirstAsync(
      `
        SELECT version FROM schema_migrations WHERE version=?
        `,
      [version]
    )
    console.log(`Checking if version ${version} is alraedy applied`)
    console.log("data of schema table: ", data)

    if (data?.version) {
      return true
    }
    return false
  }
  async getAppliedMigrations() {
    const appliedMigrations = await this.db.getAllAsync(
      `SELECT * FROM schema_migrations;`
    )
    return appliedMigrations
  }
  async recordMigration(version, name, description) {
    await this.db.runAsync(
      `
        INSERT INTO schema_migrations (version,name,description,applied_at) VALUES (?,?,?,?)
        `,
      [version, name, description, Date.now()]
    )
    console.log("Migration recorded")
  }
  async runMigrations(migrations) {
    // initialising migration table
    console.log("Initialsing migration table")
    await this.initialiseMigrationTable()

    const sortedMigrations = migrations.sort((a, b) => a.version - b.version)
    console.log("sorted migrations:: ", sortedMigrations)
    let migrationRun = 0

    try {
      for (const m of sortedMigrations) {
        const status = await this.isMigrationApplied(m.version)
        if (status) {
          console.log(`${m.version} already applied.`)
          console.log("Continuing.....")
          continue
        }
        console.log(`-------Running migration ${m.version}-------`)
        await m.up(this.db)
        await this.recordMigration(m.version, m.name, m.description)
        migrationRun++
      }
    } catch (error) {
      console.log("Some error occured while applying migration", error)
    }
    const res = `${migrationRun} of ${sortedMigrations.length} runned succesfully`
    console.log(res)
    return res
  }
}
