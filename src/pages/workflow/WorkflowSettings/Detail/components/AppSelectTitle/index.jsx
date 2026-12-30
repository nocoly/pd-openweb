import React, { Fragment } from 'react';
import styled from 'styled-components';
import { getPeerEnvironmentUrl, isSandboxEnvironment } from 'src/utils/domain/app/sandbox';
import { APP_TYPE } from '../../../enum';

const ProductionAppLink = styled.a`
  /* Select 的透明搜索输入覆盖已选项，链接需要独立接收点击。 */
  position: relative;
  z-index: 1;

  .hap-select-content-has-search-value & {
    visibility: hidden;
    pointer-events: none;
  }
`;

export function DeletedOrUnopenedSandboxTitle({ url, showProductionAppLink = true }) {
  return (
    <Fragment>
      <span className="Normal" style={{ color: 'var(--color-warning)' }}>
        {_l('已删除/未开启沙盒')}
      </span>
      {showProductionAppLink && url && (
        <ProductionAppLink
          className="Normal colorPrimary hoverColorPrimaryDark mLeft5"
          href={getPeerEnvironmentUrl(url)}
          target="_blank"
          rel="noopener noreferrer"
          onMouseDown={event => event.stopPropagation()}
          onKeyDown={event => {
            if (event.key === 'Enter') event.stopPropagation();
          }}
          onClick={event => event.stopPropagation()}
        >
          {_l('查看生产应用')}
        </ProductionAppLink>
      )}
    </Fragment>
  );
}

export const getSandboxAppUrl = ({ appId, appType, subProcessId }) => {
  const targetId = [APP_TYPE.SUB_PROCESS, APP_TYPE.LOOP_PROCESS].includes(appType) ? subProcessId || appId : appId;
  if (!targetId) return undefined;

  const appPath =
    {
      [APP_TYPE.SHEET]: 'worksheet',
      [APP_TYPE.SUB_PROCESS]: 'workflowedit',
      [APP_TYPE.PBC]: 'workflowedit',
      [APP_TYPE.APPROVAL]: 'workflowedit',
      [APP_TYPE.LOOP_PROCESS]: 'workflowedit',
      [APP_TYPE.AGGREGATION_SHEET]: 'aggregation',
    }[appType] || 'worksheet';

  return `/${appPath}/${targetId}`;
};

export default function AppSelectTitle({ data, selectAppItem, invalidText, showProductionAppLink = true }) {
  if (!data.appId) {
    return <span className="textPlaceholder">{_l('请选择')}</span>;
  }

  if (!selectAppItem) {
    return isSandboxEnvironment() ? (
      <DeletedOrUnopenedSandboxTitle url={getSandboxAppUrl(data)} showProductionAppLink={showProductionAppLink} />
    ) : (
      <span className="errorColor">{invalidText}</span>
    );
  }

  return (
    <Fragment>
      <span>{selectAppItem.name}</span>
      {selectAppItem.otherApkName && <span className="textSecondary">（{selectAppItem.otherApkName}）</span>}
    </Fragment>
  );
}
