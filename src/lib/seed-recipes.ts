import { createHash } from 'node:crypto'

export class SeedError extends Error {}

type SeedClient = {
  query: (
    text: string,
    values?: Array<unknown>,
  ) => Promise<{ rows: Array<Record<string, unknown>> }>
}

type SeedSample = {
  key: string
  name: string
  subtitle: string | null
  category: string
  difficulty: 'easy' | 'medium' | 'hard'
  rating: number
  servings: string
  preparationTime: string
  cookingTime: string | null
  restTime: string | null
  tags: Array<string>
  ingredients: Array<{
    name: string
    amount: string | null
    unit: string | null
  }>
  preparation: string
  source: string | null
}

const samples: Array<SeedSample> = [
  {
    key: 'tomato-soup',
    name: 'Tomatensuppe',
    subtitle: 'Mit frischem Basilikum',
    category: '2',
    difficulty: 'easy',
    rating: 4,
    servings: '4 Portionen',
    preparationTime: '15 Minuten',
    cookingTime: '25 Minuten',
    restTime: null,
    tags: ['vegetarisch', 'saisonal'],
    ingredients: [
      { name: 'Tomaten', amount: '800', unit: '7' },
      { name: 'Zwiebel', amount: '1', unit: '14' },
      { name: 'Gemüsebrühe', amount: '750', unit: '10' },
      { name: 'Basilikum', amount: null, unit: null },
    ],
    preparation:
      '<p>Zwiebel und Tomaten schneiden, mit Brühe weich kochen und pürieren.</p>',
    source: 'Familienrezept',
  },
  {
    key: 'potato-salad',
    name: 'Kartoffelsalat',
    subtitle: null,
    category: '3',
    difficulty: 'easy',
    rating: 5,
    servings: '6 Portionen',
    preparationTime: '20 Minuten',
    cookingTime: '25 Minuten',
    restTime: '1 Stunde',
    tags: ['vegetarisch', 'beilage'],
    ingredients: [
      { name: 'Kartoffeln', amount: '1', unit: '8' },
      { name: 'Gurke', amount: '1', unit: '14' },
      { name: 'Joghurt', amount: '200', unit: '10' },
    ],
    preparation:
      '<p>Kartoffeln garen und abkühlen lassen. Mit Gurke und Joghurt mischen.</p>',
    source: null,
  },
  {
    key: 'vegetable-pan',
    name: 'Gemüsepfanne',
    subtitle: 'Schnelles Abendessen',
    category: '1',
    difficulty: 'easy',
    rating: 3,
    servings: '2 Portionen',
    preparationTime: '10 Minuten',
    cookingTime: '15 Minuten',
    restTime: null,
    tags: ['vegan', 'schnell'],
    ingredients: [
      { name: 'Paprika', amount: '2', unit: '14' },
      { name: 'Zucchini', amount: '1', unit: '14' },
      { name: 'Zwiebel', amount: null, unit: null },
      { name: 'Olivenöl', amount: '1', unit: '6' },
    ],
    preparation:
      '<p>Gemüse schneiden und in einer Pfanne anbraten. Nach Geschmack würzen.</p>',
    source: null,
  },
  {
    key: 'mushroom-risotto',
    name: 'Pilzrisotto',
    subtitle: null,
    category: '1',
    difficulty: 'medium',
    rating: 5,
    servings: '3 Portionen',
    preparationTime: '10 Minuten',
    cookingTime: '30 Minuten',
    restTime: null,
    tags: ['vegetarisch', 'hauptgericht'],
    ingredients: [
      { name: 'Pilze', amount: '250', unit: '7' },
      { name: 'Risottoreis', amount: '250', unit: '7' },
      { name: 'Gemüsebrühe', amount: '800', unit: '10' },
      { name: 'Parmesan', amount: '50', unit: '7' },
    ],
    preparation:
      '<p>Pilze anbraten, Reis zugeben und unter Rühren nach und nach Brühe zugeben.</p>',
    source: 'Kochbuchsammlung',
  },
  {
    key: 'pumpkin-soup',
    name: 'Kürbissuppe',
    subtitle: null,
    category: '2',
    difficulty: 'medium',
    rating: 4,
    servings: '4 Portionen',
    preparationTime: '20 Minuten',
    cookingTime: '30 Minuten',
    restTime: null,
    tags: ['vegan', 'herbst'],
    ingredients: [
      { name: 'Kürbis', amount: '1', unit: '8' },
      { name: 'Kartoffeln', amount: '2', unit: '14' },
      { name: 'Gemüsebrühe', amount: '1', unit: '9' },
      { name: 'Muskat', amount: '1', unit: '11' },
    ],
    preparation:
      '<p>Kürbis und Kartoffeln würfeln, in Brühe weich kochen und pürieren.</p>',
    source: null,
  },
  {
    key: 'apple-cake',
    name: 'Apfelkuchen',
    subtitle: 'Einfacher Rührteig',
    category: '6',
    difficulty: 'medium',
    rating: 5,
    servings: '1 Kuchen',
    preparationTime: '25 Minuten',
    cookingTime: '45 Minuten',
    restTime: null,
    tags: ['vegetarisch', 'backen'],
    ingredients: [
      { name: 'Äpfel', amount: '3', unit: '14' },
      { name: 'Mehl', amount: '250', unit: '7' },
      { name: 'Eier', amount: '3', unit: '14' },
      { name: 'Butter', amount: '125', unit: '7' },
      { name: 'Zucker', amount: '125', unit: '7' },
    ],
    preparation:
      '<p>Aus Mehl, Eiern und Butter einen Teig herstellen. Mit Apfelscheiben belegen und backen.</p>',
    source: null,
  },
  {
    key: 'chocolate-cream',
    name: 'Schokoladencreme',
    subtitle: null,
    category: '4',
    difficulty: 'easy',
    rating: 4,
    servings: '4 Gläser',
    preparationTime: '15 Minuten',
    cookingTime: null,
    restTime: '2 Stunden',
    tags: ['dessert', 'vegetarisch'],
    ingredients: [
      { name: 'Schokolade', amount: '150', unit: '7' },
      { name: 'Sahne', amount: '200', unit: '10' },
    ],
    preparation:
      '<p>Schokolade schmelzen und abkühlen lassen. Mit geschlagener Sahne vermengen und kalt stellen.</p>',
    source: 'Familienrezept',
  },
  {
    key: 'herb-dip',
    name: 'Kräuterdip',
    subtitle: null,
    category: '11',
    difficulty: 'easy',
    rating: 3,
    servings: '1 Schale',
    preparationTime: '10 Minuten',
    cookingTime: null,
    restTime: '30 Minuten',
    tags: ['vegetarisch', 'dip'],
    ingredients: [
      { name: 'Kräuter', amount: '1', unit: '4' },
      { name: 'Joghurt', amount: '250', unit: '10' },
      { name: 'Zitrone', amount: '0.5', unit: '14' },
      { name: 'Salz', amount: null, unit: '13' },
    ],
    preparation:
      '<p>Kräuter hacken und mit Joghurt und Zitronensaft verrühren.</p>',
    source: null,
  },
  {
    key: 'vegetable-quiche',
    name: 'Gemüsequiche',
    subtitle: 'Mit Zucchini und Sahne',
    category: '1',
    difficulty: 'hard',
    rating: 4,
    servings: '6 Stücke',
    preparationTime: '30 Minuten',
    cookingTime: '40 Minuten',
    restTime: '20 Minuten',
    tags: ['vegetarisch', 'backen'],
    ingredients: [
      { name: 'Zucchini', amount: '2', unit: '14' },
      { name: 'Mürbeteig', amount: '1', unit: '12' },
      { name: 'Eier', amount: '3', unit: '14' },
      { name: 'Sahne', amount: '200', unit: '10' },
    ],
    preparation:
      '<p>Teig in eine Form legen, mit Zucchini belegen und mit Eier-Sahne-Mischung backen.</p>',
    source: null,
  },
  {
    key: 'berry-lemonade',
    name: 'Beerenlimonade',
    subtitle: null,
    category: '9',
    difficulty: 'easy',
    rating: 4,
    servings: '1 Liter',
    preparationTime: '10 Minuten',
    cookingTime: null,
    restTime: null,
    tags: ['vegan', 'getränk'],
    ingredients: [
      { name: 'Beeren', amount: '200', unit: '7' },
      { name: 'Zitrone', amount: '1', unit: '14' },
      { name: 'Mineralwasser', amount: '750', unit: '10' },
      { name: 'Minze', amount: null, unit: null },
    ],
    preparation:
      '<p>Beeren zerdrücken, mit Zitronensaft vermischen und mit Mineralwasser auffüllen.</p>',
    source: null,
  },
]

