import { defineConfig } from 'vitest/config';
import mdx from '@mdx-js/rollup';
import react from '@vitejs/plugin-react';

// Relative asset paths work at a GitHub project Pages sub-path, whatever the repository is called.
export default defineConfig({
  base: './',
  plugins: [{ enforce: 'pre', ...mdx() }, react()],
  // GitHub Actions sets this to "owner/name". Links to the source are left out everywhere else.
  define: { __REPO__: JSON.stringify(process.env.GITHUB_REPOSITORY ?? '') },
  test: { include: ['tests/**/*.test.{ts,tsx}'] },
});
