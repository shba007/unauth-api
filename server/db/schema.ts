import { pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const genderEnum = pgEnum('Gender', ['Male', 'Female', 'Other'])

export const users = pgTable('User', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  image: text('image'),
  email: text('email').unique(),
  phone: text('phone').notNull().unique(),
  dob: timestamp('dob', { withTimezone: true }).notNull(),
  gender: genderEnum('gender').notNull(),
  userId: uuid('userId').unique().defaultRandom(),
  influencerId: uuid('influencerId').unique().defaultRandom(),
})

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
