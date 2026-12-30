const fs = require('fs');
const path = require('path');
const gettextParser = require('gettext-parser');
const UglifyJS = require('uglify-js');
const _ = require('lodash');
const moment = require('moment');
const fetch = require('node-fetch').default;
const { ROOT_PATH, print } = require('./utils');

const SOURCE_DIR = path.join(ROOT_PATH, 'src');
const SOURCE_EXTENSIONS = new Set(['.js', '.jsx', '.html', '.htm', '.tpl']);

const getLangConfig = function () {
  const fileContent = fs
    .readFileSync(path.join(ROOT_PATH, 'src/utils/platform/i18n/langConfig.js'))
    .toString()
    .replace(/export\s+default\s+config\s*;?/, '')
    .replace(/export\s+(const|let|var)\s+/g, '$1 ')
    .replace(/export\s+function\s+/g, 'function ');

  return new Function(`${fileContent}\nreturn config;`)();
};

const langs = getLangConfig();

const getTranslationJS = function (langPath) {
  const fileContent = fs.readFileSync(path.join(ROOT_PATH, langPath), 'utf-8');
  const moduleShim = { exports: {} };
  const evaluate = new Function('module', 'exports', `${fileContent}\nmodule.exports = translations;`);

  evaluate(moduleShim, moduleShim.exports);
  return moduleShim.exports;
};

const getLangPackage = function () {
  return langs.reduce((result, item) => {
    result[item.key] = getTranslationJS(`locale/${item.key.replace('-', '_')}/mdTranslation.js`);
    return result;
  }, {});
};

function poToTranslationMap(poText) {
  const parsed = gettextParser.po.parse(poText);
  const translations = {};

  Object.keys(parsed.translations || {}).forEach(context => {
    Object.keys(parsed.translations[context] || {}).forEach(msgid => {
      if (!msgid) return;

      const item = parsed.translations[context][msgid] || {};
      translations[msgid] = (item.msgstr && item.msgstr[0]) || '';
    });
  });

  return translations;
}

// " 转义处理 并不含 \"
const escapeSymbol = function (key) {
  key = key || '';

  if (key.indexOf('"') > -1 && key.indexOf('\\"') === -1) {
    key = key.replace(new RegExp('"', 'g'), '\\"');
  }

  return key;
};

function walkSourceFiles(dir, result = []) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(entry => {
    const filePath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      walkSourceFiles(filePath, result);
      return;
    }

    if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
      result.push(filePath);
    }
  });

  return result;
}

