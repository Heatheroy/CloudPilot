import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // 相对基准路径：同时适配 WorkBuddy 发布与 GitHub Pages 子路径（/repo-name/）
  base: './',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/server/**', '**/*.sqlite*', '**/.workbuddy/**'] },
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
})
