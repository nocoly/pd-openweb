import React, { Fragment } from 'react';
import _ from 'lodash';
import { Checkbox, Input, Switch } from 'ming-ui/antd-components';
import { isNumberControl } from 'statistics/common/controlUtils';
import { Count } from './Count';

export default function allCountPanelGenerator(props) {
  const { key, title, yaxisList, summary, summaryTypeName = _l('求和'), currentReport, changeCurrentReport } = props;
  const { displaySetup } = currentReport;
  const controlList = summary.controlList ?? [];
  const totalSwitch = !!(summary.all || controlList.length);
  const summaryYaxisList = yaxisList.filter(item => isNumberControl(item.controlType) || item.normType !== 7);
  return {
    key,
    label: title,
    extra: (
      <Switch
        size="small"
        checked={totalSwitch}
        onClick={(checked, event) => {
          event.stopPropagation();
        }}
        onChange={checked => {
          changeCurrentReport(
            {
              displaySetup: {
                ...displaySetup,
                showTotal: checked,
              },
              summary: {
                ...summary,
                all: checked,
                controlList: checked
                  ? summaryYaxisList.map(
                      ({ controlId }) => _.find(controlList, { controlId }) || { controlId, name: '', sum: 0, type: 1 },
                    )
                  : [],
              },
            },
            true,
          );
        }}
      />
    ),
    children: (
      <Fragment>
        <div>
          <Checkbox
            className="mBottom10"
            checked={summary.all}
            onChange={event => {
              const data = {
                displaySetup: {
                  ...displaySetup,
                  showTotal: event.target.checked || controlList.length ? true : false,
                },
                summary: {
                  ...summary,
                  all: event.target.checked,
                  type: event.target.checked ? summary.type : 1,
                  name: event.target.checked ? summary.name : _l('总计'),
                },
              };
              changeCurrentReport(data, true);
            }}
          >
            {_l('全部')}
            {` (${summaryTypeName})`}
          </Checkbox>
          <div className="mBottom8">{_l('提示')}</div>
          <Input
            key={summary.name}
            defaultValue={summary.name || _l('总计')}
            maxLength={20}
            className="w100"
            onPressEnter={event => event.currentTarget.blur()}
            onBlur={event => {
              changeCurrentReport(
                {
                  summary: {
                    ...summary,
                    name: event.target.value,
                  },
                },
                false,
              );
            }}
          />
        </div>
        {summaryYaxisList.map(item => {
          const summaryItem = _.find(controlList, { controlId: item.controlId }) || { type: 1 };
          return (
            <Count
              key={item.controlId}
              yAxis={item}
              isCollectMode={true}
              isCalculateMode={false}
              extra={
                <Checkbox
                  className="mLeft0 mTop16 mBottom15"
                  checked={!!_.find(controlList, { controlId: item.controlId })}
                  onChange={event => {
                    const id = item.controlId;

                    if (event.target.checked) {
                      const data = {
                        controlId: id,
                        name: '',
                        sum: 0,
                        type: 1,
                      };
                      const result = {
                        summary: {
                          ...summary,
                          controlList: controlList.concat(data),
                        },
                        displaySetup: {
                          ...displaySetup,
                          showTotal: true,
                        },
                      };
                      changeCurrentReport(result, true);
                    } else {
                      const newControlList = controlList.filter(item => item.controlId !== id);
                      changeCurrentReport(
                        {
                          displaySetup: {
                            ...displaySetup,
                            showTotal: newControlList.length || summary.all ? true : false,
                          },
                          summary: {
                            ...summary,
                            controlList: newControlList,
                          },
                        },
                        true,
                      );
                    }
                  }}
                >
                  {item.controlName}
                </Checkbox>
              }
              summary={summaryItem}
              onChangeSummary={(data, isRequest = true) => {
                const id = item.controlId;
                const newControlList = controlList.map(item => {
                  if (id === item.controlId) {
                    return {
                      ...item,
                      ...data,
                    };
                  } else {
                    return item;
                  }
                });
                changeCurrentReport(
                  {
                    summary: {
                      ...summary,
                      controlList: newControlList,
                    },
                  },
                  isRequest,
                );
              }}
            />
          );
        })}
      </Fragment>
    ),
  };
}
