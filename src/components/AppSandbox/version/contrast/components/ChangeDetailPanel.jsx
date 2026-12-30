import React, { useState } from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { LoadDiv } from 'ming-ui';
import { Tabs } from 'ming-ui/antd-components';
import { isSandboxEnvironment } from 'src/utils/domain/app/sandbox';
import { CHANGE_STATUS } from '../constants';
import useSnapshotContrastDetail from '../hooks/useSnapshotContrastDetail';
import useWorksheetContrastDetail from '../hooks/useWorksheetContrastDetail';
import { getChangeDetailSections } from '../model/changeDetail';
import { getChangeNavigationResources } from '../model/changeNavigation';
import { getChatBotBasicInfoRows } from '../model/chatBotContrast';
import { getPageBasicInfoRows } from '../model/pageContrast';
import { getWorksheetBasicInfoRows } from '../model/worksheetContrast';
import ChangeContentList from './ChangeContentList';
import ChangeResourceNavigation, { getResourceKey } from './ChangeResourceNavigation';
import ChangeStatus from './ChangeStatus';

// 只有服务端提供专用明细接口的资源才下钻；用户与角色、对话机器人直接使用 GetPublishContrast 外层数据。
const DETAIL_REQUEST_GROUP_KEYS = ['worksheets', 'pages', 'workflows'];

const Panel = styled.div`
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
  height: 700px;
  overflow: hidden;
  border: 1px solid var(--color-border-secondary);
  border-radius: 6px;
  background-color: var(--color-background-primary);
`;

const GroupTabs = styled(Tabs)`
  grid-column: 1 / -1;
  min-width: 0;

  .hap-tabs-nav {
    margin: 0;
    padding: 0 24px;
  }

  .hap-tabs-tab {
    padding: 16px 0;
    font-weight: 600;
  }

  .groupCount {
    margin-left: 8px;
    font-size: 12px;
    font-weight: 400;
  }
`;

const Detail = styled.div`
  display: flex;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  padding: 0 24px;
  overflow: hidden;
  box-sizing: border-box;
  flex-direction: column;
`;

const DetailTitle = styled.div`
  display: flex;
  height: 62px;
  align-items: center;
  color: var(--color-text-primary);
  font-size: 18px;
  font-weight: 600;
  flex-shrink: 0;
`;

const DetailBody = styled.div`
  display: flex;
  width: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  flex-direction: column;
  flex: 1;
`;

const SectionNavigation = styled(Tabs)`
  flex-shrink: 0;
  min-width: 0;

  .hap-tabs-nav {
    margin: 0;
  }

  .hap-tabs-tab {
    padding: 0 0 14px;
    font-weight: 600;
  }
`;

const TableWrap = styled.div`
  display: flex;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  min-height: 0;
  padding: ${({ $hasTabs }) => ($hasTabs ? '22px 0 0' : '0')};
  flex: 1;
  overflow: hidden;
  box-sizing: border-box;
  flex-direction: column;
`;

const DetailGrid = styled.div`
  display: grid;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  grid-template-columns: minmax(0, 24fr) minmax(0, 14fr) minmax(0, 62fr);
  padding: 0 10px;
  box-sizing: border-box;
  column-gap: 12px;

  > * {
    min-width: 0;
  }
`;

const GridHeader = styled(DetailGrid)`
  position: sticky;
  top: 0;
  z-index: 1;
  min-height: 44px;
  align-items: center;
  background-color: var(--color-background-secondary);
  color: var(--color-text-secondary);
  font-size: 12px;
  flex-shrink: 0;
`;

const RowsScroll = styled.div`
  min-height: 0;
  overflow-y: auto;
  box-sizing: border-box;
  flex: 1;
`;

const GridRow = styled(DetailGrid)`
  min-height: 64px;
  padding: 12px 10px;
  align-items: center;
  border-bottom: 1px solid var(--color-border-secondary);
  box-sizing: border-box;
  color: var(--color-text-primary);
  font-size: 14px;
  line-height: 20px;

  .changeName {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .contentLine {
    overflow-wrap: anywhere;
  }

  .contentLine + .contentLine {
    margin-top: 4px;
  }
`;

const Empty = styled.div`
  padding: 60px 20px;
  color: var(--color-text-tertiary);
  font-size: 14px;
  text-align: center;
`;

