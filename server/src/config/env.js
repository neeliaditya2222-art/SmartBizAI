import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { z } from 'zod'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../../.env') })

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    API_PREFIX: z.string().default('/api/v1'),
    DATA_SOURCE_MODE: z.enum(['temporary_demo', 'mongodb']).default('temporary_demo'),
    MONGODB_URI: z.string().trim().optional(),
    MONGODB_DB_NAME: z.string().trim().min(1).default('smartbizai'),
    JWT_SECRET: z.string().optional(),
    JWT_EXPIRES_IN: z.string().trim().min(1).default('7d'),
  })
  .superRefine((data, ctx) => {
    if (data.DATA_SOURCE_MODE === 'mongodb') {
      if (!data.MONGODB_URI) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MONGODB_URI'],
          message: 'MONGODB_URI is required when DATA_SOURCE_MODE=mongodb.',
        })
      }
      if (!data.JWT_SECRET || data.JWT_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message: 'JWT_SECRET must be at least 32 characters when DATA_SOURCE_MODE=mongodb.',
        })
      }
    }
  })

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors)
  process.exit(1)
}

export const env = parsed.data
