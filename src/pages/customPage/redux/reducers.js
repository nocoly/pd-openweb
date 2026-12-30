import { utils as gridLayoutUtils } from 'react-grid-layout';
import _ from 'lodash';
import maxBy from 'lodash/maxBy';
import { v4 as uuidv4 } from 'uuid';
import { enumWidgetType, getDefaultLayout, getLayout } from 'src/utils/domain/customPage/model';
import { getIndexById } from '../util';
import {
  ADD_WIDGET,
  COPY_WIDGET,
  DEL_TABS_WIDGET,
  DEL_WIDGET,
  DEL_WIDGET_TAB,
  DELETE_LINKAGE_FILTERS_GROUP,
  INSET_TITLE,
  UPDATE_COMPONENTS,
  UPDATE_EDIT_PAGE_VISIBLE,
  UPDATE_FILTERS_GROUP,
  UPDATE_LAYOUT,
  UPDATE_LINKAGE_FILTERS_GROUP,
  UPDATE_LOADING,
  UPDATE_MODIFIED,
  UPDATE_PAGE_INFO,
  UPDATE_SAVE_LOADING,
  UPDATE_WIDGET,
  UPDATE_WIDGET_VISIBLE,
} from './actionType';

const initialState = {
  loading: true,
  loadError: false,
  modified: false,
  pageName: '',
  visible: false,
  pageId: '',
  desc: '',
  remark: '',
  adjustScreen: false,
  version: null,
  apk: {},
  components: [],
  imageUrl: '',
  previewUrl: '',
  filtersGroup: {},
  linkageFiltersGroup: {},
  filterComponents: [],
  loadFilterComponentCount: 0,
  newWidgetId: null,
};

function getNewWidgetLayout(components, widget) {
  const siblings = components.filter(component =>
    widget.sectionId
      ? component.sectionId === widget.sectionId && (!widget.tabId || component.tabId === widget.tabId)
      : !component.sectionId,
  );
  const cols = 48;
  const layout = getDefaultLayout({ components: siblings, layoutType: 'web', type: widget.type });
  const layouts = gridLayoutUtils.compact(
    gridLayoutUtils.correctBounds(getLayout(siblings, 'web'), { cols }),
    'vertical',
    cols,
  );
  // 空位只可能从原点或组件的右边、下边开始；保留小数坐标，避免逐行扫描。
  const xs = [...new Set([0, ...layouts.map(item => item.x + item.w)])]
    .filter(x => x + layout.w <= cols)
    .sort((a, b) => a - b);
  const ys = [...new Set([0, ...layouts.map(item => item.y + item.h)])].sort((a, b) => a - b);

  for (const y of ys) {
    for (const x of xs) {
      const candidate = { ...layout, x, y };
      if (!gridLayoutUtils.getFirstCollision(layouts, candidate)) return candidate;
    }
  }

  return { ...layout, x: 0, y: gridLayoutUtils.bottom(layouts) };
}

function updateLayout(state, payload) {
  const { layoutType, layouts, components, adjustScreen } = payload;
  if (!layouts || !['web', 'mobile'].includes(layoutType)) return state;

  // 移动布局只回传可见组件，未保存组件通过 uuid 对应到页面状态。
  const layoutsById = new Map();
  _.forEach(components, ({ id, uuid }, index) => {
    const key = id || uuid;
    if (!layoutsById.has(key)) layoutsById.set(key, layouts[index]);
  });

  let changed = false;
  const nextComponents = state.components.map(item => {
    const data = layoutsById.get(item.id || item.uuid);
    if (!data) return item;

    const layout = _.omitBy(_.pick(data, ['x', 'y', 'w', 'h', 'minW', 'minH', 'maxH']), _.isUndefined);
    const maxH = 40;

    if (adjustScreen && layout.h >= maxH) {
      // 自动计算高度的容器通过 minH 锁定尺寸，不能被上限压缩后反复回写。
      layout.h = Math.max(maxH, layout.minH || 0);
    }

    if (_.isEqual(layout, item[layoutType]?.layout)) return item;

    changed = true;
    return { ...item, [layoutType]: { ...item[layoutType], layout } };
  });

  return changed ? { ...state, components: nextComponents } : state;
}

