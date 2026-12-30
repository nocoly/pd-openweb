import React, { Component, createRef, Fragment, lazy, Suspense } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import { func, string } from 'prop-types';
import styled from 'styled-components';
import { Icon, LoadDiv } from 'ming-ui';
import { Flex, Input, Modal, Segmented, Tooltip } from 'ming-ui/antd-components';
import agentApi from 'src/api/agent';
import { MingoCreationInput as CreationInput } from 'src/components/Agent/host';
import ComputeWebsiteCreate from 'src/components/ComputeWebsiteCreate';
import { canBuildAppWithMingo, canUseMingoOtherAssistant } from 'src/components/Mingo/permission';
import CreateAIDialog from 'src/pages/worksheet/components/CreateAIDialog';
import { isSandboxEnvironment } from 'src/utils/domain/app/sandbox';
import { VersionProductType } from 'src/utils/domain/shared/productFeatures';
import { isComputeEnabled } from 'src/utils/platform/runtime/config';
import { genBotSessionId } from 'src/utils/platform/session/agentSession';
import { generateAppOrWorksheetDescription } from 'src/utils/services/app';
import { getFeatureStatus } from 'src/utils/services/project';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import ExternalLink from './ExternalLink';

const LEGACY_CREATION_MODAL_STYLES = { footer: { marginTop: 28 } };
const CREATION_MODAL_STYLES = {
  container: { padding: '24px 24px 20px', minHeight: 395, borderRadius: 8, boxShadow: 'none' },
  header: { marginBottom: 26 },
  title: { fontSize: 18, lineHeight: '26px', fontWeight: 700 },
  footer: { marginTop: 46 },
  mask: { backgroundColor: 'rgb(0 0 0 / 70%)' },
};
const CREATION_AI_MODAL_STYLES = {
  ...CREATION_MODAL_STYLES,
  container: { ...CREATION_MODAL_STYLES.container, padding: '24px 24px 28px' },
};
const CREATION_PAGE_CONFIG_MODAL_STYLES = {
  ...CREATION_MODAL_STYLES,
  container: {
    ...CREATION_MODAL_STYLES.container,
    minHeight: 688,
    display: 'flex',
    flexDirection: 'column',
  },
  body: { flex: 1 },
  footer: { marginTop: 24 },
};
const LazyUploadFile = lazy(
  () => import('src/pages/worksheet/components/DialogImportExcelCreate/DialogUpload/UploadFile'),
);
const EXCEL_UPLOAD_STYLE = { height: 239, borderRadius: 8, borderColor: 'var(--creation-upload-border)' };
const REMARK_TEXTAREA_AUTO_SIZE = { minRows: 1, maxRows: 10 };
const CREATION_METHODS_STYLES = { label: { fontWeight: 'inherit' } };

const CreateNewContent = styled.div`
  .creationExcelUpload {
    --creation-upload-border: var(--color-border-primary);
    .icon-upload_file {
      color: var(--color-text-secondary);
    }
    &:hover {
      --creation-upload-border: var(--color-primary);
      .icon-upload_file {
        color: var(--color-primary);
      }
    }
  }
  .creationNameInput {
    height: 36px;
    padding-inline: 12px;
    border-radius: 6px;
  }
  .creationRemarkInput {
    min-height: 36px;
    padding: 7px 12px;
    line-height: 20px;
    border-radius: 6px;
  }
  .creationRemarkLabel {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    .icon-info_outline {
      line-height: 1;
      font-weight: 400;
    }
  }
  .creationPageName {
    margin-block-end: 24px;
  }
  .creationWebsiteHint {
    margin-block-end: 24px;
    color: var(--color-text-secondary);
    line-height: 18px;
  }
  .creationBlankForm {
    .mBottom10 {
      font-weight: 700;
      line-height: 20px;
    }
    .mBottom20 {
      margin-bottom: 24px;
    }
  }

  .withdraw,
  .creationRemarkGenerate {
    padding: 2px 5px;
    border-radius: 3px;
  }
  .withdraw:hover {
    background: var(--color-background-secondary);
  }
  .creationRemarkGenerate {
    cursor: pointer;
    color: var(--color-mingo-light);
    &:hover {
      background: #9709f20f;
    }
  }
  .error {
    .TxtRight {
      color: var(--color-error);
    }
  }
  .creationMethods {
    margin-block-end: 24px;
    border-radius: 6px;
    .hap-segmented-item-label {
      min-height: 32px;
      line-height: 32px;
    }
  }
`;

