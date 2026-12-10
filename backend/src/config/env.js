const dotenv = require('dotenv');
const path = require('path');
const { z } = require('zod');

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().trim().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DB_HOST: z.string().trim().min(1).default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DB_USER: z.string().trim().min(1).default('root'),
  DB_PASSWORD: z.string().default(''),
  DB_NAME: z.string().trim().min(1).default('pricepilot'),
  CRON_INTERVAL: z.string().trim().min(1).default('* * * * *'),
  SEARCH_API_PROVIDER: z.enum(['auto', 'brightdata', 'serpapi', 'local']).default('auto'),
  BRIGHTDATA_API_KEY: z.string().trim().optional().default(''),
  BRIGHTDATA_ZONE: z.string().trim().optional().default('serp_api1'),
  SERPAPI_API_KEY: z.string().trim().optional().default(''),
  SEARCH_CACHE_TTL_MS: z.coerce.number().int().min(0).default(10 * 60 * 1000),
});

function parseEnv(rawEnv = process.env) {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${formatted}`);
  }

  return result.data;
}

const env = parseEnv();

module.exports = {
  parseEnv,
  env,
};
