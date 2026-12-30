const SKILLS_REPOSITORY = 'https://github.com/mingdaocom/hap-skills';
const COMPUTE_INSTALL_URL = 'https://compute.mingdao.com/api/skills/install.txt';

export const CLI_COMMAND = 'pip install hap-cli';
export const CLI_SKILLS_COMMAND = `npx skills add ${SKILLS_REPOSITORY}/tree/main/skills/cli`;
export const VIEW_PLUGIN_COMMAND =
  'npx skills add mingdaocom/hap-skills --skill hap-apiv3-data --skill hap-view-plugin --skill hap-api-website';
export const MCP_SKILLS_COMMAND = 'npx skills add mingdaocom/hap-skills --skill hap-mcp-app-builder';

export const getCliSkillDescriptions = () => [
  { name: 'hap-cli-app-editor', description: _l('修改已有应用的字段、视图、权限和工作流') },
  { name: 'hap-cli-data-query', description: _l('按条件筛选记录，进行分组和透视统计') },
  { name: 'hap-cli-environments', description: _l('选择执行命令时使用的环境和账号') },
];

// 预览和复制使用同一配置结构，预览由调用方传入占位符。
export function getMcpConfig(mcpUrl, token) {
  return JSON.stringify(
    {
      mcpServers: {
        hap_personal_mcp: {
          url: mcpUrl,
          headers: { Authorization: `Bearer ${token}` },
        },
      },
    },
    null,
    2,
  );
}

// 两份 MCP 模板共用客户端配置指引，Windows 路径按各自模板填写。
function getMcpClientPaths(windowsPath) {
  return [
    _l('常用客户端用户级 MCP 路径与格式参考：'),
    '- Cursor：~/.cursor/mcp.json',
    _l(
      '- Claude Code：使用上方 URL 与令牌执行 %0（或加 %1 写入 ~/.claude.json）',
      '`claude mcp add --transport http hap_personal_mcp <URL> --header "Authorization: Bearer <令牌>" -s user`',
      '`"type": "http"`',
    ),
    _l(
      '- Trae / Trae CN：macOS 为 ~/Library/Application Support/Trae CN/User/mcp.json（国际版 Trae/User/mcp.json）；Windows 为 %0',
      windowsPath,
    ),
    _l('- WorkBuddy：~/.workbuddy/mcp.json（装完提醒用户在右上角“自定义连接器”启用并信任）'),
    _l('- Windsurf：~/.codeium/windsurf/mcp_config.json（URL 字段名用 %0）', '`serverUrl`'),
    _l('- Antigravity：~/.gemini/antigravity/mcp_config.json（URL 字段名用 %0）', '`serverUrl`'),
    _l(
      '- Codex：~/.codex/config.toml（TOML 格式：%0 + %1 + %2）',
      '`[mcp_servers.hap_personal_mcp]`',
      '`url`',
      '`[mcp_servers.hap_personal_mcp.http_headers]`',
    ),
  ].join('\n');
}

// 仅安装 HAP 应用助手对应的技能目录，合并到客户端的全局技能。
function getMcpSkillsPrompt() {
  return [
    _l(
      '请帮我安装 HAP 应用助手技能（hap-mcp-app-builder）。在系统临时目录浅克隆 %0 ，将其中 skills/mcp/hap-mcp-app-builder 直接覆盖复制到当前客户端的全局 skills 目录，禁止全盘搜索或检索 App 程序包，勿先对目标目录执行 rm -rf，装完清理临时目录并告知安装路径及是否需要重启/新开会话生效。',
      SKILLS_REPOSITORY,
    ),
    _l('常用客户端全局 skills 目录参考：'),
    '- Claude Code：~/.claude/skills/',
    '- Cursor：~/.cursor/skills/',
    _l('- Trae / Trae CN：~/.trae-cn/skills/（国际版 ~/.trae/skills/）'),
    '- WorkBuddy：~/.workbuddy/skills/',
    '- Codex：~/.codex/skills/',
    '- Antigravity：~/.gemini/config/skills/',
  ].join('\n');
}

