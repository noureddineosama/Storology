import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';

const isVercel = Boolean(process.env.VERCEL);

export default defineConfig({
  output: 'server',
  adapter: isVercel ? vercel() : node({ mode: 'standalone' }),
  integrations: [react()],
  vite: {
    resolve: {
      dedupe: ['react', 'react-dom']
    }
  },
  server: {
    port: 7200,
    host: '127.0.0.1'
  }
});
