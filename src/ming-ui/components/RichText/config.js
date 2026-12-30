let ckeditorPromise;

const CKEDITOR_LANGUAGE_MAP = {
  en: 'en',
  ja: 'ja',
  ms: 'ms',
  th: 'th',
  es: 'es',
  ko: 'ko',
  'zh-Hans': 'zh-cn',
  'zh-Hant': 'zh',
};

const DEFAULT_TOOLBAR_ITEMS = [
  'undo',
  'redo',
  'findAndReplace',
  '|',
  'paragraph',
  'heading1',
  'heading2',
  'heading3',
  '|',
  'fontFamily',
  'fontSize',
  'fontColor',
  'highlight',
  '|',
  'bold',
  'italic',
  'underline',
  'strikethrough',
  'subscript',
  'superscript',
  'removeFormat',
  '|',
  'bulletedList',
  'numberedList',
  'todoList',
  '|',
  'alignment',
  'indent',
  'outdent',
  '|',
  'horizontalLine',
  'blockQuote',
  'link',
  'code',
  'imageUpload',
  'insertTable',
  'codeBlock',
  '|',
  'sourceEditing',
];

export function loadCkeditor() {
  if (!ckeditorPromise) {
    ckeditorPromise = Promise.all([
      import('@ckeditor/ckeditor5-react'),
      import('ckeditor5/ckeditor5.js'),
      import('ckeditor5/translations/en.js'),
      import('ckeditor5/translations/ja.js'),
      import('ckeditor5/translations/ms.js'),
      import('ckeditor5/translations/th.js'),
      import('ckeditor5/translations/es.js'),
      import('ckeditor5/translations/ko.js'),
      import('ckeditor5/translations/zh-cn.js'),
      import('ckeditor5/translations/zh.js'),
      import('ckeditor5/ckeditor5.css'),
    ]).then(
      ([
        reactModule,
        editorModule,
        enTranslations,
        jaTranslations,
        msTranslations,
        thTranslations,
        esTranslations,
        koTranslations,
        zhCnTranslations,
        zhTranslations,
      ]) => ({
        CKEditor: reactModule.CKEditor,
        editorModule,
        translations: [
          enTranslations.default || enTranslations,
          jaTranslations.default || jaTranslations,
          msTranslations.default || msTranslations,
          thTranslations.default || thTranslations,
          esTranslations.default || esTranslations,
          koTranslations.default || koTranslations,
          zhCnTranslations.default || zhCnTranslations,
          zhTranslations.default || zhTranslations,
        ],
      }),
    );
  }

  return ckeditorPromise;
}

export const getEditorPlugins = editorModule =>
  [
    editorModule.Alignment,
    editorModule.Autoformat,
    editorModule.AutoLink,
    editorModule.BlockQuote,
    editorModule.Bold,
    editorModule.CKFinder,
    editorModule.CKFinderUploadAdapter,
    editorModule.CloudServices,
    editorModule.Code,
    editorModule.CodeBlock,
    editorModule.Essentials,
    editorModule.Paragraph,
    editorModule.FindAndReplace,
    editorModule.Heading,
    editorModule.HorizontalLine,
    editorModule.HtmlEmbed,
    editorModule.Image,
    editorModule.EasyImage,
    editorModule.ImageResize,
    editorModule.ImageCaption,
    editorModule.ImageInsert,
    editorModule.ImageStyle,
    editorModule.ImageToolbar,
    editorModule.ImageUpload,
    editorModule.Indent,
    editorModule.IndentBlock,
    editorModule.Italic,
    editorModule.Underline,
    editorModule.Strikethrough,
    editorModule.Subscript,
    editorModule.Superscript,
    editorModule.Link,
    editorModule.List,
    editorModule.MediaEmbed,
    editorModule.PasteFromOffice,
    editorModule.RemoveFormat,
    editorModule.SourceEditing,
    editorModule.Table,
    editorModule.TableColumnResize,
    editorModule.TableToolbar,
    editorModule.TableProperties,
    editorModule.TableCellProperties,
    editorModule.TableCaption,
    editorModule.TextTransformation,
    editorModule.TodoList,
    editorModule.HeadingButtonsUI,
    editorModule.ParagraphButtonUI,
    editorModule.FontFamily,
    editorModule.Font,
    editorModule.Fullscreen,
    editorModule.Highlight,
    editorModule.HtmlComment,
    editorModule.GeneralHtmlSupport,
  ].filter(Boolean);