function getIndex(state, component) {
  return getIndexById({ component, components: state.components });
}

function updateWidgetVisible(state, payload) {
  const { widget, layoutType } = payload;
  const index = getIndex(state, widget);

  return {
    ...state,
    components: state.components.map((item, currentIndex) =>
      currentIndex === index
        ? {
            ...item,
            [layoutType]: {
              ...item[layoutType],
              visible: !item[layoutType].visible,
            },
          }
        : item,
    ),
  };
}

// 获取单行中x最大的组件
function getMaxXComponentInSingleLine(layouts, y) {
  return maxBy(
    _.filter(layouts, v => v.y === y),
    item => item.x,
  );
}

/**
 * 组件复制
 * 布局自适应，优先放在当前行，位置不够则放在最后一行
 * @param {*} components
 * @param {*} layout
 */
function copyWebLayout(components, layout) {
  const { y, w } = layout;
  const layouts = components.map(item => _.get(item, ['web', 'layout'])).filter(_ => _);
  const { x: maxX, w: maxW } = getMaxXComponentInSingleLine(layouts, y);

  // 如果当前行放不下则从最后一行开始放
  if (maxX + maxW + w > 12) {
    const { y: maxY } = maxBy(layouts, item => item.y);

    // 如果最后一行就是当前行 则直接放到下一行
    if (maxY === y) {
      return { ...layout, x: 0, y: Infinity };
    }

    const { x, w: lastLineComponentW } = getMaxXComponentInSingleLine(layouts, maxY);

    // 如果最后一行放不下
    if (x + lastLineComponentW + w > 12) {
      return { ...layout, x: 0, y: Infinity };
    }

    return { ...layout, x: x + lastLineComponentW, y: maxY };
  }

  return { ...layout, x: maxX + maxW };
}

function copyWidget(state, payload) {
  const { web, button, ...rest } = payload;
  let newButton = button;

  if (rest.type === enumWidgetType.button) {
    const { buttonList = [] } = button || {};
    newButton = {
      ...button,
      buttonList: buttonList.map(item => {
        const config = _.get(item, 'config') || {};
        const btn = {
          ...item,
          btnId: null,
          filterId: null,
          id: uuidv4(),
        };

        if (config.isFilter) {
          btn.config = { ...config, isFilter: undefined };
        }

        return btn;
      }),
    };
  }

  return {
    ...state,
    modified: true,
    components: [
      ...state.components,
      {
        ...rest,
        uuid: uuidv4(),
        button: newButton,
        web: {
          ...web,
          layout: copyWebLayout(state.components, web.layout),
        },
      },
    ],
  };
}

