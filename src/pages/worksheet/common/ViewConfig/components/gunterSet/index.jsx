import React from 'react';
import _ from 'lodash';
import styled from 'styled-components';
import { Checkbox, Flex, Segmented, Switch } from 'ming-ui/antd-components';
import NavSet from 'src/pages/worksheet/common/ViewConfig/components/NavSet.jsx';
import TitleControl from 'src/pages/worksheet/common/ViewConfig/components/TitleControl.jsx';
import { updateViewAdvancedSetting } from 'src/pages/worksheet/common/ViewConfig/util.js';
import { getControlsForGunter } from 'src/pages/worksheet/views/GunterView/util.js';
import { getAdvanceSetting } from 'src/utils/domain/control/advancedSetting';
import { formatValuesOfOriginConditions } from 'src/utils/domain/worksheet/filterValue';
import DisplayControl from '../DisplayControl';
import DropDownSet from '../DropDownSet';
import Group from '../Group';
import SelectStartOrEnd from '../SelectStartOrEndControl/SelectStartOrEnd';
import WeekdaySegmented from '../WeekdaySegmented';

let obj = [
  { txt: _l('日'), key: '0' },
  { txt: _l('周'), key: '1' },
  { txt: _l('月'), key: '2' },
  { txt: _l('季'), key: '3' },
  { txt: _l('年'), key: '4' },
]; //calendartype：默认视图 0:月 1：周 2：日 3：季度 4：年
let weekObj = [_l('周一'), _l('周二'), _l('周三'), _l('周四'), _l('周五'), _l('周六'), _l('周天')];

const ActualTimeSetting = styled.div`
  .settingContent .selectBox.selectStartOrEndCon .startCom .tag,
  .settingContent .selectBox.selectStartOrEndCon .startCom .tag.has {
    left: 3px;
    top: 13px;
    width: 12px;
    height: 12px;
  }
`;

const PlanTimeSetting = styled(Flex)`
  .settingContent.planTimeSelect .selectBox.selectStartOrEndCon {
    margin-top: 0;
  }

  .settingContent.planTimeSelect .selectBox.selectStartOrEndCon .startCom .tag,
  .settingContent.planTimeSelect .selectBox.selectStartOrEndCon .startCom .tag.has {
    left: 3px;
    top: 13px;
    width: 12px;
    height: 12px;
    box-sizing: border-box;
    border: 1px solid var(--color-border-primary);
    background: var(--color-background-primary);
  }
`;

