import React, { useCallback, useEffect, useRef, useState } from 'react';
import _ from 'lodash';
import { Checkbox, Input, Popover, Segmented } from 'ming-ui/antd-components';
import { TabsSettingPopover } from './styled.js';

const Content = props => {
  const { widget, updateWidget, contentRef } = props;
  const { widgetType, getChartData, setChartData } = props;
  const { config = {} } = widget;
  const isView = ['view'].includes(widgetType);
  const showTitle = _.get(config, 'showTitle') ?? true;
  const name = _.get(config, 'name') || '';
  const desc = _.get(config, 'desc') || '';
  const showType = _.get(config, 'showType') ?? 2;
  const initialized = useRef(false);

  const handleChangeConfig = useCallback(
    data => {
      if (!isView && _.isUndefined(data.isEdit)) {
        data.isEdit = true;
      }

      if (data.isEdit && getChartData) {
        const chartData = getChartData();
        setChartData({
          name: data.name ?? name,
          desc: data.desc ?? desc,
          displaySetup: {
            ...chartData.displaySetup,
            showTitle: data.showTitle ?? showTitle,
          },
        });
      }

      updateWidget({
        widget,
        config: {
          ...config,
          ...data,
        },
      });
    },
    [config, desc, getChartData, isView, name, setChartData, showTitle, updateWidget, widget],
  );

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    if (!isView && getChartData) {
      const data = getChartData();
      handleChangeConfig({
        showType,
        name: data.name,
        desc: data.desc,
        showTitle: _.get(data, 'displaySetup.showTitle') ?? true,
        isEdit: false,
      });
    }
  }, [getChartData, handleChangeConfig, isView, showType]);

  return (
    <TabsSettingPopover ref={contentRef} className="flexColumn disableDrag">
      <div className="flexRow valignWrapper mBottom10">
        <div className="bold flex">{_l('名称')}</div>
        <Checkbox checked={showTitle} onChange={e => handleChangeConfig({ showTitle: e.target.checked })}>
          {_l('显示')}
        </Checkbox>
      </div>
      <Input
        value={name}
        onChange={e => handleChangeConfig({ name: e.target.value })}
        onBlur={e => {
          if (!e.target.value) {
            handleChangeConfig({ name: _l('未命名图表') });
          }
        }}
      />
      <div className="flexRow valignWrapper mTop10 mBottom10">
        <div className="bold flex">{_l('说明')}</div>
      </div>
      <Input.TextArea
        rows={4}
        className="chartInput w100"
        autoSize={{ minRows: 2, maxRows: 4 }}
        // placeholder={_l('添加图表描述')}
        value={desc}
        onChange={event => {
          handleChangeConfig({
            desc: event.target.value,
          });
        }}
      />
      {['analysis'].includes(widgetType) && (
        <div className="flexRow valignWrapper mTop15 mBottom10">
          <div className="bold mRight10">{_l('显示方式')}</div>
          <Segmented
            block
            className="flex"
            options={[
              { label: _l('透明'), value: 1 },
              { label: _l('卡片'), value: 2 },
            ]}
            value={showType}
            onChange={value => handleChangeConfig({ showType: value })}
          />
        </div>
      )}
    </TabsSettingPopover>
  );
};

export default props => {
  const { renderItem } = props;
  const [popoverVisible, setPopoverVisible] = useState(false);
  const contentRef = useRef(null);

  return (
    <Popover
      placement="rightTop"
      classNames={{ root: 'tabsSettingPopover' }}
      arrow={{ pointAtCenter: true }}
      mouseLeaveDelay={0.3}
      styles={{
        body: {
          padding: 24,
        },
      }}
      align={{
        offset: [5, -20],
      }}
      open={popoverVisible}
      onOpenChange={visible => {
        const activeElement = document.activeElement;

        if (
          !visible &&
          contentRef.current?.contains(activeElement) &&
          activeElement?.matches('input:not([type="checkbox"]), textarea')
        ) {
          return;
        }

        setPopoverVisible(visible);
      }}
      content={<Content {...props} contentRef={contentRef} />}
      getPopupContainer={() => document.body}
    >
      {renderItem()}
    </Popover>
  );
};
