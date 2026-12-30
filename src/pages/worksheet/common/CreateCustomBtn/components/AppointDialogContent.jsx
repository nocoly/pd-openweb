import React from 'react';
import { Popover, Radio, Select } from 'ming-ui/antd-components';
import AppointFieldList from './AppointFieldList';
import ChooseWidget from './ChooseWidget';
import NewRecordDefaultFields from './NewRecordDefaultFields';

const POPOVER_STYLES = { root: { paddingBlock: 16 } };
const EMPTY_RELATION_STATE = {
  writeControls: [],
  addRelationControlId: '',
  writeControlsClone: [],
  newRecordControls: [],
  newRecordWorksheetInfo: {},
  newRecordControlsLoaded: false,
  newRecordLoading: false,
};

export default function AppointDialogContent({
  state,
  relationControl,
  relationControls,
  cannotRelate,
  currentSheetInfo,
  setState,
  updateRelationControl,
  onAddRelationControlChange,
  onDelete,
}) {
  const dataControls = state.writeObject === 1 ? state.widgetList : relationControls;
  const updateWriteControls = writeControls => setState({ writeControls, writeControlsClone: writeControls });

  return (
    <div className="appointCon">
      <p className="textTertiary Font14">{_l('用户点击按钮后，立即弹出对话框并填写指定的内容')}</p>
      <p className="textPrimary Font13 mTop32 Bold500">{_l('填写对象%02061')}</p>
      <Radio.Group
        className="mTop10 Block"
        options={[
          { value: 1, label: _l('当前记录') },
          { value: 2, label: _l('关联记录（单条）%02062'), disabled: cannotRelate },
        ]}
        size="small"
        onChange={event => {
          const value = event.target.value;
          if (value === state.writeObject) return;
          setState({ writeObject: value, ...EMPTY_RELATION_STATE }, () => {
            if (value === 1) updateRelationControl('');
          });
        }}
        value={state.writeObject}
      />
      {state.writeObject === 2 && (
        <div className="contectBox w100 t-flex mTop10">
          <span className="titleLeft Font13 textPrimary LineHeight36 ellipsis" title={_l('关联字段')}>
            {_l('关联字段')}
          </span>
          <Select
            placeholder={_l('请选择')}
            className="contectInput"
            value={relationControl || undefined}
            options={state.widgetList
              .filter(item => item.type === 29 && item.enumDefault === 1)
              .map(item => ({ value: item.controlId, label: item.controlName, controltype: item.type }))}
            onChange={value => {
              if (value === relationControl) return;
              setState(EMPTY_RELATION_STATE, () => updateRelationControl(value));
            }}
          />
        </div>
      )}
      <p className="textPrimary Font13 mTop32 Bold500">{_l('填写内容%02063')}</p>
      <Radio.Group
        className="mTop10 Block"
        options={[
          { value: 1, label: _l('填写指定字段') },
          { value: 2, label: _l('新建关联记录%02064'), disabled: cannotRelate },
        ]}
        size="small"
        onChange={event => {
          const value = event.target.value;
          if (state.writeType === value) return;
          setState({ writeType: value, ...EMPTY_RELATION_STATE });
        }}
        value={state.writeType}
      />
      {state.writeType === 1 && (
        <React.Fragment>
          <AppointFieldList
            controls={state.writeObject !== 1 ? relationControls : state.widgetList}
            writeControls={state.writeControls}
            writeObject={state.writeObject}
            currentSheetInfo={currentSheetInfo}
            onChange={updateWriteControls}
            onDelete={onDelete}
          />
          <Popover
            open={state.showChooseWidgetDialog}
            onOpenChange={showChooseWidgetDialog => setState({ showChooseWidgetDialog })}
            trigger="click"
            placement="bottomLeft"
            noPadding
            styles={POPOVER_STYLES}
            content={
              <ChooseWidget
                writeObject={state.writeObject}
                relationControls={relationControls}
                widgetList={state.widgetList}
                writeControls={state.writeControls}
                onChange={writeControls => setState({ writeControls })}
              />
            }
          >
            <div className="noAppointFilter InlineBlock Height36 LineHeight36 colorPrimary pointer mTop10">
              <i className="icon icon-add Font16"></i>
              {_l('选择填写字段')}
            </div>
          </Popover>
        </React.Fragment>
      )}
      {state.writeType === 2 && (
        <div className="contectBox w100 t-flex mTop10">
          <span className="titleLeft Font13 textPrimary LineHeight36 ellipsis" title={_l('关联字段')}>
            {_l('关联字段')}
          </span>
          <Select
            placeholder={_l('请选择')}
            className="contectInput"
            value={state.addRelationControlId || undefined}
            options={dataControls
              .filter(item => item.type === 29)
              .map(item => ({ value: item.controlId, label: item.controlName, controltype: item.type }))}
            onChange={onAddRelationControlChange}
          />
        </div>
      )}
      {state.writeType === 2 && state.addRelationControlId && (
        <NewRecordDefaultFields
          controls={state.newRecordControls}
          worksheetInfo={state.newRecordWorksheetInfo}
          currentSheetInfo={currentSheetInfo}
          writeControls={state.writeControls}
          showChooseWidgetDialog={state.showChooseWidgetDialog}
          onOpenChange={showChooseWidgetDialog => setState({ showChooseWidgetDialog })}
          onChange={updateWriteControls}
          onDelete={item => onDelete(item, true)}
        />
      )}
    </div>
  );
}
