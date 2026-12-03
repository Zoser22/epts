import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

/** Adds a strict Content Security Policy to production builds. API calls may only go to the configured API origin and Google's script hosts. */
function csp(apiUrl: string): Plugin {
  let apiOrigin = ''
  try {
    apiOrigin = new URL(apiUrl).origin
  } catch {
    /* no API URL configured */
  }
  const connect = ["'self'", 'https://script.google.com', 'https://script.googleusercontent.com', apiOrigin].filter(Boolean).join(' ')
  const policy = `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src ${connect}; base-uri 'none'; form-action 'none'; object-src 'none'`
  return {
    name: 'epts-csp',
    apply: 'build',
    transformIndexHtml: (html) => html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    // `--mode demo` builds a single self-contained HTML file with the in-browser demo backend.
    plugins: mode === 'demo' ? [react(), tailwindcss(), viteSingleFile()] : [react(), tailwindcss(), csp(env.VITE_API_URL ?? '')],
    ...(mode === 'demo' ? { build: { outDir: 'dist-demo' } } : {}),
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@core': fileURLToPath(new URL('../backend/src/core', import.meta.url)),
      '@backend': fileURLToPath(new URL('../backend', import.meta.url)),
        '@config': fileURLToPath(new URL('../config', import.meta.url)),
      },
    },
    server: { port: 5173 },
  }
})
