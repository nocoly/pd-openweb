import React, { useState } from 'react';
import cx from 'classnames';
import styled from 'styled-components';
import { v4 as uuidv4 } from 'uuid';
import { BgIconButton, Icon } from 'ming-ui';
import { Flex, Skeleton } from 'ming-ui/antd-components';
import { AttachmentTooltip, PromptInput } from 'src/components/Agent/ui';
import AddedFiles from 'src/components/Mingo/ChatBot/components/AddedFiles';
import { useDailyBuildSuggestions } from 'src/components/Mingo/ChatBot/components/buildRecommender';
import UploadFiles from 'src/components/Mingo/ChatBot/components/UploadFiles';
import { isSandboxEnvironment } from 'src/utils/domain/app/sandbox';
import { VersionProductType } from 'src/utils/domain/shared/productFeatures';
import { formatResponseData } from 'src/utils/platform/file/attachment';
import { isComputeEnabled } from 'src/utils/platform/runtime/config';
import { getFeatureStatus } from 'src/utils/services/project';

const ATTACHMENT_TOKEN_TYPE = 71;
const MAX_ATTACHMENTS = 5;
const ALLOWED_MIME_TYPES = [
  {
    title: 'image',
    extensions: 'jpg,jpeg,png,webp,gif',
  },
  {
    title: 'doc',
    extensions: 'pdf,doc,docx,xls,xlsx,pptx,txt,md,csv,json,xml,html',
  },
];
const Wrapper = styled.div`
  ${() => (md.global.SysSettings.aiBrandThemeColor ? `--color-mingo: ${md.global.SysSettings.aiBrandThemeColor};` : '')}
  .aiLabel {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 10px;
    font-size: 15px;
    font-weight: 600;
    color: var(--color-mingo);
  }
  .sampleRecommendations {
    padding-block-start: 16px;
  }
  .sampleChips {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  .sampleChip {
    padding: 7px 16px;
    border-radius: 22px;
    border: 1px solid var(--color-border-primary);
    background: var(--color-background-card);
    font-size: 14px;
    color: var(--color-text-primary);
    cursor: pointer;
    transition: all 0.2s ease;
    /* hover：浅灰填充，保留灰边 */
    &:hover {
      background: var(--color-background-tertiary);
    }
    /* 按下/选中：白底 + 紫边 + 紫字 */
    &:active {
      border-color: var(--color-mingo);
      background: var(--color-background-card);
      color: var(--color-mingo);
    }
  }
  /* 加载中：复用全站 ming-ui Skeleton（主题化扫光），去掉其默认内边距 / 底色，芯片间留 10px 间距 */
  .chipSkeleton {
    padding: 0;
    background: transparent;
    ul {
      gap: 10px;
    }
  }
  .moreLabel {
    margin: 28px 0 12px;
    font-size: 13px;
    font-weight: 600;
    color: var(--color-text-secondary);
  }
  .moreGrid {
    display: flex;
    gap: 16px;
    align-items: stretch;
    &[hidden] {
      display: none;
    }
  }
  .bigCard,
  .computeCard {
    border: 1px solid var(--color-border-secondary);
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.2s ease;
    background: var(--color-background-card);
    &:hover {
      border-color: var(--color-border-hover);
      box-shadow: var(--shadow-sm);
    }
  }
  .bigCard {
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: 20px;
    .cardIcon {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 16px;
      font-size: 24px;
    }
    .cardTitle {
      font-size: 16px;
      font-weight: 600;
      color: var(--color-text-title);
    }
    .cardDesc {
      margin-top: 6px;
      font-size: 13px;
      color: var(--color-text-secondary);
    }
  }
  .computeCard {
    padding: 16px;
    .computeIcon {
      flex-shrink: 0;
      width: 48px;
      height: 48px;
      border-radius: 10px;
      color: var(--color-cyan-dark);
      background: color-mix(in srgb, var(--color-cyan-dark) 8%, var(--color-background-card));
    }
    .computeContent {
      min-width: 0;
      min-height: 52px;
    }
    .computeTitle {
      font-size: 17px;
      font-weight: 700;
      line-height: 26px;
      color: var(--color-text-primary);
    }
    .computeDesc {
      font-size: 12px;
      line-height: 18px;
      color: var(--color-text-secondary);
    }
  }
  .secondaryBox {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 4px;
    padding: 8px;
    border: 1px dashed rgba(216, 216, 216, 1);
    border-radius: 8px;
    background: var(--color-background-tertiary);
    &:hover {
      background: var(--color-background-hover);
    }
  }
  .secondaryRow {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 14px;
    color: var(--color-text-title);
    transition: background 0.2s ease;
    .rowIcon {
      font-size: 20px;
      color: var(--color-text-secondary);
    }
    &:hover {
      background: var(--color-background-card);
    }
  }
  .createMethod.disabled {
    cursor: not-allowed;
    opacity: 0.5;
    &:hover {
      background: transparent;
      border-color: var(--color-border-secondary);
      box-shadow: none;
    }
  }
  .otherMethod {
    min-height: 68px;
    padding: 10px 24px;
    border: 1px solid var(--color-border-primary);
    border-radius: 6px;
    cursor: pointer;
    &:hover {
      background: var(--color-background-hover);
    }
    .methodIcon {
      flex-shrink: 0;
      font-size: 24px;
      color: var(--color-text-secondary);
    }
    .methodTitle {
      font-size: 13px;
      font-weight: 700;
      line-height: 20px;
      color: var(--color-text-primary);
    }
    .methodDesc {
      font-size: 13px;
      line-height: 20px;
      color: var(--color-text-secondary);
    }
  }
`;

