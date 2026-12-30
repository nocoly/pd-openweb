import React, { useContext, useEffect, useRef, useState } from 'react';
import cx from 'classnames';
import { SquarePen } from 'lucide-react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { Icon, SvgIcon } from 'ming-ui';
import homeAppAjax from 'src/api/homeApp';
import { transformQiniuUrl, usePreviewAttachments } from 'src/components/previewAttachments/previewAttachments';
import { getAppIconColors } from 'src/utils/domain/app/color';
import { getCustomIconUrl } from 'src/utils/domain/shared/applicationIcons';
import { fetchArtifactFile } from '../../agentService';
import {
  canPreviewDeliveryFile,
  DELIVERY_COMPUTE_TYPE,
  DELIVERY_FILE_TYPE,
  getDeliveryActionText,
  getDeliveryHref,
  getDeliveryIcon,
  getDeliveryName,
  getDeliveryStatusText,
  getFileIconClass,
  isKnownDeliveryType,
} from './deliveryItem';
import { openDeliveryInNewTab } from './deliveryNavigation';
import { DeliveryNavigationContext } from './deliveryNavigationContext';

// mingo_embed_data_delivery 渲染器：服务端按执行事实追加的本轮交付清单。data = { schemaVersion, resultId, items }。
// 应用内对象由宿主在当前页打开；落地页及无宿主时使用新标签页。文件点击预览，多项收进「修改内容 共 N 项」，
// 最新一条回复默认展开，之后开始新的对话时自动收起（用户手动展开 / 收起后以手动为准）。

const Card = styled.div`
  margin: 16px 0 0;
  border: 1px solid var(--color-border-secondary);
  border-radius: 8px;
  background: var(--color-background-card);
  overflow: hidden;
`;

const ListHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  font-size: 13px;
  font-weight: 700;
  line-height: 20px;
  color: var(--color-text-primary);
  cursor: pointer;
  user-select: none;
  .count {
    margin-inline-start: auto;
    font-size: 12px;
    font-weight: 400;
    color: var(--color-text-tertiary);
  }
  .icon {
    font-size: 18px;
    color: var(--color-text-secondary);
  }
`;

// 单项卡片行高 64、列表行高 52；悬停时底色加深、对象图标转为主题色
const Row = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 12px;
  &:any-link {
    text-decoration: none;
  }
  &.single {
    padding-block: 13px;
  }
  &.clickable {
    cursor: pointer;
    @media (hover: hover) and (pointer: fine) {
      &:hover {
        background: var(--color-background-secondary);
        .objectIcon .icon {
          color: var(--color-mingo);
        }
      }
    }
  }
  &.pending {
    cursor: progress;
  }
  .arrow {
    margin-inline-start: auto;
    font-size: 16px;
    color: var(--color-text-tertiary);
  }
`;

const ObjectIcon = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 1px solid var(--color-border-secondary);
  border-radius: 8px;
  background: var(--color-background-card);
  .icon {
    font-size: 20px;
    color: var(--color-text-secondary);
  }
`;

export function DeliveryAppIcon({ appId }) {
  const [meta, setMeta] = useState(null);

  useEffect(() => {
    if (!appId || window.shareState?.shareId) return;
    let active = true;
    homeAppAjax.getApp({ appId }, { silent: true }).then(
      data => {
        if (active)
          setMeta({
            appId,
            iconUrl: data?.iconUrl || getCustomIconUrl(data?.icon),
            iconColor: data?.iconColor,
            navColor: data?.navColor,
            lightColor: data?.lightColor,
          });
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, [appId]);

  const iconUrl = meta?.appId === appId ? meta.iconUrl : undefined;
  const colors = getAppIconColors(meta?.appId === appId ? meta : {}, 'var(--color-mingo)');
  return (
    <ObjectIcon className="objectIcon" style={iconUrl ? { background: colors.backgroundColor } : undefined}>
      {iconUrl ? <SvgIcon url={iconUrl} fill={colors.iconColor} size={22} /> : <Icon icon={getDeliveryIcon('app')} />}
    </ObjectIcon>
  );
}

DeliveryAppIcon.propTypes = { appId: PropTypes.string };

// 文件图标：系统通用文件图标（fileIcon-*），占位与对象图标同宽，保证名称对齐
const FileIcon = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  & > i {
    width: 28px;
    height: 32px;
  }
`;

const Info = styled.div`
  min-width: 0;
  .name {
    overflow: hidden;
    font-size: 13px;
    line-height: 20px;
    color: var(--color-text-primary);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .sub {
    font-size: 11px;
    line-height: 18px;
    color: var(--color-text-tertiary);
    &.created {
      color: var(--color-success);
    }
    .status {
      color: var(--color-warning);
      &.failed {
        color: var(--color-error);
      }
    }
  }
`;