export function localSeedDatabaseUrl(value: string | undefined) {
  if (!value) throw new SeedError('DATABASE_URL is required.')
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new SeedError('DATABASE_URL must be a local PostgreSQL URL.')
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    !url.pathname.slice(1) ||
    url.search ||
    url.hash
  ) {
    throw new SeedError(
      'DATABASE_URL must be a local PostgreSQL URL without query parameters.',
    )
  }
  return value
}

function sampleId(userId: string, key: string) {
  const namespace = Buffer.from('6ba7b8119dad11d180b400c04fd430c8', 'hex')
  const hash = createHash('sha1')
    .update(namespace)
    .update(
      `https://cookbook.local/recipe-seed/${encodeURIComponent(userId)}/${key}`,
    )
    .digest()
  hash[6] = (hash[6] & 0x0f) | 0x50
  hash[8] = (hash[8] & 0x3f) | 0x80
  const hex = hash.subarray(0, 16).toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export async function seedRecipes(client: SeedClient, email: string) {
  if (!email.trim()) throw new SeedError('An existing user email is required.')
  await client.query('BEGIN')
  try {
    const users = await client.query('SELECT id FROM "user" WHERE email = $1', [
      email.trim(),
    ])
    const userId = users.rows[0]?.id
    if (typeof userId !== 'string')
      throw new SeedError('No user exists with the supplied email.')

    let inserted = 0
    for (const sample of samples) {
      const id = sampleId(userId, sample.key)
      const result = await client.query(
        `INSERT INTO recipes
          (id, user_id, name, subtitle, category, difficulty, rating, servings, preparation_time, cooking_time, rest_time, tags, ingredients, preparations, source)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb, $14, $15)
         ON CONFLICT (id) DO NOTHING RETURNING id`,
        [
          id,
          userId,
          sample.name,
          sample.subtitle ?? null,
          sample.category,
          sample.difficulty,
          sample.rating,
          sample.servings,
          sample.preparationTime,
          sample.cookingTime,
          sample.restTime,
          JSON.stringify(sample.tags),
          JSON.stringify(sample.ingredients),
          sample.preparation,
          sample.source,
        ],
      )
      if (result.rows.length) {
        inserted++
      } else {
        const existing = await client.query(
          'SELECT user_id FROM recipes WHERE id = $1',
          [id],
        )
        if (existing.rows[0]?.user_id !== userId)
          throw new SeedError('A sample recipe ID belongs to another user.')
      }
    }
    await client.query('COMMIT')
    return inserted
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  }
}