// 单选和双选使用同一份 HAP 应用助手安装提示词。
function getHapPrompt(mcpUrl, token) {
  return [
    _l(
      '请帮我安装 HAP 应用助手（含 MCP + Skills）。直接按当前客户端路径写入，禁止全盘搜索或检索 App 程序包；完成后告知安装结果及需手动刷新/启用的步骤。',
    ),
    _l('— MCP：按当前客户端的配置格式，将以下服务合并写入用户级 MCP 配置（保留已有其他服务，同名则更新）：'),
    getMcpConfig(mcpUrl, token),
    getMcpClientPaths('%APPDATA%\\Trae CN\\User/mcp.json'),
    _l(
      '— Skills：在系统临时目录浅克隆 %0 ，将其中 skills/mcp/hap-mcp-app-builder 直接覆盖复制到当前客户端的全局 skills 目录（常见路径：Claude ~/.claude/skills、Cursor ~/.cursor/skills、Trae CN ~/.trae-cn/skills、WorkBuddy ~/.workbuddy/skills、Codex ~/.codex/skills、Antigravity ~/.gemini/config/skills；勿先对目标目录执行 rm -rf，装完清理临时目录）。',
      SKILLS_REPOSITORY,
    ),
  ].join('\n');
}

function getComputePrompt(projectId, projectName, computeWebUrl) {
  const installUrl = computeWebUrl
    ? `${computeWebUrl.replace(/\/+$/, '')}/api/skills/install.txt`
    : COMPUTE_INSTALL_URL;

  return [
    _l('安装 HAP Compute，完成后结束。'),
    _l('组织：%0（%1）', projectName || projectId, projectId),
    _l('打开并执行：%0', installUrl),
  ].join('\n');
}

// 按本次复制场景组装提示词，令牌只写入用户主动复制的 MCP 配置。
export function getInstallPrompt(key, { mcpUrl, token, projectId, projectName, computeWebUrl }) {
  switch (key) {
    case 'hap':
      return mcpUrl && token ? getHapPrompt(mcpUrl, token) : '';
    case 'mcp':
      if (!mcpUrl || !token) return '';
      return [
        _l(
          '请帮我配置 HAP MCP 服务。直接按当前客户端的配置格式，将以下服务合并写入用户级 MCP 配置（保留已有其他服务，同名则更新；禁止全盘搜索或检索 App 程序包），完成后告知配置路径及需手动刷新/启用的步骤：',
        ),
        getMcpConfig(mcpUrl, `{{${_l('个人访问令牌')}}}`),
        getMcpClientPaths('%APPDATA%\\Trae CN\\User\\mcp.json'),
      ].join('\n');
    case 'mcpSkills':
      return getMcpSkillsPrompt();
    case 'compute':
      return projectId ? getComputePrompt(projectId, projectName, computeWebUrl) : '';
    case 'all':
      if (!mcpUrl || !token || !projectId) return '';
      return [
        _l('请依次完成下面两项安装（全部完成后统一汇报安装结果及需手动刷新/启用的步骤并结束）：'),
        `1. ${_l('HAP 应用助手')}`,
        getHapPrompt(mcpUrl, token),
        '2. HAP Compute',
        getComputePrompt(projectId, projectName, computeWebUrl),
      ].join('\n\n');
    case 'cli':
      return _l('帮我安装 HAP CLI: %0', CLI_COMMAND);
    case 'cliSkills':
      return _l('帮我安装这个 skill 里 skills/cli 目录下的技能: %0', SKILLS_REPOSITORY);
    case 'viewPlugin':
      return _l('帮我安装这个 skill 里 skills/api 目录下的技能：%0', SKILLS_REPOSITORY);
    default:
      return '';
  }
}
