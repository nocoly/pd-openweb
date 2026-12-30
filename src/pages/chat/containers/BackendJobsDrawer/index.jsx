import React, { useCallback, useEffect, useRef, useState } from 'react';
import { connect, useStore } from 'react-redux';
import cx from 'classnames';
import moment from 'moment';
import { Icon } from 'ming-ui';
import { Button, Empty, Flex, Modal, Pagination, Popover, Select, Skeleton, Tooltip } from 'ming-ui/antd-components';
import ScrollView from 'ming-ui/components/ScrollView';
import appManagementApi from 'src/api/appManagement';
import backgroundJobApi from 'src/api/backgroundJob';
import fixedDataApi from 'src/api/fixedData';
import DatePickSelect from 'worksheet/components/DatePickerSelect';
import { emitter } from 'src/utils/platform/browser/dom';
import { JOB_EVENT, JOB_STATUS, JOB_TYPE, PAGE_SIZE } from './constants';
import JobCard from './JobCard';
import { buildListParams, canCancelJob, getJobTitle, getJobTypeText, getStatusText, translateJobNames } from './utils';
import './index.less';

const INITIAL_QUERY = {
  tab: 'ongoing',
  projectId: undefined,
  jobType: undefined,
  status: undefined,
  dateRange: undefined,
};

const SKELETON_ITEMS = [1, 2, 3, 4];
const SKELETON_PARAGRAPH = { rows: 2 };
const SKELETON_TITLE = { width: '72%' };

const getProjectOptions = () =>
  (md.global.Account.projects || [])
    .filter(item => item.projectId && item.projectId !== 'external')
    .map(item => ({ value: item.projectId, label: item.companyName }));

const getStatusOptions = () => Object.values(JOB_STATUS).map(value => ({ value, label: getStatusText(value) }));
const getJobTypeOptions = () => Object.values(JOB_TYPE).map(value => ({ value, label: getJobTypeText(value) }));

const renderPageItem = (page, type, element) => {
  if (type === 'prev') return React.cloneElement(element, {}, _l('上一页'));
  if (type === 'next') return React.cloneElement(element, {}, _l('下一页'));
  return element;
};

