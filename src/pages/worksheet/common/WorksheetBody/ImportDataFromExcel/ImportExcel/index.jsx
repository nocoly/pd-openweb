import React from 'react';
import cx from 'classnames';
import Immutable from 'immutable';
import { Icon, Support } from 'ming-ui';
import { Button, Flex, Modal, Select } from 'ming-ui/antd-components';
import appManagementController from 'src/api/appManagement';
import createUploader from 'src/library/plupload/createUploader';
import { UPLOAD_ERROR, UPLOAD_STATUS } from 'src/pages/kc/constant/enum';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import { downloadImportTemplate } from '../downloadImportTemplate';
import './index.less';

const IMPORT_METHOD_SELECT_STYLES = {
  popup: { listItem: { padding: 'var(--hap-select-option-padding)' } },
};
const TEMPLATE_DOWNLOAD_BUTTON_STYLE = { padding: 0, height: 'auto', fontSize: 12, pointerEvents: 'auto' };
const UPLOADING_STATUSES = [UPLOAD_STATUS.QUEUE, UPLOAD_STATUS.UPLOADING];

function isUploadBusy({ fileList, loading }) {
  return loading || fileList.some(file => UPLOADING_STATUSES.includes(file.status));
}

function renderImportMethodOption(option) {
  if (option.value === 'normal') return option.label;

  return (
    <Flex align="center" gap={8} className="worksheetImportTemplateOption">
      <Icon icon="new_excel" />
      <span className="ellipsis">{option.label}</span>
    </Flex>
  );
}

