import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The preview answers with the same security headers as the live site, so the tests run under them.
const { headers } = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'));

export default defineConfig({
  plugins: [react()],
  preview: { headers: Object.fromEntries(headers[0].headers.map(({ key, value }) => [key, value])) },
});
