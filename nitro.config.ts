import { defineConfig } from 'nitro'
import mcp from 'nitro-mcp-toolkit/module'

const corsOrigin = process.env.NITRO_CORS_URL?.trim()

export default defineConfig({
  modules: [mcp()],
  serverDir: './server',
  routeRules: {
    '/**': {
      cors: true,
      headers: corsOrigin ? { 'Access-Control-Allow-Origin': corsOrigin } : {},
    },
  },
  kv: {
    db: {
      driver: 'fs',
      base: './data/db',
    },
  },
  runtimeConfig: {
    app: {
      version: '',
      buildTime: '',
    },
    apiUrl: '',
    corsUrl: '',
    authAccessSecret: '',
    authRefreshSecret: '',
    authSecret: '',
    authWebhook: '',
    oauthGoogleId: '',
    oauthGoogleSecret: '',
    oauthGoogleRedirect: '',
    smsSecret: '',
    smsSend: '',
    testPhone: '',
    testOTP: '',
  },
})