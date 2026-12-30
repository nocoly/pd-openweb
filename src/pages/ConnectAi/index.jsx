import React, { lazy, Suspense, useEffect, useState } from 'react';
import cx from 'classnames';
import { Icon } from 'ming-ui';
import { Button, Checkbox, Drawer, Flex, Segmented, Select, Spin, Tabs, Tooltip } from 'ming-ui/antd-components';
import openAuthorAjax from 'src/api/openAuthor';
import { copyTextToClipboard } from 'src/utils/platform/browser/clipboard';
import { isComputeEnabled } from 'src/utils/platform/runtime/config';
import { getCurrentProject } from 'src/utils/services/project';
import {
  CLI_COMMAND,
  CLI_SKILLS_COMMAND,
  getCliSkillDescriptions,
  getInstallPrompt,
  getMcpConfig,
  MCP_SKILLS_COMMAND,
  VIEW_PLUGIN_COMMAND,
} from './installation';
import './index.less';

const PersonalAccessToken = lazy(() => import('src/pages/chat/containers/SettingDrawer/personalAccessToken'));

const COPY_TOOLTIP_STYLES = {
  container: {
    minHeight: 0,
    padding: '5px 8px',
    color: 'var(--color-text-primary)',
    fontSize: 12,
  },
};

function Capability({ checked, onChange, title, badge, description, includes, isNew }) {
  const content = (
    <Flex vertical gap={8} className="minWidth0">
      <Flex align="center" justify="space-between" gap={8}>
        <strong>{title}</strong>
        {badge && <span className={cx('connectAiBadge', { new: isNew })}>{badge}</span>}
      </Flex>
      <span className="textSecondary">{description}</span>
      <span className="textTertiary">{includes}</span>
    </Flex>
  );
  const className = cx('connectAiCapability', { selected: checked });

  return onChange ? (
    <Checkbox className={className} checked={checked} onChange={event => onChange(event.target.checked)}>
      {content}
    </Checkbox>
  ) : (
    <div className={className}>{content}</div>
  );
}

function CopyButton({ onCopy, successText, children, ...buttonProps }) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), 2600);
    return () => clearTimeout(timer);
  }, [result]);

  const handleCopy = async () => {
    const success = await onCopy();
    if (typeof success === 'boolean') setResult({ success });
  };

  return (
    <Tooltip
      open={!!result}
      trigger={[]}
      placement="top"
      arrow
      color="var(--color-background-card)"
      styles={COPY_TOOLTIP_STYLES}
      title={
        <Flex align="center" gap={4} role="status">
          {result?.success && (
            <Icon icon="check_circle" className="Font14" style={{ color: 'var(--color-success)' }} aria-hidden="true" />
          )}
          {result?.success ? successText : _l('复制失败，请重试')}
        </Flex>
      }
    >
      <Button {...buttonProps} onClick={handleCopy}>
        {children}
      </Button>
    </Tooltip>
  );
}

function CommandBlock({ command, onCopy, disabled }) {
  return (
    <Flex className="connectAiCommand" align="flex-start" gap={12}>
      <pre>{command}</pre>
      <CopyButton
        size="small"
        icon={<Icon icon="content-copy" className="Font13" aria-hidden="true" />}
        onCopy={onCopy || (() => copyTextToClipboard(command))}
        disabled={disabled}
        successText={_l('已复制')}
      >
        {_l('复制')}
      </CopyButton>
    </Flex>
  );
}

function SkillList({ skills }) {
  return (
    <ul className="connectAiSkillList">
      {skills.map(({ name, description }) => (
        <li key={name}>
          <Icon icon="menu_book" className="textSecondary Font16" aria-hidden="true" />
          <strong>{name}</strong>
          <span className="textSecondary">{description}</span>
        </li>
      ))}
    </ul>
  );
}

