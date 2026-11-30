import { defineConfig } from 'vite';

// Relative base so the same build works on GitHub Pages (served from /life-thread/)
// and later on Netlify (served from /).
export default defineConfig({
  base: './',
});