const remarkMaxLength = 150;

const getCreateSheetOrCustomPageConfig = () => ({
  customPage: {
    headerText: _l('新建自定义页面'),
    placeholder: _l('例如：首页、仪表盘'),
    text: _l('名称'),
  },
  worksheet: { headerText: _l('新建工作表'), placeholder: _l('例如：订单、客户'), text: _l('名称') },
});

const pickAppItemInfo = item => ({
  name: item.workSheetName || '',
  description: item.remark || '',
});

const getChatbotRecommendAppItems = () => {
  const worksheets = [];
  const pages = [];

  const pushItem = item => {
    if (!item) return;

    if (item.type === 0) {
      worksheets.push(pickAppItemInfo(item));
    }

    if (item.type === 1) {
      pages.push(pickAppItemInfo(item));
    }
  };

  const walkSections = sections => {
    (sections || []).forEach(section => {
      (section.item || []).forEach(pushItem);
      (section.workSheetInfo || []).forEach(item => {
        if (item.type === 2) {
          const childSection = (section.childSections || []).find(child => child.appSectionId === item.workSheetId);

          if (childSection) {
            walkSections([childSection]);
          }
        } else {
          pushItem(item);
        }
      });
    });
  };

  walkSections(window.appInfo?.sections || []);

  return {
    worksheets,
    pages,
  };
};

class CreateSheetOrPage extends Component {
  static propTypes = {
    type: string,
    onCreate: func,
    onCancel: func,
  };
  static defaultProps = {
    type: 'worksheet',
    onCreate: _.noop,
    onCancel: _.noop,
  };
  state = {
    value: '',
    remark: '',
    lastRemark: '',
    loading: false,
    sourceAi: false,
    customPageArgs: {},
    isComputePage: false,
    creationMethod: 'ai',
    recommending: false,
    visitedBlank: false,
    excelUploading: false,
    modalOpened: false,
    saving: false,
  };
  nameInputRef = createRef();

  componentDidMount() {
    this.unmounted = false;
  }

  componentWillUnmount() {
    this.unmounted = true;
  }

