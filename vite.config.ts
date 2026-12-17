import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Relative asset paths work at a GitHub project Pages sub-path, whatever the repository is called.
export default defineConfig({
  base: './',
  plugins: [react()],
  test: { include: ['tests/**/*.test.ts'] },
});
