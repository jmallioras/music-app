// @ts-check
import { defineConfig } from 'astro/config';
import remarkStaff from './src/lib/remark-staff.ts';
import serviceWorker from './integrations/service-worker.ts';

export default defineConfig({
  site: 'https://phenomenal-eclair-58dc22.netlify.app',
  trailingSlash: 'ignore',
  markdown: {
    remarkPlugins: [remarkStaff],
  },
  integrations: [serviceWorker()],
});
