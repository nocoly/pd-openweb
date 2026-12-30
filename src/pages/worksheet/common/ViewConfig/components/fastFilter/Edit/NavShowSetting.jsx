import React from 'react';
import _ from 'lodash';
import NavShow from 'src/pages/worksheet/common/ViewConfig/components/navGroup/NavShow';
import { getScoreItems } from 'src/utils/domain/control/score';
import { canShowFastFilterNull, getFastFilterNavShowTypes, NAV_SHOW_TYPE } from 'src/utils/domain/worksheet/fastFilter';

// 选项、人员等字段的快速筛选显示项配置。
export default function NavShowSetting(props) {
  const { dataType, control, worksheetControls, currentSheetInfo, view, activeFastFilterId, updateViewSet } = props;

  if (!NAV_SHOW_TYPE.keys.includes(dataType)) {
    return null;
  }

  const { advancedSetting: savedAdvancedSetting = {}, controlId } = control;
  // 兼容旧设计保存的“有数据的项”，等级统一按“全部”处理。
  const advancedSetting =
    dataType === 28 && String(savedAdvancedSetting.navshow) === '1'
      ? { ...savedAdvancedSetting, navshow: '0' }
      : savedAdvancedSetting;
  const info = worksheetControls.find(it => it.controlId === controlId) || {};
  // 他表等级的数量和外观来自源字段；筛选字段标识和显示范围仍使用当前字段。
  const scoreControl = info.type === 30 ? info.sourceControl || info : info;
  const { navshow, navfilters = [] } = advancedSetting;

  return (
    <NavShow
      getType={32}
      parentWorksheetId={currentSheetInfo?.worksheetId}
      relationViewId={view.viewId}
      canShowNull={canShowFastFilterNull(dataType)}
      scoreItems={
        dataType === 28
          ? getScoreItems(
              { ...scoreControl, advancedSetting: { ...scoreControl.advancedSetting, itemnames: '[]' } },
              'tile',
            )
          : undefined
      }
      fromCondition="fastFilter"
      params={{
        types: getFastFilterNavShowTypes(dataType),
        txt: _l('显示项'),
      }}
      value={navshow}
      onChange={newValue => {
        // 隐藏空值项时，如果当前默认值就是“为空”，需要同步清空默认值。
        if (
          newValue.shownullitem !== '1' &&
          newValue.shownullitem !== advancedSetting.shownullitem &&
          (control.values || [])[0]
        ) {
          const data = safeParse(control.values);

          if (data.id === 'isEmpty') {
            newValue.values = JSON.stringify([]);
            return updateViewSet({
              advancedSetting: { ...advancedSetting, ...newValue },
            });
          }
        }

        updateViewSet({
          advancedSetting: { ...advancedSetting, ...newValue },
        });
      }}
      advancedSetting={advancedSetting}
      navfilters={navfilters}
      filterInfo={{
        allControls: info.relationControls,
        globalSheetInfo: _.pick(currentSheetInfo, [
          'appId',
          'groupId',
          'name',
          'projectId',
          'roleType',
          'worksheetId',
          'switches',
        ]),
        globalSheetControls: [
          ...view.fastFilters.map(o => worksheetControls.find(it => it.controlId === o.controlId)),
          view.navGroup && view.navGroup.length > 0
            ? {
                ...worksheetControls.find(it => it.controlId === view.navGroup[0].controlId),
                isNavGroup: true,
              }
            : null,
        ].filter(it => !!it && _.get(it, 'controlId') !== activeFastFilterId),
        columns: worksheetControls,
        navGroupId: controlId,
      }}
    />
  );
}