export default function customPage(state = initialState, action) {
  const { type, payload } = action;

  switch (type) {
    case UPDATE_PAGE_INFO: {
      const pageChanged = payload?.pageId && payload.pageId !== state.pageId;
      return { ...(pageChanged ? initialState : state), ...payload };
    }

    case UPDATE_LOADING:
      return { ...state, loading: payload };
    case UPDATE_SAVE_LOADING:
      return { ...state, saveLoading: payload };
    case UPDATE_EDIT_PAGE_VISIBLE:
      if (!state.pageId) {
        _.keys(sessionStorage)
          .filter(item => _.includes(item, 'customPageEditVisible-'))
          .forEach(key => sessionStorage.removeItem(key));
      } else {
        sessionStorage.setItem(`customPageEditVisible-${state.pageId}`, String(payload));
      }

      const chat = document.querySelector('#chat');

      if (chat) {
        payload ? chat.classList.add('hide') : chat.classList.remove('hide');
      }

      return { ...state, visible: payload };
    case UPDATE_MODIFIED:
      return { ...state, modified: payload };
    case ADD_WIDGET:
      const uuid = uuidv4();
      const component = {
        ...payload,
        uuid,
        web: {
          title: '',
          titleVisible: false,
          visible: true,
          layout: getNewWidgetLayout(state.components, payload),
        },
        mobile: {
          title: '',
          titleVisible: false,
          visible: true,
          layout: null,
        },
      };
      const addData = {
        ...state,
        modified: true,
        newWidgetId: component.id || uuid,
        components: [...state.components, component],
      };

      if (payload.type === 'filter') {
        const { loadFilterComponentCount } = state;
        const { filter } = payload;
        addData.loadFilterComponentCount = loadFilterComponentCount + 1;
        addData.filterComponents = [
          ...state.filterComponents,
          {
            value: uuid,
            advancedSetting: filter.advancedSetting || {},
            filters: _.flatten(filter.filters.map(item => item.objectControls)),
          },
        ];
      }

      return addData;
    case COPY_WIDGET:
      return copyWidget(state, payload);
    case UPDATE_WIDGET_VISIBLE:
      return updateWidgetVisible(state, payload);
    case DEL_WIDGET:
      const components = [...state.components];
      components.splice(getIndexById({ component: payload, components: state.components }), 1);
      const delData = {
        ...state,
        components,
        modified: true,
      };

      if (payload.type === enumWidgetType.filter || payload.type === 'filter') {
        const { loadFilterComponentCount } = state;
        delData.loadFilterComponentCount = loadFilterComponentCount - 1;
        delData.filterComponents = delData.filterComponents.filter(
          item => item.value !== (payload.value || payload.uuid),
        );
      }

      return delData;
    case DEL_TABS_WIDGET:
      const objectId = _.get(payload, 'config.objectId');
      return {
        ...state,
        components: state.components.filter(c => {
          if (_.get(c, 'config.objectId') === objectId) {
            return false;
          }

          if (c.sectionId === objectId) {
            return false;
          }

          return true;
        }),
      };
    case DEL_WIDGET_TAB:
      const { tabId } = payload;
      return {
        ...state,
        components: state.components.filter(c => {
          if (c.tabId === tabId) {
            return false;
          }

          return true;
        }),
      };
    case UPDATE_WIDGET:
      const { widget, layoutType, ...rest } = payload;
      let result = {};
      const componentIndex = getIndexById({ component: widget, components: state.components });
      const nextComponents = [...state.components];

      // 更新对应布局里的标题或者统一的value
      if (layoutType) {
        nextComponents[componentIndex] = {
          ...nextComponents[componentIndex],
          [layoutType]: {
            ...nextComponents[componentIndex][layoutType],
            ...rest,
          },
        };
      } else {
        nextComponents[componentIndex] = {
          ...nextComponents[componentIndex],
          ...rest,
        };
      }

      result = { ...state, components: nextComponents, modified: true };

      if (result.filterComponents.length) {
        result.filterComponents = result.filterComponents.map(item => {
          if (item.value === (widget.value || widget.uuid)) {
            const { advancedSetting } = payload.filter || {};
            return {
              ...item,
              advancedSetting,
            };
          } else {
            return item;
          }
        });
      }

      return result;
    case UPDATE_LAYOUT:
      return updateLayout(state, payload);
    case UPDATE_COMPONENTS:
      return { ...state, components: payload };
    case INSET_TITLE:
      const { visible } = payload;
      const titleComponentIndex = getIndexById({ component: payload.widget, components: state.components });
      const titleComponents = [...state.components];
      const titleComponent = titleComponents[titleComponentIndex];
      const titleLayout = titleComponent[payload.layoutType].layout;
      titleComponents[titleComponentIndex] = {
        ...titleComponent,
        [payload.layoutType]: {
          ...titleComponent[payload.layoutType],
          titleVisible: visible,
          layout: titleLayout ? { ...titleLayout, h: visible ? titleLayout.h + 1 : titleLayout.h - 1 } : titleLayout,
        },
      };
      return {
        ...state,
        modified: true,
        components: titleComponents,
      };
    case UPDATE_FILTERS_GROUP:
      return {
        ...state,
        filtersGroup: {
          ...state.filtersGroup,
          [payload.value]: payload.filters,
        },
      };
    case UPDATE_LINKAGE_FILTERS_GROUP:
      return {
        ...state,
        linkageFiltersGroup: {
          ...state.linkageFiltersGroup,
          [payload.value]: payload.filters,
        },
      };
    case DELETE_LINKAGE_FILTERS_GROUP:
      const linkageFiltersGroup = { ...state.linkageFiltersGroup };
      delete linkageFiltersGroup[payload.value];
      return {
        ...state,
        linkageFiltersGroup,
      };
    default:
      return state;
  }
}
