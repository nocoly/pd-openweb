import React, { Fragment, lazy, memo, Suspense, useEffect, useRef, useState } from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import { ReactSVG } from 'react-svg';
import { TinyColor } from '@ctrl/tinycolor';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import {
  loadPresetImage,
  normalizePresetImageIndex,
} from 'statistics/components/ChartStyle/components/BgPicker/presetImages';
import { bgImages } from 'statistics/components/ChartStyle/components/BgPicker/shapes';
import { updatePageInfo } from 'src/pages/customPage/redux/action';
import { replaceColor } from 'src/utils/domain/customPage/model';
import { isLightThemeColor as isLightColor } from 'src/utils/domain/project/colors';
import WidgetContent, { LAYOUT_CONFIG } from '../components/WidgetContent';
import useScrollToNewWidget from './useScrollToNewWidget';

const EditWidget = lazy(() => import('../components/editWidget'));
const WidgetList = lazy(() => import('../components/WidgetList'));

const { cols, margin } = LAYOUT_CONFIG.web;
const columnStep = `(100% - ${margin[0]}px) / ${cols}`;
const dragLines = Array.from({ length: cols }, (_, index) => (
  <div
    key={index}
    className="pageDragLine dragLine"
    style={{ width: `calc(${columnStep} - ${margin[0]}px)`, left: `calc(${columnStep} * ${index} + ${margin[0]}px)` }}
  />
));

const BgImageWrap = styled(ReactSVG)`
  > div,
  > div > svg {
    height: 100%;
    width: 100%;
  }
`;

const CustomBgImageWrap = styled.div`
  background-position: center;
  background-repeat: no-repeat;
`;

const ContentWrap = styled.div`
  box-sizing: border-box;
  justify-content: center;
  padding: 0 8px;
  padding-top: 4px;
  background-color: var(--color-background-secondary);
  height: 100%;
  flex: 1;
  overflow: auto;
  &:not(.adjustScreen) {
    scrollbar-gutter: stable;
    /* 自然高度容器由页面统一滚动，避免高度回写期间出现内层滚动条。 */
    .widgetContent.tabs.web,
    .widgetContent.card.web {
      overflow: visible;
    }
  }
  // position: relative;
  &.componentsEmpty {
    display: flex;
    align-items: center;
  }
  .empty {
    .iconWrap {
      box-sizing: border-box;
      width: 130px;
      height: 130px;
      border-radius: 50%;
      margin: 0 auto;
      background-color: var(--bg-color);
      text-align: center;
      padding-top: 35px;
      i {
        font-size: 60px;
        color: var(--color-text-disabled);
      }
    }
    p {
      text-align: center;
      font-size: 15px;
      color: var(--title-color);
    }
  }
  .dragLine {
    position: absolute;
    top: 10px;
    left: 0;
    height: calc(100% - 24px);
    background: var(--auxiliaryLine-color);
    z-index: 0;
    display: none;
  }
  .componentsWrap {
    padding: 0 0 4px 0;
    flex: 1;
    position: relative;
  }
  &.adjustScreen > .componentsWrap {
    height: 100%;
    box-sizing: border-box;
  }
  .react-grid-layout {
    position: relative;
    z-index: 1;
  }
`;

const getTabsContainerForCard = (wrap, event) => {
  const tabContainers = wrap.querySelectorAll('.widgetContent.tabs, .widgetContent.card');
  if (!tabContainers.length) return null;
  const otherContainers = [...wrap.querySelectorAll('.widgetContent')]
    .filter(el => !(el.classList.contains('tabs') || el.classList.contains('card')))
    .map(el => el.parentNode);

  for (let container of otherContainers) {
    if (container.contains(event.target)) {
      return null;
    }
  }

  for (let container of tabContainers) {
    if (container.contains(event.target)) {
      return container.querySelector('.tabs') || container.querySelector('.card');
    }
  }

  return null;
};

const getTabsIdentifierId = (classNames = '') => {
  const match = classNames.match(/tabs-([a-f0-9-]+)/) || classNames.match(/card-([a-f0-9-]+)/);
  return match ? match[1] : null;
};

const getTabIdentifierId = (classNames = '') => {
  const match = classNames.match(/tab-([a-f0-9-]+)/);
  return match ? match[1] : null;
};

const getPageBgStyleValue = config =>
  _.isUndefined(config.bgStyleValue) ? (config.pageBgImage ? 'shape' : '') : config.bgStyleValue;

