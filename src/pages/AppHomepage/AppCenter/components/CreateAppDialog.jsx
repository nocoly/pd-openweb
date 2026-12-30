import React, { useEffect, useRef, useState } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import { Icon, LoadDiv } from 'ming-ui';
import { Input, Modal, Tooltip } from 'ming-ui/antd-components';
import { generateAppOrWorksheetDescription } from 'src/utils/services/app';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';

const REMARK_TEXTAREA_AUTO_SIZE = { minRows: 1, maxRows: 5 };

const Wrapper = styled.div`
  &.embedded {
    .mBottom10 {
      font-weight: 700;
      line-height: 20px;
      margin-bottom: 8px;
    }
    .mBottom20 {
      margin-bottom: 20px;
    }
    .hap-input {
      min-height: 36px;
      padding-inline: 12px;
      border-radius: 6px;
    }
    textarea {
      padding: 7px 12px;
      line-height: 20px;
    }
  }
  .withdraw,
  .active {
    padding: 2px 5px;
    border-radius: 3px;
  }
  .withdraw:hover {
    background: var(--color-background-hover);
  }
  .active {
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
`;

const remarkMaxLength = 150;

const CreateAppDialog = props => {
  const { onSave, onCancel, embedded = false, formId, autoFocus = true, onBusyChange } = props;
  const [appInfo, setAppInfo] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const nameInputRef = useRef(null);

  // 标签内容保留挂载，重新激活时需要主动聚焦。
  useEffect(() => {
    if (embedded && autoFocus) nameInputRef.current?.focus({ preventScroll: true });
  }, [embedded, autoFocus]);

  const handleCreateAi = () => {
    setLoading(true);
    setAppInfo(values => ({ ...values, shortdesc: '' }));
    generateAppOrWorksheetDescription({
      name: appInfo.name,
      description: appInfo.shortdesc,
      data: appInfo,
      isApp: true,
    })
      .then(res => {
        const { isSuccess, content, errorMsg } = res.data || {};

        if (isSuccess) {
          setAppInfo(values => ({ ...values, sourceAi: true, shortdesc: content.value }));
        } else {
          alert(errorMsg, 3);
        }

        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  };

  const renderState = () => {
    if (saving) return null;
    if (loading) {
      return (
        <div className="flexRow alignItemsCenter">
          <LoadDiv className="mRight5" size="small" />
          {_l('AI 生成中...')}
        </div>
      );
    }

    if (appInfo.shortdesc && appInfo.sourceAi && !loading) {
      return (
        <div
          className="flexRow alignItemsCenter textTertiary withdraw pointer"
          onClick={() => {
            setAppInfo(values => ({ ...values, sourceAi: undefined, shortdesc: appInfo.lastShortdesc || '' }));
          }}
        >
          <Icon icon="back" className="Font17 mRight2" />
          {_l('撤销')}
        </div>
      );
    }

    if (!appInfo.name) return null;
    return (
      <div
        className={cx('flexRow alignItemsCenter', { active: appInfo.name, textTertiary: !appInfo.name })}
        onClick={appInfo.name && handleCreateAi}
      >
        <span className="mRight4 bold">{_l('AI 生成')}</span>
        <Icon icon="auto_awesome" />
      </div>
    );
  };

  const isError = _.get(appInfo, 'shortdesc.length') > remarkMaxLength;

  // 同步锁定提交，等待数据库选择和创建请求全部结束后再恢复操作。
  const handleSubmit = async () => {
    if (submitting.current || loading) return false;
    if (isError) {
      alert(_l('描述文字超出上限'), 2);
      return false;
    }

    submitting.current = true;
    setSaving(true);
    onBusyChange?.(true);
    try {
      const created = await onSave({ name: appInfo.name || _l('未命名应用'), shortdesc: appInfo.shortdesc });
      if (created) onCancel();
      return created;
    } catch (error) {
      alertIfNotUnauthorized(error, _l('新建应用失败！'), 2);
      return false;
    } finally {
      submitting.current = false;
      setSaving(false);
      onBusyChange?.(false);
    }
  };

  const content = (
    <Wrapper className={cx({ embedded })}>
      <div className="mBottom20">
        <div className="mBottom10">
          <span>{_l('名称')}</span>
        </div>
        <div className="w100">
          <Input
            ref={nameInputRef}
            autoFocus={autoFocus && !embedded}
            disabled={saving}
            className="w100"
            placeholder={embedded ? _l('请输入应用名称') : _l('请输入')}
            value={appInfo.name}
            onChange={event => setAppInfo(values => ({ ...values, name: event.target.value }))}
          />
        </div>
      </div>
      <div>
        <div className="mBottom10 flexRow alignItemsCenter justifyContentBetween">
          <div className="flexRow alignItemsCenter">
            <span>{embedded ? _l('描述') : _l('备注')}</span>
            {!embedded && (
              <Tooltip
                title={_l('用于概括应用的主要用途和业务定位，便于AI正确理解和使用。备注内容不会直接展示给普通用户。')}
              >
                <Icon icon="info_outline" className="textTertiary Font15 pointer mLeft5" />
              </Tooltip>
            )}
          </div>
          {!md.global.SysSettings.hideAIBasicFun && renderState()}
        </div>
        <div className={cx('w100', { error: isError })}>
          <Input.TextArea
            autoSize={REMARK_TEXTAREA_AUTO_SIZE}
            className="w100"
            disabled={loading || saving}
            status={isError ? 'error' : undefined}
            placeholder={
              loading
                ? _l('AI 生成中...')
                : embedded
                  ? _l('例如：跟进销售线索的客户管理系统')
                  : _l('例如: 跟进销售线索的客户管理系统')
            }
            value={appInfo.shortdesc}
            onChange={event =>
              setAppInfo(values => ({
                ...values,
                sourceAi: undefined,
                shortdesc: event.target.value,
                lastShortdesc: event.target.value,
              }))
            }
          />
          <div className="TxtRight">{isError ? `${appInfo.shortdesc.length} / ${remarkMaxLength}` : ''}</div>
        </div>
      </div>
    </Wrapper>
  );

  if (embedded) {
    return (
      <form
        id={formId}
        onSubmit={event => {
          event.preventDefault();
          handleSubmit();
        }}
      >
        {content}
      </form>
    );
  }

  return (
    <Modal
      open
      mask={{ closable: !saving }}
      keyboard={!saving}
      closable={!saving}
      title={_l('从空白创建应用')}
      okText={_l('创建')}
      width={540}
      confirmLoading={saving}
      okButtonProps={{ disabled: loading }}
      onOk={handleSubmit}
      onCancel={() => !submitting.current && onCancel()}
    >
      {content}
    </Modal>
  );
};

export default CreateAppDialog;