// toolbarList 为自定义工具栏，返回结果保证只包含一个全屏入口。
export const getToolbarItems = toolbarList => {
  const items = toolbarList || DEFAULT_TOOLBAR_ITEMS;

  if (items.includes('fullscreen')) {
    return items;
  }

  return [...items, ...(items.length && items[items.length - 1] !== '|' ? ['|'] : []), 'fullscreen'];
};

export const getFullscreenConfig = () => ({
  menuBar: {
    isVisible: false,
  },
});

export const getEditorLanguage = () => {
  const currentLang = getCookie('i18n_langtag') || window.getDefaultLangKey();

  return CKEDITOR_LANGUAGE_MAP[currentLang] || 'en';
};

export const createEditorConfig = ({ editorModule, translations, toolbarList, showTool }) => ({
  licenseKey: 'GPL',
  plugins: getEditorPlugins(editorModule),
  translations,
  link: {
    addTargetToExternalLinks: true,
    allowedProtocols: ['https?', 'http?', 'ftp?', 'ftps?', 'mailto', 'Notes'],
  },
  language: getEditorLanguage(),
  toolbar: {
    items: getToolbarItems(toolbarList),
    shouldNotGroupWhenFull: showTool,
  },
  fullscreen: getFullscreenConfig(),
  heading: {
    options: [
      { model: 'paragraph', title: _l('正文'), class: 'ck-heading_paragraph' },
      { model: 'heading1', view: 'h1', title: _l('一级标题'), class: 'ck-heading_heading1' },
      { model: 'heading2', view: 'h2', title: _l('二级标题'), class: 'ck-heading_heading2' },
      { model: 'heading3', view: 'h3', title: _l('三级标题'), class: 'ck-heading_heading3' },
    ],
  },
  image: {
    resizeUnit: 'px',
    toolbar: [
      'imageTextAlternative',
      'imageStyle:inline',
      'imageStyle:block',
      'imageStyle:side',
      '|',
      'toggleImageCaption',
    ],
  },
  highlight: {
    options: [
      {
        model: 'yellowMarker',
        class: 'marker-yellow',
        title: _l('黄色标记'),
        color: 'var(--ck-content-highlight-marker-yellow)',
        type: 'marker',
      },
      {
        model: 'greenMarker',
        class: 'marker-green',
        title: _l('绿色标记'),
        color: 'var(--ck-content-highlight-marker-green)',
        type: 'marker',
      },
      {
        model: 'pinkMarker',
        class: 'marker-pink',
        title: _l('粉色标记'),
        color: 'var(--ck-content-highlight-marker-pink)',
        type: 'marker',
      },
      {
        model: 'blueMarker',
        class: 'marker-blue',
        title: _l('蓝色标记'),
        color: 'var(--ck-content-highlight-marker-blue)',
        type: 'marker',
      },
    ],
  },
  fontFamily: {
    options: [
      'default',
      '宋体, STFangsong, SimSun',
      '黑体, STHeiti,  SimHei',
      '微软雅黑,  Microsoft YaHei',
      '楷体, STKaiti, STKaiti',
      '仿宋, STFangsong, FangSong_GB2312',
      'Arial, Helvetica, sans-serif',
      'Courier New, Courier, monospace',
      'Georgia, serif',
      'Lucida Sans Unicode, Lucida Grande, sans-serif',
      'Tahoma, Geneva, sans-serif',
      'Times New Roman, Times, serif',
      'Trebuchet MS, Helvetica, sans-serif',
      'Verdana, Geneva, sans-serif',
      'Calibri, Candara, Arial, sans-serif',
    ],
  },
  table: {
    contentToolbar: [
      'tableColumn',
      'tableRow',
      'mergeTableCells',
      'tableProperties',
      'tableCellProperties',
      'toggleTableCaption',
    ],
  },
  htmlSupport: {
    allow: [
      {
        name: /^(p|span|div|img|table|tbody|thead|tfoot|tr|td|th|col|colgroup|caption|hr|br|ul|ol|li|blockquote|em|h[2-6])$/,
        styles: true,
      },
      {
        name: 'iframe',
        attributes: true,
        styles: true,
      },
    ],
  },
});
