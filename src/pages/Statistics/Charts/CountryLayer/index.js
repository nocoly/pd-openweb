import React, { Fragment, useMemo, useState } from 'react';
import { connect } from 'react-redux';
import styled from 'styled-components';
import { Icon, LoadDiv } from 'ming-ui';
import { Dropdown, Flex } from 'ming-ui/antd-components';
import {
  changeBase,
  changeCurrentReport,
  closeCurrentReport,
  getTableData,
  requestOriginalData,
} from 'statistics/redux/actions';
import { chartContextMenuProps } from '../ChartContextMenu';
import ChartSummary from '../ChartSummary';
import { formatYaxisList } from '../common';
import MapZoomControls from '../MapZoomControls';
import useMapChart from '../useMapChart';
import { createCountryLayer, loadCountryLayer } from './runtime';
import { formatCountryData, getCountryInteractions, getCountrySelection, isCountryUnsupported } from './transform';

const PathWrapper = styled(Flex)`
  font-size: 14px;
  padding: 5px 15px;
  position: absolute;
  bottom: 30px;
  left: 45%;
  z-index: 2;
  border-radius: 4px;
  background-color: var(--color-background-primary);
  box-shadow: var(--shadow-sm);
  .item {
    color: var(--color-primary);
    cursor: pointer;
  }
  .item:last-child {
    color: var(--color-text-primary);
    cursor: inherit;
  }
`;
const definition = { load: loadCountryLayer, create: createCountryLayer };
const initialNavigation = { path: [], drillDownCode: null, loading: false, error: false };
const initialMenu = { open: false, selection: null };
const zoomStyle = { bottom: 10, right: 10 };

export function CountryLayer(props) {
  const [navigation, setNavigation] = useState(initialNavigation);
  const [menu, setMenu] = useState(initialMenu);
  const [failed, setFailed] = useState(false);
  const { displaySetup = {}, summary = {}, map, yaxisList } = props.reportData;
  const metricList = useMemo(() => formatYaxisList(formatCountryData(map || []), yaxisList), [map, yaxisList]);
  const capabilities = getCountryInteractions(props, navigation);
  const unsupported = isCountryUnsupported(props.reportData);

  const onEvent = ({ type, event, navigation: nextNavigation }) => {
    if (type === 'error') return setFailed(true);
    if (type === 'navigation') {
      setNavigation(nextNavigation);
      if (!nextNavigation.loading) setMenu(initialMenu);
      return;
    }

    if (type !== 'select' || navigation.loading || !Object.values(capabilities).some(Boolean)) return;
    const selection = getCountrySelection(event, props, navigation.path);
    if (selection) setMenu({ open: true, selection });
  };

  const { chartEl, run } = useMapChart(props, definition, onEvent);

  const handleMenuClick = ({ key }) => {
    const { selection } = menu;
    if (!selection || !capabilities[key] || navigation.loading) return;
    if (key === 'dataDrill') {
      run('drillDown', selection.code);
      return;
    }

    setMenu(initialMenu);
    if (key === 'autoLinkage') props.onUpdateLinkageFiltersGroup(selection.linkageMatch);
    if (key === 'viewOriginalData') {
      const data = { isPersonal: false, match: selection.match };
      if (props.isThumbnail) props.onOpenChartDialog(data);
      else props.requestOriginalData(data);
    }
  };

  const items = [
    capabilities.autoLinkage && {
      key: 'autoLinkage',
      icon: <Icon icon="link1" className="textTertiary Font20" />,
      label: _l('联动'),
      disabled: navigation.loading,
    },
    capabilities.viewOriginalData && {
      key: 'viewOriginalData',
      icon: <Icon icon="table" className="textTertiary Font18" />,
      label: _l('查看原始数据'),
      disabled: navigation.loading,
    },
    capabilities.dataDrill && {
      key: 'dataDrill',
      icon: <Icon icon="drill_down" className="textTertiary Font20" />,
      label: _l('数据钻取'),
      disabled: navigation.loading,
      extra: navigation.loading && <LoadDiv size="small" />,
    },
  ].filter(Boolean);
  const offset = menu.selection?.offset || {};
  const { path } = navigation;
  return (
    <div className="flex flexColumn chartWrapper countryLayerChart Relative">
      <Dropdown
        open={menu.open && Boolean(items.length)}
        onOpenChange={(open, info) => {
          // 菜单操作自行决定关闭时机，钻取请求期间保留菜单内的 loading。
          if (info?.source !== 'menu') setMenu(previous => ({ ...previous, open }));
        }}
        trigger={['click']}
        placement="bottomLeft"
        menu={{ ...chartContextMenuProps, items, onClick: handleMenuClick }}
      >
        <div className="Absolute" style={{ left: offset.x, top: offset.y }} />
      </Dropdown>
      {displaySetup.showTotal && <ChartSummary summary={summary} metricList={metricList} />}
      {unsupported && (
        <Flex align="center" justify="center" flex={1} className="textSecondary Font16">
          {_l('海外地区暂不支持')}
        </Flex>
      )}
      <div
        className={unsupported ? 'hide' : displaySetup.showTotal ? 'showTotalHeight Relative' : 'h100'}
        ref={chartEl}
      />
      {!unsupported && (
        <>
          {Boolean(path.length) && (
            <PathWrapper align="center" gap={5}>
              {path.map((item, index) => (
                <Fragment key={path.slice(0, index + 1).join('/')}>
                  {index > 0 && <span>/</span>}
                  <div className="item" onClick={() => index !== path.length - 1 && run('drillUp', index)}>
                    {item}
                  </div>
                </Fragment>
              ))}
            </PathWrapper>
          )}
          <MapZoomControls run={run} style={zoomStyle} />
        </>
      )}
      {(failed || navigation.error) && <div className="Absolute textSecondary">{_l('图表加载失败')}</div>}
    </div>
  );
}

export default connect(state => ({ base: state.statistics.base }), {
  changeBase,
  changeCurrentReport,
  closeCurrentReport,
  getTableData,
  requestOriginalData,
})(CountryLayer);
