import { customType, index, pgTable, text, uuid } from 'drizzle-orm/pg-core'
import { user } from './auth-schema'

export { account, session, user, verification } from './auth-schema'

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => 'bytea',
})

export const userAvatar = pgTable('user_avatar', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  data: bytea('data').notNull(),
  contentType: text('content_type').notNull(),
})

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
