import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// O app é servido pelo scripts/assistente.mjs (mesma origem dos dados), então os caminhos são relativos.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@motor': path.resolve(__dirname, '../assistente'),
    },
  },
  server: {
    // Tudo que o servidor responde vai para ele. Abra o Vite com ?t=<código> que o servidor mostra ao iniciar.
    // O repasse tira o Origin do Vite: o servidor só aceita pedidos com a origem dele ou sem nenhuma.
    proxy: Object.fromEntries(
      ['/dados', '/ambiente.json', '/respostas.json', '/config.json', '/modo', '/plano', '/segredo', '/segredos', '/confirmar', '/executar', '/claude-md', '/ajuda', '/observacoes', '/fim']
        .map((p) => [p, { target: 'http://127.0.0.1:47330', configure: (px: { on: (e: 'proxyReq', f: (r: { removeHeader: (h: string) => void }) => void) => void }) => px.on('proxyReq', (r) => r.removeHeader('origin')) }]),
    ),
  },
  build: { outDir: 'dist', emptyOutDir: true },
})
