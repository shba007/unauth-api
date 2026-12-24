import { db, pool } from './index'
import { users } from './schema'

async function main() {
  const [user] = await db
    .insert(users)
    .values({
      name: 'John Doe',
      email: 'john.doe@example.com',
      phone: '+10000000000',
      dob: new Date('1990-01-01T00:00:00.000Z'),
      gender: 'Other',
    })
    .onConflictDoNothing({ target: users.phone })
    .returning()

  console.log('Seeded user:', user ?? 'already exists')
}

try {
  await main()
} catch (error_) {
  console.error(error_)
  throw error_
} finally {
  await pool.end()
}
