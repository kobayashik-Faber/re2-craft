import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://kobayashik-faber.github.io',
  base: '/re2-craft',
  vite: {
    resolve: {
      alias: {
        '@': '/src'
      }
    }
  }
});