  componentDidUpdate(prevProps, prevState) {
    if (this.state.modalOpened && (!prevState.modalOpened || prevState.creationMethod !== this.state.creationMethod)) {
      this.nameInputRef.current?.focus({ preventScroll: true });
    }
  }
  handleRecommendBusyChange = recommending => this.setState({ recommending });
  handleCreateAi = () => {
    if (isSandboxEnvironment()) return;

    const { value, remark } = this.state;
    this.setState({ loading: true, remark: '' });
    generateAppOrWorksheetDescription({
      name: value,
      description: remark,
      isApp: false,
    })
      .then(res => {
        const { isSuccess, content, errorMsg } = res.data || {};

        if (!isSuccess) {
          alert(errorMsg, 3);
        }

        this.setState({ loading: false, sourceAi: true, remark: content.value });
      })
      .catch(() => {
        this.setState({ loading: false });
      });
  };
  handleOk = () => {
    const { type, onCreate } = this.props;
    const { remark, loading, recommending, creationMethod } = this.state;
    const isComputePage = this.props.hideHeader ? this.state.isComputePage : creationMethod === 'compute';
    const customPageArgs =
      type === 'customPage' && !this.props.hideHeader && !['external', 'compute'].includes(creationMethod)
        ? {}
        : this.state.customPageArgs;
    if (recommending || this.pendingCreate) return;
    const name = this.state.value.trim().slice(0, 100);
    const { configuration = {}, urlTemplate } = customPageArgs;

    if (loading || (type === 'customPage' && isComputePage && !customPageArgs.computeId)) {
      return;
    }

    if (!name) {
      alert(_l('请填写名称'), 3);
      return;
    }

    if (remark.length > remarkMaxLength) {
      alert(_l('备注文字超出上限'), 2);
      return;
    }

    const protocolReg = /^https?:\/\/.+$/;

    if (!isComputePage && configuration.customPageType === '2' && !protocolReg.test(urlTemplate)) {
      alert(_l('请输入正确的url'), 3);
      return;
    }

    const args = {
      name,
      ...(type === 'worksheet' || !this.props.hideHeader ? { remark } : {}),
      ...customPageArgs,
    };

    if (type === 'customPage' && isComputePage) {
      return this.handleCreateCompute(args);
    }

    onCreate(type, args);
  };
  handleCreateCompute = async args => {
    this.pendingCreate = true;
    this.setState({ saving: true });
    try {
      const result = await this.props.onCreate('customPage', args);
      if (this.unmounted) return;
      if (result?.pageId) {
        this.props.onCancel();
      } else {
        alert(_l('创建失败'), 2);
      }
    } catch (error) {
      if (!this.unmounted) alertIfNotUnauthorized(error, _l('创建失败'), 2);
    } finally {
      this.pendingCreate = false;
      if (!this.unmounted) this.setState({ saving: false });
    }
  };
  handleExternalLinkChange = data => {
    this.setState({
      isComputePage: data.createType === 2,
      customPageArgs: data.configuration.customPageType === '2' ? data : {},
    });
  };
  renderState() {
    const { value, loading, sourceAi, remark, lastRemark } = this.state;

    if (loading) {
      return (
        <div className="flexRow alignItemsCenter">
          <LoadDiv className="mRight5" size="small" />
          {_l('AI 生成中...')}
        </div>
      );
    }

    if (remark && sourceAi && !loading) {
      return (
        <div
          className="flexRow alignItemsCenter withdraw textTertiary pointer"
          onClick={() => {
            this.setState({
              sourceAi: false,
              remark: lastRemark || '',
            });
          }}
        >
          <Icon icon="back" className="Font17 mRight2" />
          {_l('撤销')}
        </div>
      );
    }

    return (
      <div
        className={cx('flexRow alignItemsCenter creationRemarkGenerate', { Visibility: !value })}
        onClick={value && this.handleCreateAi}
      >
        <span className="mRight4 bold">{_l('AI 生成')}</span>
        <Icon icon="auto_awesome" />
      </div>
    );
  }
  render() {
    const { hideHeader = false, type, onCancel, onImportExcel, projectId, appId, groupId } = this.props;
    const { value, loading, remark, creationMethod, recommending, visitedBlank, excelUploading, saving } = this.state;
    const { headerText, text, placeholder } = getCreateSheetOrCustomPageConfig()[type];
    const isError = remark.length > remarkMaxLength;
    const showMethods = !hideHeader;
    const canCreateWithAi =
      showMethods &&
      !!appId &&
      !!projectId &&
      !isSandboxEnvironment() &&
      canUseMingoOtherAssistant(projectId) &&
      canBuildAppWithMingo(projectId);
    const isComputePage = hideHeader ? this.state.isComputePage : creationMethod === 'compute';
    const showCompute =
      type === 'customPage' &&
      isComputeEnabled() &&
      !isSandboxEnvironment() &&
      getFeatureStatus(projectId, VersionProductType.compute) === '1';
    const aiSelected = canCreateWithAi && creationMethod === 'ai';
    const excelSelected = type === 'worksheet' && !!onImportExcel && creationMethod === 'excel';
    const busy = recommending || excelUploading || saving;
    const methods = [
      ...(canCreateWithAi ? [{ label: _l('AI 创建'), value: 'ai' }] : []),
      ...(showCompute ? [{ label: _l('网站应用'), value: 'compute' }] : []),
      { label: type === 'customPage' ? _l('空白画布') : _l('空白工作表'), value: 'blank' },
      ...(type === 'customPage' ? [{ label: _l('外部链接'), value: 'external' }] : []),
      ...(type === 'worksheet' && onImportExcel ? [{ label: _l('Excel 导入'), value: 'excel' }] : []),
    ];
    const creationModalStyles = hideHeader
      ? LEGACY_CREATION_MODAL_STYLES
      : aiSelected
        ? CREATION_AI_MODAL_STYLES
        : type === 'customPage' && ['external', 'compute'].includes(creationMethod)
          ? CREATION_PAGE_CONFIG_MODAL_STYLES
          : CREATION_MODAL_STYLES;
    return (
      <Modal
        open
        className="mingoCreationDialog"
        afterOpenChange={modalOpened => this.setState({ modalOpened })}
        closeIcon={<Icon icon="close" className="Font24 textSecondary" />}
        title={headerText}
        styles={creationModalStyles}
        width={640}
        footer={aiSelected || excelSelected ? null : undefined}
        okText={_l('新建')}
        okButtonProps={{
          loading: saving,
          disabled:
            saving ||
            (type === 'customPage' && isComputePage && (!value.trim() || !this.state.customPageArgs.computeId)),
        }}
        mask={{ closable: !busy }}
        keyboard={!busy}
        onOk={this.handleOk}
        onCancel={() => !busy && onCancel()}
      >
        <CreateNewContent>
          {showMethods && (
            <Segmented
              className="creationMethods"
              styles={CREATION_METHODS_STYLES}
              style={excelSelected ? { marginBlockEnd: 24 } : undefined}
              block
              options={methods}
              value={
                aiSelected
                  ? 'ai'
                  : excelSelected
                    ? 'excel'
                    : type === 'customPage' && ['external', 'compute'].includes(creationMethod)
                      ? creationMethod
                      : 'blank'
              }
              disabled={busy}
              onChange={method => {
                if (busy) return;
                this.setState({
                  creationMethod: method,
                  customPageArgs: {},
                  visitedBlank: visitedBlank || method === 'blank',
                });
              }}
            />
          )}
          {canCreateWithAi && (
            <div hidden={!aiSelected}>
              <CreationInput
                autoFocus={this.state.modalOpened && aiSelected}
                inline
                expanded
                appId={appId}
                groupId={groupId}
                projectId={projectId}
                objectType={type === 'worksheet' ? 'worksheet' : 'custom_page'}
                onSent={onCancel}
                onBusyChange={this.handleRecommendBusyChange}
              />
            </div>
          )}
          {excelSelected && (
            <div className="creationExcelUpload">
              <Suspense fallback={<LoadDiv />}>
                <LazyUploadFile
                  style={EXCEL_UPLOAD_STYLE}
                  onFilesAdded={() => this.setState({ excelUploading: true })}
                  onError={() => this.setState({ excelUploading: false })}
                  fileUploaded={file => {
                    this.setState({ excelUploading: false });
                    onImportExcel(file);
                  }}
                />
              </Suspense>
            </div>
          )}
          {(visitedBlank || (!aiSelected && !excelSelected)) && (
            <div className="creationBlankForm" hidden={aiSelected || excelSelected}>
              {showMethods && showCompute && isComputePage && (
                <Flex className="creationWebsiteHint" justify="space-between" align="center" gap={8}>
                  <span>{_l('选择用代码开发并部署在 Compute 上的网站应用，作为当前应用的自定义页面使用')}</span>
                  <ComputeWebsiteCreate projectId={projectId} disabled={saving} onCancel={onCancel} />
                </Flex>
              )}
              {type === 'worksheet' && (
                <Fragment>
                  <div className="mBottom20">
                    <div className="mBottom10">{text}</div>
                    <Input
                      ref={!aiSelected && !excelSelected ? this.nameInputRef : undefined}
                      className="w100 creationNameInput"
                      disabled={saving}
                      value={value}
                      onChange={event => this.setState({ value: event.target.value })}
                      placeholder={placeholder}
                    />
                  </div>
                </Fragment>
              )}
              {type === 'customPage' && (
                <Fragment>
                  <div className={hideHeader ? undefined : 'creationPageName'}>
                    <div className="mBottom10">{text}</div>
                    <Input
                      ref={!aiSelected && !excelSelected ? this.nameInputRef : undefined}
                      className="w100 creationNameInput"
                      disabled={saving}
                      value={value}
                      onChange={event => this.setState({ value: event.target.value })}
                      placeholder={placeholder}
                    />
                  </div>
                </Fragment>
              )}
              {(type === 'worksheet' || !hideHeader) && (
                <Fragment>
                  <div className="mBottom10 flexRow alignItemsCenter justifyContentBetween">
                    <div className="flexRow alignItemsCenter">
                      <Tooltip title={_l('备注用途和业务背景，便于AI正确理解和使用。备注内容不会直接展示给普通用户。')}>
                        <span className="creationRemarkLabel">
                          <span>{_l('描述')}</span>
                          <Icon icon="info_outline" className="Font16 textSecondary" />
                        </span>
                      </Tooltip>
                    </div>
                    {type === 'worksheet' &&
                      !isSandboxEnvironment() &&
                      !md.global.SysSettings.hideAIBasicFun &&
                      this.renderState()}
                  </div>
                  <div className={cx('w100', { error: isError })}>
                    <Input.TextArea
                      autoSize={REMARK_TEXTAREA_AUTO_SIZE}
                      className="w100 creationRemarkInput"
                      disabled={loading || saving}
                      status={isError ? 'error' : undefined}
                      placeholder={
                        loading
                          ? _l('AI 生成中...')
                          : type === 'customPage'
                            ? _l('例如：创建一个订单的仪表盘')
                            : _l('例如：记录和管理订单信息的工作表')
                      }
                      value={remark}
                      onChange={event => this.setState({ remark: event.target.value, lastRemark: event.target.value })}
                    />
                    <div className="TxtRight">{isError ? `${remark.length} / ${remarkMaxLength}` : ''}</div>
                  </div>
                </Fragment>
              )}
              {type === 'customPage' && (
                <ExternalLink
                  projectId={projectId}
                  disabled={saving}
                  pageType={
                    hideHeader ? undefined : creationMethod === 'external' ? '2' : isComputePage ? 'compute' : '1'
                  }
                  allowCompute={showCompute}
                  onChange={this.handleExternalLinkChange}
                />
              )}
            </div>
          )}
        </CreateNewContent>
      </Modal>
    );
  }
}

