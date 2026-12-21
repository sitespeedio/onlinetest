import prettier from 'eslint-plugin-prettier';
import unicorn from 'eslint-plugin-unicorn';
import globals from 'globals';
import js from '@eslint/js';

export default [
  {
    ignores: ['sitespeed-result/*', 'default/*', 'wpr/*']
  },
  js.configs.recommended,
  unicorn.configs.recommended,
  {
    plugins: {
      prettier
    },

    languageOptions: {
      globals: {
        ...globals.node
      },

      ecmaVersion: 'latest',
      sourceType: 'module'
    },

    rules: {
      'prettier/prettier': [
        'error',
        {
          singleQuote: true,
          trailingComma: 'none',
          arrowParens: 'avoid',
          embeddedLanguageFormatting: 'off'
        }
      ],

      'require-atomic-updates': 0,
      'no-extra-semi': 0,
      'no-mixed-spaces-and-tabs': 0,
      // These rules only rename code or change its style, and find no bugs.
      'unicorn/consistent-boolean-name': 0,
      'unicorn/max-nested-calls': 0,
      'unicorn/name-replacements': 0,
      'unicorn/no-asterisk-prefix-in-documentation-comments': 0,
      'unicorn/no-break-in-nested-loop': 0,
      'unicorn/no-top-level-assignment-in-function': 0,
      'unicorn/prefer-await': 0,
      'unicorn/require-array-sort-compare': 0,
      // A default parameter does not replace null, and the config and the job
      // data can be null.
      'unicorn/prefer-default-parameters': 0
    }
  }
];
