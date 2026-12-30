import React, { Fragment, useCallback, useEffect, useMemo, useRef } from 'react';
import { useSetState } from 'react-use';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import { FullScreenCurtain, Icon, LoadDiv, ScrollView } from 'ming-ui';
import { Button, Checkbox, Flex, Select } from 'ming-ui/antd-components';
import AggTableAjax from 'src/pages/integration/api/aggTable.js';
import syncTaskApi from 'src/pages/integration/api/syncTask.js';
import { useBuriedUpgradeVersionDialog } from 'src/components/upgradeVersion';
import { navigateTo } from 'src/router/navigation/navigateTo';
import { isAppSandboxInProduction } from 'src/utils/domain/app/sandbox';
import { VersionProductType } from 'src/utils/domain/shared/productFeatures';
import { getRequest } from 'src/utils/platform/browser/device';
import { getFeatureStatus } from 'src/utils/services/project';
import AppSettingHeader from '../AppSettingHeader';
import {
  executeBatchPublish,
  isBatchPublishable,
  MAX_BATCH_PUBLISH_COUNT,
  selectBatchPublishableItems,
  toggleBatchPublishSelection,
} from './batchPublish';
import BatchPublishResultDialog from './components/BatchPublishResultDialog';
import Info from './components/Info';
import Item from './components/Item';

const Wrap = styled.div`
  .aggregationHeader .TxtMiddle {
    vertical-align: baseline !important;
  }
  .emptyIcon {
    width: 130px;
    height: 130px;
    margin: 200px auto 0;
  }
  .aggregationList {
    margin: 0 -40px;
  }
  .manageListHeader {
    height: 40px;
    border-bottom: 1px solid var(--color-border-primary);
  }
  .batchCheckboxColumn {
    width: 48px;
  }
  .minWidth100 {
    min-width: 100px;
  }
  .w100px {
    width: 100px;
  }
  .w150px {
    width: 150px;
  }
  .w50px {
    width: 50px;
  }
  .w20px {
    width: 20px;
  }
`;
const ArrowUp = styled.span.attrs({ className: 'Hand' })`
  border-width: 5px;
  border-style: solid;
  border-color: transparent transparent var(--color-text-tertiary) transparent;
  &:hover,
  &.active {
    border-color: transparent transparent var(--color-primary) transparent;
  }
`;

const ArrowDown = styled.span.attrs({ className: 'Hand mTop2' })`
  border-width: 5px;
  border-style: solid;
  border-color: var(--color-text-tertiary) transparent transparent transparent;
  &:hover,
  &.active {
    border-color: var(--color-primary) transparent transparent transparent;
  }
`;
const pageSize = 40;
const TIME_SELECT_STYLES = { root: { paddingInlineStart: 0 } };
const BATCH_PUBLISH_LOADING_STYLE = { margin: 0 };

const renderNull = txt => {
  return (
    <React.Fragment>
      <div className="emptyIcon flexRow alignItemsCenter TxtCenter bgSecondary circle">
        <Icon icon="aggregate_table" className="textDisabled Font50 divCenter" />
      </div>
      <div className="emptyHint TxtCenter textTertiary Font17 mTop20">{txt || _l('暂无聚合表')}</div>
    </React.Fragment>
  );
};

