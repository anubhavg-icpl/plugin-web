import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // GitHub Pages project sites serve under /<repo>/; set VITE_BASE=/plugin-web/ for that build.
  base: process.env.VITE_BASE ?? '/',
  server: {
    port: 5173,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules\/(react|react-dom|react-router|scheduler)/ },
            { name: 'vendor-motion', test: /node_modules\/(motion|framer-motion)/ },
            { name: 'vendor-xyflow', test: /node_modules\/@xyflow/ },
            { name: 'vendor-markdown', test: /node_modules\/(markdown-it|dompurify)/ },
          ],
        },
      },
    },
  },
});
