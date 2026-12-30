import React, { Component, Fragment } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import PropTypes from 'prop-types';
import { v4 as uuidv4 } from 'uuid';
import { Icon } from 'ming-ui';
import attachmentApi from 'src/api/attachment';
import worksheetApi from 'src/api/worksheet';
import { UploadFileWrapper } from 'mobile/components/AttachmentFiles';
import { checkFileAvailable } from 'src/components/UploadFiles/utils';
import { permitList } from 'src/utils/domain/control/formEnum';
import { controlState } from 'src/utils/domain/control/state';
import { isOpenPermit } from 'src/utils/domain/permission/worksheet';
import RegExpValidator from 'src/utils/domain/validation/expression';
import { compatibleMDJS } from 'src/utils/services/project';
import { getRowGetType } from 'src/utils/services/worksheet/access';
import Files from '../../../components/Files';
import { shouldLoadAttachmentDetails } from '../../../components/Files/utils';
import { checkValueByFilterRegex } from '../../../core/formUtils';
import { getCurrentPos } from '../../../core/mapUtils';
import './index.less';

export default class Widgets extends Component {
  static propTypes = {
    disabled: PropTypes.bool,
    renderAsRecordInfo: PropTypes.bool,
    advancedSetting: PropTypes.object,
    flag: PropTypes.string,
    value: PropTypes.any,
    from: PropTypes.number,
    projectId: PropTypes.string,
    appId: PropTypes.string,
    worksheetId: PropTypes.string,
    viewId: PropTypes.string,
    recordId: PropTypes.string,
    controlId: PropTypes.string,
    controlName: PropTypes.string,
    isDraft: PropTypes.bool,
    masterData: PropTypes.shape({
      worksheetId: PropTypes.string,
      recordId: PropTypes.string,
      controlId: PropTypes.string,
    }),
    instanceId: PropTypes.string,
    workId: PropTypes.string,
    formData: PropTypes.array,
    enumDefault: PropTypes.number,
    enumDefault2: PropTypes.number,
    strDefault: PropTypes.string,
    hint: PropTypes.string,
    otherSheetControlType: PropTypes.number,
    customButton: PropTypes.shape({}),
    onChange: PropTypes.func,
  };

  constructor(props) {
    super(props);
    const showtype = _.get(props, 'advancedSetting.showtype') || '1';
    this.state = {
      value: props.value,
      loading: shouldLoadAttachmentDetails(props.value),
      downloadAllLoading: false,
      showType: showtype === '0' ? '1' : showtype,
      mingdaoAppUploading: 0,
      mingdaoAppError: 0,
      mobileFiles: [],
      knowledgeAtts: [],
      gettingLocation: false,
      temporaryAttachments: [],
    };
    this.mobileFileRef = {};
    this._isUnmounted = false;
  }

  componentDidMount() {
    if (this.state.loading) {
      this.loadAttachments();
    }
  }

  get allowUpload() {
    return (this.props.advancedSetting?.allowupload || '1') === '1';
  }

  componentDidUpdate(prevProps) {
    if (prevProps !== this.props) {
      if (prevProps.flag !== this.props.flag) {
        const initMobileFiles = {
          mobileFiles: [],
          temporaryAttachments: [],
          knowledgeAtts: [],
        };
        this.setState({
          // 仅刷新表单时保留已加载的详情；附件 ID 变化仍由下方逻辑重新加载。
          value: shouldLoadAttachmentDetails(this.props.value) ? this.state.value : this.props.value,
          ...initMobileFiles,
        });
      }

      if (this.props.value !== prevProps.value) {
        if (shouldLoadAttachmentDetails(this.props.value)) {
          this.loadAttachments(this.props);
        } else {
          this.setState({
            value: this.props.value,
          });
        }
      }
    }

    const { temporaryAttachments } = this.state;
    if (!temporaryAttachments.length || prevProps.flag !== this.props.flag) return;
    if (this.props.disabled || !this.allowUpload) {
      this.setState({ temporaryAttachments: [] });
    } else if (temporaryAttachments.every(file => !('progress' in file))) {
      this.setState({ temporaryAttachments: [] });
      this.filesChanged(temporaryAttachments, 'attachments', true);
    }
  }

