import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** Starts both the supplied template and built storefront for homepage comparison. */
export default defineConfig({
  ...base,
  testIgnore: [],
  testMatch: 'homepage-template.spec.ts',
  webServer: [
    {command:'npm run preview',url:'http://127.0.0.1:4302',reuseExistingServer:true},
    {command:'node tools/serve.mjs --reference',url:'http://127.0.0.1:4301/home-fashion.html',reuseExistingServer:true},
  ],
});
