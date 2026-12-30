import React from 'react';
import cx from 'classnames';
import _ from 'lodash';
import { Modal } from 'ming-ui/antd-components';
import sheetAjax from 'src/api/worksheet';
import { getRealData, isOnlyRead } from 'src/pages/worksheet/common/CreateCustomBtn/utils.js';
import AppointDialogContent from './AppointDialogContent';
import AppointErrorDialog from './AppointErrorDialog';
import { getNewRecordDefaultValueControls } from './newRecordDefaultUtils';

class AppointDialog extends React.Component {
  state = {
    showAppointDialog: this.props.showAppointDialog,
    writeObject: this.props.writeObject || 1,
    writeType: this.props.writeType || 1,
    addRelationControlId: this.props.addRelationControlId || '',
    writeControls: this.props.writeControls || [],
    writeControlsClone: this.props.writeControls || [],
    widgetList: this.props.widgetList || [],
    newRecordControls: [],
    newRecordWorksheetInfo: {},
    newRecordControlsLoaded: false,
    newRecordLoading: false,
    clickType: this.props.clickType,
    showErrerDialog: false,
    errerDialogTitle: '',
    errerDialogTxt: '',
    showChooseWidgetDialog: false,
  };

  componentDidMount() {
    $('.hap-radio-wrapper').attr('title', '');
    $(document).find('.iconErr').click();
    if (this.state.writeType === 2 && this.state.addRelationControlId) {
      this.loadNewRecordWorksheet(this.state.addRelationControlId);
    }
  }

  componentDidUpdate(prevProps) {
    if (
      this.state.writeObject === 2 &&
      this.state.writeType === 2 &&
      this.state.addRelationControlId &&
      prevProps.relationControls !== this.props.relationControls
    ) {
      this.loadNewRecordWorksheet(this.state.addRelationControlId);
    }
  }

  componentWillUnmount() {
    this.isUnmounted = true;
    this.newRecordRequestVersion = (this.newRecordRequestVersion || 0) + 1;
    if (this.newRecordRequest && this.newRecordRequest.abort) {
      this.newRecordRequest.abort();
    }
  }

  getWriteObjectControls = () =>
    this.state.writeObject !== 1 ? this.props.relationControls || [] : this.state.widgetList;

  loadNewRecordWorksheet = addRelationControlId => {
    const requestVersion = (this.newRecordRequestVersion || 0) + 1;
    this.newRecordRequestVersion = requestVersion;
    if (this.newRecordRequest && this.newRecordRequest.abort) {
      this.newRecordRequest.abort();
    }

    this.newRecordRequest = null;

    const relationControl = this.getWriteObjectControls().find(control => control.controlId === addRelationControlId);

    if (!relationControl || !relationControl.dataSource) {
      this.setState({
        newRecordControls: [],
        newRecordWorksheetInfo: {},
        newRecordControlsLoaded: false,
        newRecordLoading: false,
      });
      return Promise.resolve();
    }

    const request = sheetAjax.getWorksheetInfo({
      worksheetId: relationControl.dataSource,
      getTemplate: true,
      ...(relationControl.appId ? { appId: relationControl.appId } : {}),
    });
    this.newRecordRequest = request;
    this.setState({ newRecordControlsLoaded: false, newRecordLoading: true });

    return Promise.resolve(request)
      .then(data => {
        if (this.isUnmounted || this.newRecordRequestVersion !== requestVersion) return;
        const controls = _.get(data, 'template.controls');

        if (!data.worksheetId || !Array.isArray(controls)) {
          this.setState({
            newRecordControls: [],
            newRecordWorksheetInfo: {},
            newRecordControlsLoaded: false,
            newRecordLoading: false,
          });
          return;
        }

        this.setState({
          newRecordControls: controls,
          newRecordWorksheetInfo: data,
          newRecordControlsLoaded: true,
          newRecordLoading: false,
        });
      })
      .catch(() => {
        if (!this.isUnmounted && this.newRecordRequestVersion === requestVersion) {
          this.setState({
            newRecordControls: [],
            newRecordWorksheetInfo: {},
            newRecordControlsLoaded: false,
            newRecordLoading: false,
          });
        }
      });
  };

