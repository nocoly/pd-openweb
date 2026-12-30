import React, { useEffect, useRef, useState } from 'react';
import { ActionSheet, List } from 'antd-mobile';
import { Icon } from 'ming-ui';
import accountSetting from 'src/api/accountSetting';
import DocumentTitle from 'mobile/components/DocumentTitle';
import useRecordOpenPreference from 'mobile/useRecordOpenPreference';
import { emitter } from 'src/utils/platform/browser/dom';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { getThemeModePreference, setBodyThemeMode, setThemeModePreference } from 'src/utils/platform/theme/theme';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import './index.less';

const getThemeOptions = () => [
  { text: _l('浅色'), key: 'light', icon: 'light_mode' },
  { text: _l('深色'), key: 'dark', icon: 'dark_mode' },
  { text: _l('跟随设备'), key: 'system', icon: 'mobile_phone' },
];

const applyThemePreference = key => {
  setThemeModePreference(key);
  window.themeMode = key;
  setBodyThemeMode(key);
  const mode = key === 'system' ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : key;
  emitter.emit('CHANGE_THEME_MODE', mode);
};

export default function Preferences({ history }) {
  const [activeSetting, setActiveSetting] = useState(null);
  const [languageKey] = useState(() => getCookie('i18n_langtag') || window.getDefaultLangKey());
  const [themeKey, setThemeKey] = useState(getThemeModePreference);
  const {
    mode: recordMode,
    loading: recordModeLoading,
    saving: recordModeSaving,
    options: recordModeOptions,
    retry: retryRecordMode,
    save: saveRecordMode,
  } = useRecordOpenPreference();
  const [languagePending, setLanguagePending] = useState(false);
  const mountedRef = useRef(false);
  const languageRequestPendingRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const closeActionSheet = () => setActiveSetting(null);

  const handleLanguage = async ({ key }) => {
    if (languageRequestPendingRef.current) return;
    if (key === languageKey) {
      closeActionSheet();
      return;
    }

    languageRequestPendingRef.current = true;
    setLanguagePending(true);
    try {
      const result = await accountSetting.editAccountSetting({
        settingType: '6',
        settingValue: getCurrentLangCode(key).toString(),
      });

      if (!mountedRef.current) return;
      if (!result) {
        alert(_l('设置失败，请稍后再试'), 2);
        return;
      }

      setCookie('i18n_langtag', key);
      window.location.reload();
    } catch (error) {
      if (mountedRef.current) alertIfNotUnauthorized(error, _l('设置失败，请稍后再试'), 2);
    } finally {
      languageRequestPendingRef.current = false;
      if (mountedRef.current) setLanguagePending(false);
    }
  };

  const handleTheme = ({ key }) => {
    applyThemePreference(key);
    setThemeKey(key);
    closeActionSheet();
  };

  const handleRecordMode = async ({ key }) => {
    if (await saveRecordMode(key)) {
      setActiveSetting(setting => (setting === 'recordMode' ? null : setting));
    }
  };

  const themeOptions = getThemeOptions();
  const languageOptions = window.getAllowLangConfig().map(({ key, value }) => ({ key, text: value }));
  const settings = [
    ...(window.themeModeVisible
      ? [
          {
            key: 'theme',
            title: _l('主题'),
            icon: 'dark-mode',
            className: 'themeWrapper',
            value: themeKey,
            options: themeOptions,
          },
        ]
      : []),
    {
      key: 'recordMode',
      title: _l('打开记录方式'),
      icon: 'month',
      className: 'recordModeWrapper',
      value: recordMode,
      options: recordModeOptions,
    },
    {
      key: 'language',
      title: _l('系统语言'),
      icon: 'language',
      className: 'languageWrapper',
      value: languageKey,
      options: languageOptions,
    },
  ];
  const setting = settings.find(item => item.key === activeSetting);

  return (
    <div className="MyHome flexColumn h100 bgPrimary">
      <DocumentTitle title={_l('个人偏好设置')} />
      <button
        type="button"
        className="preferencesBack"
        onClick={() => history.replace(pathCompletion('/mobile/myHome', { hasDomain: false }))}
      >
        <Icon icon="backspace" className="Font24" />
        {_l('返回')}
      </button>
      <List className="body">
        {settings.map(item => (
          <List.Item
            key={item.key}
            aria-disabled={item.key === 'recordMode' && (recordModeLoading || recordModeSaving)}
            arrowIcon={<Icon icon="arrow-right-border" className="Font18 textTertiary" />}
            prefix={
              <div className={`${item.className} valignWrapper flexRow`}>
                <Icon icon={item.icon} className="Font16" />
              </div>
            }
            extra={
              <span className="Font14 textTertiary">
                {item.key === 'recordMode' && (recordModeLoading || recordModeSaving || recordMode === null)
                  ? null
                  : item.options.find(option => option.key === item.value)?.text}
              </span>
            }
            onClick={() => {
              if (item.key === 'recordMode' && (recordModeLoading || recordModeSaving)) return;
              setActiveSetting(item.key);
              if (item.key === 'recordMode') retryRecordMode();
            }}
          >
            {item.title}
          </List.Item>
        ))}
      </List>
      <ActionSheet
        visible={Boolean(setting)}
        onClose={closeActionSheet}
        onAction={action => {
          if (activeSetting === 'theme') return handleTheme(action);
          if (activeSetting === 'recordMode') return handleRecordMode(action);
          if (activeSetting === 'language') return handleLanguage(action);
        }}
        extra={
          <div className="flexRow header">
            <span className="Font13">{setting?.title}</span>
            <div className="closeIcon" onClick={closeActionSheet}>
              <Icon icon="close" />
            </div>
          </div>
        }
        actions={(setting?.options || []).map(option => ({
          key: option.key,
          disabled:
            (activeSetting === 'language' && languagePending) ||
            (activeSetting === 'recordMode' && (recordModeLoading || recordModeSaving || recordMode === null)),
          text: (
            <div className={`flexRow ${activeSetting}ActionSheetItem`}>
              <div>
                <div className="actionItemTextBox">
                  {option.icon && <Icon icon={option.icon} />}
                  <span className="Bold">{option.text}</span>
                </div>
                {option.description && <div className="recordModeDescription">{option.description}</div>}
              </div>
              {option.key === setting.value && <Icon icon="done" />}
            </div>
          ),
        }))}
      />
    </div>
  );
}