export default function GunterSet(props) {
  const { appId, view, updateCurrentView, worksheetControls = [] } = props;
  const { advancedSetting = {} } = view;
  const {
    calendartype = '0',
    unweekday = '',
    milepost,
    showgroupcolor,
    enableplantime = '0',
    planbegindate = '',
    planenddate = '',
    hideplandiff,
  } = advancedSetting;
  const checkedWorkDate = unweekday !== '';
  const checkedPlanTime = enableplantime === '1';
  const timeControls = getControlsForGunter(worksheetControls);
  const { begindate = '', enddate = '' } = getAdvanceSetting(view);
  const actualTimeControlIds = [begindate, enddate].filter(Boolean);
  const configuredTimeControlIds = [
    ...actualTimeControlIds,
    ...(checkedPlanTime ? [planbegindate, planenddate] : []),
  ].filter(Boolean);
  const planTimeControls = timeControls.filter(control => !actualTimeControlIds.includes(control.controlId));
  const beginIsDel = begindate && !worksheetControls.find(item => item.controlId === begindate);
  const endIsDel = enddate && !worksheetControls.find(item => item.controlId === enddate);
  const planBeginIsDel = planbegindate && !worksheetControls.find(item => item.controlId === planbegindate);
  const planEndIsDel = planenddate && !worksheetControls.find(item => item.controlId === planenddate);

  const handleChange = obj => {
    updateCurrentView({
      ...view,
      appId,
      advancedSetting: updateViewAdvancedSetting(view, { ...obj }),
      editAttrs: ['advancedSetting'],
    });
  };

  const handlePlanTimeToggle = checked => {
    const displayControls = view.displayControls || [];
    const planTimeControlIds = [planbegindate, planenddate].filter(Boolean);
    const nextDisplayControls = displayControls.filter(controlId => !planTimeControlIds.includes(controlId));

    if (checked && nextDisplayControls.length !== displayControls.length) {
      updateCurrentView({
        ...view,
        appId,
        advancedSetting: updateViewAdvancedSetting(view, { enableplantime: '1' }),
        displayControls: nextDisplayControls,
        editAttrs: ['advancedSetting', 'displayControls'],
      });
      return;
    }

    handleChange({ enableplantime: checked ? '1' : '0' });
  };

  return (
    <React.Fragment>
      <div className="title Font13 bold">{_l('日期')}</div>
      <ActualTimeSetting>
        <SelectStartOrEnd
          {...props}
          allowClear
          canAddTimeControl={true}
          begindate={_.get(props, ['view', 'advancedSetting', 'begindate'])}
          enddate={_.get(props, ['view', 'advancedSetting', 'enddate'])}
          handleChange={obj => {
            const { begindate } = obj;
            const { moreSort, displayControls } = view;
            const filterDate = [obj.begindate, obj.enddate].filter(n => n);

            // 第一次创建Gunter时，配置排序数据
            if (!!begindate && !moreSort) {
              let data = {};
              data = {
                sortCid: begindate,
                editAttrs: ['moreSort', 'sortCid', 'sortType', 'advancedSetting'],
                moreSort: [
                  { controlId: begindate, isAsc: true },
                  { controlId: 'ctime', isAsc: false },
                ],
                sortType: 2,
              };
              updateCurrentView({
                ...view,
                appId,
                advancedSetting: updateViewAdvancedSetting(view, { ...obj }),
                displayControls: displayControls.filter(n => !filterDate.includes(n)),
                editAttrs: ['advancedSetting', 'displayControls'],
                ...data,
              });
            } else {
              updateCurrentView({
                ...view,
                appId,
                advancedSetting: updateViewAdvancedSetting(view, { ...obj }),
                displayControls: displayControls.filter(n => !filterDate.includes(n)),
                editAttrs: ['advancedSetting', 'displayControls'],
              });
            }
          }}
          beginIsDel={beginIsDel}
          endIsDel={endIsDel}
          timeControls={timeControls}
          mustSameType={true}
          controls={worksheetControls}
        />
      </ActualTimeSetting>
      <PlanTimeSetting vertical gap={16} className="mTop20">
        <Checkbox checked={checkedPlanTime} onChange={event => handlePlanTimeToggle(event.target.checked)}>
          {_l('设置计划时间')}
        </Checkbox>
        {checkedPlanTime && (
          <React.Fragment>
            <SelectStartOrEnd
              {...props}
              allowClear
              classNames="planTimeSelect"
              canAddTimeControl={true}
              begindate={planbegindate}
              enddate={planenddate}
              handleChange={obj => {
                const { displayControls } = view;
                const filterDate = [obj.begindate, obj.enddate].filter(Boolean);

                updateCurrentView({
                  ...view,
                  appId,
                  advancedSetting: updateViewAdvancedSetting(view, {
                    planbegindate: obj.begindate,
                    planenddate: obj.enddate,
                  }),
                  displayControls: displayControls.filter(controlId => !filterDate.includes(controlId)),
                  editAttrs: ['advancedSetting', 'displayControls'],
                });
              }}
              beginIsDel={planBeginIsDel}
              endIsDel={planEndIsDel}
              timeControls={planTimeControls}
              mustSameType={true}
              controls={worksheetControls}
            />
            <div className="Font12 textTertiary">{_l('需同时选择开始与结束，计划时间块才会显示')}</div>
            <Checkbox
              checked={hideplandiff === '0'}
              onChange={event => handleChange({ hideplandiff: event.target.checked ? '0' : '1' })}
            >
              {_l('显示计划偏差')}
            </Checkbox>
          </React.Fragment>
        )}
      </PlanTimeSetting>
      <DropDownSet
        {...props}
        handleChange={value => {
          handleChange({ milepost: value });
        }}
        canAddControl
        addTxt={_l('添加里程碑字段')}
        controls={worksheetControls}
        setDataId={milepost}
        controlList={worksheetControls.filter(item => _.includes([36], item.type))}
        key="milepost"
        className="mTop32"
        addName={_l('里程碑')}
        title={_l('里程碑')}
        txt={_l('选择一个检查项字段标记记录属性为里程碑')}
      />
      <TitleControl
        {...props}
        isCard={true}
        cancelAble={true}
        className="mTop32"
        advancedSetting={{ ..._.get(view, 'advancedSetting'), viewtitle: _.get(view, 'advancedSetting.navtitle') }}
        handleChange={value => {
          updateCurrentView({
            ...view,
            advancedSetting: { navtitle: value },
            editAttrs: ['advancedSetting'],
            editAdKeys: ['navtitle'],
          });
        }}
      />
      {/* 显示字段 */}
      <DisplayControl
        {...props}
        hideShowControlName
        worksheetControls={worksheetControls.filter(c => !configuredTimeControlIds.includes(c.controlId))}
        handleChangeSort={({ newControlSorts, newShowControls }) => {
          updateCurrentView(
            Object.assign(
              {
                appId,
                ...view,
                controlsSorts: newControlSorts,
                displayControls: newShowControls,
                editAttrs: ['displayControls', 'controlsSorts'],
              },
              {
                filters: formatValuesOfOriginConditions(view.filters),
              },
            ),
            false,
          );
        }}
      />
      <Group {...props} />
      {_.get(view, 'viewControl') &&
        [9, 10, 11].includes((worksheetControls.find(o => o.controlId === _.get(view, 'viewControl')) || {}).type) && (
          <div className="flexRow alignItemsCenter viewConfigSwitchRow mTop8">
            <Switch
              size="mini"
              checked={showgroupcolor === '1'}
              onChange={() => {
                updateCurrentView({
                  ...view,
                  appId,
                  advancedSetting: {
                    showgroupcolor: showgroupcolor === '1' ? '0' : '1',
                  },
                  editAttrs: ['advancedSetting'],
                  editAdKeys: ['showgroupcolor'],
                });
              }}
            />
            <div className="mLeft12">{_l('显示分组颜色')}</div>
          </div>
        )}
      {view.viewControl && (
        <NavSet
          {...props}
          navGroupId={view.viewControl}
          viewControlData={worksheetControls.find(o => o.controlId === _.get(view, 'viewControl')) || {}}
        />
      )}
      <div className="title Font13 bold mTop32">{_l('默认视图')}</div>
      <Segmented
        block
        className="mTop8"
        value={calendartype}
        options={obj.map(({ key, txt }) => ({ value: key, label: txt }))}
        onChange={value => handleChange({ calendartype: value })}
      />
      <div className="title Font13 bold mTop32">{_l('设置')}</div>
      <div>
        <Checkbox
          checked={checkedWorkDate}
          className="mTop18"
          onChange={event => {
            handleChange({
              unweekday: event.target.checked ? '67' : '',
            });
          }}
        >
          {_l('只显示工作日')}
        </Checkbox>
        {checkedWorkDate && (
          <WeekdaySegmented
            className="mTop18"
            weekdays={weekObj}
            hiddenDays={unweekday}
            onChange={value => handleChange({ unweekday: value })}
          />
        )}
      </div>
    </React.Fragment>
  );
}
