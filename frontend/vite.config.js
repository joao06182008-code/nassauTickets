import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Em desenvolvimento, as chamadas para /api são encaminhadas ao backend.
// Assim o navegador não bloqueia a requisição por CORS.
// Ajuste a porta abaixo se o backend do grupo usar outra.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
