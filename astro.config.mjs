import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://golivedigital.co',
  output: 'static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
});
