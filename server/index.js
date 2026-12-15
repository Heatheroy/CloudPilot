import express from 'express'
import { fileURLToPath } from 'node:url'
import { config } from './config.js'
import { createApp } from './app.js'

const app = createApp()
if (process.argv.includes('--dev')) {
  const { createServer } = await import('vite')
  const vite = await createServer({ server: { middlewareMode: true } })
  app.use(vite.middlewares)
} else {
  app.use(express.static(fileURLToPath(new URL('../dist', import.meta.url))))
}
const host = process.env.HOST || '127.0.0.1'
app.listen(config.port, host).on("listening", () => console.log(`CloudPilot http://${host}:${config.port}`))
