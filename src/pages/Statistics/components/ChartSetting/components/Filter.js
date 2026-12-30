import React, { Component } from 'react';
import _ from 'lodash';
import moment from 'moment';
import { Modal } from 'ming-ui/antd-components';
import worksheetApi from 'src/api/worksheet';
import { isTimeControl } from 'statistics/common/controlUtils';
import FilterConfig from 'worksheet/common/WorkSheetFilter/common/FilterConfig';
import { filterData } from 'src/pages/FormSet/components/columnRules/config';
import FilterItemTexts from 'src/pages/widgetConfig/widgetSetting/components/FilterData/FilterItemTexts';
import store from 'src/redux/configureStore';
import { formatValuesOfOriginConditions } from 'src/utils/domain/worksheet/filterValue';
import { getCurrentProject } from 'src/utils/services/project';

export default class Filter extends Component {
  constructor(props) {
    super(props);
    this.state = {
      oldConditions: props.filterItem,
      visible: false,
    };
  }
  setFilterVisible = visible => {
    this.draftConditions = undefined;
    this.setState({ visible });
  };
  saveFilter = (conditions = []) => {
    const { oldConditions } = this.state;

    if (_.isEqual(oldConditions, conditions)) {
      return;
    }

    this.setState({ oldConditions: conditions });
    conditions = conditions.map(item => {
      const isTime = isTimeControl(item.dataType);
      const isMoment = moment.isMoment(item.value);

      if (isTime && isMoment) {
        return {
          ...item,
          value: item.value.format('YYYY-MM-DD'),
        };
      } else {
        return item;
      }
    });
    const { projectId, worksheetInfo } = this.props;
    worksheetApi
      .getWorksheetFilterById({
        filterId: '',
        projectId,
        worksheetId: worksheetInfo.worksheetId,
        items: formatValuesOfOriginConditions(conditions),
      })
      .then(result => {
        const { items } = result;
        this.props.onChangeFilterItem(items, formatValuesOfOriginConditions(conditions));
      });
  };
  render() {
    const { filter = {}, projectId, worksheetInfo, filterItem, sourceType } = this.props;
    const urlParams = _.get(store.getState(), 'customPage.urlParams') || [];
    const { visible } = this.state;
    const urlParamsColumns = urlParams.map(i => ({ controlName: i, controlId: i }));
    const columns = worksheetInfo.columns || [];
    const filterColumns = [...columns, ...urlParamsColumns];
    const dateFormat = getCurrentProject(projectId || worksheetInfo.projectId).dateFormat;
    const filterItemTexts = filterData(filterColumns, filterItem, true, filterColumns, '', { dateFormat });
    return (
      <div className="mBottom20">
        <div className="Bold mBottom12 Font13">{_l('筛选')}</div>
        {filterItem.length ? (
          <FilterItemTexts
            className="bgPrimary"
            loading={false}
            filterItemTexts={filterItemTexts}
            filters={filterItem}
            controls={filterColumns}
            onClear={() => {
              this.draftConditions = undefined;
              this.saveFilter([]);
            }}
            editFn={() => this.setFilterVisible(true)}
          />
        ) : (
          <div
            className="filterWrapper flexRow alignItemsCenter textDisabled Font13 hoverColorPrimary"
            onClick={() => this.setFilterVisible(true)}
          >
            {_l('添加筛选字段')}
          </div>
        )}
        <Modal
          open={visible}
          title={_l('筛选')}
          okText={_l('确定')}
          cancelText={_l('取消')}
          styles={{ header: { marginBottom: 10 } }}
          onCancel={() => this.setFilterVisible(false)}
          onOk={() => {
            const { draftConditions } = this;
            this.setFilterVisible(false);
            if (draftConditions !== undefined) {
              this.saveFilter(draftConditions);
            }
          }}
        >
          <FilterConfig
            canEdit
            feOnly
            showSystemControls
            supportGroup
            projectId={projectId}
            appId={worksheetInfo.appId}
            viewId={filter.viewId}
            columns={columns}
            sheetSwitchPermit={worksheetInfo.switches}
            conditions={filterItem}
            urlParams={sourceType === 1 ? urlParams : undefined}
            filterResigned={false}
            onConditionsChange={conditions => {
              // 数值框失焦后可能立即确认，草稿需在下一次渲染前可读。
              this.draftConditions = conditions.filter(n => (n.isGroup ? n.groupFilters.length : true));
            }}
          />
        </Modal>
      </div>
    );
  }
}