const NoChanges = styled.div`
  display: flex;
  min-height: 0;
  padding: 24px;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  text-align: center;

  .emptyTitle {
    color: var(--color-text-primary);
    font-size: 14px;
    font-weight: 600;
  }

  .emptyDescription {
    color: var(--color-text-secondary);
    font-size: 12px;
    line-height: 20px;
  }
`;

export default function ChangeDetailPanel({ appId, contrastId, groups, reverse = !isSandboxEnvironment() }) {
  const contrastOptions = { reverse };
  const resources = groups.flatMap(group =>
    getChangeNavigationResources(group).map(change => ({
      ...change,
      groupKey: group.key,
      resourceKey: getResourceKey(group.key, change),
    })),
  );
  const selectableResources = resources.filter(
    item => item.navigationCategory || item.action === CHANGE_STATUS.UPDATED,
  );
  const [selectedGroupKey, setSelectedGroupKey] = useState(groups[0]?.key);
  const selectedGroup = groups.find(group => group.key === selectedGroupKey) || groups[0];
  const groupResources = selectableResources.filter(item => item.groupKey === selectedGroup?.key);
  const initialResource = groupResources[0];
  const [selectedResourceKey, setSelectedResourceKey] = useState(initialResource?.resourceKey);
  const [detailRequestResourceKey, setDetailRequestResourceKey] = useState(() =>
    DETAIL_REQUEST_GROUP_KEYS.includes(initialResource?.groupKey) ? initialResource.resourceKey : undefined,
  );
  const selectedResource = groupResources.find(item => item.resourceKey === selectedResourceKey) || groupResources[0];
  const isWorksheetSelected = selectedResource?.groupKey === 'worksheets';
  const isPageSelected = selectedResource?.groupKey === 'pages';
  const isWorkflowSelected = selectedResource?.groupKey === 'workflows';
  const isChatBotSelected = selectedResource?.groupKey === 'chatBots';
  const shouldLoadWorksheetDetail = isWorksheetSelected && selectedResource.resourceKey === detailRequestResourceKey;
  const shouldLoadPageDetail = isPageSelected && selectedResource.resourceKey === detailRequestResourceKey;
  const shouldLoadProcessDetail = isWorkflowSelected && selectedResource.resourceKey === detailRequestResourceKey;
  const worksheetDetail = useWorksheetContrastDetail({
    appId,
    contrastId,
    reverse,
    worksheetId: shouldLoadWorksheetDetail ? selectedResource.sourceId : undefined,
    enabled: shouldLoadWorksheetDetail,
  });
  const pageDetail = useSnapshotContrastDetail({
    type: 'page',
    appId,
    contrastId,
    reverse,
    resourceId: shouldLoadPageDetail ? selectedResource.id : undefined,
    pageResource: shouldLoadPageDetail ? selectedResource : undefined,
    enabled: shouldLoadPageDetail,
  });
  const processDetail = useSnapshotContrastDetail({
    type: 'process',
    appId,
    contrastId,
    reverse,
    resourceId: shouldLoadProcessDetail ? selectedResource.id : undefined,
    enabled: shouldLoadProcessDetail,
  });
  const worksheetChanges = worksheetDetail.data
    ? {
        ...worksheetDetail.data,
        basicInfo: [
          ...getWorksheetBasicInfoRows(selectedResource, contrastOptions),
          ...(worksheetDetail.data.basicInfo || []),
        ],
      }
    : null;
  const pageChanges = pageDetail.data
    ? {
        ...pageDetail.data,
        basicInfo: [...getPageBasicInfoRows(selectedResource, contrastOptions), ...(pageDetail.data.basicInfo || [])],
      }
    : null;
  const chatBotChanges = isChatBotSelected
    ? { basicConfig: getChatBotBasicInfoRows(selectedResource, contrastOptions) }
    : null;
  const detailResource =
    shouldLoadWorksheetDetail && worksheetChanges
      ? { ...selectedResource, changes: worksheetChanges }
      : shouldLoadPageDetail && pageChanges
        ? { ...selectedResource, changes: pageChanges }
        : shouldLoadProcessDetail && processDetail.data
          ? { ...selectedResource, changes: processDetail.data }
          : chatBotChanges
            ? { ...selectedResource, changes: chatBotChanges }
            : selectedResource;
  const sections = getChangeDetailSections(detailResource);
  const [selectedSectionKey, setSelectedSectionKey] = useState(sections[0]?.key);
  const selectedSection = sections.find(section => section.key === selectedSectionKey) || sections[0];

  const selectResource = resourceKey => {
    const resource = selectableResources.find(item => item.resourceKey === resourceKey);

    setSelectedResourceKey(resourceKey);
    setSelectedSectionKey(undefined);
    setDetailRequestResourceKey(DETAIL_REQUEST_GROUP_KEYS.includes(resource?.groupKey) ? resourceKey : undefined);
  };

  const selectGroup = groupKey => {
    setSelectedGroupKey(groupKey);
    selectResource(selectableResources.find(item => item.groupKey === groupKey)?.resourceKey);
  };

  const detailLoading =
    (shouldLoadWorksheetDetail && worksheetDetail.loading) ||
    (shouldLoadPageDetail && pageDetail.loading) ||
    (shouldLoadProcessDetail && processDetail.loading);
  const detailError =
    (shouldLoadWorksheetDetail && worksheetDetail.error) ||
    (shouldLoadPageDetail && pageDetail.error) ||
    (shouldLoadProcessDetail && processDetail.error);

  return (
    <Panel>
      <GroupTabs
        activeKey={selectedGroup?.key}
        onChange={selectGroup}
        tabBarGutter={28}
        items={groups.map(group => ({
          key: group.key,
          label: (
            <span>
              {group.title}
              {!['aggregations', 'roles'].includes(group.key) && (
                <span className="groupCount">{group.changes.length}</span>
              )}
            </span>
          ),
        }))}
      />
      <ChangeResourceNavigation
        key={selectedGroup?.key}
        groups={selectedGroup ? [selectedGroup] : []}
        selectedResourceKey={selectedResource?.resourceKey}
        onSelect={selectResource}
      />
      {selectedResource ? (
        <Detail>
          {!detailLoading && !detailError && sections.length > 0 && <DetailTitle>{selectedResource.name}</DetailTitle>}
          {detailLoading ? (
            <Empty>
              <LoadDiv />
            </Empty>
          ) : detailError ? (
            <Empty>{detailError.message || _l('获取变更详情失败，请稍后重试')}</Empty>
          ) : sections.length ? (
            <DetailBody>
              {!selectedResource.navigationCategory && (
                <SectionNavigation
                  activeKey={selectedSection?.key}
                  onChange={setSelectedSectionKey}
                  tabBarGutter={20}
                  items={sections.map(section => ({ key: section.key, label: section.label }))}
                />
              )}
              <TableWrap
                key={`${selectedResource.resourceKey}:${selectedSection?.key || ''}`}
                $hasTabs={!selectedResource.navigationCategory}
              >
                <RowsScroll>
                  <GridHeader>
                    <span>{_l('变更项')}</span>
                    <span>{_l('动作类型')}</span>
                    <span>{_l('属性 / 文案')}</span>
                  </GridHeader>
                  {selectedSection?.rows.map(row => {
                    return (
                      <GridRow key={row.id}>
                        <span className="changeName" title={row.name}>
                          {row.name}
                        </span>
                        <ChangeStatus status={row.action} />
                        <ChangeContentList items={row.content} keyPrefix={row.id} />
                      </GridRow>
                    );
                  })}
                </RowsScroll>
              </TableWrap>
            </DetailBody>
          ) : (
            <NoChanges>
              <div className="emptyTitle">{_l('未检测到结构差异')}</div>
              <div className="emptyDescription">{_l('本次比较未发现结构变化，此对象仍在覆盖升级范围内。')}</div>
            </NoChanges>
          )}
        </Detail>
      ) : (
        <Empty>{_l('暂无更新内容')}</Empty>
      )}
    </Panel>
  );
}

ChangeDetailPanel.propTypes = {
  appId: PropTypes.string.isRequired,
  contrastId: PropTypes.string.isRequired,
  reverse: PropTypes.bool,
  groups: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      changes: PropTypes.arrayOf(
        PropTypes.shape({
          id: PropTypes.string.isRequired,
          sourceId: PropTypes.string,
          name: PropTypes.string.isRequired,
          action: PropTypes.oneOf(Object.values(CHANGE_STATUS)).isRequired,
        }),
      ).isRequired,
    }),
  ).isRequired,
};