  handleAddRelationControlChange = value => {
    this.setState({
      addRelationControlId: value,
      writeControls: [],
      writeControlsClone: [],
      newRecordControls: [],
      newRecordWorksheetInfo: {},
      newRecordControlsLoaded: false,
    });
    return this.loadNewRecordWorksheet(value);
  };

  getControlEffect = it => {
    return isOnlyRead(it.type) ? 1 : it.required ? 3 : 2;
  };

  handDel = (item, isNewRecordDefault = false) => {
    if (isNewRecordDefault) {
      this.setState({
        writeControls: this.state.writeControls.filter(control => control.controlId !== item.controlId),
      });
      return;
    }

    const controls = this.state.writeObject !== 1 ? this.props.relationControls : this.state.widgetList;
    const list = getRealData(
      controls.find(o => o.controlId === item.controlId),
      controls.filter(o => this.state.writeControls.map(it => it.controlId).includes(o.controlId)),
      controls,
      false,
    );
    const ids = list.map(o => o.controlId);
    this.setState({
      writeControls: this.state.writeControls.filter(o => ids.includes(o.controlId)),
    });
  };

  render = () => {
    const {
      btnId,
      workflowType,
      clickType,
      writeControls,
      writeObject,
      relationControl,
      writeType,
      addRelationControlId,
      relationControls,
      setValue,
      updateRelationControl,
    } = this.props;
    return (
      <React.Fragment>
        <Modal
          title={_l('设置填写内容%02060')}
          okText={_l('确定')}
          cancelText={_l('取消')}
          width={630}
          rootClassName={cx('appointDialog', { noOverFlow: this.state.writeType !== 1 })}
          mask={{ closable: true }}
          keyboard
          okDisabled={
            !!(
              (this.state.writeObject === 2 && relationControl === '') ||
              (this.state.writeType === 1 && this.state.writeControls.length <= 0) ||
              (this.state.writeType === 2 && this.state.addRelationControlId === '') ||
              (this.state.writeType === 2 && this.state.newRecordLoading)
            )
          }
          onCancel={() => {
            const value = {
              ...this.props,
              showAppointDialog: false,
              writeObject: writeObject,
              writeType: writeType,
              addRelationControlId: addRelationControlId,
              writeControls: writeControls,
              clickType:
                (writeObject === 2 && relationControl === '') ||
                (writeType === 1 && writeControls.length <= 0) ||
                (writeType === 2 && addRelationControlId === '')
                  ? 1
                  : clickType,
              workflowType: !btnId ? 2 : workflowType,
            };
            setValue(value);
          }}
          onOk={() => {
            if (
              (this.state.writeObject === 2 && relationControl === '') ||
              (this.state.writeType === 1 && this.state.writeControls.length <= 0) ||
              (this.state.writeType === 2 && this.state.addRelationControlId === '')
            ) {
              // alert(_l('请填写新建关联记录'));
              return;
            }

            let nextWriteControls = this.state.writeControls.filter(o => ![52].includes(o.type));

            if (this.state.writeType === 2 && this.state.newRecordControlsLoaded) {
              const validControlIds = getNewRecordDefaultValueControls(this.state.newRecordControls).map(
                control => control.controlId,
              );
              nextWriteControls = nextWriteControls.filter(control => validControlIds.includes(control.controlId));
            }

            const value = {
              ...this.state,
              showAppointDialog: false,
              writeObject: this.state.writeObject,
              writeType: this.state.writeType,
              addRelationControlId: this.state.addRelationControlId,
              writeControls: nextWriteControls,
              workflowType: !btnId ? 2 : workflowType,
            };
            setValue(value);
          }}
          open={this.state.showAppointDialog}
        >
          <AppointDialogContent
            state={this.state}
            relationControl={relationControl}
            relationControls={relationControls}
            cannotRelate={this.props.cannotRelate}
            currentSheetInfo={this.props.currentSheetInfo}
            setState={(value, callback) => this.setState(value, callback)}
            updateRelationControl={updateRelationControl}
            onAddRelationControlChange={this.handleAddRelationControlChange}
            onDelete={this.handDel}
          />
        </Modal>
        {this.state.showErrerDialog && (
          <AppointErrorDialog state={this.state} onClose={() => this.setState({ showErrerDialog: false })} />
        )}
      </React.Fragment>
    );
  };
}

export default AppointDialog;
