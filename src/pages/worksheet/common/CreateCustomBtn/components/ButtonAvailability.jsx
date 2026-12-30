import React from 'react';
import { Radio } from 'ming-ui/antd-components';
import FilterItemTexts from 'src/pages/widgetConfig/widgetSetting/components/FilterData/FilterItemTexts';

export default function ButtonAvailability({ state, columns, setState }) {
  const { filters = [], filterItemTexts, showType } = state;

  return (
    <React.Fragment>
      <div className="line"></div>
      <h5 className="textPrimary Font13">{_l('启用按钮')}</h5>
      <Radio.Group
        className="w100"
        options={[
          { value: 1, label: _l('一直') },
          { value: 2, label: _l('满足筛选条件') },
        ]}
        size="small"
        onChange={event => {
          const value = event.target.value;
          setState({
            showType: value,
            ...(value === 2 && !filters.length ? { isShowBtnFilterDialog: true } : {}),
          });
        }}
        value={showType}
      />
      {filters.length > 0 && showType === 2 && (
        <FilterItemTexts
          filterItemTexts={filterItemTexts}
          filters={filters}
          controls={columns}
          loading={false}
          editFn={() => setState({ isShowBtnFilterDialog: true })}
        />
      )}
    </React.Fragment>
  );
}
