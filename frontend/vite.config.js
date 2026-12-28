import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // react-router 7: the page build must load the same file Node does
  ssr: { resolve: { externalConditions: ['module-sync', 'node'] } },
  plugins: [react()],
  server: {
    proxy: {
      '/v1': 'http://127.0.0.1:3000',
      '/health': 'http://127.0.0.1:3000',
    },
  },
});
