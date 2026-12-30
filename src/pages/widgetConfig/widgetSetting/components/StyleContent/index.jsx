import React, { useEffect } from 'react';
import { CaretRightOutlined } from '@ant-design/icons';
import _ from 'lodash';
import MobileTableSetting from 'src/pages/widgetConfig/widgetSetting/components/WidgetMobile/MobileTableSetting.jsx';
import { getAdvanceSetting, handleAdvancedSettingChange } from 'src/utils/domain/control/advancedSetting';
import { supportSettingCollapse } from 'src/utils/domain/control/capabilities';
import { updateConfig } from 'src/utils/domain/control/editorSetting';
import { canSetWidgetCardStyle, canSetWidgetTitleStyle, isSheetDisplay } from 'src/utils/domain/control/style';
import WidgetConfigRuleItem from '../../../../FormSet/components/columnRules/WidgetConfigRuleItem';
import { SettingCollapseWrap } from '../../content/styled';
import WidgetStyle from '../WidgetStyle';
import { CardItem, WidgetItem } from './StyleContentItems';

const getItems = props => {
  const { data = {}, status = {}, from, batchActive = [], batchMode, batchTableContent } = props;
  const controls = batchMode && batchActive.length ? batchActive : [data];
  const defaultItem = [];

  if (!batchMode || controls.every(canSetWidgetTitleStyle)) {
    defaultItem.push({
      key: 'default',
      label: _l('字段'),
      children: <WidgetItem {...props} />,
    });
  }

  if (controls.every(canSetWidgetCardStyle)) {
    defaultItem.push({
      key: 'card',
      label: _l('卡片'),
      children: <CardItem {...props} />,
    });
  }

  if (batchMode) {
    if (batchTableContent) {
      defaultItem.push({
        key: 'table',
        label: _l('表格'),
        children: batchTableContent,
      });
    }

    return defaultItem;
  }

  if (from !== 'subList') {
    defaultItem.push({
      key: 'rule',
      label: _l('样式规则'),
      children: (
        <WidgetConfigRuleItem
          {..._.pick(props, ['allControls', 'globalSheetInfo', 'data', 'ruleList', 'setConfig'])}
          saveIndex={status.saveIndex}
        />
      ),
    });
  }

  if (supportSettingCollapse(props, 'style')) {
    defaultItem.push({
      key: 'table',
      label: _l('表格'),
      children: <WidgetStyle {...props} />,
    });
  }

  if (_.includes([29, 51], data.type) && isSheetDisplay(data)) {
    defaultItem.push({
      key: 'mobileTable',
      label: _l('移动表格配置'),
      children: <MobileTableSetting {...props} />,
    });
  }

  return defaultItem;
};

export default function StyleCardContent(props) {
  const { data = {}, onChange, batchMode } = props;
  const items = getItems(props);
  const totalKeys = items.map(i => i.key);
  const collapseKey = `${data.controlId}-${totalKeys.join('-')}`;

  useEffect(() => {
    if (batchMode) return;

    const cardTitleStyle = getAdvanceSetting(data, 'cardtitlestyle');
    const cardValueStyle = getAdvanceSetting(data, 'cardvaluestyle');

    // 查询记录--聚合表默认强调值
    if (
      _.get(cardTitleStyle, 'direction') !== '2' &&
      data.type === 51 &&
      _.get(data, 'advancedSetting.querytype') === '1'
    ) {
      onChange(
        handleAdvancedSettingChange(data, {
          cardtitlestyle: JSON.stringify({ ...cardTitleStyle, direction: '2' }),
          cardvaluestyle: JSON.stringify({
            ...cardValueStyle,
            size: '3',
            style: updateConfig({
              config: cardValueStyle.style,
              value: '1',
              index: 0,
            }),
          }),
        }),
      );
    }
  }, [batchMode, data, onChange]);

  return (
    <SettingCollapseWrap
      key={collapseKey}
      bordered={false}
      defaultActiveKey={totalKeys}
      expandIcon={({ isActive }) => <CaretRightOutlined rotate={isActive ? 90 : 0} />}
      items={items}
    />
  );
}
