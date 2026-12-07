import { defineConfig } from 'astro/config';

// Fully static output: Netlify serves the built files from /dist.
// Supabase is called from the browser (anon key + RLS), same as the old site.
export default defineConfig({
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
});
