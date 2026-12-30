import React from 'react';
import _ from 'lodash';
import { Support } from 'ming-ui';
import { Button, Modal } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import { openPurchaseMethodModal, usePurchaseMethod } from 'src/components/pay/versionUpgrade/PurchaseMethodModal';
import 'src/pages/PageHeader/components/NetState/index.less';
import { navigateTo } from 'src/router/navigation/navigateTo';
import { isSandboxEnvironment } from 'src/utils/domain/app/sandbox';
import { VersionProductHelpLink } from 'src/utils/domain/shared/productFeatures';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { getCurrentProject, getSyncLicenseInfo } from 'src/utils/services/project';

const getUpgradeVersionDialogConfig = (options, openPurchaseMethod = openPurchaseMethodModal) => {
  const { versionType } = options;
  const okText = options.okText ? options.okText : options.isFree ? _l('立即购买') : _l('立即升级');
  const hint = options.hint || _l('当前版本无法使用此功能');
  const explainText = options.explainText || _l('请升级至专业版或旗舰版解锁开启');
  const isExternal = _.isEmpty(getCurrentProject(options.projectId)); // 是否为外协人员
  const helpLink = Object.prototype.hasOwnProperty.call(VersionProductHelpLink, options.featureId)
    ? VersionProductHelpLink[options.featureId]
    : options.helpLink; // 帮助链接
  const removeFooter = options.removeFooter || isSandboxEnvironment();
  const isMingdaoSaas = window.platformENV.isHap;

  const description = (
    <div className="netStateWrap">
      <div className="imgWrap" />
      <div className="hint">{hint}</div>
      {!window.platformENV.isOverseas &&
        !window.platformENV.isLocal &&
        !md.global.Account.isPortal &&
        !isExternal &&
        options.explainText && <div className="explain">{explainText}</div>}
    </div>
  );

  const onOk = () => {
    if (!options.projectId) {
      location.href = pathCompletion('/price');
      return;
    }

    if (options.isFree) {
      openPurchaseMethod({ projectId: options.projectId, select: versionType });
      return;
    }

    if (options.onOk) {
      options.onOk();
      return;
    }

    navigateTo(`/admin/upgradeservice/${options.projectId}${versionType ? '/' + versionType : ''}`);
  };

  return {
    content: (
      <div className="upgradeWrap">
        {description}

        {isMingdaoSaas && !md.global.Account.isPortal && !removeFooter && (
          <Button type="primary" shape="round" className="payUpgradeBtn" onClick={onOk}>
            {okText}
          </Button>
        )}

        {isMingdaoSaas && !md.global.Account.isPortal && helpLink && (
          <Support className="mTop20" type={3} href={helpLink} text={_l('了解此功能')} />
        )}
      </div>
    ),
    modal: {
      className: options.className || 'upgradeVersionDialogBtn',
      width: 560,
      title: '',
      content: description,
      okText,
      onOk,
      okButtonProps: {
        className: 'payUpgradeBtn',
        shape: 'round',
        style: {
          display: md.global.Account.isPortal || isExternal ? 'none' : undefined,
        },
      },
      cancelButtonProps: {
        style: {
          display: 'none',
        },
      },
      footer:
        md.global.Account.isPortal || removeFooter || isExternal || !isMingdaoSaas
          ? null
          : (_, { OkBtn }) => (
              <div className="TxtCenter">
                <OkBtn />
                {!md.global.Account.isPortal && helpLink && (
                  <Support type={3} href={helpLink} text={_l('了解此功能')} />
                )}
              </div>
            ),
    },
  };
};

export function UpgradeVersionDialog(props) {
  const { visible, onClose, openPurchaseMethod = openPurchaseMethodModal, ...options } = props;
  const { content, modal } = getUpgradeVersionDialogConfig(options, openPurchaseMethod);

  if (options.dialogType === 'content') return content;

  const { content: modalContent, onOk, ...modalProps } = modal;

  const handleOk = () => {
    onOk();
    onClose();
  };

  return (
    <Modal {...modalProps} open={visible} onCancel={onClose} onOk={handleOk}>
      {modalContent}
    </Modal>
  );
}

