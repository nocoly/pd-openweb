import React from 'react';
import { Icon } from 'ming-ui';
import { Popover, Tooltip } from 'ming-ui/antd-components';
import { getIconByType } from 'src/utils/domain/control/metadata';
import AppointFieldsWrap from './AppointFieldsWrap';
import ChooseWidget from './ChooseWidget';
import ControlDefaultValue from './ControlDefaultValue';
import { getNewRecordDefaultValueControls } from './newRecordDefaultUtils';

const CHOOSE_WIDGET_VIEWPORT_GAP = 16;
const CHOOSE_WIDGET_POPOVER_STYLES = {
  root: {
    paddingBlock: CHOOSE_WIDGET_VIEWPORT_GAP,
  },
};
const ALLOW_ALL_CONTROLS = () => true;

export default function NewRecordDefaultFields({
  controls,
  worksheetInfo,
  currentSheetInfo,
  writeControls,
  showChooseWidgetDialog,
  onOpenChange,
  onChange,
  onDelete,
}) {
  const selectableControls = getNewRecordDefaultValueControls(controls);
  const selectedControls = writeControls
    .map((item, index) => ({
      item,
      index,
      control: controls.find(control => control.controlId === item.controlId),
    }))
    .filter(({ control }) => control);

  return (
    <React.Fragment>
      <p className="textPrimary Font13 mTop24 Bold500 flexRow alignItemsCenter">
        {_l('默认值')}
        <Tooltip title={_l('通过点击按钮创建记录时，将会优先生效此处配置的默认值')}>
          <Icon className="mLeft5 textTertiary Font16 pointer" icon="help" />
        </Tooltip>
      </p>
      {selectedControls.length > 0 && (
        <AppointFieldsWrap className="appointFiltersList newRecordDefaults w100">
          <div className="appointList w100">
            {selectedControls.map(({ item, control, index }) => (
              <div className="itemBox mTop10 t-flex alignItemsCenter" key={item.controlId}>
                <span className="widget controlname textPrimary Font13 WordBreak overflow_ellipsis flex-shrink-0 Height36 LineHeight36">
                  <Icon icon={getIconByType(control.type)} className="Font14 textTertiary mRight15" />
                  <span title={control.controlName}>{control.controlName}</span>
                </span>
                <div className="valueDef Block flex">
                  <ControlDefaultValue
                    item={item}
                    index={index}
                    writeControls={writeControls}
                    control={control}
                    sheetInfo={worksheetInfo}
                    currentSheetInfo={currentSheetInfo}
                    writeObject={1}
                    staticOnly
                    onChange={onChange}
                  />
                </div>
                <Icon
                  icon="hr_delete"
                  className="Font18 editAppointFilters Hand textTertiary mLeft8"
                  onClick={() => onDelete(item)}
                />
              </div>
            ))}
          </div>
        </AppointFieldsWrap>
      )}
      <Popover
        open={showChooseWidgetDialog}
        onOpenChange={onOpenChange}
        trigger="click"
        placement="bottomLeft"
        noPadding
        styles={CHOOSE_WIDGET_POPOVER_STYLES}
        content={
          <ChooseWidget
            writeObject={1}
            widgetList={selectableControls.map(control => ({ ...control, sectionId: undefined }))}
            writeControls={writeControls}
            controlFilter={ALLOW_ALL_CONTROLS}
            onChange={selectedWriteControls =>
              onChange(selectedWriteControls.map(control => ({ ...control, type: 2 })))
            }
          />
        }
      >
        <div className="noAppointFilter InlineBlock Height36 LineHeight36 colorPrimary pointer mTop10">
          <i className="icon icon-add Font16"></i>
          {_l('字段默认值')}
        </div>
      </Popover>
    </React.Fragment>
  );
}