function WebLayout(props) {
  const {
    editable = true,
    updateWidget = _.noop,
    className = '',
    emptyPlaceholder,
    config,
    imageUrl,
    previewUrl,
    appPkg,
    ...rest
  } = props;
  const [editingWidget, setWidget] = useState({});
  const [presetBgImage, setPresetBgImage] = useState({});
  const $ref = useRef(null);
  const gridContainerRef = useRef(null);
  const { adjustScreen } = rest;
  const activeSectionId = props.activeContainerInfo?.sectionId;
  const activeTabId = props.activeContainerInfo?.tabId;
  const setPageInfo = props.updatePageInfo;
  const iconColor = appPkg.iconColor || rest.apk.iconColor;
  const pageConfig = replaceColor(config || {}, iconColor);
  const bgStyleValue = getPageBgStyleValue(pageConfig);
  const presetBgImageIndex = bgStyleValue === 'image' ? normalizePresetImageIndex(pageConfig.bgImageIndex) : null;
  const components = props.components || [];
  const newWidgetId = components.some(widget => (widget.id || widget.uuid) === props.newWidgetId)
    ? props.newWidgetId
    : null;
  useScrollToNewWidget($ref, editable ? newWidgetId : null, setPageInfo);
  const bgIsDark = pageConfig.pageBgColor && !isLightColor(pageConfig.pageBgColor);
  const widgetIsDark = pageConfig.widgetBgColor && !isLightColor(pageConfig.widgetBgColor);
  const backgroundColor =
    appPkg.pcNaviStyle === 1 ? pageConfig.darkenPageBgColor || pageConfig.pageBgColor : pageConfig.pageBgColor;
  const lowAlphaIconColor =
    backgroundColor === iconColor ? appPkg.lightColor : new TinyColor(iconColor).setAlpha(0.25).toRgbString();

  useEffect(() => {
    let canceled = false;

    if (presetBgImageIndex) {
      loadPresetImage(presetBgImageIndex)
        .then(image => {
          if (!canceled) {
            setPresetBgImage({ index: presetBgImageIndex, image });
          }
        })
        .catch(_.noop);
    }

    return () => {
      canceled = true;
    };
  }, [presetBgImageIndex]);

  useEffect(() => {
    const componentsWrap = $ref.current;
    if (!editable || !componentsWrap) return;

    const handleClickActiveWrap = event => {
      const tabsContainer = getTabsContainerForCard(componentsWrap, event);
      let next = {};

      if (tabsContainer) {
        const sectionId = getTabsIdentifierId(tabsContainer.className);
        const tabId = event.target.classList.contains('tab')
          ? getTabIdentifierId(event.target.className)
          : getTabIdentifierId(
              _.get(
                tabsContainer.querySelector('.tabsHeader .tab.active') ||
                  tabsContainer.querySelector('.tabsHeader .tab'),
                'className',
              ),
            );
        next = { sectionId, tabId };
      }

      if (next.sectionId !== activeSectionId || next.tabId !== activeTabId) {
        setPageInfo({ activeContainerInfo: next });
      }
    };

    componentsWrap.addEventListener('click', handleClickActiveWrap);
    return () => {
      componentsWrap.removeEventListener('click', handleClickActiveWrap);
    };
  }, [editable, activeSectionId, activeTabId, setPageInfo]);

  const renderPageBg = () => {
    const style = {
      pointerEvents: 'none',
      top: editable ? 0 : -44,
      height: `calc(100% + ${editable ? 0 : 44}px)`,
    };

    if (bgStyleValue === 'shape') {
      const shape = _.find(bgImages, { name: pageConfig.pageBgImage });

      if (!shape) {
        return null;
      }

      return (
        <BgImageWrap
          className="Absolute w100"
          style={style}
          src={shape.value}
          beforeInjection={svg => {
            svg.setAttribute('fill', lowAlphaIconColor);
            svg.setAttribute('preserveAspectRatio', 'none');
          }}
        />
      );
    }

    const customImage = previewUrl || imageUrl;
    const image =
      bgStyleValue === 'image' && presetBgImage.index === presetBgImageIndex
        ? presetBgImage.image
        : bgStyleValue === 'custom'
          ? customImage
          : null;

    return image ? (
      <CustomBgImageWrap
        className="Absolute w100"
        style={{
          ...style,
          backgroundImage: `url(${image})`,
          backgroundSize: bgStyleValue === 'custom' && pageConfig.fillType === 3 ? '100% 100%' : 'cover',
        }}
      />
    ) : null;
  };

  return (
    <Fragment>
      {editable && (
        <Suspense fallback={null}>
          <WidgetList {...props} />
        </Suspense>
      )}
      {bgStyleValue && !editable && renderPageBg()}
      <ContentWrap
        ref={$ref}
        className={cx(className, {
          componentsEmpty: components <= 0,
          Relative: components <= 0 && editable,
          adjustScreen,
        })}
        id="componentsWrap"
        style={{
          backgroundColor,
          '--title-color': bgIsDark ? '#ffffffcc' : '#333',
          '--icon-color': bgIsDark ? '#ffffffcc' : '#9e9e9e',
          '--bg-color': bgIsDark ? '#e6e6e633' : '#e6e6e6',
          '--auxiliaryLine-color': bgIsDark ? 'rgb(255 255 255 / 10%)' : 'rgb(0 0 0 / 2%)',
          '--widget-color': pageConfig.widgetBgColor,
          '--widget-title-color': widgetIsDark ? '#ffffffcc' : '#333',
          '--widget-icon-color': widgetIsDark ? '#ffffffcc' : '#9e9e9e',
          '--widget-icon-hover-color': widgetIsDark ? '#ffffff' : '#1677ff',
        }}
      >
        {bgStyleValue && editable && renderPageBg()}
        {components.length > 0 ? (
          <div ref={gridContainerRef} className={cx('componentsWrap', { h100: rest.layoutType === 'mobile' })}>
            <WidgetContent
              {...props}
              gridContainerRef={gridContainerRef}
              components={components}
              editingWidget={editingWidget}
              setWidget={setWidget}
              config={pageConfig}
              widgetIsDark={widgetIsDark}
            />
            {editable && dragLines}
          </div>
        ) : (
          emptyPlaceholder || (
            <div className="empty">
              <div className="addWidgetPic"></div>
              <p>{_l('从左侧添加组件，开始创建页面')}</p>
            </div>
          )
        )}
        {!_.isEmpty(editingWidget) && (
          <Suspense fallback={null}>
            <EditWidget
              mode="update"
              widget={editingWidget}
              onClose={() => setWidget({})}
              updateWidget={updateWidget}
              {...rest}
            />
          </Suspense>
        )}
      </ContentWrap>
    </Fragment>
  );
}

export default connect(
  state => ({
    components: state.customPage.components,
    newWidgetId: state.customPage.newWidgetId,
    apk: state.customPage.apk,
  }),
  dispatch => bindActionCreators({ updatePageInfo }, dispatch),
)(memo(WebLayout));
