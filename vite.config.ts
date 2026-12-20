import 'dotenv/config';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { createApi } from './server/assistant.ts';

function api(): Plugin {
  return {
    name: 'siren-api',
    configureServer: (server) => void server.middlewares.use(createApi()),
    configurePreviewServer: (server) => void server.middlewares.use(createApi()),
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), api()],
  server: { port: 3000, host: '0.0.0.0' },
});
