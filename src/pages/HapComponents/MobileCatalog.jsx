import React, { useState } from 'react';
import { Icon } from 'ming-ui';
import { Flex } from 'ming-ui/antd-components';
import {
  Button,
  DatePicker,
  MobilePersonalInfo,
  MobilePopup,
  Popup,
  PopupWrapper,
  PullToRefresh,
  PullToRefreshWrapper,
  Rate,
  SearchBar,
  TabBar,
  useMobileConfirmPopup,
} from 'ming-ui/antd-mobile-components';
import ExampleCatalog from './ExampleCatalog';

function DatePickerExample() {
  const [visible, setVisible] = useState(false);
  const [date, setDate] = useState(null);
  return (
    <>
      <Button onClick={() => setVisible(true)}>{date ? date.toLocaleDateString() : _l('选择日期')}</Button>
      <DatePicker
        visible={visible}
        layerId="gallery-date-picker"
        mode="date"
        title={_l('选择日期')}
        value={date}
        onConfirm={value => {
          setDate(value);
          setVisible(false);
        }}
        onClose={() => setVisible(false)}
      />
    </>
  );
}

function PopupExample({ Component, title, description, ...popupProps }) {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <Button onClick={() => setVisible(true)}>{title}</Button>
      <Component {...popupProps} visible={visible} onClose={() => setVisible(false)} closeOnMaskClick>
        <Flex vertical gap={16} style={{ padding: 20 }}>
          <span>{description}</span>
          <Button onClick={() => setVisible(false)}>{_l('关闭')}</Button>
        </Flex>
      </Component>
    </>
  );
}

function ExampleTabBar(props) {
  return (
    <TabBar {...props}>
      <TabBar.Item key="home" icon={<Icon icon="home" />} title={_l('工作台')} />
      <TabBar.Item key="me" icon={<Icon icon="person" />} title={_l('我')} />
    </TabBar>
  );
}

function PopupWrapperExample() {
  const [visible, setVisible] = useState(false);
  const [tab, setTab] = useState('home');
  const [draft, setDraft] = useState(tab);
  return (
    <>
      <Button
        onClick={() => {
          setDraft(tab);
          setVisible(true);
        }}
      >
        {_l('设置默认标签')}
      </Button>
      <PopupWrapper
        visible={visible}
        layerId="gallery-popup-wrapper"
        title={_l('默认标签')}
        onClose={() => setVisible(false)}
        onConfirm={() => {
          setTab(draft);
          setVisible(false);
        }}
      >
        <ExampleTabBar activeKey={draft} onChange={setDraft} />
      </PopupWrapper>
    </>
  );
}

function ConfirmExample() {
  const { open, holder } = useMobileConfirmPopup();
  return (
    <>
      {holder}
      <Button onClick={() => open({ title: _l('保存本次修改？'), confirmText: _l('保存'), closeFnName: 'onConfirm' })}>
        {_l('打开确认弹层')}
      </Button>
    </>
  );
}

function PersonalInfoExample() {
  const [visible, setVisible] = useState(false);
  const account = window.md?.global?.Account;
  const canPreview = account?.accountId && account.accountId !== 'user-undefined';
  return (
    <>
      <Button disabled={!canPreview} onClick={() => setVisible(true)}>
        {canPreview ? _l('查看我的名片') : _l('登录后查看名片')}
      </Button>
      {visible && (
        <MobilePersonalInfo
          visible
          accountId={account.accountId}
          projectId={account.projects?.[0]?.projectId}
          onClose={() => setVisible(false)}
        />
      )}
    </>
  );
}

function RefreshExample({ Component }) {
  const [visible, setVisible] = useState(false);
  const [count, setCount] = useState(0);
  return (
    <>
      <Button onClick={() => setVisible(true)}>{_l('体验下拉刷新')}</Button>
      <Popup visible={visible} onClose={() => setVisible(false)} closeOnMaskClick>
        <Flex vertical gap={12} style={{ padding: 20 }}>
          <Component onRefresh={() => setCount(value => value + 1)} completeText={_l('刷新成功')}>
            <Flex vertical align="center" gap={12} style={{ minHeight: 220, paddingBlock: 20 }}>
              <Icon icon="arrow-down-border" />
              <span>{_l('在此区域下拉，松开后刷新')}</span>
              <span aria-live="polite">{_l('已刷新 %0 次', count)}</span>
            </Flex>
          </Component>
          <Button onClick={() => setVisible(false)}>{_l('关闭')}</Button>
        </Flex>
      </Popup>
    </>
  );
}

function getMobileExamples() {
  return [
    {
      name: 'Button',
      title: _l('按钮'),
      category: 'actions',
      preview: (
        <Flex justify="center" wrap gap={8}>
          <Button color="primary">{_l('实心')}</Button>
          <Button color="primary" fill="outline">
            {_l('描边')}
          </Button>
          <Button color="primary" fill="none">
            {_l('文字')}
          </Button>
        </Flex>
      ),
    },
    {
      name: 'TabBar',
      title: _l('底部标签栏'),
      category: 'actions',
      preview: <ExampleTabBar className="sampleField" />,
    },
    {
      name: 'SearchBar',
      title: _l('搜索栏'),
      category: 'input',
      preview: (
        <div className="w100">
          <SearchBar placeholder={_l('搜索名称')} />
        </div>
      ),
    },
    { name: 'DatePicker', title: _l('日期选择'), category: 'input', preview: <DatePickerExample /> },
    {
      name: 'Rate',
      title: _l('评分'),
      category: 'input',
      preview: <Rate defaultValue={3} allowHalf aria-label={_l('评分')} />,
    },
    { name: 'MobilePersonalInfo', title: _l('个人名片'), category: 'display', preview: <PersonalInfoExample /> },
    {
      name: 'Popup',
      title: _l('基础弹出层'),
      category: 'feedback',
      preview: <PopupExample Component={Popup} title={_l('打开底部弹层')} description={_l('点击遮罩可收起弹层。')} />,
    },
    {
      name: 'MobilePopup',
      title: _l('支持返回关闭的弹层'),
      category: 'feedback',
      preview: (
        <PopupExample
          Component={MobilePopup}
          layerId="gallery-mobile-popup"
          title={_l('打开移动端弹层')}
          description={_l('使用返回操作也可以关闭此弹层。')}
        />
      ),
    },
    { name: 'PopupWrapper', title: _l('带标题和操作的弹层'), category: 'feedback', preview: <PopupWrapperExample /> },
    { name: 'MobileConfirmPopup', title: _l('确认弹层'), category: 'feedback', preview: <ConfirmExample /> },
    {
      name: 'PullToRefresh',
      title: _l('下拉刷新'),
      category: 'feedback',
      preview: <RefreshExample Component={PullToRefresh} />,
    },
    {
      name: 'PullToRefreshWrapper',
      title: _l('带加载动画的下拉刷新'),
      category: 'feedback',
      preview: <RefreshExample Component={PullToRefreshWrapper} />,
    },
  ];
}

export default function MobileCatalog({ query, onClearSearch }) {
  return <ExampleCatalog examples={getMobileExamples()} query={query} onClearSearch={onClearSearch} />;
}
