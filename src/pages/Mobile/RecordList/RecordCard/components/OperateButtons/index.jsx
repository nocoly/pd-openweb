import React, { memo, useContext, useEffect, useState } from 'react';
import _ from 'lodash';
import styled from 'styled-components';
import MobileSheetContext from 'mobile/RecordList/MobileSheetContext';
import { useGeneratePdf } from 'worksheet/common/PrintQrBarCode/GeneratingPdf';
import { useBuriedUpgradeVersionDialog } from 'src/components/upgradeVersion';
import { filterButtonBySheetSwitchPermit } from 'src/pages/worksheet/common/filterButtonBySheetSwitchPermit';
import { getCoverStyle } from 'src/pages/worksheet/common/ViewConfig/utils';
import { getTitleTextFromControls } from 'src/utils/domain/control/display';
import { getSheetOperatesButtons, getSheetOperatesButtonsStyle } from 'src/utils/domain/worksheet/helpers';
import { emitter } from 'src/utils/platform/browser/dom';
import CustomButtons from '../CustomButtons';
import MoreButtonPopup from '../MoreButtonPopup';
import { filterPrintButton, getRowDetail, getVisibleButtons, setAttrToButtons } from './util';

const OperateButtonsWrapper = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  padding: ${props => (props.$showType === 'icon' ? '0 0 10px' : '0 12px 10px')};
  ${({ $coverCid, $coverPosition, $coverFillType }) =>
    $coverCid && ($coverPosition === '1' || $coverPosition === '0') && $coverFillType === 0 && `padding-top: 10px;`}
  ${props => props.$colorType !== '0' && 'padding-top: 10px;'}
  ${props => props.$showType === 'standard' && 'gap: 5px;'}
`;

const OperateButtons = props => {
  const { row = {}, onDeleteSuccess, updateRow } = props;
  const context = useContext(MobileSheetContext);
  const {
    base,
    view = {},
    sheetButtons,
    printList,
    sheetSwitchPermit,
    controls,
    worksheetInfo,
    buttonsCheckStatus = {},
    appDetail,
  } = context || {};

  const { viewId, viewType, advancedSetting = {}, coverCid } = view;
  const { coverFillType, coverPosition } = getCoverStyle(view);
  const isGroupView = viewType === 1 || advancedSetting.groupsetting;
  const [btnDisable, setBtnDisable] = useState({});
  const { open: openBuriedUpgradeVersionDialog, holder: upgradeVersionHolder } = useBuriedUpgradeVersionDialog();
  const { open: openGeneratePdf, holder: generatePdfHolder } = useGeneratePdf();
  const rowId = row.rowid;

  // 流程执行结束（成功/失败）后解除本行按钮的点击态；能否再次点击仍由刷新后的 buttonsCheckStatus 决定。
  // 像「界面推送」这类不写记录的流程执行完后行数据不变，不监听推送按钮会一直置灰。
  useEffect(() => {
    if (!rowId) return;

    const handleRecordWorkflowUpdate = ({ recordId, status } = {}) => {
      // status 1 为执行中，非终态不解除
      if (status === 1 || !_.includes(String(recordId || '').split(','), rowId)) return;

      setBtnDisable({});
    };

    emitter.on('RECORD_WORKFLOW_UPDATE', handleRecordWorkflowUpdate);
    return () => emitter.off('RECORD_WORKFLOW_UPDATE', handleRecordWorkflowUpdate);
  }, [rowId]);

  if (_.isEmpty(context)) return null;

  let buttons = getSheetOperatesButtons(view, {
    buttons: sheetButtons,
    printList,
  });
  buttons = filterButtonBySheetSwitchPermit(buttons, sheetSwitchPermit, viewId, row);
  if (_.isObject(buttonsCheckStatus)) {
    const applyButtonCheckStatus = button => {
      if (button.type === 'group_ref') {
        return {
          ...button,
          buttons: (button.buttons || []).map(applyButtonCheckStatus),
        };
      }

      return {
        ...button,
        disabled: button.type === 'custom_button' && !buttonsCheckStatus[`${row.rowid}-${button.btnId}`],
      };
    };

    buttons = buttons.map(applyButtonCheckStatus);
  }

  buttons = filterPrintButton(buttons);
  const operatesButtonsStyle = getSheetOperatesButtonsStyle(view);
  const { visibleNum, style } = operatesButtonsStyle;

  const disableCustomButton = (btnId, status = true) => {
    setBtnDisable(old => ({ ...old, [btnId]: status }));
  };

  buttons = setAttrToButtons({
    buttons,
    row,
    operatesButtonsStyle,
    context,
    onDeleteSuccess,
    disableCustomButton,
    appDetail,
    openGeneratePdf,
    openBuriedUpgradeVersionDialog,
  });
  buttons = buttons.filter(button => button.type !== 'group_ref' || !_.isEmpty(button.buttons));
  const showMore = visibleNum < buttons.length;
  // 没有按钮，不显示
  if (!buttons.length) return null;

  const visibleButtons = getVisibleButtons(buttons, visibleNum);
  const morePopupTitle = getTitleTextFromControls(controls, row);

  const handleUpdateRecord = async () => {
    // 看板视图、表格或画廊有分组时不执行更新
    if (isGroupView) return;
    try {
      const recordId = row.rowid;
      const res = await getRowDetail({
        recordId,
        viewId,
        worksheetId: worksheetInfo.worksheetId,
      });
      const rowData = JSON.parse(res.rowData);
      updateRow({ recordId, rowData, isViewData: res.isViewData });
    } catch (error) {
      console.log('error', error);
    }
  };

  return (
    <OperateButtonsWrapper
      $showType={style}
      $coverCid={coverCid}
      $coverPosition={coverPosition}
      $coverFillType={coverFillType}
      $colorType={advancedSetting.colortype}
    >
      {generatePdfHolder}
      {upgradeVersionHolder}
      <CustomButtons
        isInCard
        showMore={showMore}
        buttons={visibleButtons}
        showType={style}
        row={row}
        view={view}
        {...base}
        btnDisable={btnDisable}
        worksheetInfo={worksheetInfo}
        onButtonClick={disableCustomButton}
        updateRecord={handleUpdateRecord}
      />
      <MoreButtonPopup title={morePopupTitle} showMore={showMore} showType={style} row={row}>
        <CustomButtons
          showMore={showMore}
          buttons={buttons}
          showType={style}
          row={row}
          view={view}
          {...base}
          btnDisable={btnDisable}
          worksheetInfo={worksheetInfo}
          onButtonClick={disableCustomButton}
          updateRecord={handleUpdateRecord}
        />
      </MoreButtonPopup>
    </OperateButtonsWrapper>
  );
};

export default memo(OperateButtons);
