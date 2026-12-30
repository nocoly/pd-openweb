import React, { Fragment, useEffect, useState } from 'react';
import { Icon, LoadDiv } from 'ming-ui';
import { Tooltip } from 'ming-ui/antd-components';
import RegExpValidator from 'src/utils/domain/validation/expression';
import SmallCard from '../SmallCard';
import { loadImage } from '../utils';
import './index.less';

const LargeImageCard = props => {
  const { isMobile, previewUrl, onPreview, isDeleteFile, onDelete } = props;
  const [loading, setLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    loadImage(previewUrl)
      .then(() => {
        setLoading(false);
      })
      .catch(() => {
        setIsError(true);
        setLoading(false);
      });
  }, [previewUrl]);

  return (
    <div className="attachmentLargeImageCard">
      {loading ? (
        <LoadDiv />
      ) : (
        <Fragment>
          {isError ? (
            <div className="flexRow alignItemsCenter pAll10">
              <div style={{ width: 21, height: 24 }} className="fileIcon fileIcon-img" />
              <div className="mLeft10 textSecondary">{_l('图片过大，加载失败')}</div>
            </div>
          ) : (
            <img className="w100" src={previewUrl} onClick={isMobile ? onPreview : undefined} />
          )}
          {!isMobile && (
            <div className="mask">
              <div className="preview flexRow alignItemsCenter justifyContentCenter" onClick={onPreview}>
                <Tooltip title={_l('展开')} placement="bottom">
                  <Icon className="Font17 pointer" icon="worksheet_enlarge" />
                </Tooltip>
              </div>
            </div>
          )}
        </Fragment>
      )}
      {isMobile && isDeleteFile && (
        <Icon
          icon="cancel"
          className="closeIcon textTertiary Font19"
          aria-label={_l('删除附件')}
          onClick={e => {
            e.stopPropagation();
            onDelete();
          }}
        />
      )}
    </div>
  );
};

export default props => {
  const { data, ...otherProps } = props;
  const { isMdFile, isKc, isUrlPreview } = props;
  const isUploading = data.base && 'progress' in data;
  const isPicture = isMdFile
    ? RegExpValidator.fileIsPicture(data.fileExt || data.ext)
    : RegExpValidator.fileIsPicture(data.fileExt);

  if (props.isMobile && (isUploading || (props.isDeleteFile && (!isPicture || props.isDeleted)))) {
    return <SmallCard {...props} />;
  }

  if (!isPicture) {
    return <div />;
  }

  if (isMdFile) {
    const { browse, onMDPreview } = props;
    const previewUrl = isUrlPreview
      ? data.previewUrl
      : data.previewUrl.replace(/imageView2\/\d\/w\/\d+\/h\/\d+(\/q\/\d+)?/, `imageView2/0`);
    return (
      <LargeImageCard
        {...otherProps}
        previewUrl={previewUrl}
        onDelete={() => props.onDeleteMDFile(data)}
        onPreview={e => {
          e.stopPropagation();
          browse ? onMDPreview(data) : alert(_l('您权限不足，无法预览，请联系管理员或文件上传者'), 3);
        }}
      />
    );
  } else {
    const { url, onKCPreview, onPreview } = props;
    const previewImageUrl = isKc
      ? data.viewUrl
      : isUrlPreview
        ? url
        : url.indexOf('imageView2') > -1
          ? url.replace(/imageView2\/\d\/w\/\d+\/h\/\d+(\/q\/\d+)?/, 'imageView2/0')
          : url + `${url.includes('?') ? '&' : '?'}imageView2/0`;
    return (
      <LargeImageCard
        {...otherProps}
        previewUrl={previewImageUrl}
        onDelete={() => (isKc ? props.onDeleteKCFile(data) : props.onDeleteFile(data))}
        onPreview={() => {
          isKc ? onKCPreview(data) : onPreview(data);
        }}
      />
    );
  }
};
