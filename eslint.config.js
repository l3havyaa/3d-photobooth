import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'node_modules/', 'reference/', 'public/'] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.worker },
    },
    rules: {
      'no-constant-condition': ['error', { checkLoops: false }],
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },
];