// 创建应用入口内容：弹层按创建方式切换，引导页默认平铺全部入口。
// 同时供「创建应用」弹窗（CreateAppEntryDialog）与新用户 /app/my 引导页（CreateFirstApp）复用。
export default function CreateAppEntryContent(props) {
  const {
    actions = [],
    showAi = true,
    projectId,
    autoFocus = true,
    onAiSubmit = () => {},
    onComputeClick,
    onClose = () => {},
    creationMethod,
  } = props;
  const [draft, setDraft] = useState('');
  const [draftAttachments, setDraftAttachments] = useState([]);
  const [inputId] = useState(() => `create-app-entry-prompt-${uuidv4()}`);
  // 示例提示词：按当前组织画像取 app-build-recommender 的推荐，从中随机取 3 条展示（每次打开重新随机）；
  // 空 / 失败回退静态样例。隐藏 AI 功能时连请求都不发（推荐本身由 agent 实时生成）。
  const { randomSamples: samples, status: samplesStatus } = useDailyBuildSuggestions(projectId, showAi);

  const cards = actions.filter(action => !action.hidden && action.variant === 'card');
  const rows = actions.filter(action => !action.hidden && action.variant === 'row');

  // 点击示例：直接以该条作为消息呼出 Mingo 发送（onAiSubmit 会写 mingoInitialMessage、emit SET_MINGO_VISIBLE 并关闭弹窗），
  // 与 MingoWelcome「试一试」搭建示例点击即发起一致；带上已选附件
  const handlePickSample = text => {
    onAiSubmit(text, draftAttachments);
  };

  const runAction = action => {
    if (action.disabled) return;
    action.onClick && action.onClick();
    onClose();
  };

  const handleSubmit = () => {
    // 必须有正文才能提交：仅有附件（无文本内容）不支持发送，与 MingoWelcome / ChatPanel 一致
    if (!draft.trim()) return;
    onAiSubmit(draft, draftAttachments);
  };

  return (
    <Wrapper>
      {showAi && (
        <div className="mBottom8" hidden={!!creationMethod && creationMethod !== 'ai'}>
          {!creationMethod && (
            <div className="aiLabel">
              <Icon icon="auto_awesome" className="Font18" />
              {_l('使用AI创建')}
            </div>
          )}
          <PromptInput
            className={creationMethod ? 'creationPrompt' : undefined}
            autoFocus={autoFocus && (!creationMethod || creationMethod === 'ai')}
            value={draft}
            onChange={setDraft}
            onSubmit={handleSubmit}
            placeholder={_l('告诉我您希望搭建什么样的应用？')}
            enableMention={false}
            inputId={inputId}
            minRows={3}
            maxRows={8}
            attachments={
              draftAttachments.length ? (
                <AddedFiles
                  files={draftAttachments}
                  onRemove={id => setDraftAttachments(prev => prev.filter(f => f.id !== id))}
                />
              ) : null
            }
            attachmentSlot={
              <UploadFiles
                tokenType={ATTACHMENT_TOKEN_TYPE}
                maxFilesLength={MAX_ATTACHMENTS}
                existingFiles={draftAttachments}
                allowMimeTypes={ALLOWED_MIME_TYPES}
                dropElementId={inputId}
                onAdd={(up, files) => {
                  setDraftAttachments(prev => [
                    ...prev,
                    ...files.map(f => ({
                      id: f.id,
                      size: f.size,
                      type: f.type,
                      name: f.name,
                      status: 'added',
                      file: f,
                    })),
                  ]);
                }}
                onUploadProgress={(up, file) => {
                  const progress = ((file.loaded / file.size) * 100).toFixed(0);
                  setDraftAttachments(prev =>
                    prev.map(f =>
                      f.id === file.id
                        ? {
                            ...f,
                            status: 'uploading',
                            file,
                            progress,
                          }
                        : f,
                    ),
                  );
                }}
                onUploaded={(up, file, response) => {
                  const commonAttachment = formatResponseData(file, response);
                  setDraftAttachments(prev =>
                    prev.map(f =>
                      f.id === file.id
                        ? {
                            ...f,
                            status: 'uploaded',
                            file,
                            commonAttachment,
                            url: file.url,
                          }
                        : f,
                    ),
                  );
                }}
                onError={file => {
                  setDraftAttachments(prev =>
                    prev.map(f =>
                      f.id === file?.id
                        ? {
                            ...f,
                            status: 'error',
                          }
                        : f,
                    ),
                  );
                }}
                removeFile={file => {
                  setDraftAttachments(prev => prev.filter(f => f.id !== file.id));
                }}
              >
                {creationMethod ? (
                  <button type="button" className="creationAttachmentButton" aria-label={_l('添加附件')}>
                    <Icon icon="add" className="Font20" />
                  </button>
                ) : (
                  <BgIconButton
                    style={{
                      borderRadius: '8px',
                      padding: '6px',
                    }}
                    icon="attachment"
                    tooltip={<AttachmentTooltip max={MAX_ATTACHMENTS} />}
                    popupPlacement="top"
                    onClick={() => {}}
                  />
                )}
              </UploadFiles>
            }
          />
          {(samplesStatus === 'loading' || !!samples.length) && (
            <Flex vertical gap={10} className="sampleRecommendations">
              <Flex align="center" gap={4} className="Font13 textSecondary">
                <Icon icon="auto_awesome" className="Font14" aria-hidden="true" />
                <span>{_l('AI 推荐')}</span>
              </Flex>
              {samplesStatus === 'loading' ? (
                <Skeleton
                  className="chipSkeleton pAll20"
                  active
                  paragraph={{
                    rows: 3,
                    width: ['132px', '168px', '120px'],
                  }}
                />
              ) : (
                <div className="sampleChips">
                  {samples.map(text => (
                    <div key={text} className="sampleChip" onClick={() => handlePickSample(text)}>
                      {text}
                    </div>
                  ))}
                </div>
              )}
            </Flex>
          )}
        </div>
      )}

      {/* 「更多」是相对上方 AI 创建而言；隐藏 AI 后这些就是全部入口，标题失去参照，不再展示 */}
      {showAi && !creationMethod && <div className="moreLabel">{_l('更多创建方式')}</div>}
      <Flex vertical gap={16}>
        {creationMethod === 'other' && (
          <Flex vertical gap={12}>
            {actions
              .filter(action => !action.hidden && action.id !== 'createFromEmpty')
              .map(action => (
                <Flex
                  key={action.id}
                  className={cx('otherMethod createMethod', { disabled: action.disabled })}
                  align="center"
                  gap={24}
                  onClick={() => runAction(action)}
                >
                  <Icon icon={action.icon} className="methodIcon" />
                  <Flex vertical gap={4}>
                    <div className="methodTitle">{action.title}</div>
                    <div className="methodDesc">{action.desc}</div>
                  </Flex>
                </Flex>
              ))}
          </Flex>
        )}
        <div className="moreGrid" hidden={!!creationMethod}>
          {cards.map(action => (
            <div
              key={action.id}
              className={cx('bigCard createMethod', {
                disabled: action.disabled,
              })}
              onClick={() => runAction(action)}
            >
              <div
                className="cardIcon"
                style={{
                  color: action.iconColor,
                  background: action.iconBg || 'var(--color-background-hover)',
                }}
              >
                <Icon icon={action.icon} />
              </div>
              <div className="cardTitle">{action.title}</div>
              {action.desc && <div className="cardDesc">{action.desc}</div>}
            </div>
          ))}
          {!!rows.length && (
            <div className="secondaryBox">
              {rows.map(action => (
                <div
                  key={action.id}
                  className={cx('secondaryRow createMethod', {
                    disabled: action.disabled,
                  })}
                  onClick={() => runAction(action)}
                >
                  <Icon icon={action.icon} className="rowIcon" />
                  <span>{action.title}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        {!creationMethod &&
          isComputeEnabled() &&
          !isSandboxEnvironment() &&
          getFeatureStatus(projectId, VersionProductType.compute) === '1' && (
            <Flex className="computeCard" align="center" gap={14} onClick={onComputeClick}>
              <Flex className="computeIcon" align="center" justify="center">
                <Icon icon="Compute" className="Font34" />
              </Flex>
              <Flex className="computeContent" vertical justify="center">
                <div className="computeTitle">{_l('Compute 网站应用')}</div>
                <div className="computeDesc">{_l('添加部署在 Compute 中的网站应用')}</div>
              </Flex>
            </Flex>
          )}
      </Flex>
    </Wrapper>
  );
}
