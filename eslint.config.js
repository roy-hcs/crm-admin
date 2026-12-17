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
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "JSXAttribute[name.name='className'] > JSXExpressionContainer > TemplateLiteral",
          message: '条件 className 请使用 cn()（@/lib/utils），不要用模板字符串拼接',
        },
        {
          // 用语法选择器而非 no-restricted-globals：局部同名函数遮蔽 fetch 也能被拦截
          selector: "CallExpression[callee.name='fetch']",
          message: '业务请求请使用 src/api/client.ts 的封装方法，不要裸 fetch',
        },
        {
          selector: "CallExpression[callee.object.name='window'][callee.property.name='fetch']",
          message: '业务请求请使用 src/api/client.ts 的封装方法，不要裸 fetch',
        },
        {
          selector: "CallExpression[callee.object.name='globalThis'][callee.property.name='fetch']",
          message: '业务请求请使用 src/api/client.ts 的封装方法，不要裸 fetch',
        },
      ],
    },
  },
);
