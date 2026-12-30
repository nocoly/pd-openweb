import React, { useLayoutEffect, useRef, useState } from 'react';
import _ from 'lodash';
import { Dropdown, Flex } from 'ming-ui/antd-components';
import { chartContextMenuProps, getChartContextMenuItems } from './ChartContextMenu';
import usePlotChart from './usePlotChart';

const initialMenu = { dropdownVisible: false, offset: {}, selection: null, revision: 0 };
const plotContainerStyle = { flex: 1, minHeight: 0, minWidth: 0 };

export default function PlotChart({ definition, ...props }) {
  const propsRef = useRef(null);
  const [menu, setMenu] = useState(initialMenu);
  useLayoutEffect(() => {
    propsRef.current = props;
  }, [props]);

  const requestOriginalData = selection => {
    const currentProps = propsRef.current;
    const data = { isPersonal: false, match: selection.match };
    if ('contrastType' in selection) data.contrastType = selection.contrastType;
    setMenu(previous => ({ ...previous, dropdownVisible: false }));
    if (currentProps.isThumbnail) currentProps.onOpenChartDialog(data);
    else currentProps.requestOriginalData(data);
  };

  const autoLinkage = selection => {
    if (!selection?.linkageMatch) return;
    setMenu(previous => ({ ...previous, dropdownVisible: false, revision: previous.revision + 1 }));
    propsRef.current.onUpdateLinkageFiltersGroup(selection.linkageMatch);
  };

  const handleClick = (event, options) => {
    if (!event.data?.data || _.isArray(event.data.data)) return;
    const currentProps = propsRef.current;
    const { viewOriginalData, autoLinkage: canLink } = definition.getInteractions(currentProps);
    if (!viewOriginalData && !canLink) return;
    const selection = definition.getSelection(event, currentProps, options);
    if (!selection) return;
    // 合并分区可以查看原始数据，但没有可用于联动的单个分类条件。
    const canLinkSelection = canLink && Boolean(selection.linkageMatch);
    if (!viewOriginalData && !canLinkSelection) return;
    const dropdownVisible = viewOriginalData && canLinkSelection;
    setMenu(previous => ({ ...previous, selection, offset: selection.offset, dropdownVisible }));
    if (!dropdownVisible && viewOriginalData) requestOriginalData(selection);
    if (!dropdownVisible && canLinkSelection) autoLinkage(selection);
  };

  const chartEl = usePlotChart(props, definition, handleClick, menu.revision);
  const Summary = definition.Summary;

  const handleMenuClick = ({ key }) => {
    const capabilities = definition.getInteractions(propsRef.current);
    if (key === 'autoLinkage' && capabilities.autoLinkage) autoLinkage(menu.selection);
    if (key === 'viewOriginalData' && capabilities.viewOriginalData) requestOriginalData(menu.selection);
  };

  return (
    <Flex vertical flex={1} className="chartWrapper" gap={8}>
      <Dropdown
        open={menu.dropdownVisible}
        onOpenChange={dropdownVisible => setMenu(previous => ({ ...previous, dropdownVisible }))}
        trigger={['click']}
        placement="bottomLeft"
        menu={{ ...chartContextMenuProps, items: getChartContextMenuItems(), onClick: handleMenuClick }}
      >
        <div className="Absolute" style={{ left: menu.offset.x, top: menu.offset.y }} />
      </Dropdown>
      <Summary reportData={props.reportData} />
      <div style={plotContainerStyle} ref={chartEl} />
    </Flex>
  );
}
