import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '^/api/check-answer$': {
        target: 'https://e2juga7s2h.execute-api.us-east-1.amazonaws.com',
        changeOrigin: true,
        rewrite: () => '/default/check-answer',
      },
      '^/api/latest-photos$': {
        target: 'https://hhptx6tu0l.execute-api.us-east-1.amazonaws.com',
        changeOrigin: true,
        rewrite: () => '/default/get-latest-photo',
      },
      '^/api/round-history$': {
        target: 'https://x59x016px2.execute-api.us-east-1.amazonaws.com',
        changeOrigin: true,
        rewrite: () => '/default/get-rounds',
      },
      '^/api/round-detail(?:\\?|$)': {
        target: 'https://kg21yh3hw0.execute-api.us-east-1.amazonaws.com',
        changeOrigin: true,
        rewrite: (path) => path.replace('/api/round-detail', '/default/get-round-by-id'),
      },
      '^/api/rounds$': {
        target: 'https://tgiklqh142.execute-api.us-east-1.amazonaws.com',
        changeOrigin: true,
        rewrite: () => '/default/create-rounds',
      },
      '^/api/riddle$': {
        target: 'https://f8aofhhyp2.execute-api.us-east-1.amazonaws.com',
        changeOrigin: true,
        rewrite: () => '/default/riddle-generator',
      },
    },
  },
});
