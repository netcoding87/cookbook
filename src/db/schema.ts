import { pgTable, text, uuid } from 'drizzle-orm/pg-core'

export const recipes = pgTable('recipes', {
  id: uuid().primaryKey(),
  name: text().notNull(),
})
