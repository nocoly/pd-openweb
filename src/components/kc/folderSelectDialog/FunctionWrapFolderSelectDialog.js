import React, { Component } from 'react';
import cx from 'classnames';
import { LoadDiv } from 'ming-ui';
import { Button, Checkbox, Input, Modal, Popover, Tooltip } from 'ming-ui/antd-components';
import ajax from 'src/api/kc';
import { useExpireDialogAsync } from 'src/components/upgradeVersion';
import { getClassNameByExt } from 'src/utils/domain/file/classification';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import './folderSelectStyle.less';

const PAGE_SIZE = 10;
const MY = 1;
const ROOT = 2;
const NODE = 3;

function normalizeRoot(root) {
  return { ...root, projectId: root.projectId || root.project?.projectId || '' };
}

function ownRoot() {
  return { id: null, name: _l('我的文件'), projectId: '' };
}

function visibilityText(node, root) {
  if (node.visibleType === 1) return _l('文件未开启分享，他人无法查看');
  if (node.visibleType === 4) return _l('任何人可查看');
  if (!root?.id) return _l('%0的联系人可预览', _l('我'));
  const projectName =
    root.project?.companyName ||
    (md.global.Account.projects || []).find(project => project.projectId === root.projectId)?.companyName;
  return root.projectId ? _l('%0成员可预览', projectName || _l('本组织')) : _l('%0的联系人可预览', _l('个人'));
}

function visibilityOptions(root) {
  const projectName =
    root?.project?.companyName ||
    (md.global.Account.projects || []).find(project => project.projectId === root?.projectId)?.companyName ||
    _l('本组织');
  return [
    { id: 1, title: _l('关闭分享'), description: _l('无法通过分享链接预览此文件') },
    {
      id: 2,
      title: root?.projectId ? _l('仅组织成员可预览') : visibilityText({ visibleType: 2 }, root),
      description: root?.projectId
        ? _l('仅「%0」的成员可通过链接预览', projectName)
        : _l('共享文件夹拥有者的联系人通过链接预览此文件'),
    },
    { id: 4, title: _l('任何人可预览'), description: _l('无需登录，获得链接即可预览') },
  ];
}

function readPosition(folderOnly) {
  try {
    const value = safeParse(
      localStorage.getItem(`last_select_${folderOnly ? 'folder_' : ''}pos_${md.global.Account.accountId}`),
    );
    return value?.node && value.rootFolder && typeof value.node === 'object' ? value : null;
  } catch {
    return null;
  }
}

export class FolderSelectContent extends Component {
  state = {
    visible: true,
    loading: true,
    loadingMore: false,
    roots: [],
    nodes: [],
    selected: [],
    location: null,
    search: '',
    keywords: '',
    totalCount: 0,
    offset: 0,
    error: '',
    confirming: false,
    creating: false,
    newName: '',
    savingFolder: false,
    permissionNodeId: null,
    updatingId: null,
    collapsed: {},
  };
  alive = false;
  version = 0;
  busy = false;
  confirming = false;
  creating = false;
  updating = false;
  settled = false;
  searchTimer = null;
  listRef = React.createRef();

  get options() {
    return this.props.options || {};
  }
  get folderOnly() {
    return this.options.isFolderNode === 1;
  }
  get excluded() {
    return Array.isArray(this.options.selectedItems) ? this.options.selectedItems : [];
  }

  componentDidMount() {
    this.alive = true;
    this.initialize();
  }

  componentWillUnmount() {
    this.alive = false;
    this.version += 1;
    clearTimeout(this.searchTimer);
  }

