import { defineConfig } from 'astro/config';
import sitoanorma from '@sitoanorma/astro';

export default defineConfig({
  integrations: [
    sitoanorma({
      banner: {
        policyVersion: '2026-12-01',
        cookiePolicyUrl: '/cookie-policy',
        theme: 'class',
        services: [{ id: 'google-analytics', name: 'Google Analytics 4 (sito di prova)', category: 'analytics' }],
      },
      consentMode: true,
      autoMark: true,
      embedThumbnails: true,
    }),
  ],
});