// 文件地址：优先按 artifact 重新取签名地址（历史卡片无临时地址，实时地址也可能过期），取不到再用实时地址
async function resolveFileUrl(item) {
  if (item.artifactId && item.versionId && item.path) {
    const meta = await fetchArtifactFile({ artifactId: item.artifactId, versionId: item.versionId, path: item.path });

    if (meta && meta.url) return meta.url;
  }

  return item.downloadUrl || '';
}

async function previewFile(openPreview, item) {
  const url = await resolveFileUrl(item);
  if (!url) throw new Error('Missing delivery file URL');

  const name = getDeliveryName(item);
  const ext = (name.match(/\.(\w+)$/) || String(item.path || '').match(/\.(\w+)$/))?.[1];
  openPreview(
    transformQiniuUrl(url, {
      name,
      ext,
      hideFunctions: ['editFileName', 'share', 'saveToKnowlege'],
    }),
  );
}

function DeliveryRow({ item, single = false, openPreview }) {
  const openObject = useContext(DeliveryNavigationContext);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const isFile = item.type === DELIVERY_FILE_TYPE;
  const isCompute = item.type === DELIVERY_COMPUTE_TYPE;
  const href = isFile ? '' : getDeliveryHref(item);
  const clickable = isFile ? canPreviewDeliveryFile(item) : !!href;
  const statusText = getDeliveryStatusText(item.status);

  async function handleClick() {
    if (!clickable || pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    try {
      // 无宿主时同步进入开页逻辑，不能等到 Promise 回调后才创建窗口。
      await (isFile ? previewFile(openPreview, item) : (openObject || openDeliveryInNewTab)(href, item));
    } catch {
      alert(_l('无法打开，请稍后重试'), 2);
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return (
    <Row
      as={isCompute && clickable ? 'a' : undefined}
      href={isCompute && clickable ? href : undefined}
      target={isCompute && clickable ? '_blank' : undefined}
      rel={isCompute && clickable ? 'noopener noreferrer' : undefined}
      className={cx({ single, clickable, pending })}
      onClick={isCompute ? undefined : handleClick}
    >
      {isFile ? (
        <FileIcon>
          <i className={cx('fileIcon', getFileIconClass(item.name))} />
        </FileIcon>
      ) : item.type === 'app' ? (
        <DeliveryAppIcon appId={item.appId || item.id} />
      ) : (
        <ObjectIcon className="objectIcon">
          <Icon icon={getDeliveryIcon(item.type)} />
        </ObjectIcon>
      )}
      <Info>
        <div className="name">{getDeliveryName(item)}</div>
        <div className={cx('sub', { created: !statusText && ['create', 'generate'].includes(item.action) })}>
          {getDeliveryActionText(item)}
          {!!statusText && (
            <span className={cx('status', { failed: item.status === 'failed' })}>{` · ${statusText}`}</span>
          )}
        </div>
      </Info>
      {single && clickable && <Icon icon="arrow-right-border" className="arrow" />}
    </Row>
  );
}

DeliveryRow.propTypes = {
  item: PropTypes.object.isRequired,
  single: PropTypes.bool,
  openPreview: PropTypes.func.isRequired,
};

export default function Delivery({ data, latest = false }) {
  const { open: openPreview, holder } = usePreviewAttachments();
  // null：跟随「是否最新回复」；用户点过之后以手动为准
  const [toggled, setToggled] = useState(null);
  const items = (data && Array.isArray(data.items) ? data.items : []).filter(
    item => item && typeof item === 'object' && isKnownDeliveryType(item.type),
  );

  const hasFile = items.some(item => item.type === DELIVERY_FILE_TYPE);

  // 文件图标样式：主站已全局引入；嵌入入口等未引入全局样式的页面按需加载
  useEffect(() => {
    if (hasFile) import('src/common/mdcss/fileIcons.css');
  }, [hasFile]);

  if (!items.length) return null;

  if (items.length === 1) {
    return (
      <Card>
        {holder}
        <DeliveryRow item={items[0]} single openPreview={openPreview} />
      </Card>
    );
  }

  const open = toggled === null ? latest : toggled;

  return (
    <Card>
      {holder}
      <ListHeader onClick={() => setToggled(!open)}>
        <SquarePen size={18} strokeWidth={1.8} aria-hidden="true" />
        {_l('修改内容')}
        <span className="count">{_l('共%0项', items.length)}</span>
        <Icon icon={open ? 'arrow-up-border' : 'arrow-right-border'} />
      </ListHeader>
      {open &&
        items.map((item, index) => (
          <DeliveryRow key={`${item.type}-${item.id || index}`} item={item} openPreview={openPreview} />
        ))}
    </Card>
  );
}

Delivery.propTypes = {
  data: PropTypes.object,
  latest: PropTypes.bool,
};
