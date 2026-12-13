import { z } from 'zod'

export const shareTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/)