function MoreInstall({ projectId, hasProject, onCopy, tokenField, mcpUrl, canCopyMcp, onCopyMcpConfig }) {
  const [tab, setTab] = useState('mcp');
  const [cliPolicy, setCliPolicy] = useState(hasProject ? 'loading' : 'enabled');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!hasProject || tab !== 'cli') return;

    let active = true;
    const request = openAuthorAjax.getCliAccessPolicySetting({ projectId }, { silent: true });
    request
      .then(enabled => {
        if (active) setCliPolicy(enabled ? 'enabled' : 'disabled');
      })
      .catch(() => {
        if (active) setCliPolicy('error');
      });

    return () => {
      active = false;
      request.abort?.();
    };
  }, [hasProject, projectId, retry, tab]);

  const renderCopy = (promptKey, disabled) => (
    <CopyButton
      className="connectAiPromptCopy"
      onCopy={() => onCopy(promptKey)}
      disabled={disabled}
      successText={_l('已复制，粘贴到 Agent')}
    >
      {_l('复制提示词')}
    </CopyButton>
  );

  const mcpContent = (
    <Flex vertical gap={16}>
      <div className="textSecondary">
        {_l('通过 MCP 协议直连 HAP，无需安装本地命令行，即可让 AI 搭建、修改应用和读写工作表数据。')}
      </div>
      <section className="connectAiStep">
        <Flex align="center" justify="space-between" gap={8}>
          <strong>
            <span className="connectAiStepNumber">1</span>
            {_l('配置 MCP 服务')}
          </strong>
          {renderCopy('mcp', !canCopyMcp)}
        </Flex>
        {tokenField}
        <CommandBlock
          command={getMcpConfig(mcpUrl || '', `{{${_l('个人访问令牌')}}}`)}
          onCopy={onCopyMcpConfig}
          disabled={!canCopyMcp}
        />
      </section>
      <section className="connectAiStep">
        <Flex align="center" justify="space-between" gap={8}>
          <strong>
            <span className="connectAiStepNumber">2</span>
            {_l('安装 MCP Skills')}
          </strong>
          {renderCopy('mcpSkills')}
        </Flex>
        <SkillList
          skills={[
            { name: 'hap-mcp-app-builder', description: _l('使用 MCP 服务搭建、修改 HAP 应用，读写工作表数据') },
          ]}
        />
        <div>{_l('手动安装')}</div>
        <CommandBlock command={MCP_SKILLS_COMMAND} />
      </section>
    </Flex>
  );

  const cliContent = (
    <Flex vertical gap={16}>
      <div className="textSecondary">
        {_l(
          '通过终端命令调用 HAP 能力，覆盖应用、工作表、工作流、审批、通讯录、日程、群聊等更多场景，适用于在本地终端、服务器脚本或自动化脚本中使用。必须安装 Python 环境（版本号 >= 3.10）',
        )}
      </div>
      {cliPolicy === 'disabled' ? (
        <div className="connectAiStep">
          <strong>{_l('CLI 访问策略未开启')}</strong>
          <div className="textSecondary">{_l('需组织管理员在「组织后台 - 数据与访问」中开启后才能使用')}</div>
        </div>
      ) : cliPolicy === 'loading' ? (
        <div className="textSecondary" role="status">
          {_l('加载中...')}
        </div>
      ) : cliPolicy === 'error' ? (
        <Flex align="center" gap={8}>
          <span role="status">{_l('获取 CLI 访问策略失败')}</span>
          <Button
            type="link"
            className="connectAiLink"
            onClick={() => {
              setCliPolicy('loading');
              setRetry(value => value + 1);
            }}
          >
            {_l('重试')}
          </Button>
        </Flex>
      ) : (
        <>
          <section className="connectAiStep">
            <Flex align="center" justify="space-between" gap={8}>
              <strong>
                <span className="connectAiStepNumber">1</span>
                {_l('安装 HAP CLI')}
              </strong>
              {renderCopy('cli')}
            </Flex>
            <div>{_l('在终端安装 hap-cli 并执行登录授权：')}</div>
            <CommandBlock command={CLI_COMMAND} />
          </section>
          <section className="connectAiStep">
            <Flex align="center" justify="space-between" gap={8}>
              <strong>
                <span className="connectAiStepNumber">2</span>
                {_l('安装 CLI 配套 Skills（必装）')}
              </strong>
              {renderCopy('cliSkills')}
            </Flex>
            <SkillList skills={getCliSkillDescriptions()} />
            <div>{_l('手动安装')}</div>
            <CommandBlock command={CLI_SKILLS_COMMAND} />
          </section>
        </>
      )}
    </Flex>
  );
  const viewPluginContent = (
    <Flex vertical gap={16}>
      <Flex align="center" justify="space-between" gap={8}>
        <strong>{_l('视图插件开发 Skills')}</strong>
        {renderCopy('viewPlugin')}
      </Flex>
      <SkillList
        skills={[
          { name: _l('V3 接口对接'), description: _l('在外部代码或视图插件中调用 HAP V3 HTTP 接口读写数据') },
          { name: _l('视图插件开发'), description: _l('看板、甘特图、地图等自定义视图') },
        ]}
      />
      <div className="connectAiManual">
        <div>{_l('手动安装')}</div>
        <CommandBlock command={VIEW_PLUGIN_COMMAND} />
      </div>
    </Flex>
  );

  return (
    <div className="connectAiMore">
      <Tabs
        className="connectAiMoreTabs"
        activeKey={tab}
        onChange={value => {
          if (value === 'cli' && hasProject) setCliPolicy('loading');
          setTab(value);
        }}
        items={[
          { key: 'mcp', label: _l('HAP MCP'), children: mcpContent },
          { key: 'cli', label: _l('HAP CLI'), children: cliContent },
          { key: 'viewPlugin', label: _l('视图插件开发'), children: viewPluginContent },
        ]}
      />
    </div>
  );
}

