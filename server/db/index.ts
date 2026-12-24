import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

const createDb = () => {
  const pool = new Pool({
    connectionString: process.env.COCKROACH_URL,
  })
  return {
    pool,
    db: drizzle(pool, { schema }),
  }
}

declare const globalThis: {
  dbGlobal: ReturnType<typeof createDb> | undefined
} & typeof globalThis

const dbInstance = globalThis.dbGlobal ?? createDb()

export const { db, pool } = dbInstance
export default db

if (process.env.NODE_ENV !== 'production') globalThis.dbGlobal = dbInstance