  componentWillUnmount() {
    this._isUnmounted = true;
  }

  loadAttachments(props) {
    const { value, worksheetId, recordId, controlId, isDraft, masterData, instanceId, workId } = props || this.props;
    let fileIds = [];

    try {
      fileIds = JSON.parse(value).map(f => f.fileId);
    } catch (err) {
      console.log(err);
      this.setState({ loading: false, value: '' });
    }

    const args = {
      callSource: instanceId || workId ? 2 : 1,
      fileIds,
      worksheetId,
      rowId: recordId,
      controlId,
      masterWorksheetId: _.get(masterData, 'worksheetId'),
      masterRowId: _.get(masterData, 'recordId'),
      masterControlId: _.get(masterData, 'controlId'),
      instanceId,
      workId,
    };

    if (window.shareState && window.shareState.shareId) {
      args.shareId = window.shareState.shareId;
      args.type =
        window.shareState.isPublicRecord || window.shareState.isPublicView || window.shareState.isPublicPage
          ? 3
          : window.shareState.isPublicForm || window.shareState.isPublicQuery
            ? 11
            : 14;
    }

    if (isDraft) {
      args.type = 21;
    }

    attachmentApi
      .getAttachmentToList(args)
      .then(data => {
        this.setState({ loading: false, value: JSON.stringify(data) });
      })
      .catch(() => {
        this.setState({ loading: false, value: '' });
      });
  }

  id = uuidv4();

  filesChanged = (files, key, append = false) => {
    const enumDefault = this.props.enumDefault || 3;
    this.setState(
      prev => {
        const value = JSON.parse(prev.value || '[]');
        const isArray = _.isArray(value);

        const newValue = {
          attachments: isArray ? [] : value.attachments || [],
          knowledgeAtts: isArray ? [] : value.knowledgeAtts || [],
          attachmentData: isArray ? value : value.attachmentData || [],
        };

        const nextFiles = append ? newValue[key].concat(files) : files;
        newValue[key] = nextFiles.map(file => ({ ...file }));

        // 补充 index
        if ([2, 3].includes(enumDefault)) {
          // 旧的在前
          newValue.attachmentData.forEach((data, index) => {
            data.index = index;
          });
          newValue.attachments.forEach((data, index) => {
            data.index = newValue.attachmentData.length + index;
          });
          newValue.knowledgeAtts.forEach((data, index) => {
            data.index = newValue.attachmentData.length + newValue.attachments.length + index;
          });
        } else {
          // 新的在前
          newValue.attachments.forEach((data, index) => {
            data.index = index;
          });
          newValue.knowledgeAtts.forEach((data, index) => {
            data.index = newValue.attachments.length + index;
          });
          newValue.attachmentData.forEach((data, index) => {
            data.index = newValue.attachments.length + newValue.knowledgeAtts.length + index;
          });
        }

        const nextValue =
          newValue.attachments.length + newValue.knowledgeAtts.length + newValue.attachmentData.length === 0
            ? ''
            : JSON.stringify(newValue);

        return { value: nextValue };
      },
      () => {
        this.props.onChange(this.state.value);
      },
    );
  };

  filesChangedAll = files => {
    const { attachments, knowledgeAtts, attachmentData } = files;
    const newValue = {};

    newValue.attachments = attachments;
    newValue.knowledgeAtts = knowledgeAtts;
    newValue.attachmentData = attachmentData;

    const nextValue =
      newValue.attachments.length + newValue.knowledgeAtts.length + newValue.attachmentData.length === 0
        ? ''
        : JSON.stringify(newValue);

    this.setState({ value: nextValue });
    this.props.onChange(nextValue);
  };

  checkValueByFilterRegex = name => {
    const { advancedSetting, formData, recordId } = this.props;
    return checkValueByFilterRegex({ advancedSetting }, RegExpValidator.getNameOfFileName(name), formData, recordId);
  };

  /**
   * 编辑明道附件名称
   */