function BackendJobsDrawer({ visible, ongoingCount = 0, onClose }) {
  const store = useStore();
  const [modal, contextHolder] = Modal.useModal();
  const [query, setQuery] = useState(INITIAL_QUERY);
  const [filterOpen, setFilterOpen] = useState(false);
  const [data, setData] = useState({
    list: [],
    total: 0,
    pageIndex: 1,
    loading: true,
    error: null,
  });
  const [cancelingIds, setCancelingIds] = useState([]);
  const requestRef = useRef(null);
  const queryRef = useRef({ query: INITIAL_QUERY, pageIndex: 1 });
  const activeRef = useRef(false);
  const cancelingRef = useRef(new Set());
  const langListRef = useRef();
  const scrollRef = useRef(null);
  const filterButtonRef = useRef(null);
  const hasFilters = !!(query.projectId || query.jobType != null || query.status != null || query.dateRange?.value);

  const fetchJobs = useCallback(
    async (nextQuery, pageIndex = 1, background = false) => {
      if (!activeRef.current || !store.getState().chat.toolbarConfig.backendJobsVisible) return;
      // 同时取消网络请求和旧响应的写入权限，避免筛选、翻页、推送互相覆盖。
      requestRef.current?.abort();
      const controller = new AbortController();
      const isStale = () => controller.signal.aborted || !store.getState().chat.toolbarConfig.backendJobsVisible;
      requestRef.current = controller;
      queryRef.current = { query: nextQuery, pageIndex };

      if (!background) {
        setData(prev => ({ ...prev, pageIndex, loading: true, error: null }));
      }

      try {
        let result;

        // 作业退出筛选范围后页码可能越界，补查服务端总数对应的有效末页。
        while (true) {
          result = await backgroundJobApi.getJobs(buildListParams(nextQuery, pageIndex), {
            abortController: controller,
          });
          if (isStale()) return;
          const lastPage = Math.max(1, Math.ceil(result.count / PAGE_SIZE));
          if (pageIndex <= lastPage) break;
          pageIndex = lastPage;
        }

        const appIds = [...new Set(result.data.map(item => item.appId).filter(Boolean))];
        const translationsPromise = appIds.length
          ? appManagementApi
              .getAppLangDetails({ appIds, types: [0, 2, 5] }, { silent: true, abortController: controller })
              .catch(() => [])
          : Promise.resolve([]);

        // 与应用译文并行加载目标语言表，失败时显示语言代码，下次刷新重试。
        if (!langListRef.current && result.data.some(item => item.jobType === JOB_TYPE.TRANSLATION)) {
          const languages = await fixedDataApi.loadLangList({}, { abortController: controller }).catch(() => null);
          if (isStale()) return;
          if (languages) langListRef.current = Object.values(languages);
        }

        const translations = await translationsPromise;
        if (isStale()) return;

        queryRef.current = { query: nextQuery, pageIndex };
        setData({
          list: translateJobNames(result.data, translations),
          langList: langListRef.current,
          total: result.count,
          pageIndex,
          loading: false,
          error: null,
        });
        if (!background) scrollRef.current?.scrollTo({ top: 0 });
      } catch {
        if (isStale()) return;
        setData(prev => ({
          ...prev,
          loading: false,
          error: prev.loading || !background || prev.error === 'load' ? 'load' : 'refresh',
        }));
      } finally {
        if (requestRef.current === controller) requestRef.current = null;
      }
    },
    [store],
  );

  useEffect(() => {
    if (!visible) return;
    activeRef.current = true;
    const refresh = () => fetchJobs(queryRef.current.query, queryRef.current.pageIndex, true);
    emitter.on(JOB_EVENT.REFRESH_LIST, refresh);
    fetchJobs(queryRef.current.query, queryRef.current.pageIndex);

    return () => {
      activeRef.current = false;
      requestRef.current?.abort();
      emitter.off(JOB_EVENT.REFRESH_LIST, refresh);
    };
  }, [fetchJobs, visible]);

  const updateQuery = values => {
    const nextQuery = { ...query, ...values };
    setQuery(nextQuery);
    fetchJobs(nextQuery);
  };

  const handleCancel = async job => {
    const { jobId, projectId } = job;
    if (cancelingRef.current.has(jobId)) return;
    cancelingRef.current.add(jobId);
    setCancelingIds(Array.from(cancelingRef.current));

    try {
      const result = await backgroundJobApi.cancelJob({ jobId, projectId });

      if (result.cancelled) {
        if (activeRef.current) alert(_l('已提交取消请求'), 1);

        return;
      }

      if (activeRef.current) alert(_l('取消失败，请稍后重试'), 2);
    } catch {
      // 请求异常由接口层统一提示。
    } finally {
      cancelingRef.current.delete(jobId);
      if (activeRef.current) setCancelingIds(Array.from(cancelingRef.current));
    }
  };

  const confirmCancel = job => {
    if (!canCancelJob(job) || cancelingRef.current.has(job.jobId)) return;

    modal.confirm({
      width: 560,
      title: _l('确认取消本次作业？'),
      content: <div className="WordBreak textPrimary">{getJobTitle(job, data.langList)}</div>,
      okButtonProps: { danger: true },
      onOk: () => {
        // 确认后立即关闭弹层，不等待请求结果。
        handleCancel(job);
      },
    });
  };

  // 在筛选及其嵌套菜单中按 Escape，关闭整个筛选浮层并归还焦点。
  const handleFilterKeyDown = event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    setFilterOpen(false);
    filterButtonRef.current?.focus();
  };

  const filterContent = (
    <Flex className="backendJobsFilters" vertical gap={12} onKeyDownCapture={handleFilterKeyDown}>
      <Flex className="backendJobsFilter" align="center" gap={12}>
        <span className="backendJobsFilterLabel" title={_l('组织')}>
          {_l('组织')}
        </span>
        <Select
          allowClear
          aria-label={_l('组织')}
          value={query.projectId}
          placeholder={_l('全部组织')}
          options={getProjectOptions()}
          onChange={projectId => updateQuery({ projectId })}
        />
      </Flex>
      <Flex className="backendJobsFilter" align="center" gap={12}>
        <span className="backendJobsFilterLabel" title={_l('类型')}>
          {_l('类型')}
        </span>
        <Select
          allowClear
          aria-label={_l('类型')}
          value={query.jobType}
          placeholder={_l('全部类型')}
          options={getJobTypeOptions()}
          onChange={jobType => updateQuery({ jobType })}
        />
      </Flex>
      <Flex className="backendJobsFilter" align="center" gap={12}>
        <span className="backendJobsFilterLabel" title={_l('状态')}>
          {_l('状态')}
        </span>
        <Select
          allowClear
          aria-label={_l('状态')}
          value={query.status}
          placeholder={_l('全部状态')}
          options={getStatusOptions()}
          onChange={status => updateQuery({ status })}
        />
      </Flex>
      <Flex className="backendJobsFilter" align="center" gap={12}>
        <span className="backendJobsFilterLabel" title={_l('日期')}>
          {_l('日期')}
        </span>
        <DatePickSelect
          dropdownWidth="trigger"
          preventOpenOnClear
          selectedValue={query.dateRange?.value}
          onChange={dateRange => updateQuery({ dateRange: dateRange.value ? dateRange : undefined })}
        >
          <Select
            open={false}
            allowClear
            aria-label={_l('日期')}
            value={query.dateRange?.key}
            placeholder={_l('不限日期')}
            options={
              query.dateRange
                ? [
                    {
                      value: query.dateRange.key,
                      label:
                        query.dateRange.key === 'custom'
                          ? query.dateRange.value.map(time => moment(time).format('YYYY-MM-DD')).join(' ~ ')
                          : query.dateRange.label,
                    },
                  ]
                : []
            }
            onChange={value => value === undefined && updateQuery({ dateRange: undefined })}
          />
        </DatePickSelect>
      </Flex>
    </Flex>
  );

  return (
    <div className="backendJobsPanel flexColumn h100">
      {contextHolder}
      <div className="backendJobsHeader flexRow alignItemsCenter">
        <div className="flex Font20 bold">{_l('后台作业')}</div>
        <Icon icon="close" className="Font20 textSecondary pointer" onClick={onClose} />
      </div>
      <div className="backendJobsTabs flexRow">
        <Flex
          className={cx('backendJobsTab', { active: query.tab === 'ongoing' })}
          align="center"
          gap={6}
          onClick={() => {
            if (query.tab === 'ongoing') return;
            setFilterOpen(false);
            updateQuery(INITIAL_QUERY);
          }}
        >
          {_l('进行中')}
          {ongoingCount > 0 && <span className="backendJobsTabCount">{ongoingCount}</span>}
        </Flex>
        <div
          className={cx('backendJobsTab', { active: query.tab === 'all' })}
          onClick={() => query.tab !== 'all' && updateQuery({ tab: 'all' })}
        >
          {_l('全部')}
        </div>
        <Flex className="backendJobsTools" align="center" gap={8}>
          {query.tab === 'all' && (
            <Popover
              trigger="click"
              placement="bottomRight"
              noPadding
              open={visible && filterOpen}
              onOpenChange={setFilterOpen}
              content={filterContent}
            >
              <Flex
                className={cx('backendJobsFilterTrigger', { active: hasFilters, opened: filterOpen })}
                align="center"
                onKeyDownCapture={handleFilterKeyDown}
              >
                <Button
                  ref={filterButtonRef}
                  type="text"
                  aria-label={_l('筛选')}
                  aria-expanded={filterOpen}
                  icon={<Icon icon="filter" className="Font20" />}
                  title={_l('筛选')}
                >
                  {hasFilters ? _l('已筛选') : null}
                </Button>
                {hasFilters && (
                  <Button
                    type="text"
                    aria-label={_l('清空筛选')}
                    title={_l('清空筛选')}
                    icon={<Icon icon="close" className="Font16" />}
                    onClick={event => {
                      event.stopPropagation();
                      setFilterOpen(false);
                      updateQuery({ ...INITIAL_QUERY, tab: 'all' });
                      filterButtonRef.current?.focus();
                    }}
                  />
                )}
              </Flex>
            </Popover>
          )}
          <Tooltip title={_l('刷新')}>
            <Button
              type="text"
              className="backendJobsRefresh"
              aria-label={_l('刷新')}
              icon={<Icon icon="refresh1" className="Font18" />}
              disabled={data.loading}
              onClick={() => {
                // 手动刷新显示列表加载态，Socket 刷新仍保留当前内容。
                setData(prev => ({ ...prev, loading: true, error: null }));
                emitter.emit(JOB_EVENT.REFRESH);
              }}
            />
          </Tooltip>
        </Flex>
      </div>
      {data.error === 'refresh' && (
        <div className="flexRow alignItemsCenter mLeft24 mRight24 mTop12">
          <span className="flex textSecondary">{_l('刷新失败，请稍后重试')}</span>
          <Button size="small" onClick={() => fetchJobs(query, data.pageIndex, true)}>
            {_l('重试')}
          </Button>
        </div>
      )}
      <ScrollView ref={scrollRef} className="backendJobsList flex">
        {data.loading ? (
          <div className="backendJobsSkeleton">
            {SKELETON_ITEMS.map(item => (
              <div className="backendJobCard" key={item}>
                <Skeleton active paragraph={SKELETON_PARAGRAPH} title={SKELETON_TITLE} />
              </div>
            ))}
          </div>
        ) : data.error === 'load' ? (
          <div className="backendJobsState flexColumn alignItemsCenter justifyContentCenter">
            <div className="textSecondary mBottom16">{_l('加载失败，请稍后重试')}</div>
            <Button onClick={() => fetchJobs(query, data.pageIndex)}>{_l('重试')}</Button>
          </div>
        ) : data.list.length ? (
          data.list.map(job => (
            <JobCard
              key={job.jobId}
              job={job}
              langList={data.langList}
              canceling={cancelingIds.includes(job.jobId)}
              onCancel={confirmCancel}
            />
          ))
        ) : (
          <div className="backendJobsState flexColumn alignItemsCenter justifyContentCenter">
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={_l('暂无数据')} />
          </div>
        )}
      </ScrollView>
      {data.total > PAGE_SIZE && (
        <div className="backendJobsPagination flexRow justifyContentCenter">
          <Pagination
            current={data.pageIndex}
            pageSize={PAGE_SIZE}
            total={data.total}
            disabled={data.loading}
            showSizeChanger={false}
            showQuickJumper={false}
            showLessItems
            itemRender={renderPageItem}
            onChange={pageIndex => fetchJobs(query, pageIndex)}
          />
        </div>
      )}
    </div>
  );
}

export default connect(state => ({ ongoingCount: state.chat.toolbarConfig.ongoingCount }))(BackendJobsDrawer);