export default class ImportExcel extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      fileList: Immutable.OrderedMap(),
      filePaths: [],
      loading: false,
    };
  }

  componentDidMount() {
    this.initUploader();
  }

  componentDidUpdate(prevProps, prevState) {
    if (isUploadBusy(prevState) !== isUploadBusy(this.state)) {
      this.uploader?.disableBrowse(isUploadBusy(this.state));
    }

    if (prevState.fileList.first()?.status !== this.state.fileList.first()?.status) {
      this.uploader?.refresh();
    }
  }

  setUploadExcelRef = node => {
    this.uploadExcel = node;
    if (node) {
      this.initUploader();
    }
  };

  setSelectFileTriggerRef = node => {
    this.selectFileTrigger = node;
    if (node) {
      this.initUploader();
    }
  };

  initUploader = () => {
    if (this.uploader || !this.selectFileTrigger || !this.uploadExcel) {
      return;
    }

    const comp = this;
    const isTemplateFile = !!this.props.isTemplateFile;
    this.uploader = createUploader({
      runtimes: 'html5',
      max_file_count: 1,
      multi_selection: false,
      browse_button: this.selectFileTrigger,
      drop_element: this.uploadExcel,
      max_file_size: '10mb',
      bucket: 3,
      chunk_size: '10mb',
      type: isTemplateFile ? 34 : 8,
      filters: {
        mime_types: [{ title: 'Excel files', extensions: isTemplateFile ? 'xlsx,xls,csv' : 'xlsx,xls,xlsm,csv' }],
        max_file_size: '10mb',
        prevent_duplicates: false,
      },
      error_callback(errorType) {
        if (errorType === UPLOAD_ERROR.TOO_MANY_FILES) {
          alert(_l('只允许上传单个文件'), 2);
        }
      },
      init: {
        FilesAdded(up, files) {
          if (!files.length) return;
          // 选中新文件后再替换旧文件，取消文件选择不会丢失已上传的结果。
          comp.state.fileList.keySeq().forEach(id => up.removeFile(id));
          const file = files[0];
          const fileList = Immutable.OrderedMap().set(file.id, {
            name: file.name,
            relativePath: file.getSource().relativePath,
            loaded: file.loaded,
            size: file.size,
            status: file.mdUploadErrorType ? UPLOAD_STATUS.ERROR : UPLOAD_STATUS.QUEUE,
            errorText: '',
          });

          comp.setState({ fileList, filePaths: [], dragOver: false });
        },
        FilesRemoved(up, files) {
          comp.setState(previous => {
            const fileList = files.reduce((list, file) => list.delete(file.id), previous.fileList);
            return { fileList, filePaths: fileList.size ? previous.filePaths : [] };
          });
        },
        Error(up, err, errTip) {
          if (err.code === window.plupload.FILE_SIZE_ERROR) {
            if (!err.uploadErrorHandled) {
              alert(_l('单个文件大小超过10MB，无法支持上传'), 2);
            }
          } else {
            if (!err.uploadErrorHandled) {
              alert(_l('上传失败，请稍后再试。'), 2);
            }
          }

          if (!comp.state.fileList.has(err.file?.id)) return;
          const fileList = comp.state.fileList.update(err.file.id, fileItem => ({
            ...fileItem,
            errorText: errTip,
            status: UPLOAD_STATUS.ERROR,
          }));
          comp.setState({ fileList });
        },
        UploadProgress(up, file = {}) {
          if (!comp.state.fileList.has(file.id)) return;
          const fileList = comp.state.fileList.update(file.id, fileItem => ({
            ...fileItem,
            loaded: file.loaded,
            status: UPLOAD_STATUS.UPLOADING,
          }));

          comp.setState({ fileList });
        },
        FileUploaded(up, file, info) {
          if (!comp.state.fileList.has(file.id)) return;
          const { fsize } = info.response;
          // 模板使用 GetUploadToken 返回的 key 和 serverName，上传回包的 serverName 可能为字符串 "null"。
          const key = isTemplateFile ? file.key : info.response.key;
          const filePath = isTemplateFile
            ? `${file.serverName}${key}`
            : md.global.FileStoreConfig.documentHost + '/' + key;
          const filePaths = [
            {
              id: filePath,
              type: 1,
              name: file.name,
              key,
              size: fsize || file.size,
            },
          ];
          const fileList = comp.state.fileList.update(file.id, fileItem => ({
            ...fileItem,
            status: UPLOAD_STATUS.COMPLETE,
            name: file.name,
            ext: file.name.split('.').pop(),
            path: filePath,
          }));

          comp.setState({ fileList, filePaths });
        },
      },
    });
  };

  componentWillUnmount() {
    if (this.uploader) {
      this.uploader.destroy();
      this.uploader = null;
    }
  }

  cancelUpload = id => {
    if (!this.uploader.removeFile(id)) {
      alert(_l('取消失败'), 3);
    }
  };

  retryUpload = id => {
    const selectFile = this.state.fileList.get(id);

    if (!selectFile.isRef) {
      const up = this.uploader;
      const file = up.getFile(id);
      this.setState({
        fileList: this.state.fileList.set(id, { ...selectFile, status: UPLOAD_STATUS.QUEUE, errorText: '' }),
      });
      up.trigger('Retry', file);
    }
  };

  onNext = async () => {
    if (this.previewPending) return;
    const { hideUploadExcel, worksheetId, template, isTemplateFile, onError, extendOptions } = this.props;
    const file = this.state.filePaths[0];
    if (!file || file.type !== 1) return;
    const { masterSheetId, masterWorksheetId, rowId, controlId } = extendOptions || {};
    const filePath = file.id;
    const isCurrentFile = () =>
      this.state.filePaths[0] === file &&
      this.props.worksheetId === worksheetId &&
      this.props.template?.id === template?.id;

    this.previewPending = true;
    this.setState({ loading: true });

    try {
      const token = await appManagementController.getToken(
        {
          tokenType: 10,
          worksheetId,
          filePath,
          masterWorksheetId: masterWorksheetId || masterSheetId,
          rowId,
          controlId,
        },
        { silent: true },
      );
      if (!isCurrentFile()) return;
      const data = await window.mdyAPI(
        '',
        '',
        {
          token,
          filePath,
          fileId: '',
          worksheetId,
          accountId: md.global.Account.accountId,
          ...(template ? { templateId: template.id } : {}),
        },
        {
          ajaxOptions: {
            type: 'GET',
            url: `${md.global.Config.WorksheetDownUrl}/ExportExcel/GetPreviewExcel`,
          },
          customParseResponse: true,
        },
      );
      if (!isCurrentFile()) return;
      if (data?.status !== 1 && data?.resultCode !== 1) {
        const message = data?.message || _l('文件解析失败');

        if (template && onError) {
          onError(message);
        } else {
          alert(message, 2);
        }

        return;
      }

      if (!Array.isArray(data.data) || !data.data.some(item => item.rows?.length)) {
        alert(_l('没有可以导入的表'), 2);
        return;
      }

      const fileInfo = {
        token,
        filePath,
        fileId: '',
        fileName: file.name,
        ...(isTemplateFile ? { fileKey: file.key, fileSize: file.size } : {}),
      };
      hideUploadExcel(data.data, fileInfo, data.message);
    } catch (error) {
      if (isCurrentFile()) {
        alertIfNotUnauthorized(error, _l('导入失败，请稍后重试'), 2);
      }
    } finally {
      this.previewPending = false;
      this.setState({ loading: false });
    }
  };

  render() {
    const {
      hideUploadExcel,
      isTemplateFile,
      template,
      templates = [],
      allowNormalImport = true,
      onlyTemplateRequired,
      onTemplateChange,
    } = this.props;
    const { fileList } = this.state;
    const file = fileList.first();
    const fileId = fileList.keySeq().first();
    const uploading = !!file && UPLOADING_STATUSES.includes(file.status);
    const uploadFailed = file?.status === UPLOAD_STATUS.ERROR;
    const showNoTemplateImport = !isTemplateFile && !templates.length;
    const worksheetExcelImportDataLimitCount = md.global.SysSettings.worksheetExcelImportDataLimitCount || 20000;
    const normalDescription = _l(
      '支持10MB以内的xls、xlsx、csv文件, 最大行数不超过%0行，列数不超过200列；导入多选类型的控件，请确保Excel字段内各个选项/人员用“，”隔开；导入地区控件，省市县之间以“/”隔开，如：江西省/上饶市/铅山县，如填写的地区格式没有“/”，则会按照名称精准匹配',
      worksheetExcelImportDataLimitCount,
    );

    return (
      <Modal
        rootClassName="workSheetUploadExcel workSheetUploadExcelUnified"
        open
        mask={{ closable: false }}
        keyboard
        title={
          <React.Fragment>
            <div>
              {isTemplateFile
                ? _l('新建导入模板')
                : showNoTemplateImport
                  ? _l('数据导入 - 上传Excel')
                  : _l('数据导入 - 上传Excel（1/3）')}
            </div>
          </React.Fragment>
        }
        width={960}
        styles={{ container: { height: 560 } }}
        footer={null}
        onCancel={() => hideUploadExcel()}
      >
        <div className="uploadExcelBody flexColumn h100">
          {onlyTemplateRequired && !template && (
            <div className="colorError mBottom16">{_l('暂无可用的导入模板，请联系应用管理员')}</div>
          )}
          {!isTemplateFile && !!templates.length && (
            <div className="mBottom16">
              <div className="mBottom8 textSecondary">{_l('导入方式')}</div>
              <Select
                className="w100"
                styles={IMPORT_METHOD_SELECT_STYLES}
                value={template?.id || 'normal'}
                options={[
                  ...(allowNormalImport ? [{ value: 'normal', label: _l('普通导入') }] : []),
                  {
                    label: _l('模版导入'),
                    options: templates.map(item => ({ value: item.id, label: item.name })),
                  },
                ]}
                optionRender={renderImportMethodOption}
                labelRender={renderImportMethodOption}
                onChange={onTemplateChange}
                suffixIcon={
                  template?.downloadUrl ? (
                    <Flex align="center" gap={8}>
                      <Button
                        type="link"
                        style={TEMPLATE_DOWNLOAD_BUTTON_STYLE}
                        onMouseDown={event => {
                          event.preventDefault();
                          event.stopPropagation();
                        }}
                        onKeyDown={event => event.stopPropagation()}
                        onClick={event => {
                          event.stopPropagation();
                          downloadImportTemplate(this.props.worksheetId, template.id);
                        }}
                      >
                        {_l('下载模板')}
                      </Button>
                      <Icon icon="expand_more" className="Font18" />
                    </Flex>
                  ) : undefined
                }
              />
            </div>
          )}
          <div
            ref={this.setUploadExcelRef}
            className="uploadExcel flexColumn flex"
            onDragOver={() => this.setState({ dragOver: true })}
            onDragLeave={() => this.setState({ dragOver: false })}
            onDrop={() => this.setState({ dragOver: false })}
            onDropCapture={event => {
              if (isUploadBusy(this.state)) {
                event.preventDefault();
                event.stopPropagation();
              }
            }}
          >
            <div className="optionContent">
              <Flex vertical align="center" justify="center" gap={16} className="dropContainer unifiedDropContainer">
                <Icon icon="new_excel" className={cx('templateExcelIcon', { hasUploadFile: !!file })} />
                <div className={cx({ uploadedFileName: !!file })} title={file?.name}>
                  {file
                    ? file.name
                    : this.state.dragOver
                      ? _l('松开鼠标开始上传')
                      : isTemplateFile
                        ? _l('支持5MB以内的xls、xlsx、csv文件')
                        : _l('支持10MB以内的xls、xlsx、csv文件')}
                </div>
                {uploadFailed && <div className="textError">{file.errorText || _l('上传失败，请重新上传')}</div>}
                <Flex align="center" gap={8}>
                  <Button
                    ref={this.setSelectFileTriggerRef}
                    color="primary"
                    variant="outlined"
                    shape="round"
                    loading={uploading}
                    disabled={isUploadBusy(this.state)}
                  >
                    {uploading ? _l('上传中') : file ? _l('重新上传') : _l('上传文件')}
                  </Button>
                  {uploading && (
                    <Button type="text" onClick={() => this.cancelUpload(fileId)}>
                      {_l('取消')}
                    </Button>
                  )}
                  {uploadFailed && (
                    <Button type="link" onClick={() => this.retryUpload(fileId)}>
                      {_l('重试')}
                    </Button>
                  )}
                </Flex>
              </Flex>
            </div>
          </div>
          {!isTemplateFile && (
            <div className="noTemplateDescription Font13 textTertiary">
              {normalDescription}
              <Support type={3} href="https://help.mingdao.com/worksheet/import-excel-data" text={_l('使用帮助')} />
            </div>
          )}
          <div className="buttons">
            <Button
              type="primary"
              loading={
                this.state.loading ||
                fileList.filter(item => item.status === UPLOAD_STATUS.UPLOADING || item.status === UPLOAD_STATUS.QUEUE)
                  .size > 0
              }
              disabled={
                (onlyTemplateRequired && !template) ||
                !fileList.size ||
                fileList.filter(item => item.status !== UPLOAD_STATUS.COMPLETE).size > 0
              }
              onClick={this.onNext}
            >
              {_l('下一步')}
            </Button>
          </div>
        </div>
      </Modal>
    );
  }
}
