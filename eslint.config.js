import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // 统一 UI 构造方式：条件 className 必须走 cn()；业务请求必须走 src/api/client.ts 封装。
      // 详细速查见 .workbuddy-ai/docs/UI-KIT-CHEATSHEET.md
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "JSXAttribute[name.name='className'] > JSXExpressionContainer > TemplateLiteral",
          message: '条件 className 请使用 cn()（@/lib/utils），不要用模板字符串拼接',
        },
      ],
      'no-restricted-globals': [
        'error',
        {
          name: 'fetch',
          message: '业务请求请使用 src/api/client.ts 的封装方法，不要裸 fetch',
        },
      ],
    },
  },
  {
    // 请求封装自身是唯一允许直接调用全局 fetch 的业务文件
    files: ['src/api/client.ts'],
    rules: { 'no-restricted-globals': 'off' },
  },
);
