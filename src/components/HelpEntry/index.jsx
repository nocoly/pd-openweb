import React from 'react';
import cx from 'classnames';
import { Icon } from 'ming-ui';
import { Dropdown, Tooltip } from 'ming-ui/antd-components';
import { MINGO_TASK_TYPE } from 'src/components/Mingo/ChatBot/enum';
import { canShowMingoPanel } from 'src/components/Mingo/permission';
import { emitter } from 'src/utils/platform/browser/dom';
import { useWorkspaceEnv } from 'src/utils/platform/runtime/useWorkspaceEnv';

const DOMESTIC_HELP_URL = 'https://help.mingdao.com';
const OVERSEAS_HELP_URL = 'https://help.nocoly.com';

// 校验协议后沿用配置值，让浏览器按原地址处理路径、查询参数和锚点。
function getHttpHelpUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return;

  try {
    const { protocol } = new URL(url, window.location.href);
    return protocol === 'http:' || protocol === 'https:' ? url : undefined;
  } catch {
    return undefined;
  }
}

function getDirectHelpUrl() {
  const defaultUrl = window.platformENV.isOverseas ? OVERSEAS_HELP_URL : DOMESTIC_HELP_URL;
  return getHttpHelpUrl(md.global.Config.HelpUrl) || defaultUrl;
}

function getHelpMenuItems(showSupportChat, onBeforeSupportChat) {
  const { isOverseas } = window.platformENV;
  const apiDocUrl = getHttpHelpUrl(md.global.Config.OpenApiDocUrl);
  const groups = [
    {
      key: 'support',
      label: _l('支持'),
      items: [
        {
          key: 'helpDoc',
          label: _l('帮助文档'),
          icon: 'class',
          href: isOverseas ? OVERSEAS_HELP_URL : `${DOMESTIC_HELP_URL}/`,
        },
        {
          key: 'video',
          label: _l('学习视频'),
          icon: 'play_circle_outline',
          href: isOverseas ? 'https://learn.nocoly.com' : 'https://learn.mingdao.com/',
        },
        !isOverseas && {
          key: 'community',
          label: _l('社区提问'),
          icon: 'forum',
          href: 'https://bbs.mingdao.net/',
        },
        {
          key: 'partner',
          label: _l('寻找伙伴支持'),
          icon: 'partner',
          href: isOverseas ? 'https://www.nocoly.com/partner' : 'https://www.mingdao.com/partnerlist',
        },
        showSupportChat && {
          key: 'partnerSupport',
          label: _l('智能客服'),
          icon: 'support_agent',
          onClick: () => {
            onBeforeSupportChat?.();
            window.mingoPendingStartTask = { type: MINGO_TASK_TYPE.MINGDAO_HELP_CHAT };
            emitter.emit('SET_MINGO_VISIBLE');
          },
        },
      ].filter(Boolean),
    },
    {
      key: 'resource',
      label: _l('资源'),
      items: [
        {
          key: 'blog',
          label: _l('博客'),
          icon: 'rss_feed',
          href: isOverseas ? 'https://blog.nocoly.com' : 'https://blog.mingdao.com',
        },
        !isOverseas && {
          key: 'activity',
          label: _l('活动'),
          icon: 'school',
          href: 'https://www.mingdao.com/activitycenter',
        },
        {
          key: 'lastUpdated',
          label: _l('最近更新'),
          icon: 'gift',
          href: isOverseas
            ? 'https://blog.nocoly.com/category/product/'
            : 'https://blog.mingdao.com/category/product/product-update',
        },
        apiDocUrl && {
          key: 'api',
          label: _l('API文档'),
          icon: 'worksheet_API',
          href: `${apiDocUrl.replace(/\/+$/, '')}/docs?version=v2&auth=org&lang=${encodeURIComponent(window.getCurrentLang())}`,
        },
      ].filter(Boolean),
    },
    {
      key: 'buy',
      label: _l('购买'),
      items: [
        {
          key: 'versionAndPrice',
          label: _l('版本和价格'),
          icon: 'score',
          href: isOverseas ? 'https://www.nocoly.com/pricing' : 'https://www.mingdao.com/price',
        },
      ],
    },
  ];

  return groups.map(({ key, label, items }) => ({
    key,
    label,
    type: 'group',
    children: items.map(item => ({
      key: item.key,
      label: item.href ? (
        <a href={item.href} target="_blank" rel="noopener noreferrer">
          {item.label}
        </a>
      ) : (
        item.label
      ),
      icon: <Icon icon={item.icon} className={cx('textTertiary', item.key === 'lastUpdated' ? 'Font16' : 'Font20')} />,
      onClick: item.onClick,
    })),
  }));
}

export default function HelpEntry({
  trigger: Trigger,
  className,
  children,
  placement,
  tooltipPlacement,
  menuIndicator,
  showSupportChat,
  onBeforeSupportChat,
}) {
  // 与 Mingo 面板一起随应用和组织环境变化更新客服入口。
  useWorkspaceEnv();

  if (md.global.SysSettings.hideHelpTip) return null;

  const { isLocal, isPlatform } = window.platformENV;

  if (isPlatform && !isLocal) {
    // 浮层按菜单宽度定位，避免被整行触发器撑宽后留下空隙。
    return (
      <Dropdown
        placement={placement}
        minOverlayWidthMatchTrigger={false}
        trigger={['hover']}
        mouseEnterDelay={0}
        menu={{
          items: getHelpMenuItems(showSupportChat && canShowMingoPanel(), onBeforeSupportChat),
          style: { width: 280 },
        }}
      >
        <Trigger as="div" className={className}>
          {children}
          {menuIndicator}
        </Trigger>
      </Dropdown>
    );
  }

  const label = _l('帮助');
  const openInNewTab = !window.isMingDaoApp;
  const link = (
    <Trigger
      className={className}
      href={getDirectHelpUrl()}
      target={openInNewTab ? '_blank' : undefined}
      rel={openInNewTab ? 'noopener noreferrer' : undefined}
      aria-label={label}
    >
      {children}
    </Trigger>
  );

  return tooltipPlacement ? (
    <Tooltip placement={tooltipPlacement} trigger={['hover', 'focus']} title={label}>
      {link}
    </Tooltip>
  ) : (
    link
  );
}
