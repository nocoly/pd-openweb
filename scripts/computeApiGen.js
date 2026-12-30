const fs = require('fs/promises');
const path = require('path');
const axios = require('axios');
const prettier = require('prettier');
const { computeApiServer } = require('../CI/publishConfig');
const { ROOT_PATH, collectPathParams, collectQueryParams, normalizeDescription, print } = require('./utils');

const swaggerUrl = process.env.COMPUTE_SWAGGER_URL || computeApiServer.replace(/\/$/, '') + '/api/swagger/swagger.json';
const outputDir = path.join(ROOT_PATH, 'src/pages/compute/api');
const banner = '// 由 npm run api:compute 自动生成，请勿手动修改。';

const renderMethod = (swagger, route, method, op) => {
  const fields = [];
  const parts = [];
  const pathParams = collectPathParams(op, route);
  let url = route.slice('/api'.length);

  for (const param of pathParams) {
    const field = param.name;
    fields.push(field);
    url = url.replace('{' + param.name + '}', '${encodeURIComponent(' + field + ')}');
  }

  parts.push('path: ' + (pathParams.length ? '`' + url + '`' : JSON.stringify(url)));
  if (method !== 'get') parts.push(`method: '${method.toUpperCase()}'`);
  const query = collectQueryParams(op).map(p => p.name);

  if (query.length) {
    fields.push(...query);
    parts.push(`query: { ${query.join(', ')} }`);
  }

  if (op.requestBody) {
    if (!op.requestBody.content?.['application/json']) throw new Error(`不支持的请求体格式：${method} ${route}`);
    fields.push('body');
    parts.push('body');
  }

  const successContent = Object.entries(op.responses)
    .filter(([status]) => status.startsWith('2'))
    .map(([, response]) => response.content);
  if (successContent.some(content => content?.['application/octet-stream'])) parts.push('acceptsFile: true');
  if (
    successContent.some(content => {
      const properties = content?.['application/json']?.schema?.properties;
      return properties && !('success' in properties);
    })
  )
    parts.push('rawJson: true');
  if (fields.some(field => !/^[A-Za-z_$][\w$]*$/.test(field))) throw new Error(`参数名无效：${route}`);
  const args = fields.length ? '{ ' + fields.join(', ') + ' } = {}' : 'args';
  const docs = [op.summary || op.operationId, '@param {Object} args 请求参数'];

  const addParam = (name, schema, required, description = '') => {
    const type = schema.type === 'integer' ? 'number' : [schema.type || 'any'].flat().join('|');
    docs.push(`@param {${type}} ${required ? name : '[' + name + ']'} ${description}`.trim());
  };

  const parameters = op.parameters || [];

  for (const param of parameters.filter(p => p.in !== 'header')) {
    addParam('args.' + param.name, param.schema, param.required, param.description);
  }

  if (op.requestBody) {
    const schema = op.requestBody.content['application/json'].schema;
    const body = schema.$ref ? swagger.components.schemas[schema.$ref.split('/').pop()] : schema;
    addParam('args.body', body, op.requestBody.required, 'JSON 请求体');
    for (const [key, prop] of Object.entries(body.properties || {})) {
      addParam('args.body.' + key, prop, body.required?.includes(key), prop.description);
    }
  }

  docs.push('@param {Object} [options] 请求配置', '@param {boolean} [options.silent] 是否禁止错误提示');
  const headers = parameters.filter(p => p.in === 'header');

  if (headers.length) {
    docs.push(
      '@param {Object} [options.headers] ' + headers.map(p => p.name + (p.required ? '（请求必需）' : '')).join('、'),
    );
  }

  const comment = docs.map(line => ' * ' + normalizeDescription(line).replace(/\*\//g, '* /')).join('\n');
  return `/**\n${comment}\n */\n${op.operationId}: (${args}, options) => request({ ${parts.join(', ')} }, options),`;
};

const main = async () => {
  print.info(`拉取 ${swaggerUrl}`);
  const { data } = await axios.get(swaggerUrl, { timeout: 30000 });
  const groups = new Map();

  for (const route of Object.keys(data.paths || {}).sort()) {
    const item = data.paths[route];
    const group = /^\/api\/([a-zA-Z][\w-]*)(?:\/[\w{}\/-]+)?$/.exec(route)?.[1];
    if (!group || group === 'base') throw new Error(`无法生成接口路径：${route}`);
    for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
      const op = item[method];
      if (!op) continue;
      if (!/^[a-zA-Z]\w*$/.test(op.operationId || '')) throw new Error(`无效的 operationId：${method} ${route}`);
      const name = op.operationId;
      if (!groups.has(group)) groups.set(group, new Map());
      const methods = groups.get(group);
      if (methods.has(name)) throw new Error(`方法名重复：${group}.${name}`);
      methods.set(name, renderMethod(data, route, method, op));
    }
  }

  if (!groups.size) throw new Error('Swagger 中没有可生成的 Compute 接口');

  const config = await prettier.resolveConfig(outputDir);
  const files = new Map();

  for (const [group, methods] of groups) {
    const body = Array.from(methods.values()).join('\n\n');
    const source = `${banner}\nimport request from './base';\n\nexport default {\n${body}\n};\n`;
    files.set(group + '.js', await prettier.format(source, { ...config, parser: 'babel' }));
  }

  await fs.mkdir(outputDir, { recursive: true });
  for (const [file, source] of files) await fs.writeFile(path.join(outputDir, file), source);
  for (const entry of await fs.readdir(outputDir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.js') || files.has(entry.name) || entry.name === 'base.js') continue;
    const file = path.join(outputDir, entry.name);
    if ((await fs.readFile(file, 'utf8')).startsWith(banner)) await fs.unlink(file);
  }

  const count = Array.from(groups.values()).reduce((total, methods) => total + methods.size, 0);
  print.success(`已生成 ${count} 个 Compute 接口，分布在 ${files.size} 个文件`);
};

main().catch(error => {
  print.danger(error.message);
  process.exitCode = 1;
});
