import js from '@eslint/js'
import prettier from 'eslint-config-prettier/flat'
import vue from 'eslint-plugin-vue'
import globals from 'globals'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
  {
    ignores: [
      'dist',
      'dist-e2e',
      'dev-dist',
      'coverage',
      'privado',
      'docs',
      '**/*.d.ts',
      'test-results',
      'playwright-report',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  vue.configs['flat/recommended'],
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { parser: tseslint.parser },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'vue/multi-word-component-names': 'off',
      // TypeScript already reports these, and knows the DOM types.
      'no-undef': 'off',
    },
  },
  {
    // The rules of pay must not depend on the browser, the database or the screens.
    files: ['src/domain/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['vue', 'dexie', '../data/*', '../ui/*', '../sync/*'] },
      ],
    },
  },
  prettier,
)