export default function ConnectAi({ projectId, onOpenPersonalAccessTokens }) {
  const [mode, setMode] = useState('recommended');
  const [hapSelected, setWithHap] = useState(true);
  const [computeSelected, setWithCompute] = useState(true);
  const [tokens, setTokens] = useState(null);
  const [tokensError, setTokensError] = useState(false);
  const [selectedTokenId, setSelectedTokenId] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [tokenDrawerOpen, setTokenDrawerOpen] = useState(false);
  const computeEnabled = isComputeEnabled();
  const withHap = !computeEnabled || hapSelected;
  const withCompute = computeEnabled && computeSelected;
  const hasProject = !!projectId && projectId !== 'external';
  const loadingTokens = hasProject && !tokens && !tokensError;
  const { MCPUrl, ComputeWebUrl } = md.global.Config;
  const selectedToken = tokens?.find(token => token.id === selectedTokenId) || tokens?.[0];
  const canCopyMcp = !!(selectedToken?.rawToken && MCPUrl);
  const promptKey = withHap && withCompute ? 'all' : withHap ? 'hap' : withCompute ? 'compute' : '';

  useEffect(() => {
    if (!hasProject) return;

    let active = true;
    const request = openAuthorAjax.getPATsByProject({ status: 1, projectId }, { silent: true });
    request
      .then(list => {
        if (active) setTokens(list || []);
      })
      .catch(() => {
        if (active) setTokensError(true);
      });

    return () => {
      active = false;
      request.abort?.();
    };
  }, [hasProject, projectId, refresh]);

  const refreshTokens = () => {
    setTokens(null);
    setTokensError(false);
    setRefresh(value => value + 1);
  };

  const handleCopy = key => {
    const prompt = getInstallPrompt(key, {
      mcpUrl: MCPUrl,
      token: selectedToken?.rawToken,
      projectId: hasProject ? projectId : undefined,
      projectName: getCurrentProject(projectId).companyName,
      computeWebUrl: ComputeWebUrl,
    });
    if (prompt) return copyTextToClipboard(prompt);
  };

  const tokenField = (
    <Flex vertical gap={8} className="connectAiPat">
      <Flex align="center" gap={8}>
        <strong>{_l('个人访问令牌')}</strong>
        <Tooltip title={_l('刷新')} trigger={['hover', 'focus']}>
          <Button
            type="text"
            size="small"
            icon={<Icon icon="refresh1" className="Font16" aria-hidden="true" />}
            aria-label={_l('刷新令牌')}
            disabled={!hasProject || loadingTokens}
            onClick={refreshTokens}
          />
        </Tooltip>
      </Flex>
      <Flex align="center" justify="space-between" gap={8} wrap>
        <span className="textTertiary">{_l('用于调用 MCP 服务，按个人权限访问 HAP 应用与数据')}</span>
        <Button
          type="link"
          className="connectAiLink"
          disabled={!hasProject}
          onClick={onOpenPersonalAccessTokens || (() => setTokenDrawerOpen(true))}
        >
          {_l('创建个人访问令牌')}
        </Button>
      </Flex>
      <Select
        aria-label={_l('个人访问令牌')}
        aria-busy={loadingTokens}
        className="w100"
        size="large"
        style={{ height: 38 }}
        loading={loadingTokens}
        suffixIcon={loadingTokens ? <Spin size="small" /> : undefined}
        disabled={!hasProject || tokensError || !tokens}
        value={selectedToken?.id}
        placeholder={
          loadingTokens ? _l('加载中...') : tokensError ? _l('获取个人访问令牌失败') : _l('当前组织暂无可用令牌')
        }
        notFoundContent={_l('当前组织暂无可用令牌')}
        options={tokens?.map(({ id, name }) => ({ value: id, label: name })) ?? []}
        onChange={setSelectedTokenId}
      />
      {tokensError && (
        <Button type="link" className="connectAiLink" onClick={refreshTokens}>
          {_l('重试')}
        </Button>
      )}
    </Flex>
  );

  return (
    <div className="connectAiContent">
      <div className="connectAiModes">
        <Segmented
          block
          value={mode}
          onChange={setMode}
          options={[
            { label: _l('推荐安装'), value: 'recommended' },
            { label: _l('更多'), value: 'more' },
          ]}
        />
      </div>
      {mode === 'recommended' ? (
        <Flex className="connectAiRecommended" vertical gap={20}>
          <div className="textSecondary">
            {computeEnabled
              ? _l('选择安装能力，将提示词复制到 AI 助手的对话中发送，即可开始安装')
              : _l('将提示词复制到 AI 助手的对话中发送，即可开始安装')}
          </div>
          <Flex vertical gap={8}>
            <strong>{_l('安装能力')}</strong>
            <Flex gap={14} wrap>
              <Capability
                checked={withHap}
                onChange={computeEnabled ? setWithHap : undefined}
                title={_l('HAP 应用助手')}
                badge={computeEnabled ? _l('基础') : undefined}
                description={_l('搭建、修改HAP应用，读写工作表数据')}
                includes={_l('包含：MCP · Skills')}
              />
              {computeEnabled && (
                <Capability
                  checked={withCompute}
                  onChange={setWithCompute}
                  title="HAP Compute"
                  badge="NEW"
                  description={_l('编写前端网页与后端接口，一键打包部署上线')}
                  includes={_l('包含：CLI · Skills')}
                  isNew
                />
              )}
            </Flex>
          </Flex>
          {withHap && tokenField}
          <div className="connectAiPrimaryAction">
            <CopyButton
              className="connectAiPromptCopy"
              type="primary"
              block
              onCopy={() => handleCopy(promptKey)}
              successText={_l('已复制，粘贴到 Agent')}
              disabled={!promptKey || (withHap && !canCopyMcp) || (withCompute && !hasProject)}
            >
              {_l('复制提示词（发送给 Agent 安装）')}
            </CopyButton>
          </div>
        </Flex>
      ) : (
        <MoreInstall
          projectId={projectId}
          hasProject={hasProject}
          onCopy={handleCopy}
          tokenField={tokenField}
          mcpUrl={MCPUrl}
          canCopyMcp={canCopyMcp}
          onCopyMcpConfig={() => {
            if (canCopyMcp) return copyTextToClipboard(getMcpConfig(MCPUrl, selectedToken.rawToken));
          }}
        />
      )}
      {tokenDrawerOpen && (
        <Drawer
          open
          size={680}
          title={_l('个人访问令牌')}
          onClose={() => {
            setTokenDrawerOpen(false);
            refreshTokens();
          }}
        >
          <Suspense fallback={null}>
            <PersonalAccessToken />
          </Suspense>
        </Drawer>
      )}
    </div>
  );
}