  handleAttachmentName = (id, newName, data) => {
    const value = JSON.parse(this.state.value || '[]');
    const isArray = _.isArray(value);
    const error = this.checkValueByFilterRegex(newName);

    if (error) {
      alert(error, 2);
      return;
    }

    const newValue = {
      attachments: isArray ? [] : value.attachments,
      knowledgeAtts: isArray ? [] : value.knowledgeAtts,
      attachmentData: isArray ? value : value.attachmentData,
    };

    const files = newValue.attachmentData.map(item => {
      if (item.fileID === id) {
        item.originalFilename = newName;
      }

      return item;
    });

    newValue.attachmentData = files;

    this.setState({
      value: JSON.stringify(newValue),
    });

    const { appId, worksheetId, viewId, recordId, controlId, from } = this.props;

    worksheetApi
      .editAttachmentName({
        ...data,
        fileId: id,
        fileName: newName,
        appId,
        worksheetId,
        viewId,
        controlId,
        rowId: recordId,
        checkView: true,
        getType: data.workId ? 9 : getRowGetType(from),
      })
      .then(data => {
        if (data.resultCode !== 1) {
          alert(_l('修改失败'), 2);
        }
      });
  };

  mingDaoAppChooseImage = () => {
    const { mingdaoAppError, knowledgeAtts = [], mobileFiles = [] } = this.state;
    const { projectId, appId, worksheetId, controlId, formData, advancedSetting } = this.props;
    const control = _.find(formData, { controlId }) || {};
    let h5watermark = '';

    if (!mingdaoAppError && advancedSetting.h5watermark) {
      const h5watermarkArr = advancedSetting.h5watermark.split('$');
      const data = formData.filter(v => _.includes([2, 3, 4, 5, 6, 8, 15, 16, 46], v.type));

      h5watermark = h5watermarkArr
        .map(item => {
          const c = _.find(data, v => v.controlId === item);
          return _.includes(['user', 'time', 'address', 'xy'], item) ? `$${item}$` : c ? c.value : item;
        })
        .join('');
    }

    const count = advancedSetting.maxcount
      ? Number(advancedSetting.maxcount) - knowledgeAtts.length - mobileFiles.length
      : undefined;

    compatibleMDJS(
      mingdaoAppError ? 'showUploadingImage' : 'chooseImage',
      mingdaoAppError
        ? {
            sessionId: this.sessionId,
          }
        : {
            sessionId: this.sessionId,
            knowledge: true,
            worksheetId,
            appId,
            projectId,
            control,
            watermark: advancedSetting.watermark,
            h5watermark,
            count,
            checkValueByFilterRegex: this.checkValueByFilterRegex,
            success: res => {
              // 传入的sessionId 为空时, 由App随机生成, 每个sessionId 对应App中一个文件管理器
              this.sessionId = res.sessionId;
              const { error, uploading, completed = [] } = res;
              // 上传中数量
              this.setState({ mingdaoAppUploading: uploading });
              // 出错数量
              this.setState({ mingdaoAppError: error });
              // 有成功上传的文件就会返回

              const isAvailable = checkFileAvailable(
                advancedSetting,
                completed,
                knowledgeAtts.length + mobileFiles.length,
              );

              if (!isAvailable && _.isUndefined(count) && count <= 0) {
                return;
              }

              if (completed) {
                const attrs = completed.filter(v => v.refId);
                const nomalAttrs = completed.filter(v => !v.refId);

                if (attrs.length) {
                  this.setState(
                    prev => ({
                      knowledgeAtts: _.uniqBy(prev.knowledgeAtts.concat(attrs), 'fileID').map(item => ({
                        allowDown: item.allowDown,
                        fileExt: item.fileExt,
                        fileID: item.fileID,
                        fileSize: item.fileSize,
                        originalFileName: item.originalFileName,
                        refId: item.refId,
                        viewUrl: item.viewUrl,
                      })),
                    }),
                    () => {
                      this.filesChanged(this.state.knowledgeAtts, 'knowledgeAtts');
                    },
                  );
                }

                if (nomalAttrs.length) {
                  this.setState(
                    prev => ({
                      mobileFiles: _.uniqBy(prev.mobileFiles.concat(nomalAttrs), 'fileName'),
                    }),
                    () => {
                      this.filesChanged(this.state.mobileFiles, 'attachments');
                    },
                  );
                }
              }
            },
          },
    );
  };

