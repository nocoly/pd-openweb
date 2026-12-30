import React, { useState } from 'react';
import cx from 'classnames';
import { Dropdown } from 'ming-ui/antd-components';
import { chartContextMenuProps, getChartContextMenuItems } from '../ChartContextMenu';
import ChartSummary from '../ChartSummary';
import MapZoomControls from '../MapZoomControls';
import useMapChart from '../useMapChart';
import { getWorldMapInteractions } from './options';
import { createWorldMap, loadWorldMap } from './runtime';
import { getWorldMapSelection } from './transform';

const definition = { load: loadWorldMap, create: createWorldMap };
const initialMenu = { open: false, selection: null };
const zoomStyle = { bottom: 25, right: 25 };

export default function WorldMap(props) {
  const [menu, setMenu] = useState(initialMenu);
  const [failed, setFailed] = useState(false);
  const { summary = {}, displaySetup = {}, yaxisList = [] } = props.reportData;
  const capabilities = getWorldMapInteractions(props);

  const handleAction = (key, selection) => {
    if (!selection || !capabilities[key]) return;
    setMenu(initialMenu);
    if (key === 'autoLinkage') props.onUpdateLinkageFiltersGroup(selection.linkageMatch);
    else {
      const data = { isPersonal: false, match: selection.match };
      if (props.isThumbnail) props.onOpenChartDialog(data);
      else props.requestOriginalData(data);
    }
  };

  const onEvent = ({ type, event }) => {
    if (type === 'error') return setFailed(true);
    if (type === 'reset') {
      setMenu(initialMenu);
      setFailed(false);
      return;
    }

    if (type !== 'select') return;
    const { viewOriginalData, autoLinkage } = capabilities;
    if (!viewOriginalData && !autoLinkage) return;
    const selection = getWorldMapSelection(event, props);
    if (!selection) return;
    if (viewOriginalData && autoLinkage) setMenu({ open: true, selection });
    else handleAction(viewOriginalData ? 'viewOriginalData' : 'autoLinkage', selection);
  };

  const { chartEl, run } = useMapChart(props, definition, onEvent);
  const offset = menu.selection?.offset || {};
  return (
    <div className="flex flexColumn chartWrapper Relative">
      <Dropdown
        open={menu.open && capabilities.viewOriginalData && capabilities.autoLinkage}
        onOpenChange={open => setMenu(previous => ({ ...previous, open }))}
        trigger={['click']}
        placement="bottomLeft"
        menu={{
          ...chartContextMenuProps,
          items: getChartContextMenuItems(),
          onClick: ({ key }) => handleAction(key, menu.selection),
        }}
      >
        <div className="Absolute" style={{ left: offset.x, top: offset.y }} />
      </Dropdown>
      {displaySetup.showTotal && <ChartSummary summary={summary} metricList={yaxisList} />}
      <div className={cx('Relative', displaySetup.showTotal ? 'showTotalHeight' : 'h100')} ref={chartEl} />
      {failed && <div className="Absolute textSecondary">{_l('图表加载失败')}</div>}
      <MapZoomControls run={run} style={zoomStyle} />
    </div>
  );
}
