import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    proxy: {
      '/aic-api': {
        target: 'https://api.artic.edu',
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/aic-api/, ''),
      },
    },
  },
});