class CreateChatbot extends Component {
  state = {
    name: _l('对话机器人'),
    remark: '',
    generateLoading: true,
    generateChatRobotInfoLoading: false,
    chatRobotInfos: [],
  };
  componentDidMount() {
    this.handleGenerate();
  }
  handleGenerate = (isReload = false) => {
    const { worksheets, pages } = getChatbotRecommendAppItems();
    const appInfo = window.appInfo || {};

    this.setState({
      generateLoading: true,
    });
    agentApi
      .agentExecute({
        agentName: 'chatbot-candidates-recommender',
        sessionId: genBotSessionId(),
        message: _l('开始'),
        forceRefresh: isReload,
        context: {
          userLanguage: window.getCurrentLang() || 'zh-Hans',
          appName: appInfo.name,
          appDescription: appInfo.shortdesc,
          worksheets: JSON.stringify(worksheets),
          pages: JSON.stringify(pages),
        },
      })
      .then(res => {
        this.setState({
          generateLoading: false,
          chatRobotInfos: res?.data?.data || [],
        });
      })
      .catch(() => {
        this.setState({
          generateLoading: false,
          chatRobotInfos: [],
        });
      });
  };
  handleOk = hasIcon => {
    const { type, onCreate } = this.props;
    const { name, remark, generateChatRobotInfoLoading } = this.state;
    if (generateChatRobotInfoLoading) return;
    if (remark) {
      this.setState({
        generateChatRobotInfoLoading: true,
      });
      agentApi
        .agentExecute({
          agentName: 'chatbot-info-builder',
          sessionId: genBotSessionId(),
          message: remark,
          context: {
            robotDescription: remark,
            userLanguage: window.getCurrentLang() || 'zh-Hans',
            hasIcon: String(hasIcon), // 自定义创建需要生成图标
          },
        })
        .then(res => {
          let data = res.data || {};
          data.name = name;
          onCreate(type, {
            name,
            remark,
            robotInfo: data,
          });
        })
        .catch(() => {
          this.setState({
            generateChatRobotInfoLoading: false,
          });
        });
    } else {
      onCreate(type, {
        name,
        remark,
      });
    }
  };
  render() {
    const { onCancel } = this.props;
    const { generateChatRobotInfoLoading, remark, generateLoading, chatRobotInfos = [] } = this.state;

    return (
      <CreateAIDialog
        visible
        title={_l('创建对话机器人')}
        width={800}
        okText={_l('创建')}
        okDisabled={!remark}
        aiTitle={_l('AI 建议')}
        customTitle={_l('自定义创建')}
        customDescription={_l(
          '描述机器人的目标和功能，以及他的服务对象。例如：“订单统计助手，可通过对话快速查询客户订单明细并统计金额。”',
        )}
        placeholder={_l('AI 将根据您的描述自动生成名称、欢迎语、预设提问、提示词等配置')}
        loadingAIsuggestions={generateLoading}
        generateLoading={generateChatRobotInfoLoading}
        aiList={chatRobotInfos}
        refresh={() => this.handleGenerate(true)}
        updateData={(data, callback = () => {}) => this.setState({ ...data }, callback)}
        onOk={this.handleOk}
        onCancel={onCancel}
      />
    );
  }
}

export default props => {
  const { type } = props;

  if (['customPage', 'worksheet'].includes(type)) {
    return <CreateSheetOrPage key={props.projectId} {...props} />;
  }

  return <CreateChatbot {...props} />;
};