export function UpgradeVersionContent(props) {
  const { open: openPurchaseMethod, holder } = usePurchaseMethod();
  const { content } = getUpgradeVersionDialogConfig(props, openPurchaseMethod);

  return (
    <>
      {holder}
      {content}
    </>
  );
}

export function BuriedUpgradeVersionContent({ projectId, featureId, ...extra }) {
  return <UpgradeVersionContent {...getBuriedUpgradeVersionDialogOptions(projectId, featureId, extra)} />;
}

export function useUpgradeVersionDialog() {
  const { open: openPurchaseMethod, holder: purchaseMethodHolder } = usePurchaseMethod();
  const getComponentProps = React.useCallback(props => ({ ...props, openPurchaseMethod }), [openPurchaseMethod]);
  const { open, holder: upgradeVersionHolder } = useFunctionWrapComponent(UpgradeVersionDialog, getComponentProps);

  return {
    open,
    holder: (
      <>
        {upgradeVersionHolder}
        {purchaseMethodHolder}
      </>
    ),
  };
}

/**
 * 功能埋点授权显示升级版本内容dialogType： dialog弹层（默认） content 页面
 */
const getBuriedUpgradeVersionDialogOptions = (projectId, featureId, extra, onOk) => {
  const { Versions = [] } = md.global || {};
  const { licenseType, version = {} } = getSyncLicenseInfo(projectId);
  const { explainText = '', dialogType } = extra || {};
  let upgradeName, versionType;

  if (window.platformENV.isHap) {
    const TYPE_NAME = { 1: _l('标准版'), 2: _l('专业版'), 3: _l('旗舰版') };

    const getFeatureType = versionIdV2 => {
      const versionInfo = _.find(Versions || [], item => item.VersionIdV2 === versionIdV2) || {};
      return {
        versionName: TYPE_NAME[versionIdV2],
        versionType: versionIdV2,
        type: (_.find(versionInfo.Products || [], item => item.ProductType === featureId) || {}).Type,
      };
    };

    let usableVersion = [getFeatureType('1'), getFeatureType('2'), getFeatureType('3')].filter(
      item => item.type === '1',
    )[0];

    if (featureId === 38) {
      const nextVersionType = parseInt(version.versionIdV2 || 0) + 1;

      usableVersion = {
        versionName: TYPE_NAME[nextVersionType],
        versionType: TYPE_NAME[nextVersionType] ? nextVersionType : undefined,
      };
    }

    upgradeName = (usableVersion || {}).versionName;
    versionType = (usableVersion || {}).versionType;
  }

  return {
    projectId,
    featureId,
    isFree: licenseType === 0 || licenseType === 2,
    explainText:
      window.platformENV.isOverseas || window.platformENV.isLocal || md.global.Account.isPortal
        ? _l('请升级版本')
        : explainText || (upgradeName ? _l('请升级至%0解锁开启', upgradeName) : _l('请升级版本')),
    versionType,
    dialogType,
    onOk,
  };
};

export function useBuriedUpgradeVersionDialog() {
  const { open: openUpgradeVersionDialog, holder } = useUpgradeVersionDialog();
  const open = React.useCallback(
    (projectId, featureId, extra, onOk) =>
      openUpgradeVersionDialog(getBuriedUpgradeVersionDialogOptions(projectId, featureId, extra, onOk)),
    [openUpgradeVersionDialog],
  );

  return { open, holder };
}

// 验证网络是否到期异步
const expireDialogAsync = function (projectId, openUpgradeVersionDialog) {
  return new Promise((resolve, reject) => {
    // 个人
    if (!projectId) {
      resolve();
    } else {
      if (getCurrentProject(projectId, true).licenseType === 0) {
        openUpgradeVersionDialog({
          projectId,
          explainText: _l('请升级至付费版解锁开启'),
          isFree: true,
        });
        reject();
      } else {
        resolve();
      }
    }
  });
};

export function useExpireDialogAsync() {
  const { open: openUpgradeVersionDialog, holder } = useUpgradeVersionDialog();
  const open = React.useCallback(
    projectId => expireDialogAsync(projectId, openUpgradeVersionDialog),
    [openUpgradeVersionDialog],
  );

  return { open, holder };
}