export default function AggregationTables(props) {
  const { open: buriedUpgradeVersionDialog, holder: buriedUpgradeVersionHolder } = useBuriedUpgradeVersionDialog();

  const cache = useRef({});
  const listRequest = useRef(null);
  const batchPublishRequest = useRef(null);
  const mounted = useRef(true);
  const { aggTableId } = getRequest();
  const { projectId, appId } = props;
  const [
    {
      showInfo,
      list,
      id,
      loading,
      pageNo,
      keyWords,
      noMore,
      sort,
      displayType,
      batchSelectedIds,
      batchPublishing,
      batchPublishResult,
      listReloadVersion,
    },
    setState,
  ] = useSetState({
    id: aggTableId,
    showInfo: !!aggTableId,
    list: [],
    loading: !aggTableId,
    keyWords: '',
    pageNo: 0,
    noMore: false,
    sort: { fieldName: '', sortDirection: null },
    displayType: 'createDate',
    batchSelectedIds: [],
    batchPublishing: false,
    batchPublishResult: null,
    listReloadVersion: 0,
  });

  const featureType = getFeatureStatus(projectId, VersionProductType.aggregation);
  const readonly = isAppSandboxInProduction(props.sandboxStatus);
  const canEdit = featureType !== '2' && !readonly;
  const activeBatchSelectedIds = useMemo(
    () => _.intersection(batchSelectedIds, _.map(list, 'aggTableId')),
    [batchSelectedIds, list],
  );
  const batchSelectedItems = useMemo(
    () => _.filter(list, item => _.includes(activeBatchSelectedIds, item.aggTableId)),
    [activeBatchSelectedIds, list],
  );
  const batchPublishableItems = useMemo(() => (canEdit ? _.filter(list, isBatchPublishable) : []), [canEdit, list]);
  const batchSelectedCount = _.size(activeBatchSelectedIds);

  useEffect(() => {
    if (!loading) return;
    listRequest.current?.abort();

    //同步任务列表请求参数
    const fetchListParams = {
      projectId,
      pageNo: pageNo,
      pageSize,
      searchBody: keyWords,
      sort: sort,
      taskType: 1, //聚合表
      appId,
    };
    //获取同步任务列表;
    const request = syncTaskApi.list(fetchListParams, { isAggTable: true });
    listRequest.current = request;
    request.then(result => {
      if (listRequest.current !== request) return;

      listRequest.current = null;
      if (result) {
        cache.current.list = pageNo > 0 ? (cache.current.list || []).concat(result.content || []) : result.content;
        setState({
          list: cache.current.list,
          loading: false,
          noMore: (_.get(result, 'content.length') || 0) < pageSize,
        });
      }
    });
  }, [appId, keyWords, listReloadVersion, loading, pageNo, projectId, setState, sort]);

  const checkCanAdd = () => {
    syncTaskApi
      .createAggTableSyncTaskPreCheck(
        {
          projectId,
        },
        { isAggTable: true },
      )
      .then(res => {
        if (res.currentTaskNum >= res.maxTaskNum) {
          buriedUpgradeVersionDialog(
            projectId,
            VersionProductType.aggregation,
            {
              explainText: _l('已达到使用上限，请考虑购买增补包或升级版本'),
            },
            () => {
              navigateTo(`/admin/expansionserviceAggregationtable/${projectId}/aggregationtable`);
            },
          );
        } else {
          setState({ showInfo: true, id: '' });
        }
      });
  };

  const onScrollEnd = () => {
    if (!noMore && !loading) {
      setState({ pageNo: pageNo + 1, loading: true });
    }
  };

  // Header 输入框自身不受 keyWords 控制，这里只防抖触发列表查询；卸载时取消避免延迟 setState。
  const onSearch = useMemo(
    () =>
      _.debounce(value => {
        if (batchPublishing) return;

        setState({ keyWords: value, loading: true, pageNo: 0, batchSelectedIds: [] });
      }, 500),
    [batchPublishing, setState],
  );

  useEffect(() => () => onSearch.cancel(), [onSearch]);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
      listRequest.current?.abort();
      listRequest.current = null;
      batchPublishRequest.current?.abort();
    };
  }, []);

  const reloadList = useCallback(() => {
    listRequest.current?.abort();
    listRequest.current = null;
    cache.current.list = [];
    setState({ pageNo: 0, loading: true, noMore: false, listReloadVersion: listReloadVersion + 1 });
  }, [listReloadVersion, setState]);

  const handleBatchSelect = useCallback(
    item => {
      if (batchPublishing || !canEdit) return;

      const result = toggleBatchPublishSelection(activeBatchSelectedIds, item);

      if (result.isLimitExceeded) {
        alert(_l('一次最多发布 10 个聚合表'), 3);
        return;
      }

      setState({ batchSelectedIds: result.selectedIds });
    },
    [activeBatchSelectedIds, batchPublishing, canEdit, setState],
  );

  const handleBatchSelectAll = useCallback(
    checked => {
      if (batchPublishing || !canEdit) return;

      if (!checked) {
        setState({ batchSelectedIds: [] });
        return;
      }

      const result = selectBatchPublishableItems(list);

      setState({ batchSelectedIds: result.selectedIds });
      if (result.isLimitExceeded) {
        alert(_l('一次最多发布 10 个聚合表'), 3);
      }
    },
    [batchPublishing, canEdit, list, setState],
  );

  const handleBatchPublish = useCallback(async () => {
    if (batchPublishing || batchPublishRequest.current || !canEdit || !batchSelectedCount) return;

    setState({ batchPublishing: true });
    const result = await executeBatchPublish({
      batchPublishTask: (args, options) => {
        const request = AggTableAjax.batchPublishTask(args, options);
        batchPublishRequest.current = request;
        return request;
      },
      projectId,
      appId,
      selectedIds: activeBatchSelectedIds,
      items: batchSelectedItems,
    });

    if (!mounted.current) return;

    batchPublishRequest.current = null;
    if (result.status === 'requestFailure') {
      setState({ batchPublishing: false });
      alert(result.message || _l('重新发布失败，请稍后再试'), 2);
      return;
    }

    setState({
      batchPublishing: false,
      batchSelectedIds: [],
      batchPublishResult: result.status === 'partial' ? result.summary : null,
    });
    reloadList();

    if (result.status === 'success') {
      alert(_l('已成功重新发布 %0 个聚合表', result.summary.successCount));
    }
  }, [
    activeBatchSelectedIds,
    appId,
    batchPublishing,
    batchSelectedCount,
    batchSelectedItems,
    canEdit,
    projectId,
    reloadList,
    setState,
  ]);

  const handleBatchReconfigure = useCallback(
    aggTableId => {
      setState({ batchPublishResult: null, showInfo: true, id: aggTableId });
      navigateTo(`/app/${appId}/settings/aggregation/${aggTableId}${location.search}`);
    },
    [appId, setState],
  );

  const batchSelectAllCount = Math.min(_.size(batchPublishableItems), MAX_BATCH_PUBLISH_COUNT);
  const batchSelectAllChecked = batchSelectedCount > 0 && batchSelectedCount === batchSelectAllCount;
  const batchSelectAllIndeterminate = batchSelectedCount > 0 && batchSelectedCount < batchSelectAllCount;

  /**
   * 渲染内容
   */
  const renderContent = () => {
    return (
      <Fragment>
        {batchPublishing ? (
          <Flex className="manageListHeader minWidth0 mLeft40 mRight40" align="center" gap={14}>
            {/* LoadDiv 会加上描边宽度，size 14 对应 16px 外框。 */}
            <LoadDiv size={14} style={BATCH_PUBLISH_LOADING_STYLE} />
            <span className="colorPrimary bold">{_l('发布中...')}</span>
          </Flex>
        ) : batchSelectedCount > 0 ? (
          <Flex className="manageListHeader minWidth0 mLeft40 mRight40" align="center">
            <Flex className="batchCheckboxColumn flex-shrink-0" align="center" justify="center">
              <Checkbox
                checked={batchSelectAllChecked}
                indeterminate={batchSelectAllIndeterminate}
                onChange={event => handleBatchSelectAll(event.target.checked)}
              />
            </Flex>
            <Flex className="flex minWidth0" align="center" justify="space-between" gap={16}>
              <Flex align="center" gap={8} className="minWidth0">
                <span className="colorPrimary bold">{_l('已选择 %0 项（最多 10 项）', batchSelectedCount)}</span>
                <span className="textTertiary">{_l('仅对已发布过的聚合表执行重新发布')}</span>
              </Flex>
              <Flex align="center" gap={8}>
                <Button type="text" onClick={() => setState({ batchSelectedIds: [] })}>
                  {_l('取消')}
                </Button>
                <Button color="primary" variant="text" onClick={handleBatchPublish}>
                  {_l('重新发布 (%0)', batchSelectedCount)}
                </Button>
              </Flex>
            </Flex>
          </Flex>
        ) : (
          <div className="flexRow manageListHeader bold alignItemsCenter mLeft40 mRight40">
            <Flex className="batchCheckboxColumn flex-shrink-0" align="center" justify="center">
              <Checkbox
                checked={false}
                disabled={!canEdit || _.isEmpty(batchPublishableItems)}
                onChange={event => handleBatchSelectAll(event.target.checked)}
              />
            </Flex>
            <div className="flex mRight20 flexRow alignItemsCenter" style={{ minWidth: 120 }}>
              <div className="flex textSecondary">{_l('名称')}</div>
              <div className="flexColumn">
                <ArrowUp
                  className={cx({ active: sort.fieldName === 'name' && sort.sortDirection === 'ASC' })}
                  onClick={() =>
                    setState({
                      loading: true,
                      pageNo: 0,
                      sort: { fieldName: 'name', sortDirection: 'ASC' },
                    })
                  }
                />
                <ArrowDown
                  className={cx({ active: sort.fieldName === 'name' && sort.sortDirection === 'DESC' })}
                  onClick={() =>
                    setState({
                      loading: true,
                      pageNo: 0,
                      sort: { fieldName: 'name', sortDirection: 'DESC' },
                    })
                  }
                />
              </div>
            </div>
            <div className="flex mRight20 flexRow alignItemsCenter textSecondary minWidth100">{_l('数据源')}</div>
            <div className="w150px mRight20 minWidth100 textSecondary">{_l('状态')}</div>
            <div className="Width180 pRight20 mRight20 flexRow alignItemsCenter">
              <div className="flex">
                <Select
                  className="Normal"
                  variant="borderless"
                  styles={TIME_SELECT_STYLES}
                  options={[
                    { label: _l('创建时间'), value: 'createDate' },
                    { label: _l('更新时间'), value: 'lastModifiedDate' },
                  ]}
                  value={displayType}
                  labelRender={() => (
                    <span className="textSecondary bold TxtTop">
                      {displayType === 'createDate' ? _l('创建时间') : _l('更新时间')}
                    </span>
                  )}
                  onChange={displayType =>
                    setState({
                      loading: true,
                      pageNo: 0,
                      displayType,
                      sort: { fieldName: displayType, sortDirection: 'ASC' },
                    })
                  }
                />
              </div>
              <div className="flexColumn">
                <ArrowUp
                  className={cx({
                    active:
                      _.includes(['createDate', 'lastModifiedDate'], sort.fieldName) && sort.sortDirection === 'ASC',
                  })}
                  onClick={() =>
                    setState({
                      loading: true,
                      pageNo: 0,
                      displayType,
                      sort: { fieldName: displayType, sortDirection: 'ASC' },
                    })
                  }
                />
                <ArrowDown
                  className={cx({
                    active:
                      _.includes(['createDate', 'lastModifiedDate'], sort.fieldName) && sort.sortDirection === 'DESC',
                  })}
                  onClick={() =>
                    setState({
                      loading: true,
                      pageNo: 0,
                      displayType,
                      sort: { fieldName: displayType, sortDirection: 'DESC' },
                    })
                  }
                />
              </div>
            </div>
            <div className="w100px mRight20 minWidth100 textSecondary">{_l('创建人')}</div>
            <div className="w50px flex-shrink-0 mRight20 textSecondary">{_l('操作')}</div>
            <div className="w20px mRight20" />
          </div>
        )}
        {loading && pageNo <= 0 ? (
          <LoadDiv className="mTop20" />
        ) : (
          <ScrollView className="flex" onScrollEnd={onScrollEnd}>
            {_.isEmpty(list) && renderNull(!keyWords ? null : _l('没有相关聚合表'))}
            {_.map(list, (item, index) => (
              <Item
                {...props}
                item={item}
                onChange={(list, item) => {
                  cache.current.list = list ? list : cache.current.list.map(o => (o.id === item.id ? item : o));
                  setState({
                    list: cache.current.list,
                  });
                }}
                onRefresh={() => {
                  setState({
                    keyWords: '',
                    pageNo: 0,
                    loading: true,
                    noMore: false,
                    sort: { fieldName: '', sortDirection: null },
                    batchSelectedIds: [],
                  });
                }}
                items={list}
                key={item.aggTableId || item.id}
                index={index}
                num={index}
                displayType={displayType}
                canEdit={canEdit}
                canView={featureType !== '2'}
                batchSelected={_.includes(activeBatchSelectedIds, item.aggTableId)}
                batchSelectable={canEdit && isBatchPublishable(item)}
                batchPublishing={batchPublishing}
                onBatchSelect={() => handleBatchSelect(item)}
                onEdit={() => {
                  if (featureType === '2') {
                    buriedUpgradeVersionDialog(projectId, VersionProductType.aggregation);
                    return;
                  }

                  setState({ showInfo: true, id: item.aggTableId, batchSelectedIds: [] });
                  navigateTo(`/app/${appId}/settings/aggregation/${item.aggTableId}${location.search}`);
                }}
              />
            ))}
          </ScrollView>
        )}
        {loading && pageNo > 0 && <LoadDiv />}
      </Fragment>
    );
  };

  return (
    <Wrap className="flexColumn h100">
      {buriedUpgradeVersionHolder}
      {!aggTableId && (
        <React.Fragment>
          <AppSettingHeader
            warpClassName="aggregationHeader"
            title={_l('聚合表')}
            addBtnName={readonly ? undefined : _l('新建聚合表')}
            description={_l('可将多个工作表连接，对数据进行归组聚合，在统计中直接使用')}
            link="https://help.mingdao.com/application/aggregation" //帮助链接
            handleSearch={onSearch}
            handleAdd={() => {
              featureType === '2'
                ? buriedUpgradeVersionDialog(projectId, VersionProductType.aggregation)
                : checkCanAdd();
            }}
          />
          <div className="flex flexColumn aggregationList overflowHidden">{renderContent()}</div>
        </React.Fragment>
      )}
      {showInfo && (
        <FullScreenCurtain>
          <Info
            id={id}
            projectId={projectId}
            appId={appId}
            onClose={() => {
              setState({
                showInfo: false,
                pageNo: 0,
                loading: true,
                keyWords: '',
                noMore: false,
                sort: { fieldName: '', sortDirection: null },
                batchSelectedIds: [],
              });
              navigateTo(`/app/${appId}/settings/aggregations${location.search}`);
            }}
            appName={_.get(props, 'data.name')}
          />
        </FullScreenCurtain>
      )}
      {batchPublishResult && (
        <BatchPublishResultDialog
          result={batchPublishResult}
          onClose={() => setState({ batchPublishResult: null })}
          onReconfigure={handleBatchReconfigure}
        />
      )}
    </Wrap>
  );
}
