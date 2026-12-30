import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import { LoadDiv } from 'ming-ui';
import { Flex, Input, Modal, Tabs } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import accountAjax from 'src/api/account';
import userAjax from 'src/api/user';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';

const MIN_LENGTH = 10;
const MAX_LENGTH = 300;
const TAB_KEY = { WORK_DUTY: 'workDuty', PREFERENCE: 'preference' };

const TEXT_COUNT = {
  max: MAX_LENGTH,
  show: ({ count, maxLength }) => _l('%0/%1字', count, maxLength),
};

const TEXTAREA_STYLES = {
  textarea: { minHeight: 132, padding: '12px 12px 28px', resize: 'none' },
  count: { bottom: 8, insetInlineEnd: 12 },
};

// 下划线加粗到 3px，与项目内既有页签（如 worksheetConfigHeader、FormExtend）保持一致；
// 页签左右留 padding，下划线比文字略宽
const SettingTabs = styled(Tabs)`
  .hap-tabs-tab {
    padding-inline: 6px;
    font-size: 14px;
    font-weight: bold;
  }
  .hap-tabs-ink-bar {
    height: 3px;
  }
`;

// 弹窗容器左右内边距为 24px：滚动区向右撑出 24px 并以等量内边距补回，滚动条贴在弹窗最右侧
const Content = styled.div`
  min-height: 240px;
  max-height: 60vh;
  overflow-y: auto;
  margin-inline-end: -24px;
  padding-inline-end: 24px;
  .settingDesc {
    color: var(--color-text-primary);
  }
`;

// 空值视为清空可直接保存，非空时不足 10 字拦截
const isTooShort = value => !!value && value.trim().length < MIN_LENGTH;

function PersonalSetting({ onClose }) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activeKey, setActiveKey] = useState(TAB_KEY.WORK_DUTY);
  const [workDuties, setWorkDuties] = useState([]);
  const [originWorkDuties, setOriginWorkDuties] = useState({});
  const [preference, setPreference] = useState('');
  const [originPreference, setOriginPreference] = useState('');
  const [showError, setShowError] = useState(false);

  useEffect(() => {
    let disposed = false;

    Promise.all([userAjax.getMyProjectWorkDuties(), accountAjax.getPersonalPreference()])
      .then(([duties, personalPreference]) => {
        if (disposed) return;

        const list = (Array.isArray(duties) ? duties : []).map(item => ({
          projectId: item.projectId,
          projectName: item.projectName,
          workDuty: item.workDuty || '',
        }));

        setWorkDuties(list);
        setOriginWorkDuties(Object.fromEntries(list.map(item => [item.projectId, item.workDuty])));
        setPreference(personalPreference || '');
        setOriginPreference(personalPreference || '');
        setLoading(false);
      })
      .catch(error => {
        if (disposed) return;
        alertIfNotUnauthorized(error, _l('获取个人设置失败'), 2);
        setLoading(false);
      });

    return () => {
      disposed = true;
    };
  }, []);

  const updateWorkDuty = (projectId, workDuty) => {
    setWorkDuties(list => list.map(item => (item.projectId === projectId ? { ...item, workDuty } : item)));
  };

  const handleSave = () => {
    if (loading || submitting) return;

    const invalidWorkDuty = workDuties.some(item => isTooShort(item.workDuty));
    const invalidPreference = isTooShort(preference);

    if (invalidWorkDuty || invalidPreference) {
      setShowError(true);
      // 当前 Tab 无错误时切到出错的 Tab，便于定位
      if (invalidWorkDuty && (activeKey !== TAB_KEY.PREFERENCE || !invalidPreference)) {
        setActiveKey(TAB_KEY.WORK_DUTY);
        alert(_l('工作职责至少输入10字'), 3);
      } else {
        setActiveKey(TAB_KEY.PREFERENCE);
        alert(_l('个人偏好至少输入10字'), 3);
      }

      return;
    }

    const changedItems = workDuties
      .filter(item => item.workDuty !== originWorkDuties[item.projectId])
      .map(item => ({ projectId: item.projectId, workDuty: item.workDuty }));
    const requests = [];

    if (changedItems.length) {
      requests.push(userAjax.editMyProjectWorkDuties({ items: changedItems }));
    }

    if (preference !== originPreference) {
      requests.push(accountAjax.editPersonalPreference({ personalPreference: preference }));
    }

    if (!requests.length) {
      onClose();
      return;
    }

    setSubmitting(true);
    return Promise.all(requests)
      .then(results => {
        if (results.every(Boolean)) {
          alert(_l('保存成功'));
          onClose();
        } else {
          alert(_l('保存失败'), 2);
        }
      })
      .catch(error => {
        alertIfNotUnauthorized(error, _l('保存失败'), 2);
      })
      .finally(() => setSubmitting(false));
  };

  const renderWorkDuty = () => (
    <Flex vertical gap={20}>
      <div className="settingDesc">
        {_l('填写你在组织中负责的业务模块、产品或功能范围。Mingo 会在相关查询中理解你关注的业务和数据范围。')}
      </div>
      {workDuties.length ? (
        workDuties.map(item => (
          <Flex key={item.projectId} vertical gap={8}>
            <div className="textSecondary">
              {_l('组织：')}
              <span className="Bold textPrimary">{item.projectName}</span>
            </div>
            <Input.TextArea
              value={item.workDuty}
              placeholder={_l('例如：主要负责销售与客户管理，跟进线索转化、销售订单及合同审批流程。')}
              maxLength={MAX_LENGTH}
              count={TEXT_COUNT}
              styles={TEXTAREA_STYLES}
              status={showError && isTooShort(item.workDuty) ? 'error' : undefined}
              onChange={event => updateWorkDuty(item.projectId, event.target.value)}
            />
          </Flex>
        ))
      ) : (
        <div className="textTertiary">{_l('你还没有加入任何组织')}</div>
      )}
    </Flex>
  );

  const renderPreference = () => (
    <Flex vertical gap={20}>
      <div className="settingDesc">{_l('写下你对 Mingo 的回复风格、数据展示或应用设计的默认偏好')}</div>
      <Input.TextArea
        value={preference}
        placeholder={_l('你希望AI如何回应？')}
        maxLength={MAX_LENGTH}
        count={TEXT_COUNT}
        styles={TEXTAREA_STYLES}
        status={showError && isTooShort(preference) ? 'error' : undefined}
        onChange={event => setPreference(event.target.value)}
      />
    </Flex>
  );

  return (
    <Modal
      open
      centered
      width={640}
      title={_l('个人设置')}
      okText={_l('保存')}
      cancelText={_l('取消')}
      okButtonProps={{ disabled: loading }}
      confirmLoading={submitting}
      closable={!submitting}
      mask={{ closable: false }}
      onOk={handleSave}
      onCancel={() => {
        if (!submitting) onClose();
      }}
    >
      <SettingTabs
        activeKey={activeKey}
        onChange={setActiveKey}
        items={[
          { key: TAB_KEY.WORK_DUTY, label: _l('工作职责') },
          { key: TAB_KEY.PREFERENCE, label: _l('个人偏好') },
        ]}
      />
      <Content>
        {loading ? (
          <LoadDiv className="mTop10" />
        ) : activeKey === TAB_KEY.WORK_DUTY ? (
          renderWorkDuty()
        ) : (
          renderPreference()
        )}
      </Content>
    </Modal>
  );
}

export function usePersonalSetting() {
  return useFunctionWrapComponent(PersonalSetting);
}
