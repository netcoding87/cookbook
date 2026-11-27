import { index, pgTable, text, uuid } from 'drizzle-orm/pg-core'
import { user } from './auth-schema'

export { account, session, user, verification } from './auth-schema'

export const recipes = pgTable(
  'recipes',
  {
    id: uuid().primaryKey(),
    name: text().notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (table) => [index('recipes_user_id_idx').on(table.userId)],
)
