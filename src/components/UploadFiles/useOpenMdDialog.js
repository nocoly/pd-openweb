import React from 'react';
import _ from 'lodash';
import { Modal } from 'ming-ui/antd-components';
import { pathCompletion } from 'src/utils/platform/navigation/path';

export default function useOpenMdDialog() {
  const [modal, holder] = Modal.useModal();
  const open = React.useCallback(() => {
    let closeDialog;

    closeDialog = modal.confirm({
      width: 450,
      footer: null,
      content: (
        <div id="uploadStorageOverDialog">
          <div className="mTop20 mLeft30">
            <div className="uploadStorageOverLogo Left"></div>
            <div className="uploadStorageOverTxt Left">{_l('您已经没有足够的流量来上传该附件！')}</div>
            <div className="Clear"></div>
          </div>
          <div className="mTop20 mBottom20 TxtCenter">
            <a
              href={pathCompletion('/dashboard')}
              className="uploadStorageOverBtn btnBootstrap btnBootstrap-primary btnBootstrap-small"
              onClick={event => {
                if (_.isFunction(window.openOrganizationDrawer)) {
                  event.preventDefault();
                  closeDialog(false);
                  window.openOrganizationDrawer();
                }
              }}
            >
              {_l('升级至明道云专业版')}
            </a>
          </div>
        </div>
      ),
    }).destroy;
  }, [modal]);

  return { open, holder };
}
