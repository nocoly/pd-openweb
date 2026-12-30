import React, { Fragment } from 'react';
import _ from 'lodash';
import { Checkbox } from 'ming-ui/antd-components';
import { getAdvanceSetting, handleAdvancedSettingChange } from 'src/utils/domain/control/advancedSetting';

// 操作设置
export default function AttachmentOperate(props) {
  const { data, onChange, capabilities, getCheckboxStatus } = props;
  const { allowupload = '1', allowdownload = '1', alldownload = '1' } = getAdvanceSetting(data);

  const isDownload = allowdownload === '1' || alldownload === '1';
  const has = capability => !capabilities || capabilities.includes(capability);
  const getState = (capability, isChecked) =>
    getCheckboxStatus ? getCheckboxStatus(capability, isChecked) : { checked: isChecked(data), indeterminate: false };
  const uploadState = getState(
    'attachmentAllowUpload',
    control => _.get(control, 'advancedSetting.allowupload', '1') === '1',
  );
  const cameraState = getState(
    'attachmentAllowCamera',
    control => _.get(control, 'advancedSetting.allowcamera') === '1',
  );
  const appUploadState = getState(
    'attachmentAllowAppUpload',
    control => _.get(control, 'advancedSetting.allowappupload', '1') !== '0',
  );
  const deleteState = getState(
    'attachmentAllowDelete',
    control => _.get(control, 'advancedSetting.allowdelete', '1') === '1',
  );
  const downloadState = getState(
    'attachmentAllowDownload',
    control =>
      _.get(control, 'advancedSetting.allowdownload', '1') === '1' ||
      _.get(control, 'advancedSetting.alldownload', '1') === '1',
  );
  const singleDownloadState = getState(
    'attachmentAllowSingleDownload',
    control => _.get(control, 'advancedSetting.allowdownload', '1') === '1',
  );
  const allDownloadState = getState(
    'attachmentAllowAllDownload',
    control => _.get(control, 'advancedSetting.alldownload', '1') === '1',
  );
  const handleCheckboxChange = (capability, checked, getData) =>
    onChange(getData(checked), capability, getCheckboxStatus ? { sourceData: getData(!checked) } : undefined);

  return (
    <Fragment>
      {has('attachmentAllowUpload') && (
        <div className="labelWrap">
          <Checkbox
            checked={uploadState.checked}
            indeterminate={uploadState.indeterminate}
            onChange={event =>
              handleCheckboxChange('attachmentAllowUpload', event.target.checked, checked =>
                handleAdvancedSettingChange(data, { allowupload: String(+checked) }),
              )
            }
            size="small"
          >
            {_l('允许上传')}
          </Checkbox>
        </div>
      )}
      {allowupload === '1' && has('attachmentAllowCamera') && (
        <div className="labelWrap pLeft24">
          <Checkbox
            checked={cameraState.checked}
            indeterminate={cameraState.indeterminate}
            onChange={event =>
              handleCheckboxChange('attachmentAllowCamera', event.target.checked, checked =>
                handleAdvancedSettingChange(data, { allowcamera: String(+checked) }),
              )
            }
            size="small"
          >
            {_l('PC端拍摄照片')}
          </Checkbox>
        </div>
      )}
      {has('attachmentAllowAppUpload') && (
        <div className="labelWrap">
          <Checkbox
            checked={appUploadState.checked}
            indeterminate={appUploadState.indeterminate}
            onChange={event =>
              handleCheckboxChange('attachmentAllowAppUpload', event.target.checked, checked =>
                handleAdvancedSettingChange(data, { allowappupload: String(+checked) }),
              )
            }
            size="small"
          >
            {_l('允许从移动设备扫码上传')}
          </Checkbox>
        </div>
      )}
      {has('attachmentAllowDelete') && (
        <div className="labelWrap">
          <Checkbox
            checked={deleteState.checked}
            indeterminate={deleteState.indeterminate}
            onChange={event =>
              handleCheckboxChange('attachmentAllowDelete', event.target.checked, checked =>
                handleAdvancedSettingChange(data, { allowdelete: String(+checked) }),
              )
            }
            size="small"
          >
            {_l('允许删除')}
          </Checkbox>
        </div>
      )}
      {has('attachmentAllowDownload') && (
        <div className="labelWrap">
          <Checkbox
            checked={downloadState.checked}
            indeterminate={downloadState.indeterminate}
            onChange={event =>
              handleCheckboxChange('attachmentAllowDownload', event.target.checked, checked =>
                handleAdvancedSettingChange(data, {
                  allowdownload: String(+checked),
                  alldownload: String(+checked),
                }),
              )
            }
            size="small"
          >
            {_l('允许下载')}
          </Checkbox>
        </div>
      )}

      {isDownload && (has('attachmentAllowSingleDownload') || has('attachmentAllowAllDownload')) && (
        <div className="pLeft24">
          {has('attachmentAllowSingleDownload') && (
            <div className="labelWrap">
              <Checkbox
                checked={singleDownloadState.checked}
                indeterminate={singleDownloadState.indeterminate}
                onChange={event =>
                  handleCheckboxChange('attachmentAllowSingleDownload', event.target.checked, checked =>
                    handleAdvancedSettingChange(data, { allowdownload: String(+checked) }),
                  )
                }
                size="small"
              >
                {_l('单个文件')}
              </Checkbox>
            </div>
          )}
          {has('attachmentAllowAllDownload') && (
            <div className="labelWrap">
              <Checkbox
                checked={allDownloadState.checked}
                indeterminate={allDownloadState.indeterminate}
                onChange={event =>
                  handleCheckboxChange('attachmentAllowAllDownload', event.target.checked, checked =>
                    handleAdvancedSettingChange(data, { alldownload: String(+checked) }),
                  )
                }
                size="small"
              >
                {_l('全部下载')}
              </Checkbox>
            </div>
          )}
        </div>
      )}
    </Fragment>
  );
}