  async initialize() {
    const version = ++this.version;

    try {
      const roots = await ajax.getRoots({ keywords: '', status: 1 });
      if (!this.alive || version !== this.version) return;
      if (!Array.isArray(roots)) throw new Error('Invalid root list');
      this.setState({ roots: roots.map(normalizeRoot), loading: false });
      if (this.options.appointRoot?.id) {
        const root = normalizeRoot(this.options.appointRoot);
        await this.navigate({ root, node: root });
        return;
      }

      const saved = readPosition(this.folderOnly);
      const candidates = [saved, this.folderOnly ? this.options.appointFolder : null].filter(Boolean);

      for (const candidate of candidates) {
        if (!candidate.node || !candidate.rootFolder || this.excluded.includes(candidate.node.id)) continue;
        const root = candidate.rootFolder.id ? roots.find(item => item.id === candidate.rootFolder.id) : ownRoot();
        if (!root || (this.folderOnly && root.permission === 4)) continue;
        const ok = await this.navigate({ root: normalizeRoot(root), node: candidate.node }, { restore: true });
        if (ok || !this.alive) return;
      }

      if (this.alive) this.showRoots();
    } catch {
      if (this.alive && version === this.version) this.setState({ loading: false, error: _l('加载失败，请重试') });
    }
  }

  showRoots = () => {
    if (this.options.appointRoot?.id) return;
    clearTimeout(this.searchTimer);
    this.version += 1;
    this.busy = false;
    this.setState({
      location: null,
      nodes: [],
      selected: [],
      search: '',
      keywords: '',
      error: '',
      loading: false,
      loadingMore: false,
      creating: false,
      permissionNodeId: null,
    });
  };

  async navigate(location, { restore = false } = {}) {
    clearTimeout(this.searchTimer);
    const version = ++this.version;
    this.busy = true;
    this.setState({
      loading: true,
      loadingMore: false,
      selected: [],
      search: '',
      keywords: '',
      error: '',
      creating: false,
      permissionNodeId: null,
    });
    try {
      if (this.folderOnly && location.root.id) await this.props.openExpireDialogAsync(location.root.projectId || '');
      if (!this.alive || version !== this.version) return false;
      const { root, node } = location;
      if (this.options.appointRoot?.id && root.id !== this.options.appointRoot.id) return false;
      const result = await this.requestNodes(location, '', 0);
      if (!this.alive || version !== this.version) return false;
      if (this.listRef.current) this.listRef.current.scrollTop = 0;
      this.setState({
        location: { root, node },
        nodes: result.list.filter(Boolean),
        totalCount: result.totalCount,
        offset: 0,
        loading: false,
      });
      return true;
    } catch {
      if (this.alive && version === this.version)
        this.setState({ loading: false, error: restore ? '' : _l('加载失败，请重试') });
      return false;
    } finally {
      if (version === this.version) this.busy = false;
    }
  }

  async requestNodes(location, keywords, offset) {
    const result = await ajax.getNodes(
      {
        rootType: location.root.id ? ROOT : MY,
        parentId: location.node.id || location.node.parendId || '',
        keywords,
        filterIDs: this.options.selectedItems || null,
        nodeType: this.folderOnly ? 1 : 0,
        skip: offset,
        limit: PAGE_SIZE,
        isFromFolderSelect: true,
      },
      { silent: true },
    );
    if (!Array.isArray(result?.list)) throw new Error('Invalid node list');
    return result;
  }

  changeSearch = event => {
    const search = event.target.value;
    clearTimeout(this.searchTimer);
    this.version += 1;
    this.busy = false;
    this.setState({ search, selected: [], permissionNodeId: null, loading: !!this.state.location, loadingMore: false });
    if (this.state.location) this.searchTimer = setTimeout(() => this.loadNodes(search.trim()), 300);
  };

