
import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../.env') })

function pick(name, fallback = '') {
  return process.env[name] ?? fallback
}

export const config = {
  port: Number(pick('PORT', '3001')),
  frontendUrl: pick('FRONTEND_URL', 'http://localhost:3001'),

  ai: {
    provider: pick('AI_PROVIDER', 'workbuddy'),
    kimi: {
      apiKey: pick('KIMI_API_KEY'),
      baseUrl: pick('KIMI_BASE_URL', 'https://api.moonshot.cn/v1'),
      model: pick('KIMI_MODEL', 'kimi-k3.1-pro'),
    },
    workbuddy: {
      model: pick('WORKBUDDY_MODEL', 'auto'),
      endpoint: pick('WORKBUDDY_ENDPOINT'),
      publishableKey: pick('WORKBUDDY_PUBLISHABLE_KEY'),
    },
  },

  db: {
    provider: pick('DB_PROVIDER', 'sqlite'),
    supabase: {
      url: pick('SUPABASE_URL'),
      serviceRoleKey: pick('SUPABASE_SERVICE_ROLE_KEY'),
    },
    filename: pick('SQLITE_PATH') || path.resolve(__dirname, 'data/cloudpilot.sqlite'),
  },

  auth: {
    provider: pick('AUTH_PROVIDER', 'none'),
    auth0: {
      domain: pick('AUTH0_DOMAIN'),
      clientId: pick('AUTH0_CLIENT_ID'),
      audience: pick('AUTH0_AUDIENCE'),
    },
  },

  adminApiKey: pick('ADMIN_API_KEY'),
}
