import React from 'react';
import { Checkbox, Flex, Input, Tooltip } from 'ming-ui/antd-components';
import { canMergeTreemapOther, getTreemapConfig, getTreemapShowCount } from 'statistics/Charts/TreemapChart/config';
import DataFilter from './DataFilter';

export default function TreemapDataFilter({ currentReport, onChangeCurrentReport }) {
  const config = getTreemapConfig(currentReport.treemap);
  const showCount = getTreemapShowCount(currentReport.displaySetup?.showXAxisCount);
  const canMerge = canMergeTreemapOther(currentReport.yaxisList?.[0]);
  const hasLimit = showCount !== 0;
  const changeConfig = (patch, isRequest = false) =>
    onChangeCurrentReport({ treemap: { ...config, ...patch } }, isRequest);
  return (
    <Flex vertical gap={16}>
      <DataFilter
        changeOnInput
        reportType={currentReport.reportType}
        showXAxisCount={showCount}
        onChange={showXAxisCount =>
          onChangeCurrentReport({ displaySetup: { ...currentReport.displaySetup, showXAxisCount } }, true)
        }
      />
      {hasLimit && (
        <Tooltip title={canMerge ? null : _l('仅求和、计数和记录数量支持合并为“其他”，计算字段不支持')}>
          <Checkbox
            checked={canMerge && config.mergeOther}
            disabled={!canMerge}
            onChange={event => changeConfig({ mergeOther: event.target.checked }, true)}
          >
            {_l('其余数据合并为“其他”')}
          </Checkbox>
        </Tooltip>
      )}
      {hasLimit && canMerge && config.mergeOther && (
        <Flex align="center" gap={8}>
          <span className="nowrap">{_l('分区名称')}</span>
          <Input
            key={config.otherName}
            defaultValue={config.otherName}
            maxLength={30}
            placeholder={_l('其他')}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229) {
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
            onBlur={event => {
              if (event.target.value !== config.otherName) changeConfig({ otherName: event.target.value });
            }}
          />
        </Flex>
      )}
    </Flex>
  );
}