  handleCheckMobileFiles = file => {
    if (!file) return;

    const id = file.fileID || file.id;
    const keep = item => (item.fileID || item.id) !== id;
    const ref = Object.values(this.mobileFileRef).find(ref => ref?.state.files.some(item => !keep(item)));

    if (ref) {
      if ('progress' in file) ref.currentFile?.removeFile({ id });
      ref.setState(prev => ({ files: prev.files.filter(keep) }));
    }

    this.setState(prev => ({
      mobileFiles: prev.mobileFiles.filter(keep),
      temporaryAttachments: prev.temporaryAttachments.filter(keep),
    }));
  };

  // 获取定位
  getLocation = e => {
    // 阻止事件冒泡，避免触发父级的拍照事件
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }

    const { gettingLocation, currentLocation } = this.state;

    // 获取定位中 ｜｜ 已获取定位
    if (gettingLocation || currentLocation) {
      return;
    }

    this.setState({ gettingLocation: true });

    getCurrentPos()
      .then(currentLocation => {
        if (this._isUnmounted) {
          return;
        }

        this.setState({ currentLocation, gettingLocation: false });
      })
      .catch(err => {
        if (this._isUnmounted) {
          return;
        }

        console.log(err);
        alert(_l('定位获取失败，请重试'), 2);
        this.setState({ gettingLocation: false });
      });
  };

  renderMobileUploadTrigger = ({
    className,
    originCount,
    customHint,
    customUploadType,
    icon,
    iconClass,
    styles = {},
    type,
    watermarkNeedLocation,
  }) => {
    const { from, appId, worksheetId, projectId, enumDefault2, advancedSetting, strDefault = '10', hint } = this.props;
    const { mingdaoAppUploading, mingdaoAppError, currentLocation } = this.state;
    const addFileName = customHint ? customHint : hint || _l('添加附件');

    const Content = (
      <Fragment>
        <Icon className={cx('textTertiary TxtMiddle', { iconClass })} icon={icon ? icon : 'attachment'} />
        <span className="textPrimary Font13 mLeft5 addFileName overflow_ellipsis flex">{addFileName}</span>
        {!!mingdaoAppUploading && (
          <span className="mLeft5 colorPrimary fileUpdateLoading Font13">
            {_l('%0个附件正在上传', mingdaoAppUploading)}
          </span>
        )}
        {!!mingdaoAppError && (
          <span className="mLeft5 Red fileUpdateLoading Font13">{_l('%0个附件上传失败', mingdaoAppError)}</span>
        )}
      </Fragment>
    );

    if (window.isMingDaoApp) {
      return (
        <div
          className={cx('triggerTraget mobile', className)}
          style={{ height: 40, ...styles }}
          onClick={this.mingDaoAppChooseImage}
        >
          {Content}
        </div>
      );
    }

    return (
      <div className={cx('triggerTraget mobile', className)} style={{ height: 40, ...styles }}>
        <UploadFileWrapper
          controlName={this.props.controlName}
          customUploadType={customUploadType}
          from={from}
          projectId={projectId}
          appId={appId}
          worksheetId={worksheetId}
          className="flexRow alignItemsCenter"
          inputType={enumDefault2}
          advancedSetting={advancedSetting}
          originCount={originCount}
          disabledGallery={strDefault.split('')[0] === '1'}
          files={[]}
          formData={this.props.formData}
          currentLocation={currentLocation}
          onChange={(files, isComplete = false) => {
            this.setState(prev => ({
              temporaryAttachments: _.uniqBy(
                prev.temporaryAttachments
                  .filter(file => file.uploadType !== type)
                  .concat(files.map(file => ('progress' in file ? { ...file, uploadType: type } : file))),
                file => file.fileID || file.id,
              ),
            }));
            if (isComplete) {
              this.mobileFileRef[type]?.setState({
                files: [],
              });

              if (type === 'camera' && watermarkNeedLocation) {
                this.setState({ currentLocation: null });
              }
            }
          }}
          ref={mobileFileRef => {
            this.mobileFileRef[type] = mobileFileRef;
          }}
          checkValueByFilterRegex={this.checkValueByFilterRegex}
        >
          {Content}
        </UploadFileWrapper>
        {/* 连续拍照标识 */}
        {watermarkNeedLocation && <div className="photoContinuously"></div>}
      </div>
    );
  };

  render() {
    const {
      from,
      worksheetId,
      recordId,
      sheetSwitchPermit = [],
      strDefault = '10',
      controlId,
      otherSheetControlType,
      projectId,
      viewIdForPermit = '',
      enumDefault2,
      advancedSetting,
      disabled,
      flag,
      masterData,
      isDraft,
      sourceControlId,
      customButton,
      renderAsRecordInfo,
    } = this.props;
    const { loading, value, showType, currentLocation, gettingLocation, temporaryAttachments } = this.state;
    const { allowUpload } = this;
    const allowDelete = (advancedSetting.allowdelete || '1') === '1';
    const allowDownload = (advancedSetting.allowdownload || '1') === '1';
    const mobileDisabled = !allowUpload || disabled;

    if (loading) {
      return null;
    }

    let attachments = [];
    let knowledgeAtts = [];
    let attachmentData = [];

    if (value && _.isArray(JSON.parse(value))) {
      attachmentData = JSON.parse(value);
    } else {
      const data = JSON.parse(value || '{}');
      attachments = data.attachments || [];
      knowledgeAtts = data.knowledgeAtts || [];
      attachmentData = data.attachmentData || [];
    }

    const savedCount = attachments.length + knowledgeAtts.length + attachmentData.length;
    const originCount = savedCount + temporaryAttachments.length;

    // 下载附件权限
    const recordAttachmentSwitch = isOpenPermit(permitList.recordAttachmentSwitch, sheetSwitchPermit, viewIdForPermit);
    const coverType = advancedSetting.covertype || '0';

    const filesProps = {
      instanceId: this.props.instanceId,
      workId: this.props.workId,
      recordBaseInfo: {
        worksheetId,
        recordId,
      },
      flag,
      projectId,
      showType,
      coverType,
      controlId,
      sourceControlId,
      controlType: otherSheetControlType,
      viewMore: !!recordId && (disabled || showType !== '4'),
      confirmBeforeDelete: renderAsRecordInfo,
      allowDownload: allowDownload && (!!_.get(window, 'shareState.shareId') || recordAttachmentSwitch),
      allowShare: allowDownload && !_.get(window, 'shareState.shareId') && !md.global.Account.isPortal,
      allowSort: false,
      allowEditName: allowUpload && controlState(this.props, from).editable && !_.get(window, 'shareState.shareId'),
      allowEditOnline: controlState(this.props, from).editable && !disabled,
      isDraft,
      masterData,
      customButton,
      advancedSetting,
      attachments: attachments.concat(temporaryAttachments.map((file, i) => ({ ...file, index: savedCount + i }))),
      knowledgeAtts,
      attachmentData,
      checkValueByFilterRegex: this.checkValueByFilterRegex,
      onAttachmentName: this.handleAttachmentName,
      onChangedAllFiles: this.filesChangedAll,
      onChangeAttachments: files => {
        if (temporaryAttachments.length) {
          const ids = new Set(temporaryAttachments.map(file => file.fileID || file.id));
          const [queued, stored] = _.partition(files, file => ids.has(file.fileID || file.id));
          this.setState({ temporaryAttachments: queued });
          if (_.isEqual(stored, JSON.parse(this.state.value || '{}').attachments || [])) return;
          this.filesChanged(stored, 'attachments');
        } else {
          this.filesChanged(files, 'attachments');
        }
      },
      onChangeKnowledgeAtts: (res = []) => {
        this.filesChanged(res, 'knowledgeAtts');
        this.setState({ knowledgeAtts: res });
      },
      onChangeAttachmentData: res => this.filesChanged(res, 'attachmentData'),
      onRemoveFile: file => {
        this.handleCheckMobileFiles(file);
      },
    };

    const disabledGallery = strDefault.split('')[0] === '1'; // 禁用相册
    const showFile = !disabledGallery;
    const showCamera = _.includes([1, 3], enumDefault2);
    const showCamcorder = _.includes([2, 3], enumDefault2);

    const styles = {
      maxWidth:
        showCamera && showCamcorder && showFile
          ? 'calc(100% - 192px)'
          : (showCamera || showCamcorder) && showFile
            ? 'calc(100% - 86px)'
            : '100%',
    };

    const h5Watermark = (_.get(advancedSetting, 'h5watermark') || '').split('$').filter(v => !!v);
    const watermark = h5Watermark.length ? h5Watermark : JSON.parse(advancedSetting.watermark || null) || [];
    const watermarkNeedLocation = _.findIndex(watermark || [], v => v === 'xy' || v === 'address') > -1;

    return (
      <div
        className={cx('customFormFileBox customFormAttachmentBox', { controlDisabled: mobileDisabled })}
        style={{ height: 'auto' }}
      >
        {!mobileDisabled ? (
          <div className="flexRow">
            {temporaryAttachments.some(file => 'progress' in file) && <span className="fileUpdateLoading" />}
            {window.isMingDaoApp ? (
              <Fragment>
                {this.renderMobileUploadTrigger({ originCount, strDefault, attachments, styles, type: 'file' })}
              </Fragment>
            ) : (
              <Fragment>
                {showFile &&
                  this.renderMobileUploadTrigger({
                    originCount,
                    strDefault,
                    attachments,
                    styles,
                    type: 'file',
                    iconClass: 'Font16',
                  })}
                {showCamera ? (
                  <div className={cx('Relative cameraWrap', { mLeft6: showFile })} style={styles}>
                    {!currentLocation && watermarkNeedLocation ? (
                      <div
                        className="getLocationEle Font13 flexRow alignItemsCenter justifyContentCenter"
                        onClick={this.getLocation}
                      >
                        {gettingLocation ? (
                          <Fragment>
                            <Icon icon="hr_work_location" className="Font16 colorPrimary mRight3" />
                            <span className="colorPrimary">{_l('定位中...')}</span>
                          </Fragment>
                        ) : (
                          <Fragment>
                            <Icon icon="photo_camera_20" className="Font16 textTertiary mRight3" />
                            <span className="flex ellipsis">{_l('定位后拍照')}</span>
                          </Fragment>
                        )}
                      </div>
                    ) : (
                      this.renderMobileUploadTrigger({
                        originCount,
                        strDefault,
                        attachments,
                        customHint: _l('拍照'),
                        customUploadType: 'camara',
                        icon: 'camera_alt',
                        iconClass: 'Font18',
                        type: 'camera',
                        watermarkNeedLocation,
                      })
                    )}
                  </div>
                ) : (
                  ''
                )}
                {showCamcorder &&
                  this.renderMobileUploadTrigger({
                    originCount,
                    strDefault,
                    attachments,
                    customHint: _l('拍摄'),
                    customUploadType: 'camcorder',
                    className: cx({ mLeft6: showFile || showCamera }),
                    icon: 'video2',
                    iconClass: 'Font20',
                    type: 'camcorder',
                  })}
              </Fragment>
            )}
          </div>
        ) : (
          originCount === 0 && <div className="customFormNull" />
        )}
        <Files
          {...filesProps}
          showType={showType === '3' ? '2' : showType}
          isDeleteFile={allowDelete && !disabled}
          from={from}
          removeUploadingFile={data => {
            this.handleCheckMobileFiles(data);
            if (attachments.some(file => file.id === data.id)) {
              this.filesChanged(
                attachments.filter(file => file.id !== data.id),
                'attachments',
              );
            }
          }}
        />
      </div>
    );
  }
}