function extractLangKeysFromContent(content) {
  const result = [];
  const normalizedContent = content.replace(/_l\([\n|\r\n]\s*/g, '_l(').replace(/,[\n|\r\n]\s*\)/g, ')');
  // 使用 [\s\S] 而非 .，否则参数跨行时（如链式 .sort().map()）整条 _l(...) 匹配失败、首参词条漏提
  const reg =
    /(\[\[\[([\s\S]+?)\]\]\])|(_l\(('([\s\S]+?)'|"([\s\S]+?)"|`([\s\S]+?)`)(['"]?(\s*)?,(\s*)['"]?([\s\S]+?))*\))/g;

  let groups = reg.exec(normalizedContent);

  while (groups) {
    const key = groups[2] || groups[5] || groups[6] || groups[7];

    if (key && key !== 'undefined') {
      result.push(key.trim());
    }

    groups = reg.exec(normalizedContent);
  }

  return result;
}

function getLangKeys() {
  const langKeys = [];

  walkSourceFiles(SOURCE_DIR).forEach(filePath => {
    const content = fs.readFileSync(filePath, 'utf-8');
    langKeys.push(...extractLangKeysFromContent(content));
  });

  if (langKeys.length) {
    print.info('keys total: ' + langKeys.length);
  } else {
    print.info('keys is empty');
  }

  return _.uniq(langKeys);
}

function getPoPath(lang) {
  return path.join(ROOT_PATH, 'locale', lang.key.replace('-', '_'), 'mdTranslation.po');
}

function getTranslationPath(lang) {
  return path.join(ROOT_PATH, 'locale', lang.key.replace('-', '_'), 'mdTranslation');
}

// 先写入临时目录，所有文件准备好后再替换，替换失败时恢复已写入的语种。
function writeLanguageFiles(files) {
  if (!files.length) return;

  const tempDir = path.join(ROOT_PATH, 'locale', '.lang-sync');
  fs.mkdirSync(tempDir);
  const staged = [];

  try {
    for (const { filePath, content } of files) {
      const tempPath = path.join(tempDir, path.basename(path.dirname(filePath)));
      const backup = fs.existsSync(filePath) ? tempPath + '.bak' : null;
      fs.writeFileSync(tempPath, content);
      if (backup) fs.copyFileSync(filePath, backup);
      staged.push({ filePath, tempPath, backup });
    }

    for (const { filePath, tempPath } of staged) {
      fs.renameSync(tempPath, filePath);
    }
  } catch (err) {
    for (const { filePath, tempPath, backup } of staged) {
      if (fs.existsSync(tempPath)) continue;
      if (backup) fs.renameSync(backup, filePath);
      else fs.unlinkSync(filePath);
    }

    throw err;
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

// 只解析 CDN 返回的 JSON 字典，校验成功后保留原始 JS 文件内容。
async function downloadLanguage(lang, version) {
  const url = `https://alifile.mingdaocloud.com/lang/HAP/${lang}/mdTranslation.js?${version}`;
  const response = await fetch(url, {
    headers: { Referer: 'https://www.mingdao.com/' },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`${lang} 语言包下载失败，HTTP ${response.status}`);

  const content = await response.text();
  const match = content.match(/^\s*var\s+translations\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
  if (!match) throw new Error(`${lang} 语言包格式错误`);

  const translations = JSON.parse(match[1]);
  const keys = Object.keys(translations);

  if (!keys.length || keys.some(key => !key || typeof translations[key] !== 'string')) {
    throw new Error(`${lang} 语言包词条无效`);
  }

  return { lang, filePath: getTranslationPath({ key: lang }) + '.js', content, keys };
}

// 印尼语和越南语目前只有 JS 资源，随线上包一起下载。
async function pullLanguages() {
  const directories = new Set([...langs.map(item => item.key.replace('-', '_')), 'id', 'vn']);
  const version = Date.now();
  const files = await Promise.all(Array.from(directories, lang => downloadLanguage(lang, version)));
  const expected = new Set(files[0].keys);

  for (const { lang, keys } of files) {
    if (keys.length !== expected.size || keys.some(key => !expected.has(key))) {
      throw new Error(`${lang} 与 ${files[0].lang} 的线上词条不一致`);
    }
  }

  writeLanguageFiles(files);
  print.success(`已下载 ${files.length} 个语种，每个语种 ${expected.size} 个词条`);
}

// 按各语种本地 JS 更新 PO，保留仅在 PO 中存在的词条。
function buildNewPo() {
  const langPackage = getLangPackage();
  const files = [];

  for (const lang of langs) {
    const filePath = getPoPath(lang);
    const original = fs.readFileSync(filePath, 'utf8');
    const po = gettextParser.po.parse(original);
    const entries = po.translations[''];
    let added = 0;
    let updated = 0;

    for (const [key, value] of Object.entries(langPackage[lang.key])) {
      if (!Object.hasOwn(entries, key)) {
        entries[key] = { msgid: key, msgstr: [value], comments: { reference: 'Disabled references:1' } };
        added++;
      } else if (entries[key].msgstr[0] !== value) {
        entries[key].msgstr[0] = value;
        updated++;
      }
    }

    print.info(`${lang.key} 新增 ${added} 个词条，更新 ${updated} 个译文`);
    if (!added && !updated) continue;

    // 现有文件头的多行元数据需要原样保留，避免编译后丢失字符集声明。
    const eol = original.includes('\r\n') ? '\r\n' : '\n';
    const headerEnd = original.indexOf(eol + eol);
    const compiled = gettextParser.po.compile(po, { foldLength: 0, eol }).toString();
    const content =
      entries[''] && headerEnd >= 0
        ? original.slice(0, headerEnd) + compiled.slice(compiled.indexOf(eol + eol))
        : compiled;
    const result = poToTranslationMap(Buffer.from(content));

    if (Object.keys(entries).some(key => key && result[key] !== entries[key].msgstr[0])) {
      throw new Error(`${lang.key} PO 词条校验失败`);
    }

    files.push({ filePath, content });
  }

  writeLanguageFiles(files);
  print.success(`已同步 ${files.length} 个 PO 文件`);
}

// po 文件转 js 文件，供 _l('xxxx') 使用
async function buildPoToJs() {
  await Promise.all(
    langs.map(async item => {
      const filePath = getTranslationPath(item);
      const poText = fs.readFileSync(filePath + '.po');

      if (!poText) return;

      try {
        const result = JSON.stringify(poToTranslationMap(poText));
        const minified = UglifyJS.minify(`var translations=${result};`);

        if (minified.error) {
          throw minified.error;
        }

        fs.writeFileSync(filePath + '.js', minified.code);
        print.success(filePath + '.js 构建成功');
      } catch (err) {
        print.danger(filePath + '.js 构建失败');
        throw err;
      }
    }),
  );
}

// 清理无效的 key
function clearPoLangKey() {
  const langKeys = getLangKeys();
  const langPackage = getLangPackage();
  const content = langs.reduce((result, item) => {
    result[item.key] = '';
    return result;
  }, {});

  langKeys.forEach(key => {
    langs.forEach(item => {
      const value =
        escapeSymbol(langPackage[item.key][key]) ||
        (item.key === 'zh-Hans' ? escapeSymbol(key).replace(/%\d{5}$/, '') : '');

      content[item.key] += `#: Disabled references:1\nmsgid "${escapeSymbol(key)}"\nmsgstr "${value}"\n\n`;
    });
  });

  langs.forEach(item => {
    const filePath = getPoPath(item);

    try {
      fs.writeFileSync(
        filePath,
        `msgid ""\nmsgstr ""\n"Project-Id-Version: "\n"POT-Creation-Date: ${moment().format(
          'YYYY-MM-DD HH:mm:ss',
        )}"\n"Language-Team: ${item.languageTeam}"\n"Language: ${
          item.language
        }"\n"MIME-Version: 1.0"\n"Content-Type: text/plain; charset=utf-8"\n"Content-Transfer-Encoding: 8bit"\n"X-Generator: i18n.POTGenerator"\n\n` +
          content[item.key],
      );

      print.success(`${item.key} mdTranslation po 清理成功`);
    } catch (err) {
      print.danger(`${item.key} mdTranslation po 清理失败: ${err.message}`);
    }
  });
}

// push key
async function pushLangKey() {
  const langKeys = getLangKeys();
  const langPackage = getLangPackage();
  const rows = langKeys
    .map(key => {
      return [
        {
          controlId: 'key',
          value: key,
        },
        {
          controlId: 'zh_Hans',
          value: key.replace(/%\d{5}$/, ''),
        },
        {
          controlId: 'zh_Hant',
          value: escapeSymbol(langPackage['zh-Hant'][key]) || '',
        },
        {
          controlId: 'en',
          value: escapeSymbol(langPackage.en[key]) || '',
        },
        {
          controlId: 'ja',
          value: escapeSymbol(langPackage.ja[key]) || '',
        },
      ];
    })
    .filter(item => !!item.filter(o => !o.value).length);

  print.info(`新增key ${rows.length} 个`);

  for (const items of _.chunk(rows, 1000)) {
    await new Promise(resolve => setTimeout(resolve, 1000));
    await fetch('https://api2.mingdao.com/v2/open/worksheet/addRows', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        appKey: process.env.LANG_APP_KEY,
        sign: process.env.LANG_APP_SING,
        worksheetId: process.env.LANG_WORKSHEET_ID,
        triggerWorkflow: true,
        rows: items,
        allowPartialSuccess: true,
      }),
    });
  }
}

const commandMap = {
  pull: pullLanguages,
  'sync-po': buildNewPo,
  'build-js': buildPoToJs,
  'rebuild-po': clearPoLangKey,
  'push-key': pushLangKey,
};

async function main() {
  const command = process.argv[2];
  const run = commandMap[command];

  if (!run) {
    throw new Error(`未知语言命令: ${command || ''}, 可用命令: ${Object.keys(commandMap).join(', ')}`);
  }

  await run();
}

if (require.main === module) {
  main().catch(err => {
    print.danger(err.stack || err.message);
    process.exit(1);
  });
}

module.exports = {
  buildNewPo,
  buildPoToJs,
  clearPoLangKey,
  extractLangKeysFromContent,
  getLangConfig,
  getLangKeys,
  pushLangKey,
};