  loadNodes = async (keywords = this.state.search.trim(), more = false) => {
    if (!this.state.location || (more && this.busy)) return;
    clearTimeout(this.searchTimer);
    const version = more ? this.version : ++this.version;
    const offset = more ? this.state.offset + PAGE_SIZE : 0;
    this.busy = true;
    this.setState(more ? { loadingMore: true } : { loading: true, error: '', selected: [], permissionNodeId: null });
    try {
      const result = await this.requestNodes(this.state.location, keywords, offset);
      if (!this.alive || version !== this.version) return;
      this.setState(prev => ({
        nodes: more ? [...prev.nodes, ...result.list.filter(Boolean)] : result.list.filter(Boolean),
        totalCount: result.totalCount,
        offset,
        keywords,
        loading: false,
        loadingMore: false,
      }));
    } catch (error) {
      if (!this.alive || version !== this.version) return;
      if (more) alertIfNotUnauthorized(error, _l('加载失败，请重试'), 2);
      this.setState({ loading: false, loadingMore: false, ...(more ? {} : { error: _l('加载失败，请重试') }) });
    } finally {
      if (version === this.version) this.busy = false;
    }
  };

  handleScroll = event => {
    const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
    if (this.state.loading || this.state.error || this.state.nodes.length >= this.state.totalCount) return;
    if (scrollHeight - scrollTop - clientHeight < 30) this.loadNodes(this.state.keywords, true);
  };

  selectNode = node => {
    if (this.excluded.includes(node.id)) return;
    const multi = !this.folderOnly && this.state.location && node.type === 2;
    this.setState(prev => ({
      selected: multi
        ? prev.selected.some(item => item.id === node.id)
          ? prev.selected.filter(item => item.id !== node.id)
          : [...prev.selected.filter(item => item.type === 2), node]
        : [node],
      permissionNodeId: null,
    }));
  };

  enterNode = node => {
    if (this.excluded.includes(node.id)) return;
    if (!this.state.location) return this.navigate({ root: node, node });
    if (node.type === 1) return this.navigate({ root: this.state.location.root, node });
  };

  openPath = async path => {
    const version = ++this.version;
    this.busy = true;
    this.setState({ loading: true, error: '' });
    try {
      const node = await ajax.getNodeDetail({ path });
      if (!this.alive || version !== this.version) return;
      if (!node || this.excluded.includes(node.id)) throw new Error('Unavailable folder');
      await this.navigate({ root: this.state.location.root, node });
    } catch {
      if (this.alive && version === this.version) this.setState({ loading: false, error: _l('加载失败，请重试') });
    } finally {
      if (version === this.version) this.busy = false;
    }
  };

  savePosition(result) {
    const location = this.state.location || { root: result.node, node: result.node };
    const folder = this.folderOnly ? result.node : location.node;
    const rootFolder = result.type === ROOT ? result.node : location.root;
    const root = normalizeRoot(rootFolder);
    const value = {
      node: folder,
      rootFolder: root,
      currentRoot: { type: !root.id ? 0 : root.projectId ? 1 : 2, value: root.project?.companyName || _l('个人') },
    };
    const accountId = md.global.Account.accountId;
    safeLocalStorageSetItem(`last_select_folder_pos_${accountId}`, JSON.stringify(value));
    safeLocalStorageSetItem(`last_select_pos_${accountId}`, JSON.stringify(value));
  }

  confirm = async (selected = this.state.selected) => {
    if (this.confirming || this.state.loading || this.state.error || this.updating || this.creating) return;
    const location = this.state.location;
    const first = selected[0];

    if (!this.folderOnly && first && (!location || selected.every(node => node.type === 1))) {
      await this.enterNode(first);
      return;
    }

    let result;

    if (this.folderOnly) {
      const node = first || location?.node;
      if (!node) return alert(_l('请选择文件夹'), 3);
      const root = location?.root || node;
      result = { type: node.id === root.id ? (root.id ? ROOT : MY) : NODE, node };
      if (result.type === MY) result.node = { id: null, name: _l('我的文件') };
    } else {
      const nodes = selected.filter(node => this.options.isFolderNode === 0 || node.type === 2);
      if (!nodes.length) return alert(_l('请选择文件'), 3);
      result = { type: NODE, node: nodes };
    }

    if (this.options.reRootName && result.type === NODE) result.rootName = location?.root.name || '';
    this.confirming = true;
    this.setState({ confirming: true });
    try {
      if (this.folderOnly && (location?.root.projectId || result.node.projectId)) {
        await this.props.openExpireDialogAsync(location?.root.projectId || result.node.projectId);
      }

      if (!this.alive || this.settled) return;
      this.savePosition(result);
      this.settled = true;
      this.props.options.resolve(result);
      this.close();
    } catch {
      // Expired organizations keep the selector open while the upgrade dialog is shown.
    } finally {
      this.confirming = false;
      if (this.alive) this.setState({ confirming: false });
    }
  };

