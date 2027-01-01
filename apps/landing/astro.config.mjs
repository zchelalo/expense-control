import { defineConfig } from 'astro/config'

const site = process.env.PUBLIC_SITE_URL ?? 'https://expense-control.chelalo.me'

export default defineConfig({
  site,
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
  server: {
    port: 4321,
  },
  devToolbar: {
    enabled: false,
  },
})
