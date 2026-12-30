import React from 'react';
import styled from 'styled-components';
import { Button, Flex } from 'ming-ui/antd-components';
import CopyButton from '../../../../components/CopyButton';
import ListTable from '../../../../components/ListTable';

const Content = styled(Flex)`
  ol {
    margin: 0;
    padding-inline-start: 22px;
    line-height: 1.75;
  }
  ol > li {
    list-style: decimal outside;
  }
  li + li {
    margin-block-start: 10px;
  }
  .guideValue {
    padding: 8px 12px;
    border-radius: 4px;
    background: var(--color-background-tertiary);
    overflow-wrap: anywhere;
  }
`;

const Value = ({ label, value, children }) => (
  <Flex vertical gap={4} style={{ paddingBlockStart: 8 }}>
    <span className="Font12 textSecondary">{label}</span>
    <Flex className="guideValue" align="center" justify="space-between" gap={8}>
      <span>{value}</span>
      {children}
    </Flex>
  </Flex>
);

const getGuide = provider => {
  switch (provider) {
    case 'feishu':
      return {
        platform: _l('飞书开放平台'),
        href: 'https://open.feishu.cn/app',
        intro: _l('，创建或打开企业自建应用。'),
        callbackHelp: _l(
          '在「安全设置 → 重定向 URL」添加接入系统提供的完整回调 URL 并保存。飞书授权后会按此地址跳转。',
        ),
        egressHelp: _l(
          '如果应用启用了 IP 白名单，在「安全设置 → IP 白名单」添加接入系统调用飞书 OpenAPI 时使用的固定出口 IPv4 地址。',
        ),
        steps: [
          _l('在「凭证与基础信息」取得 App ID 和 App Secret。仅获取登录用户的 Open ID 和姓名时，可按基础登录配置。'),
          _l('在「版本管理与发布」创建版本，设置应用可用范围，提交发布并完成所需审批。'),
        ],
        parameters: [
          ['App ID', _l('凭证与基础信息 → App ID')],
          ['App Secret', _l('同一应用的 App Secret')],
        ],
      };
    case 'dingtalk':
      return {
        platform: _l('钉钉开放平台'),
        href: 'https://open-dev.dingtalk.com/',
        intro: _l('，在「应用开发 → 企业内部开发」创建或打开企业内部应用。'),
        callbackHelp: _l(
          '进入「开发配置 → 分享设置」，在「接入登录」的「回调域名」中填写接入系统提供的完整回调 URL，包含协议、域名和路径。',
        ),
        steps: [
          _l('如果需要读取登录用户的通讯录个人信息，在「权限管理 → 个人权限」开通通讯录个人信息读权限。'),
          _l('在「凭证与基础信息」取得 Client ID 和 Client Secret。发布应用并设置可用范围。'),
        ],
        parameters: [
          ['Client ID', _l('凭证与基础信息 → Client ID（原 AppKey）')],
          ['Client Secret', _l('同一应用的 Client Secret（原 AppSecret）')],
        ],
      };
    case 'wecom':
      return {
        platform: _l('企业微信管理后台'),
        href: 'https://work.weixin.qq.com/wework_admin/frame',
        intro: _l('，打开自建应用并设置应用可见范围。'),
        callbackHelp: _l('在「开发者接口 → 企业微信授权登录」配置网页授权回调域，并按提示验证域名归属。'),
        egressHelp: _l('如果后台要求配置「企业可信 IP」，添加认证服务的固定出口 IP。'),
        parameters: [
          [_l('企业 ID'), _l('我的企业 → 企业信息')],
          ['AgentId', _l('自建应用详情')],
          ['Secret', _l('同一自建应用的密钥')],
        ],
      };
    default:
      return null;
  }
};

const SetupGuide = ({ provider, auth, onOpenNetwork }) => {
  const guide = getGuide(provider);
  if (!guide) return null;
  const callbackLabel = provider === 'wecom' ? _l('回调域名') : _l('回调地址');

  return (
    <Content vertical gap={24}>
      <Flex vertical gap={12}>
        <strong className="Font16">{_l('应用配置')}</strong>
        <ol>
          <li>
            {_l('登录')}
            <a href={guide.href} target="_blank" rel="noopener noreferrer">
              {guide.platform}
            </a>
            {guide.intro}
          </li>
          <li>
            {guide.callbackHelp}
            {auth.callbacks.length ? (
              auth.callbacks.map(({ stage, url }) => {
                const label =
                  stage === 'production'
                    ? _l('正式%0', callbackLabel)
                    : stage === 'preview'
                      ? _l('预览%0', callbackLabel)
                      : callbackLabel;
                const value = provider === 'wecom' ? new URL(url).hostname : url;
                return (
                  <Value key={stage} label={label} value={value}>
                    <CopyButton text={value} label={_l('复制%0', label)} />
                  </Value>
                );
              })
            ) : (
              <Value label={callbackLabel} value={_l('暂无可用的%0', callbackLabel)} />
            )}
          </li>
          {guide.egressHelp && !auth.hideFixedEgress && (
            <li>
              {guide.egressHelp}
              <Value
                label={_l('固定出口 IP')}
                value={
                  auth.fixedEgress == null
                    ? _l('暂无出口 IP 信息')
                    : auth.fixedEgress
                      ? auth.egressIp || _l('已开启，暂无可用的出口 IP')
                      : _l('未开启固定出口 IP')
                }
              >
                {auth.fixedEgress ? (
                  auth.egressIp && <CopyButton text={auth.egressIp} label={_l('复制固定出口 IP')} />
                ) : (
                  <Button type="link" size="small" disabled={!onOpenNetwork} onClick={onOpenNetwork}>
                    {_l('开启')}
                  </Button>
                )}
              </Value>
            </li>
          )}
          {guide.steps?.map(step => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </Flex>
      <Flex vertical gap={12}>
        <strong className="Font16">{_l('填写接入参数')}</strong>
        <ListTable
          size="small"
          pagination={false}
          rowKey={([name]) => name}
          dataSource={guide.parameters}
          columns={[
            { title: _l('参数'), dataIndex: 0 },
            { title: _l('取值'), dataIndex: 1 },
          ]}
        />
      </Flex>
    </Content>
  );
};

export default SetupGuide;