  close = () => {
    clearTimeout(this.searchTimer);
    this.version += 1;
    this.alive = false;
    this.setState({ visible: false });
  };

  cancel = () => {
    if (!this.settled) {
      this.settled = true;
      this.options.reject?.();
    }

    this.close();
  };

  createFolder = async () => {
    const name = this.state.newName.trim();
    if (!name || this.creating || !this.state.location) return;
    this.creating = true;
    const version = this.version;
    const { root, node } = this.state.location;
    this.setState({ savingFolder: true });
    try {
      const result = await ajax.addNode({ name, type: 1, parentId: node.id || null, rootId: root.id || null });
      if (!result?.id) throw new Error('Folder creation failed');
      if (this.alive && version === this.version) {
        this.setState({ creating: false, newName: '', search: '' });
        await this.loadNodes('');
      }
    } catch (error) {
      if (this.alive) alertIfNotUnauthorized(error, _l('创建失败'), 2);
    } finally {
      this.creating = false;
      if (this.alive) this.setState({ savingFolder: false });
    }
  };

  updateVisibility = async (node, visibleType) => {
    if (!node.canChangeSharable || this.updating) return;
    this.updating = true;
    const version = this.version;
    this.setState({ updatingId: node.id });
    try {
      const result = await ajax.updateNode({ id: node.id, visibleType });
      if (!result) throw new Error('Permission update failed');
      if (!this.alive || version !== this.version) return;
      this.setState(prev => ({
        nodes: prev.nodes.map(item => (item.id === node.id ? { ...item, visibleType } : item)),
        selected: prev.selected.map(item => (item.id === node.id ? { ...item, visibleType } : item)),
        permissionNodeId: null,
      }));
    } catch (error) {
      if (this.alive) alertIfNotUnauthorized(error, _l('操作失败, 请稍后重试'), 3);
    } finally {
      this.updating = false;
      if (this.alive) this.setState({ updatingId: null });
    }
  };

