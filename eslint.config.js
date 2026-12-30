const prettier = require('eslint-plugin-prettier');
const react = require('eslint-plugin-react');
const reactHooks = require('eslint-plugin-react-hooks');
const js = require('@eslint/js');
const globals = require('globals');
const babelParser = require('@babel/eslint-parser');

const reactHooksRecommendedRules = Object.keys(reactHooks.configs.recommended.rules).reduce((rules, ruleName) => {
  rules[ruleName] = 'warn';
  return rules;
}, {});

module.exports = [
  js.configs.recommended,
  {
    ignores: [
      'src/library/*',
      'src/pages/calendar/modules/calendarControl/**',
      'src/pages/integration/svgIcon.js',
      'src/pages/workflow/api/*',
      'src/pages/workflow/apiV2/*',
      'src/pages/Statistics/api/*',
      'src/pages/integration/api/*',
      'src/pages/widgetConfig/widgetSetting/components/DevelopWithAI/examples/**',
      'src/components/Mingo/ChatBot/components/Recorder/lib.js',
      'src/pages/widgetConfig/widgetSetting/components/FunctionEditorDialog/Func/lib/**',
      'src/pages/widgetConfig/widgetSetting/components/FunctionEditorDialog/Func/test/**',
    ],
  },
  {
    files: ['**/*.js', '**/*.jsx'],
    plugins: {
      react,
      'react-hooks': reactHooks,
      prettier,
    },
    languageOptions: {
      parser: babelParser,
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
      globals: {
        ...globals.browser,
        ...globals.node,
        File: false,
        _l: false,
        delCookie: false,
        getCookie: false,
        md: false,
        setCookie: false,
        wx: false,
        safeParse: false,
        safeLocalStorageSetItem: false,
        getCurrentLang: false,
        translations: false,
        __api_server__: false,
        $: false,
        createTimeSpan: false,
        getCurrentLangCode: false,
        jQuery: false,
        IM: false,
        dd: false,
        mdyAPI: false,
        agentAPI: false,
        AMap: false,
        destroyAlert: false,
        blobStream: false,
        moxie: false,
        plupload: false,
        ActiveXObject: false,
        HWH5: false,
        WeixinJSBridge: false,
        google: false,
        TencentCaptcha: false,
        VConsole: false,
      },
    },

    rules: {
      // React rules
      'react/jsx-uses-react': 'error',
      'react/jsx-uses-vars': 'error',
      'react/react-in-jsx-scope': 'error',

      // React Hooks recommended rules run as warnings before React Compiler adoption.
      ...reactHooksRecommendedRules,

      // Prettier integration
      'prettier/prettier': 'error',

      'no-extra-boolean-cast': 'warn',
      'no-async-promise-executor': 'off',
      'no-loss-of-precision': 'off',
      'no-case-declarations': 'off',
      'no-control-regex': 'off',
      'no-useless-escape': 'off',
      'no-prototype-builtins': 'off',

      // 提高可维护性：在块语句、const/let 后要求空行
      'padding-line-between-statements': [
        'warn',
        // 块语句（if/for/while/switch/function 等）后面加空行
        { blankLine: 'always', prev: 'block-like', next: '*' },
        // const/let 声明后若紧跟块语句，中间加空行
        { blankLine: 'always', prev: ['const', 'let'], next: 'block-like' },
      ],
    },
    settings: {
      react: {
        version: 'detect',
      },
    },
  },
  // 业务列表和 Fragment 必须显式提供 key，防止新增列表再次产生运行时警告。
  {
    files: ['src/**/*.js', 'src/**/*.jsx'],
    ignores: ['**/*.test.js', '**/*.spec.js'],
    rules: {
      'react/jsx-key': ['error', { checkFragmentShorthand: true, warnOnDuplicates: true }],
    },
  },
  // Mingo（components/Agent）边界：不得依赖冻结中的旧功能 Bot（别名与相对路径写法都拦）
  {
    files: ['src/components/Agent/**/*.js', 'src/components/Agent/**/*.jsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [{ regex: '(^|/)Mingo/modules(/|$)', message: '旧功能 Bot 已冻结，Mingo 新代码不得依赖。' }],
        },
      ],
      // JSX 中使用未导入的组件：no-undef 不覆盖 JSX 标签，迁移拆分时极易漏掉
      'react/jsx-no-undef': 'error',
    },
  },
  // Mingo 新分层目录：按职责拆分，单文件不超过 400 行，避免再出现巨型类 / 组件
  {
    files: [
      'src/components/Agent/{runtime,blocks,scenes,host,surface,builder}/**/*.js',
      'src/components/Agent/{runtime,blocks,scenes,host,surface,builder}/**/*.jsx',
    ],
    ignores: ['**/*.test.js'],
    rules: {
      'max-lines': ['error', { max: 400 }],
    },
  },
  // Mingo 宿主入口限制：外部只能引用 components/Agent 默认导出与 host/，不得深入内部分层与 ui/
  {
    files: ['src/**/*.js', 'src/**/*.jsx'],
    ignores: ['src/components/Agent/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(^|/)Agent/(runtime|blocks|scenes|surface|builder|ui)(/|$)',
              message: '宿主只能引用 src/components/Agent 默认导出或 src/components/Agent/host。',
            },
          ],
        },
      ],
    },
  },
  // 存量 ui/ 引用维持现状（不追溯修改），仍不得深入内部分层
  {
    files: [
      'src/components/Mingo/ChatBot/components/MingoWelcome.jsx',
      'src/components/Mingo/ChatBot/components/ReactRemarkable.jsx',
      'src/pages/AppHomepage/AppCenter/components/CreateAppEntryContent.jsx',
      'src/pages/Mobile/Mingo/components/MobileMingoPromptInput/index.jsx',
      'src/pages/Mobile/Mingo/components/ScrollToBottom.jsx',
      'src/pages/Mobile/Mingo/components/Welcome.jsx',
      'src/pages/agent/HistorySide.jsx',
      'src/pages/mingo/PublicShare/Content.jsx',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(^|/)Agent/(runtime|blocks|scenes|surface|builder)(/|$)',
              message: '宿主只能引用 src/components/Agent 默认导出或 src/components/Agent/host。',
            },
          ],
        },
      ],
    },
  },
];
