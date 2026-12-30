const config = [
  {
    key: 'en',
    value: 'English',
    languageTeam: 'English',
    language: 'en_US',
    path: '/staticfiles/lang/en/mdTranslation.js',
    code: 1,
  },
  {
    key: 'zh-Hans',
    value: '简体中文',
    languageTeam: 'Chinese Simplified',
    language: 'zh_CN',
    path: '/staticfiles/lang/zh_Hans/mdTranslation.js',
    code: 0,
  },
  {
    key: 'zh-Hant',
    value: '繁體中文',
    languageTeam: 'Chinese Traditional',
    language: 'zh_TW',
    path: '/staticfiles/lang/zh_Hant/mdTranslation.js',
    code: 3,
  },
  {
    key: 'ja',
    value: '日本語',
    languageTeam: 'Japanese',
    language: 'ja',
    path: '/staticfiles/lang/ja/mdTranslation.js',
    code: 2,
  },
  {
    key: 'th',
    value: 'ภาษาไทย',
    languageTeam: 'Thai',
    language: 'th',
    path: '/staticfiles/lang/th/mdTranslation.js',
    code: 4,
  },
  {
    key: 'ms',
    value: 'Bahasa Melayu',
    languageTeam: 'Malay',
    language: 'ms',
    path: '/staticfiles/lang/ms/mdTranslation.js',
    code: 5,
  },
  {
    key: 'es',
    value: 'Español',
    languageTeam: 'Spanish',
    language: 'es',
    path: '/staticfiles/lang/es/mdTranslation.js',
    code: 6,
  },
  {
    key: 'ko',
    value: '한국어',
    languageTeam: 'Korean',
    language: 'ko',
    path: '/staticfiles/lang/ko/mdTranslation.js',
    code: 7,
  },
];

export default config;

// 官网区分香港和台湾繁体，系统共用繁体语言包。未知语言等待系统默认语言。
export function matchCookieLang(lang) {
  if (lang === 'zh-HK' || lang === 'zh-TW') return 'zh-Hant';
  return config.some(item => item.key === lang) ? lang : null;
}

const APP_LANG_TO_SYSTEM_LANG = {
  zh_hans: 'zh-Hans',
  zh_hant: 'zh-Hant',
};

const SYSTEM_LANG_TO_APP_LANG = {
  'zh-Hans': 'zh_hans',
  'zh-Hant': 'zh_hant',
};

/**
 * 将应用语言编码转换为系统语言键，未知编码保持原值。
 */
export const getSystemLangKey = lang => APP_LANG_TO_SYSTEM_LANG[lang] || lang;

/**
 * 将系统语言键转换为应用语言编码，未知语言保持原值。
 */
export const getAppLangCode = lang => SYSTEM_LANG_TO_APP_LANG[lang] || lang;
