import React, {
  forwardRef,
  Fragment,
  useContext,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import cx from 'classnames';
import _ from 'lodash';
import PropTypes from 'prop-types';
import { SortableList } from 'ming-ui';
import { useMobileConfirmPopup } from 'ming-ui/antd-mobile-components';
import { withOpeners } from 'ming-ui/hooks/useFunctionWrapComponent';
import attachmentApi from 'src/api/attachment';
import RecordInfoContext from 'worksheet/common/recordInfo/RecordInfoContext';
import { openControlAttachmentInNewTab } from 'worksheet/controllers/record';
import { usePreviewAttachments } from 'src/components/previewAttachments/previewAttachments';
import { useShareAttachment } from 'src/components/shareAttachment/shareAttachment';
import { isWpsPreview } from 'src/pages/kc/utils';
import { formatFileSize } from 'src/utils/core/file';
import { getAdvanceSetting } from 'src/utils/domain/control/advancedSetting';
import { WIDGETS_TO_API_TYPE_ENUM } from 'src/utils/domain/control/widgetTypes';
import { getClassNameByExt } from 'src/utils/domain/file/classification';
import RegExpValidator from 'src/utils/domain/validation/expression';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import { addBehaviorLog, compatibleMDJS } from 'src/utils/services/project';
import ImageCard from './ImageCard';
import LargeImageCard from './LargeImageCard';
import ListCard, { ListCardHeader } from './ListCard';
import SmallCard from './SmallCard';
import { isDeletedAttachment } from './utils';
import WaitingUpload from './WaitingUpload';
import './index.less';

const showTypes = {
  1: 'imageFilesWrap',
  2: 'smallFilesWrap',
  3: 'listFilesWrap',
  4: 'largeImageFilesWrap',
};

const showCardTypes = {
  1: 'attachmentImageCard',
  2: 'attachmentSmallCard',
  3: 'attachmentListCard',
  4: 'attachmentLargeImageCard',
};

const CardComponent = {
  1: ImageCard,
  2: SmallCard,
  3: ListCard,
  4: LargeImageCard,
};

const heights = {
  1: 130 + 6, // height + marginBottom
  2: 56 + 6,
  3: 52,
};

const isMobile = browserIsMobile();

const sortFiles = files => {
  return files.sort((a, b) => a.index - b.index);
};

const filterImageAttachments = data => {
  const isMdFile = data.accountId || data.sourceID;
  return isMdFile
    ? RegExpValidator.fileIsPicture(data.refId ? data.fileExt : data.ext)
    : RegExpValidator.fileIsPicture(data.fileExt);
};

const renderSortableItem = props => {
  const {
    recordId,
    showType,
    allowShare,
    wpsEditUrls,
    allowDownload,
    allowEditName,
    onOpenControlAttachmentInNewTab,
    item,
  } = props;
  const isDeleted = isDeletedAttachment(item);
  const data = isDeleted && !item.fileID ? { ...item, fileID: item.fileId } : item;
  const { accountId, sourceID } = data;
  const isMdFile = accountId || sourceID || isDeleted;
  const isKc = !!data.refId;

  const FileComponent = CardComponent[showType];
  const fileProps = {
    isMdFile,
    isKc,
    isDeleted,
    wpsEditUrl: !isDeleted && allowEditName ? wpsEditUrls[data.fileID] : undefined,
    allowShare: isDeleted || (data.ext || '').includes('url') ? false : allowShare,
    allowDownload: isDeleted ? false : allowDownload,
    allowEditName: isDeleted ? false : allowEditName,
    onOpenControlAttachmentInNewTab: isDeleted ? undefined : onOpenControlAttachmentInNewTab,
  };

  if (isMdFile) {
    const isPicture = isKc ? !!data.shareUrl : RegExpValidator.fileIsPicture(data.ext);
    Object.assign(fileProps, {
      isPicture,
      browse: !isDeleted && (isKc ? !!data.shareUrl : true),
      fileClassName: getClassNameByExt(data.attachmentType === 5 ? false : data.ext),
      fileSize: isDeleted ? '' : formatFileSize(data.filesize),
      isUrlPreview: ['.HEIC', '.HEIF'].includes(data.ext?.toLocaleUpperCase()),
      isMore:
        !isDeleted &&
        (fileProps.wpsEditUrl ||
          allowShare ||
          allowDownload ||
          (allowEditName && !isKc) ||
          (recordId && onOpenControlAttachmentInNewTab && _.isEmpty(window.shareState))) &&
        md.global.Account.accountId &&
        !_.get(window, 'shareState.shareId'),
      isDownload: isDeleted
        ? false
        : isKc
          ? data.allowDown === 'ok'
          : data.accountId === md.global.Account.accountId || isPicture || data.allowDown === 'ok',
    });
  } else {
    Object.assign(fileProps, {
      fileClassName: getClassNameByExt(data.fileExt),
      isPicture: RegExpValidator.fileIsPicture(data.fileExt),
      fileSize: formatFileSize(data.fileSize),
      isUrlPreview: ['.HEIC', '.HEIF'].includes(data.fileExt?.toLocaleUpperCase()),
      url: data.previewUrl || data.url || '',
    });
  }

  return <FileComponent {...props} data={data} {...fileProps} isMobile={isMobile} />;
};

const SortableListWrap = forwardRef(function SortableListWrap(props, ref) {
  const { list, className, smallSize, style, isListCard, canDrag, temporaryAttachments = [], ...otherProps } = props;
  const containerRef = useRef(null);
  useImperativeHandle(ref, () => ({ getContainer: () => containerRef.current }), []);
  let waitingAttachments = [];

  if (isMobile) {
    waitingAttachments =
      temporaryAttachments?.filter(item => {
        const progress = Number(item?.progress);
        const existsInList = list?.some(l => l.id === item?.id);
        return !isNaN(progress) && progress === 0 && !existsInList;
      }) ?? [];
  }

  const { showType } = props;

  const removeUploadingFile = file => {
    props.removeUploadingFile?.(file);
  };

  return (
    <div
      style={style}
      ref={containerRef}
      className={cx('overflowHidden', { mTop8: !['3'].includes(showType), hide: !list.length })}
    >
      <div className={cx(className, 'attachmentFilesWrap', showTypes[showType], { mobile: isMobile, smallSize })}>
        <SortableList
          renderBody
          dragPreviewImage
          canDrag={canDrag}
          useDragHandle={isListCard}
          itemKey="fileID"
          itemClassName={showCardTypes[showType]}
          items={list}
          renderItem={options => renderSortableItem({ ...options, ...otherProps })}
          onSortEnd={otherProps.onSortEnd}
        />

        {isMobile &&
          waitingAttachments?.map(item => (
            <WaitingUpload key={item.id} type={showType} file={item} removeUploadingFile={removeUploadingFile} />
          ))}
      </div>
    </div>
  );
});

const Files = props => {
  const { open: openShareAttachment, holder: shareAttachmentHolder } = useShareAttachment();
  const { open: openDeleteConfirm, holder: deleteConfirmHolder } = useMobileConfirmPopup();
  const {
    className,
    controlId,
    controlType,
    onChangedAllFiles,
    onSortAttachment,
    onAttachmentName,
    flag,
    masterData,
    customButton = {},
    workId,
    instanceId,
    confirmBeforeDelete,
    ...otherProps
  } = props;
  const { attachmentData, knowledgeAtts, attachments, from, onChangeAttachmentData, onChangeAttachments } = props;
  const latestProps = useRef(props);

  useLayoutEffect(() => {
    latestProps.current = props;
  });
  const allAttachments = useMemo(() => {
    return sortFiles(
      attachments
        .concat(knowledgeAtts)
        .concat(attachmentData)
        .map(file => (isDeletedAttachment(file) && !file.fileID ? { ...file, fileID: file.fileId } : file)),
    );
  }, [attachments, knowledgeAtts, attachmentData]);
  const [sortAllAttachments, setSortAllAttachments] = useState(allAttachments);
  const [viewMoreVisible, setViewMoreVisible] = useState(false);
  const [collapsed, setCollapsed] = useState(true);
  const viewMore = props.viewMore && collapsed;
  const [smallSize, setSmallSize] = useState(false);
  const [wpsEditUrls, setWpsEditUrls] = useState({});
  const { recordBaseInfo = {} } = useContext(RecordInfoContext) || props;
  const { openPreviewAttachments } = props;
  const attachmentContext = {
    worksheetId: recordBaseInfo.worksheetId,
    recordId: recordBaseInfo.recordId,
    controlId,
    isDraft: props.isDraft,
    masterWorksheetId: _.get(masterData, 'worksheetId'),
    masterRecordId: _.get(masterData, 'recordId'),
    masterControlId: _.get(masterData, 'controlId'),
    workId: recordBaseInfo.workId || workId,
    instanceId: recordBaseInfo.instanceId || instanceId,
  };
  const ref = useRef(null);

  const { showType, allowSort } = props;
  const isListCard = ['3'].includes(showType);
  const isLargeImageCard = ['4'].includes(showType);
  const showLineCount = isListCard ? 10 : 5;
  const isOtherSheet = controlType === WIDGETS_TO_API_TYPE_ENUM.SHEET_FIELD;
  const isSubListFile =
    masterData &&
    _.get(
      (masterData.formData || []).find(l => l.controlId === masterData.controlId),
      'type',
    ) === WIDGETS_TO_API_TYPE_ENUM.SUB_LIST;

  useEffect(() => {
    const frame = requestAnimationFrame(() => setSortAllAttachments(allAttachments));
    return () => cancelAnimationFrame(frame);
  }, [allAttachments]);

  useEffect(() => {
    const filesElement = ref.current?.getContainer()?.querySelector('.attachmentFilesWrap');

    const updateLayout = () => {
      if (isLargeImageCard) {
        const imageAttachments = sortAllAttachments.filter(filterImageAttachments);
        setViewMoreVisible(!!props.viewMore && imageAttachments.length > showLineCount);
      } else if (filesElement) {
        const { clientHeight, clientWidth } = filesElement;
        setViewMoreVisible(!!props.viewMore && clientHeight > heights[showType] * showLineCount);

        if (!isMobile && clientWidth && ['1'].includes(showType)) {
          setSmallSize(clientWidth <= 160);
        }

        if (!isMobile && clientWidth && ['2', '3'].includes(showType)) {
          setSmallSize(clientWidth <= 300);
        }
      }
    };

    const frame = requestAnimationFrame(updateLayout);
    const observer =
      props.viewMore && !isLargeImageCard && filesElement && window.ResizeObserver
        ? new ResizeObserver(updateLayout)
        : null;

    // 列表可能在首次测量后才完成布局，监听内层列表高度以重新判断溢出。
    observer?.observe(filesElement);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [sortAllAttachments, flag, isLargeImageCard, props.viewMore, showLineCount, showType]);

  useEffect(() => {
    return () => {
      const ele = document.querySelector(`.attachmentsPreview-${controlId}`);
      if (!isMobile || !ele || !ele.parentNode) return;
      document.body.removeChild(ele.parentNode);
    };
  });

  const confirmDelete = onDelete => {
    if (confirmBeforeDelete) {
      openDeleteConfirm({
        title: _l('确认删除此附件？'),
        confirmText: _l('删除'),
        confirmType: 'delete',
        closeOnMaskClick: true,
        closeFnName: 'onConfirm',
        onConfirm: onDelete,
      });
    } else {
      onDelete();
    }
  };

  // 删除明道云附件
  const handleDeleteMDFile = data => {
    confirmDelete(() => {
      const { attachmentData, onChangeAttachmentData } = latestProps.current;
      const files = attachmentData.filter(item => (item.fileID || item.fileId) !== data.fileID);
      onChangeAttachmentData(files);
    });
  };

  // 删除未保存的知识附件
  const handleDeleteKCFile = data => {
    confirmDelete(() => {
      const { knowledgeAtts, onChangeKnowledgeAtts } = latestProps.current;
      const files = knowledgeAtts.filter(item => item.refId !== data.refId);
      onChangeKnowledgeAtts(files);
    });
  };

  // 删除未保存的七牛云附件
  const handleDeleteFile = data => {
    confirmDelete(() => {
      const { attachments, onChangeAttachments, onRemoveFile } = latestProps.current;
      const files = attachments.filter(item => item.fileID !== data.fileID);
      onChangeAttachments(files);
      onRemoveFile(_.find(attachments, { fileID: data.fileID }));
    });
  };

  // 重命名未保存的七牛云附件
  const handleResetNameFile = (id, newName) => {
    newName = newName.trim();

    if (/[/\\:*?"<>|]/g.test(newName)) {
      alert(_l('名称不能包含以下字符：') + '\\ / : * ? " < > |', 3);
      return;
    }

    const error = props.checkValueByFilterRegex(newName);

    if (error) {
      alert(error, 2);
      return;
    }

    if (_.isEmpty(newName)) {
      alert(_l('名称不能为空'), 2);
      return;
    }

    const files = attachments.map(item => {
      if (item.fileID === id) {
        item.originalFileName = newName;
      }

      return item;
    });
    onChangeAttachments(files);
  };

  // 明道云附件预览
  const handleMDPreview = data => {
    const { allowShare, allowDownload = false, advancedSetting, projectId, allowEditOnline } = props;
    const { allowedit, onlyeditself } = advancedSetting;
    const attachmentEditContext = {
      ...attachmentContext,
      projectId,
      allowEdit:
        allowEditOnline &&
        allowedit === '1' &&
        ((onlyeditself === '1' && md.global.Account.accountId === data.accountId) || onlyeditself !== '1'),
      ...customButton,
    };
    const hideFunctions = ['editFileName', 'saveToKnowlege']
      .concat(allowDownload ? [] : ['download'])
      .concat(allowShare ? [] : ['share']);
    addBehaviorLog('previewFile', recordBaseInfo.worksheetId, { fileId: data.fileID, rowId: recordBaseInfo.recordId });

    const file = _.find(attachmentData, { fileID: data.fileID }) || {};
    compatibleMDJS(
      'previewImage',
      {
        nameEditing: props.allowEditName, // 默认true, 是否允许修改文件名
        deletion: props.allowEditName, // 默认true, 是否允许删除文件
        sharing: props.allowEditName, // 默认true, 是否允许对外分享, 第三方应用打开
        download: props.allowDownload, // 默认true, 是否允许下载, file.allowdown 对单个文件仍有效
        index: _.findIndex(attachmentData, { fileID: data.fileID }), // 当前文件序列, 默认为0, 显示files中第一个
        files: attachmentData, // 全部文件列表, H5端直接传给App即可, App做各类型数据兼容
        filterRegex: _.get(advancedSetting, 'filterRegex'), // 给到生效中的文件名正则, 修改文件名时需要符合正则要求
        docwatermark: _.get(advancedSetting, 'docwatermark'),
        checkValueByFilterRegex: props.checkValueByFilterRegex,
        worksheetId: recordBaseInfo.worksheetId,
        rowId: recordBaseInfo.recordId,
        controlId,
        onlineEditing:
          allowedit === '1' &&
          ((onlyeditself === '1' && md.global.Account.accountId === data.accountId) || onlyeditself !== '1') &&
          isWpsPreview(RegExpValidator.getExtOfFileName(file.ext), true), // @11.1 文档在线编辑
      },
      () => {
        openPreviewAttachments(
          {
            theme: `attachmentsPreview-${controlId}`,
            attachments: attachmentData,
            index: _.findIndex(attachmentData, { fileID: data.fileID }),
            callFrom: 'player',
            sourceID: data.sourceID,
            commentID: data.commentID,
            fromType: data.fromType,
            docversionid: data.docVersionID,
            showThumbnail: true,
            showAttInfo: false,
            hideFunctions: hideFunctions,
            fileId: data.fileID,
            ...attachmentEditContext,
            documentWatermark: getAdvanceSetting(props, 'docwatermark')?.type === 1,
          },
          {
            ...attachmentEditContext,
            mdReplaceAttachment: newAttachment => {
              const newAttachmentData = attachmentData.slice();

              if (newAttachment && newAttachment.docVersionID) {
                const attachmentIndex = _.findIndex(attachmentData, d => d.docVersionID === newAttachment.docVersionID);

                if (attachmentIndex > -1) {
                  newAttachmentData[attachmentIndex] = newAttachment;
                  onChangeAttachmentData(newAttachmentData);
                }
              }
            },
            openControlAttachmentInNewTab:
              !isMobile && controlId && !isOtherSheet && handleOpenControlAttachmentInNewTab,
          },
        );
      },
      () => handleTriggerMore(file),
    );
  };

  // 未保存的知识附件预览
  const handleKCPreview = data => {
    const res = knowledgeAtts.filter(item => item.node).map(item => item.node);
    compatibleMDJS(
      'previewImage',
      {
        index: _.findIndex(res, { id: data.fileID }),
        files: res,
        filterRegex: _.get(props.advancedSetting, 'filterRegex'),
        docwatermark: _.get(props, 'advancedSetting.docwatermark'),
        checkValueByFilterRegex: props.checkValueByFilterRegex,
        worksheetId: recordBaseInfo.worksheetId,
        rowId: recordBaseInfo.recordId,
        controlId,
      },
      () => {
        openPreviewAttachments({
          theme: `attachmentsPreview-${controlId}`,
          attachments: res,
          index: _.findIndex(res, { id: data.fileID }),
          callFrom: 'kc',
          hideFunctions: ['editFileName', 'share', 'saveToKnowlege'],
        });
      },
    );
  };

  // 未保存的七牛云附件预览
  const handlePreview = data => {
    const res = attachments.map(item => {
      return {
        name: `${item.originalFileName || _l('未命名')}${item.fileExt}`,
        path: item.previewUrl ? `${item.previewUrl}` : item.url ? item.url : `${item.serverName}${item.key}`,
        previewAttachmentType: 'QINIU',
        size: item.fileSize,
        fileid: item.fileID,
      };
    });
    compatibleMDJS(
      'previewImage',
      {
        index: _.findIndex(attachments, { fileID: data.fileID }),
        files: attachments.map(item => ({
          ...item,
          privateDownloadUrl: item.url,
          viewUrl: item.url,
          downloadUrl: item.url,
        })),
        filterRegex: _.get(props, 'advancedSetting.filterRegex'),
        docwatermark: _.get(props, 'advancedSetting.docwatermark'),
        checkValueByFilterRegex: props.checkValueByFilterRegex,
        worksheetId: recordBaseInfo.worksheetId,
        rowId: recordBaseInfo.recordId,
        controlId,
      },
      () => {
        openPreviewAttachments({
          theme: `attachmentsPreview-${controlId}`,
          attachments: res,
          index: _.findIndex(attachments, { fileID: data.fileID }),
          callFrom: 'chat',
          hideFunctions: ['editFileName', 'share', 'saveToKnowlege'],
        });
      },
    );
  };

  const handleSortEnd = files => {
    const attachments = [];
    const knowledgeAtts = [];
    const attachmentData = [];
    files.forEach((data, index) => {
      const { accountId, sourceID, refId } = data;
      const isMdFile = accountId || sourceID || isDeletedAttachment(data);
      const isKc = !!refId;
      data.index = index;
      if (isMdFile) {
        attachmentData.push(data);
      } else {
        if (isKc) {
          knowledgeAtts.push(data);
        } else {
          attachments.push(data);
        }
      }
    });
    setSortAllAttachments(files);
    if (attachments.length || knowledgeAtts.length) {
      onChangedAllFiles({
        attachments,
        knowledgeAtts,
        attachmentData,
      });
    } else {
      onSortAttachment(attachmentData);
    }
  };

  const handleOpenControlAttachmentInNewTab = (fileId, options = {}) => {
    const { projectId } = props;
    const openOptions = _.omitBy(options, _.isUndefined);

    if (!recordBaseInfo) {
      return;
    }

    addBehaviorLog('previewFile', recordBaseInfo.worksheetId, { fileId, rowId: recordBaseInfo.recordId });
    openControlAttachmentInNewTab(
      _.assign(
        _.pick(recordBaseInfo, ['appId', 'projectId', 'recordId', 'viewId', 'worksheetId']),
        {
          controlId,
          fileId,
          projectId: _.get(recordBaseInfo, 'projectId') || projectId,
          getType: from === 21 ? from : undefined,
        },
        openOptions,
      ),
    );
  };

  const handleTriggerMore = file => {
    const { advancedSetting } = props;
    const { allowedit, onlyeditself } = advancedSetting;
    const parentWorksheetId = _.get(masterData, 'worksheetId');
    const parentRowId = _.get(masterData, 'recordId');
    const parentControlId = _.get(masterData, 'controlId');

    if (
      allowedit === '1' &&
      ((onlyeditself === '1' && md.global.Account.accountId === file.accountId) || onlyeditself !== '1') &&
      isWpsPreview(RegExpValidator.getExtOfFileName(file.ext), true) &&
      !_.get(window, 'shareState.shareId') &&
      md.global.Config.EnableDocEdit
    ) {
      let attachmentShareId;

      if (!controlId) {
        attachmentShareId = location.pathname.match(/.*\/(recordfile|rowfile)\/(\w+)/)[2];
      }

      attachmentApi
        .getAttachmentEditDetail({
          fileId: file.fileID,
          worksheetId: recordBaseInfo.worksheetId,
          rowId: recordBaseInfo.recordId,
          controlId,
          attachmentShareId,
          parentWorksheetId,
          parentRowId,
          foreignControlId: parentControlId,
          editType: 1, // 1:表单内附件 2:打印模板
          workId: recordBaseInfo.workId || workId,
          instanceId: recordBaseInfo.instanceId || instanceId,
          ...customButton,
        })
        .then(data => {
          if (window.isMingDaoApp && window.MDJS && window.MDJS.onlineEditingURLLoaded) {
            window.MDJS.onlineEditingURLLoaded({
              fileId: file.fileID,
              url: data.wpsEditUrl,
            });
            return;
          }

          setWpsEditUrls(values => ({ ...values, [file.fileID]: data.wpsEditUrl }));
        });
    } else if (window.isMingDaoApp && window.MDJS && window.MDJS.onlineEditingURLLoaded) {
      window.MDJS.onlineEditingURLLoaded({
        fileId: file.fileID,
        url: '',
      });
    }
  };

  return (
    <Fragment>
      {shareAttachmentHolder}
      {deleteConfirmHolder}
      {isListCard && !!sortAllAttachments.length && <ListCardHeader />}
      <SortableListWrap
        ref={ref}
        isListCard={isListCard}
        style={viewMore && !isLargeImageCard ? { maxHeight: heights[showType] * showLineCount } : undefined}
        canDrag={allowSort}
        className={className}
        smallSize={smallSize}
        list={
          isLargeImageCard && viewMoreVisible && viewMore
            ? sortAllAttachments.filter(filterImageAttachments).filter((_, index) => index < showLineCount)
            : sortAllAttachments
        }
        wpsEditUrls={wpsEditUrls}
        controlId={controlId}
        worksheetId={recordBaseInfo.worksheetId}
        recordId={recordBaseInfo.recordId}
        isOtherSheet={isOtherSheet}
        isSubListFile={isSubListFile}
        masterData={masterData}
        attachmentContext={attachmentContext}
        onDeleteMDFile={handleDeleteMDFile}
        onDeleteKCFile={handleDeleteKCFile}
        onDeleteFile={handleDeleteFile}
        onResetNameFile={handleResetNameFile}
        onAttachmentName={(id, name) => {
          name = name.trim();
          if (/[/\\:*?"<>|]/g.test(name)) {
            alert(_l('名称不能包含以下字符：') + '\\ / : * ? " < > |', 3);
            return;
          }

          if (_.isEmpty(name)) {
            alert(_l('名称不能为空'), 2);
            return;
          }

          onAttachmentName(id, name, {
            instanceId: recordBaseInfo.instanceId,
            workId: recordBaseInfo.workId,
          });
        }}
        onMDPreview={handleMDPreview}
        onKCPreview={handleKCPreview}
        onPreview={handlePreview}
        onOpenControlAttachmentInNewTab={controlId && !isOtherSheet && handleOpenControlAttachmentInNewTab}
        onSortEnd={handleSortEnd}
        onTriggerMore={handleTriggerMore}
        openShareAttachment={openShareAttachment}
        {...otherProps}
        removeUploadingFile={file => confirmDelete(() => latestProps.current.removeUploadingFile?.(file))}
      />

      {props.viewMore && viewMoreVisible && (
        <Fragment>
          <div
            className={cx(
              'attachmentFilesViewMoreWrap pBottom10 flexRow alignItemsCenter',
              showType === '3' ? 'pTop10' : 'pTop5',
            )}
            onClick={() => setCollapsed(!collapsed)}
          >
            <span className="colorPrimary pointer">{viewMore ? _l('查看更多') : _l('收起')}</span>
          </div>
        </Fragment>
      )}
    </Fragment>
  );
};

export default withOpeners(Files, { openPreviewAttachments: usePreviewAttachments });

Files.propTypes = {
  from: PropTypes.number,
  className: PropTypes.string,
  customButton: PropTypes.shape({}),
  confirmBeforeDelete: PropTypes.bool,
  removeUploadingFile: PropTypes.func,
};
