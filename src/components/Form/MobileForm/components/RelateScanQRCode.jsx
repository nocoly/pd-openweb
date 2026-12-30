import React, { Component } from 'react';
import _ from 'lodash';
import PropTypes from 'prop-types';
import publicWorksheetAjax from 'src/api/publicWorksheet';
import sheetAjax from 'src/api/worksheet';
import { getCurrentValue } from 'src/components/Form/core/formUtils';
import { compatibleMDJS } from 'src/utils/services/project';
import { getSubListRelationParams } from 'src/utils/services/worksheet/access';
import ScanQRCode from './ScanQRCode';

export default class Widgets extends Component {
  static propTypes = {
    projectId: PropTypes.string,
    onChange: PropTypes.func,
    children: PropTypes.element,
    parentWorksheetId: PropTypes.string, // 来源主表
    masterRowId: PropTypes.string, // 来源主记录；新建记录时尚无 ID
    getType: PropTypes.number, // 请求来源：7 普通关联、27 草稿关联、32 快速筛选
    relationViewId: PropTypes.string, // 快速筛选所在主列表的视图
    pageId: PropTypes.string, // 自定义页面 ID
    filterGroupId: PropTypes.string, // 自定义页面筛选组件 ID
    getRowFilterControls: PropTypes.func, // 可选：返回完整扫码行筛选，false 表示不可读取
  };

  // 关联记录关联成功将当前关联数据通过js sdk返回给APP
  handleScanRelationLoaded = ({ enumDefault, controlId, controlName, title, rowId, type, msg }) => {
    if (enumDefault !== 2) {
      return;
    }

    compatibleMDJS('scanRelationLoaded', {
      cid: controlId,
      cname: controlName,
      relation: _.includes(['2', '3'], type)
        ? {}
        : {
            title: title, //关联记录的标题, 注意转换为纯文本提供
            rowId: rowId, //关联记录的Id
          },
      error: !type
        ? undefined
        : {
            type, //"1": 无数据, "2": 不在关联范围内,
            msg, // 对应描述
          },
    });
  };

  getRowById = ({ appId, worksheetId, rowId }) => {
    const {
      filterControls = [],
      parentWorksheetId,
      masterRowId,
      getType = 7,
      relationViewId,
      pageId,
      filterGroupId,
      control = {},
      relateRecordIds = [],
      getRowFilterControls,
    } = this.props;
    const { controlId, controlName, enumDefault } = control;
    const rowFilterControls = getRowFilterControls
      ? getRowFilterControls(rowId)
      : [
          ...filterControls,
          {
            controlId: 'rowid',
            dataType: 2,
            spliceType: 1,
            filterType: 2,
            dynamicSource: [],
            values: [rowId],
          },
        ];

    if (rowFilterControls === false) {
      if (window.isMingDaoApp) {
        this.handleScanRelationLoaded({
          controlId,
          controlName,
          enumDefault,
          title: '',
          rowId: '',
          type: '2',
          msg: _l('无法关联，此记录不在可关联的范围内'),
        });
      } else {
        alert(_l('无法关联，此记录不在可关联的范围内'), 3);
      }

      return false;
    }

    const getFilterRowsPromise = window.isPublicWorksheet
      ? publicWorksheetAjax.getRelationRows
      : sheetAjax.chooseRelationRows;
    return getFilterRowsPromise({
      appId,
      worksheetId,
      filterControls: rowFilterControls,
      relationWorksheetId: parentWorksheetId,
      ...getSubListRelationParams(control, getType),
      // 普通扫码关联验证来源主记录及关联字段，扫码目标 rowId 仅用于筛选。
      ...(!window.isPublicWorksheet && [7, 27].includes(getType) ? { masterRowId, relationControId: controlId } : {}),
      ...(!window.isPublicWorksheet && getType === 32
        ? { relationViewId, ...(pageId ? { pageId, filterGroupId } : {}) }
        : {}),
      getType,
      status: 1,
      searchType: 1,
      controlId,
    }).then(result => {
      const row = _.find(result.data, { rowid: rowId });

      if (row) {
        const titleControl = _.find(_.get(control, 'relationControls'), i => i.attribute === 1) || {};
        const nameValue = titleControl ? row[titleControl.controlId] : undefined;

        if (!_.includes(relateRecordIds, row.rowid)) {
          this.props.onChange(row);
        }

        this.handleScanRelationLoaded({
          controlId,
          controlName,
          enumDefault,
          title: getCurrentValue(titleControl, nameValue, { type: 2 }),
          rowId: row.rowid,
          type: _.includes(relateRecordIds, row.rowid) ? '3' : undefined,
        });
        return true;
      } else {
        if (window.isMingDaoApp) {
          this.handleScanRelationLoaded({
            controlId,
            controlName,
            enumDefault,
            title: '',
            rowId: '',
            type: '2',
            msg: _l('无法关联，此记录不在可关联的范围内'),
          });
          return false;
        }

        alert(_l('无法关联，此记录不在可关联的范围内'), 3);
        return false;
      }
    });
  };
  handleRelateRow = content => {
    const currentWorksheetId = this.props.worksheetId;
    const { controlId, controlName, enumDefault } = _.get(this.props, 'control') || {};

    if (content.includes('worksheetshare') || content.includes('public/record')) {
      const shareId = (content.match(/\/worksheetshare\/(.*)/) || content.match(/\/public\/record\/(.*)/))[1];
      return sheetAjax
        .getShareInfoByShareId({
          shareId,
        })
        .then(result => {
          result = result.data || {};
          if (currentWorksheetId === result.worksheetId) {
            return this.getRowById(result);
          } else {
            if (window.isMingDaoApp) {
              this.handleScanRelationLoaded({
                controlId,
                controlName,
                enumDefault,
                title: '',
                rowId: '',
                type: '2',
                msg: _l('无法关联，此记录不在可关联的范围内'),
              });
              return false;
            }

            alert(_l('无法关联，此记录不在可关联的范围内'), 3);
            return false;
          }
        });
    } else {
      const result = content.match(/(?:^|\/)app\/([^/?#]+)\/([^/?#]+)\/(?:([^/?#]+)\/)?row\/([^/?#]+)\/?(?:[?#].*)?$/);

      if (result) {
        // eslint-disable-next-line no-unused-vars -- 保留现有解构结构，viewId 不参与扫码关联查询
        const [, appId, worksheetId, viewId, rowId] = result;
        const { scanlink } = _.get(this.props, 'control.advancedSetting') || {};

        if (appId && worksheetId && rowId) {
          if (scanlink !== '1') {
            return false;
          }

          if (currentWorksheetId === worksheetId) {
            return this.getRowById({
              appId,
              worksheetId,
              rowId,
            });
          } else {
            if (window.isMingDaoApp) {
              this.handleScanRelationLoaded({
                controlId,
                controlName,
                enumDefault,
                title: '',
                rowId: '',
                type: '2',
                msg: _l('无法关联，此记录不在可关联的范围内'),
              });
              return false;
            }

            alert(_l('无法关联，此记录不在可关联的范围内'), 3);
            return false;
          }
        } else {
          return this.props.onOpenRecordCardListDialog(content);
        }
      } else {
        return this.props.onOpenRecordCardListDialog(content);
      }
    }
  };
  render() {
    const { className, projectId, children, control } = this.props;
    return (
      <ScanQRCode
        className={className}
        projectId={projectId}
        control={control}
        disablePhoto={control.strDefault.split('')[1] === '1'}
        onScanQRCodeResult={this.handleRelateRow}
      >
        {children}
      </ScanQRCode>
    );
  }
}
