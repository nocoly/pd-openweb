import React, { useCallback, useEffect, useRef, useState } from 'react';
import _ from 'lodash';
import { Select } from 'ming-ui/antd-components';
import taskAjax from 'src/api/taskCenter';
import { useExpireDialogAsync } from 'src/components/upgradeVersion';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import { getTaskUser } from './taskForm';

const PAGE_SIZE = 20;
const CREATE_FOLDER = '__CREATE_TASK_FOLDER__';
const EMPTY_RESULTS = { folders: [], pageIndex: 1, isMore: false, loading: false };

function renderFolderOption(option) {
  const { folder, folderName, isCreate } = option.data;
  if (isCreate) return <span className="colorPrimary">{_l('创建“%0”项目', folderName)}</span>;
  if (!folder) return option.label;
  return (
    <div className="createTaskFolderOption flexRow alignItemsCenter">
      <img alt="" className="createTaskFolderCharge circle" src={folder.charge?.avatar} />
      <span className="flex minWidth0 ellipsis mLeft8">{folder.folderName}</span>
      <i className={`textTertiary mLeft8 icon-folder-${folder.visibility === 0 ? 'private' : 'public'}`} />
      {!!folder.taskNum && <span className="textTertiary mLeft8">{folder.taskNum}</span>}
    </div>
  );
}

export default function TaskLocationSelect({ value, onChange }) {
  const { projectId, folderId, folderName } = value;
  const [results, setResults] = useState(EMPTY_RESULTS);
  const [searchValue, setSearchValue] = useState('');
  const [popupOpen, setPopupOpen] = useState(false);
  const [projectLoading, setProjectLoading] = useState(false);
  const folderRequest = useRef(0);
  const projectRequest = useRef(0);
  const searchTimer = useRef(null);
  const preserveSelection = useRef(false);
  const { open: expireDialogAsync, holder } = useExpireDialogAsync();

  useEffect(
    () => () => {
      folderRequest.current += 1;
      projectRequest.current += 1;
      window.clearTimeout(searchTimer.current);
    },
    [],
  );

  const loadFolders = useCallback(
    async (keyword = '', pageIndex = 1, selectedProjectId = projectId) => {
      const requestId = ++folderRequest.current;
      setResults(current => ({ ...current, loading: true }));
      try {
        const source = await taskAjax.getFolderListForCreateTask({
          projectId: selectedProjectId,
          keyWords: keyword.trim(),
          pageSize: PAGE_SIZE,
          pageIndex,
        });
        if (requestId !== folderRequest.current) return;
        if (!source.status) throw new Error();
        const folders = source.data || [];
        setResults(current => ({
          folders: _.uniqBy(
            (pageIndex === 1 ? folders : [...current.folders, ...folders]).filter(folder => folder?.folderID),
            'folderID',
          ),
          pageIndex,
          isMore: folders.length === PAGE_SIZE,
          loading: false,
        }));
      } catch (error) {
        if (requestId !== folderRequest.current) return;
        setResults(current => ({ ...current, loading: false }));
        alertIfNotUnauthorized(error, _l('操作失败，请稍后再试'), 2);
      }
    },
    [projectId],
  );

  const resetSearch = () => {
    folderRequest.current += 1;
    window.clearTimeout(searchTimer.current);
    preserveSelection.current = false;
    setSearchValue('');
    setResults(EMPTY_RESULTS);
  };

  const handleProjectChange = async nextProjectId => {
    const requestId = ++projectRequest.current;

    if (nextProjectId === projectId) {
      setProjectLoading(false);
      return;
    }

    setProjectLoading(true);
    let selectedProjectId = nextProjectId;

    try {
      if (nextProjectId) await expireDialogAsync(nextProjectId);
    } catch {
      selectedProjectId = '';
    }

    if (requestId !== projectRequest.current) return;
    resetSearch();
    onChange({
      projectId: selectedProjectId,
      folderId: '',
      folderName: '',
      stageId: '',
      charge: getTaskUser(md.global.Account),
      members: [],
    });
    setProjectLoading(false);
    if (popupOpen) loadFolders('', 1, selectedProjectId);
  };

  const handleSearch = keyword => {
    if (!keyword && preserveSelection.current) {
      preserveSelection.current = false;
      setSearchValue('');
      return;
    }

    resetSearch();
    setSearchValue(keyword);
    onChange({ folderId: '', folderName: keyword.trim(), stageId: '' });
    searchTimer.current = window.setTimeout(() => loadFolders(keyword), 300);
  };

  const handleFolderChange = (id, option) => {
    if (id === undefined || id === null) {
      resetSearch();
      onChange({ folderId: '', folderName: '', stageId: '' });
      return;
    }

    window.clearTimeout(searchTimer.current);
    preserveSelection.current = true;
    setSearchValue('');
    onChange({ folderId: id === CREATE_FOLDER ? '' : id, folderName: option.folderName || option.label, stageId: '' });
  };

  const projects = md.global.Account.projects || [];
  const projectOptions = projects
    .map(project => ({ value: project.projectId, label: project.companyName, icon: 'business' }))
    .concat({ value: '', label: _l('个人'), icon: 'charger' });
  const folderOptions = results.folders.map(folder => ({ value: folder.folderID, label: folder.folderName, folder }));

  if (folderId && folderName && !folderOptions.some(option => option.value === folderId)) {
    folderOptions.unshift({ value: folderId, label: folderName });
  }

  const newFolderName = searchValue.trim() || (!folderId ? folderName : '');
  if (newFolderName)
    folderOptions.unshift({ value: CREATE_FOLDER, label: newFolderName, folderName: newFolderName, isCreate: true });

  return (
    <>
      {!!projects.length && (
        <div className="createTaskFormRow boxSizing Font14 mTop0">
          <div className="createTaskLabel">{_l('归属')}</div>
          <Select
            className="w100"
            loading={projectLoading}
            optionFilterProp="label"
            options={projectOptions}
            showSearch
            value={projectId}
            optionRender={option => (
              <div className="flexRow alignItemsCenter">
                <i className={`icon-${option.data.icon} mRight8`} />
                <span className="ellipsis">{option.label}</span>
              </div>
            )}
            onChange={handleProjectChange}
          />
        </div>
      )}
      <div className="createTaskFormRow boxSizing Font14">
        <div className="createTaskLabel">{_l('项目')}</div>
        <Select
          allowClear
          className="w100"
          filterOption={false}
          loading={results.loading}
          optionRender={renderFolderOption}
          options={folderOptions}
          placeholder={_l('未关联项目')}
          searchValue={searchValue}
          showSearch
          value={folderId || (folderName ? CREATE_FOLDER : undefined)}
          onChange={handleFolderChange}
          onSearch={handleSearch}
          onOpenChange={open => {
            setPopupOpen(open);
            if (open && !results.folders.length && !results.loading) {
              window.clearTimeout(searchTimer.current);
              loadFolders(searchValue);
            }
          }}
          onPopupScroll={event => {
            const { scrollHeight, scrollTop, offsetHeight } = event.target;
            if (results.isMore && !results.loading && scrollTop + offsetHeight + 30 >= scrollHeight)
              loadFolders(searchValue, results.pageIndex + 1);
          }}
        />
      </div>
      {holder}
    </>
  );
}
