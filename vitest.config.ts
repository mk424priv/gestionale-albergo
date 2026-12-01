import { defineConfig } from 'vitest/config'

// I test del gestionale stanno in src/; le skill in .claude/ hanno i loro.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'supabase/**/*.test.ts'],
  },
})
