import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uuid,
} from 'drizzle-orm/pg-core'
import { user } from './auth-schema'
import type { RecipeIngredient } from '@/lib/recipe'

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
    subtitle: text(),
    tags: jsonb().$type<Array<string>>().notNull().default([]),
    category: text(),
    rating: integer(),
    difficulty: text(),
    servings: text(),
    preparationTime: text('preparation_time'),
    cookingTime: text('cooking_time'),
    restTime: text('rest_time'),
    ingredients: jsonb().$type<Array<RecipeIngredient>>().notNull().default([]),
    preparations: text(),
    source: text(),
    revision: integer().notNull().default(1),
    hasImage: boolean('has_image').notNull().default(false),
  },
  (table) => [index('recipes_user_id_idx').on(table.userId)],
)

export const recipeImage = pgTable('recipe_image', {
  recipeId: uuid('recipe_id')
    .primaryKey()
    .references(() => recipes.id, { onDelete: 'cascade' }),
  data: bytea('data').notNull(),
  contentType: text('content_type').notNull(),
})

export const recipeShare = pgTable('recipe_share', {
  recipeId: uuid('recipe_id')
    .primaryKey()
    .references(() => recipes.id, { onDelete: 'cascade' }),
  token: text().notNull().unique(),
  enabled: boolean().notNull().default(false),
})