  renderVisibility(node) {
    const { location, permissionNodeId, updatingId } = this.state;
    const text = visibilityText(node, location.root);
    const trigger = (
      <button
        type="button"
        className={cx('folderPickerVisibility', { closed: node.visibleType === 1 })}
        aria-label={text}
        onClick={event => event.stopPropagation()}
        onDoubleClick={event => event.stopPropagation()}
        disabled={!!updatingId || !node.canChangeSharable}
      >
        <i className={node.visibleType === 1 ? 'icon-lock' : node.visibleType === 4 ? 'icon-global' : 'icon-group'} />
        <span>{node.visibleType === 1 ? _l('未开启分享') : node.visibleType === 4 ? _l('公开') : _l('受限')}</span>
        {node.canChangeSharable && <i className="icon-arrow-down-border" />}
      </button>
    );
    return (
      <Tooltip title={permissionNodeId === node.id ? null : text}>
        <span onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}>
          {node.canChangeSharable ? (
            <Popover
              noPadding
              trigger="click"
              placement="bottomRight"
              open={permissionNodeId === node.id}
              onOpenChange={open => this.setState({ permissionNodeId: open ? node.id : null })}
              content={
                <div className="folderPickerPermissions">
                  {visibilityOptions(location.root).map(option => (
                    <button
                      type="button"
                      key={option.id}
                      className={cx({ active: node.visibleType === option.id })}
                      disabled={!!updatingId || node.visibleType === option.id}
                      onClick={() => this.updateVisibility(node, option.id)}
                    >
                      <div className="folderPickerPermissionTitle">{option.title}</div>
                      <small>{option.description}</small>
                    </button>
                  ))}
                </div>
              }
            >
              {trigger}
            </Popover>
          ) : (
            trigger
          )}
        </span>
      </Tooltip>
    );
  }

  renderRow(node, isRoot = false) {
    const disabled = this.excluded.includes(node.id);
    const isFolder = isRoot || node.type === 1;
    const selected = this.state.selected.some(item => item.id === node.id);
    return (
      <div
        key={node.id || 'my-files'}
        role="option"
        aria-selected={selected}
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : 0}
        className={cx('folderPickerRow', { selected, disabled })}
        onClick={() => this.selectNode(node)}
        onDoubleClick={() => this.enterNode(node)}
        onKeyDown={event => {
          if (event.target !== event.currentTarget) return;
          if (event.key === 'Enter') this.enterNode(node);
          if (event.key === ' ') {
            event.preventDefault();
            this.selectNode(node);
          }
        }}
      >
        {!this.folderOnly && !isFolder && (
          <span onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}>
            <Checkbox
              aria-label={node.name}
              checked={selected}
              disabled={disabled}
              onChange={() => this.selectNode(node)}
            />
          </span>
        )}
        <span
          className={`folderPickerIcon ${isRoot && !node.id ? 'fileIcon-myfile' : getClassNameByExt(isFolder ? false : node.ext ? `.${node.ext}` : '')}`}
        />
        <div className="folderPickerName">
          <button
            type="button"
            disabled={disabled}
            title={node.name}
            onClick={event => {
              event.stopPropagation();
              if (isFolder && !event.ctrlKey && !event.metaKey) this.enterNode(node);
              else this.selectNode(node);
            }}
          >
            {node.name}
            {!isFolder && node.ext ? `.${node.ext}` : ''}
          </button>
          {this.state.keywords && node.position && (
            <small title={node.position}>{node.position.split('/').slice(2, -1).join(' / ')}</small>
          )}
        </div>
        {!isFolder && this.renderVisibility(node)}
        {isFolder && <i className="icon-arrow-right-border textTertiary" />}
      </div>
    );
  }

  renderRoots() {
    const projects = Array.isArray(md.global.Account.projects) ? md.global.Account.projects : [];
    const groups = [...projects, { projectId: '', companyName: _l('个人') }];
    const roots = this.state.roots.filter(
      root =>
        (!this.folderOnly || root.permission !== 4) &&
        root.name.toLowerCase().includes(this.state.search.trim().toLowerCase()),
    );
    return (
      <>
        {!this.state.search || _l('我的文件').includes(this.state.search.trim())
          ? this.renderRow(ownRoot(), true)
          : null}
        {groups.map(project => {
          const items = roots.filter(
            root =>
              (projects.some(item => item.projectId === root.projectId) ? root.projectId : '') === project.projectId,
          );
          if (!items.length) return null;
          return (
            <section key={project.projectId || 'personal'}>
              <button
                type="button"
                className="folderPickerGroup"
                onClick={() =>
                  this.setState(prev => ({
                    collapsed: { ...prev.collapsed, [project.projectId]: !prev.collapsed[project.projectId] },
                  }))
                }
              >
                {project.companyName}
                <i
                  className={
                    this.state.collapsed[project.projectId] ? 'icon-arrow-right-border' : 'icon-arrow-down-border'
                  }
                />
              </button>
              {!this.state.collapsed[project.projectId] && items.map(root => this.renderRow(root, true))}
            </section>
          );
        })}
      </>
    );
  }

  renderPath() {
    const location = this.state.location;
    const parts = location?.node.position?.split('/') || [];
    return (
      <nav className="folderPickerPath" aria-label={_l('文件路径')}>
        <button type="button" disabled={!!this.options.appointRoot?.id || !location} onClick={this.showRoots}>
          {_l('全部文件')}
        </button>
        {location && (
          <>
            <span>/</span>
            <button
              type="button"
              title={location.root.name}
              onClick={() => this.navigate({ root: location.root, node: location.root })}
            >
              {location.root.name}
            </button>
          </>
        )}
        {parts.slice(2).map((part, index) => (
          <React.Fragment key={parts.slice(0, index + 3).join('/')}>
            <span>/</span>
            <button type="button" title={part} onClick={() => this.openPath(parts.slice(0, index + 3).join('/'))}>
              {part}
            </button>
          </React.Fragment>
        ))}
      </nav>
    );
  }

  render() {
    const {
      visible,
      loading,
      loadingMore,
      location,
      nodes,
      search,
      error,
      selected,
      confirming,
      creating,
      newName,
      savingFolder,
    } = this.state;
    const selectedFiles = selected.filter(node => node.type === 2);
    return (
      <Modal
        centered
        open={this.props.open && visible}
        title={this.options.dialogTitle || _l('选择文件')}
        width={560}
        wrapClassName="folderSelectDialog"
        zIndex={this.options.zIndex}
        okText={this.options.btnName || _l('确定')}
        confirmLoading={confirming}
        footerLeftElement={
          !this.folderOnly && selectedFiles.length > 0 ? (
            <span className="textSecondary">{_l('已选中%0个文件', selectedFiles.length)}</span>
          ) : null
        }
        onOk={() => this.confirm()}
        onCancel={this.cancel}
        afterOpenChange={open => {
          if (!open) this.props.onClose();
        }}
      >
        <div className="folderPicker">
          <div className="folderPickerToolbar">
            <Input
              allowClear={!loading || !!location}
              prefix={<i className="icon-search" />}
              value={search}
              readOnly={loading && !location}
              onChange={this.changeSearch}
              placeholder={this.folderOnly ? _l('搜索文件夹') : _l('搜索文件')}
              onPressEnter={() => location && this.loadNodes()}
            />
            {this.folderOnly && location && (
              <Button disabled={loading} onClick={() => this.setState({ creating: true, newName: '' })}>
                {_l('新建文件夹')}
              </Button>
            )}
          </div>
          {this.renderPath()}
          <div
            className="folderPickerList"
            ref={this.listRef}
            onScroll={this.handleScroll}
            role="listbox"
            aria-multiselectable={!this.folderOnly}
          >
            {creating && (
              <div className="folderPickerCreate">
                <Input
                  autoFocus
                  value={newName}
                  disabled={savingFolder}
                  placeholder={_l('请输入文件夹名称')}
                  onChange={event => this.setState({ newName: event.target.value })}
                  onPressEnter={this.createFolder}
                />
                <Button type="primary" loading={savingFolder} disabled={!newName.trim()} onClick={this.createFolder}>
                  {_l('创建')}
                </Button>
                <Button disabled={savingFolder} onClick={() => this.setState({ creating: false })}>
                  {_l('取消')}
                </Button>
              </div>
            )}
            {loading ? (
              <LoadDiv className="mTop20" />
            ) : error ? (
              <div className="folderPickerEmpty">
                {error}
                <Button type="link" onClick={() => (location ? this.loadNodes() : this.initialize())}>
                  {_l('重试')}
                </Button>
              </div>
            ) : !location ? (
              this.renderRoots()
            ) : nodes.length ? (
              nodes.map(node => this.renderRow(node))
            ) : (
              <div className="folderPickerEmpty">
                {search ? _l('无搜索结果') : this.folderOnly ? _l('没有子文件夹') : _l('没有文件')}
              </div>
            )}
            {loadingMore && <LoadDiv className="mTop10" />}
          </div>
          {this.folderOnly && (
            <div className="folderPickerSummary">{selected[0]?.name || location?.node.name || _l('请选择文件夹')}</div>
          )}
        </div>
      </Modal>
    );
  }
}

export default function FolderSelectDialog(props) {
  const { open, holder } = useExpireDialogAsync();
  return (
    <>
      <FolderSelectContent {...props} openExpireDialogAsync={open} />
      {holder}
    </>
  );
}
