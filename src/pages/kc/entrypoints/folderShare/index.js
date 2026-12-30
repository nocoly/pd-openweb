import React, { Component } from 'react';
import { createRoot } from 'react-dom/client';
import { get } from 'lodash';
import qs from 'query-string';
import { LoadDiv } from 'ming-ui';
import shareAjax from 'src/api/share';
import shareFolderAjax from 'src/api/shareFolder';
import preall from 'src/common/entries/preall';
import { usePreviewAttachments } from 'src/components/previewAttachments/previewAttachments';
import { getClassNameByExt } from 'src/utils/domain/file/classification';
import RegExpValidator from 'src/utils/domain/validation/expression';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import './css/style.less';

const PAGE_SIZE = 20;

function login() {
  const returnUrl = location.href.includes('.mingdao.net')
    ? location.href.replace(location.origin, 'https://www.mingdao.com')
    : location.href;
  location.href = location.href.includes('.mingdao.net')
    ? `https://www.mingdao.com/login?ReturnUrl=${encodeURIComponent(returnUrl)}`
    : pathCompletion(`/login?ReturnUrl=${encodeURIComponent(returnUrl)}`);
}

class FolderShare extends Component {
  state = {
    loading: true,
    loadingMore: false,
    status: '',
    rootNode: null,
    account: null,
    nodes: [],
    position: [],
    totalCount: 0,
    page: 0,
  };

  mounted = false;
  navigationVersion = 0;
  loadingMore = false;
  folderId = '';
  listRef = React.createRef();

  componentDidMount() {
    this.mounted = true;
    window.addEventListener('hashchange', this.handleHashChange);
    this.loadShare();
  }

  componentWillUnmount() {
    this.mounted = false;
    this.navigationVersion += 1;
    window.removeEventListener('hashchange', this.handleHashChange);
  }

  async loadShare() {
    const shareId = (location.pathname.match(/\/apps\/kcshareFolder\/(\w+)/i) || [])[1];

    if (!shareId) {
      this.setState({ loading: false, status: 'unavailable' });
      return;
    }

    const search = location.search || (/^#\?token/.test(location.hash) ? location.hash.slice(1) : '');
    const { token } = qs.parse(unescape(unescape(search.slice(1))));

    try {
      const data = await shareAjax.getShareFolder({ shareId, token });
      if (!this.mounted) return;
      if (data?.node) {
        if (data.accountInfo && md.global.Account) md.global.Account = data.accountInfo;
        if (data.active) document.title = data.node.name;
        this.setState(
          {
            rootNode: data.node,
            account: data.accountInfo || get(md, 'global.Account'),
            loading: false,
            status: data.active ? '' : 'closed',
          },
          () => data.active && this.handleHashChange(),
        );
      } else if (data?.position) {
        location.href = pathCompletion(`/apps/kc${data.position}`);
      } else {
        this.setState({ loading: false, status: 'unavailable' });
      }
    } catch {
      if (this.mounted) this.setState({ loading: false, status: 'error' });
    }
  }

  getNodes = (folderId, page, filterIDs) =>
    shareFolderAjax.getNodesByShareFolderId({
      shareFolderId: this.state.rootNode.id,
      rootType: 3,
      parentId: folderId,
      skip: page * PAGE_SIZE,
      limit: PAGE_SIZE,
      ...(filterIDs ? { filterIDs } : {}),
    });

  handleHashChange = async () => {
    const { rootNode, status } = this.state;
    if (!rootNode || status === 'closed') return;
    const version = ++this.navigationVersion;
    const { folderId = '', preview } = qs.parse(location.hash.slice(1));
    this.folderId = folderId;
    this.loadingMore = false;
    if (this.listRef.current) this.listRef.current.scrollTop = 0;
    this.setState({
      loading: !!folderId,
      loadingMore: false,
      page: 0,
      nodes: [],
      position: [],
      status: '',
      totalCount: 0,
    });
    try {
      let nodes = [rootNode];

      if (folderId) {
        const data = await this.getNodes(folderId, 0);
        if (!this.mounted || version !== this.navigationVersion) return;
        if (!Array.isArray(data?.list) || !Array.isArray(data?.position)) throw new Error('Invalid folder response');
        nodes = data.list;
        this.setState({ nodes, position: data.position, totalCount: data.totalCount, loading: false });
      } else {
        this.setState({ nodes, loading: false });
      }

      if (preview) {
        let node = nodes.find(item => item.id === preview);

        if (!node) {
          const data = await this.getNodes(folderId || rootNode.id, 0, [preview]);
          node = data?.list?.find(item => item.id === preview);
        }

        if (this.mounted && version === this.navigationVersion) {
          if (node) this.openNode(node);
          else alert(_l('当前文件不存在或您没有查看权限'), 3);
        }
      }
    } catch {
      if (this.mounted && version === this.navigationVersion) this.setState({ loading: false, status: 'error' });
    }
  };

  handleScroll = async event => {
    const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
    const { loading, nodes, totalCount, page, status } = this.state;
    if (loading || status || this.loadingMore || !this.folderId || nodes.length >= totalCount) return;
    if (scrollHeight - scrollTop - clientHeight >= 30) return;
    const version = this.navigationVersion;
    this.loadingMore = true;
    this.setState({ loadingMore: true });
    try {
      const data = await this.getNodes(this.folderId, page + 1);
      if (!this.mounted || version !== this.navigationVersion) return;
      if (!Array.isArray(data?.list)) throw new Error('Invalid folder response');
      this.setState(prev => ({ nodes: [...prev.nodes, ...data.list], totalCount: data.totalCount, page: page + 1 }));
    } catch {
      if (this.mounted && version === this.navigationVersion) alert(_l('加载失败，请重试'), 3);
    } finally {
      if (this.mounted && version === this.navigationVersion) {
        this.loadingMore = false;
        this.setState({ loadingMore: false });
      }
    }
  };

  openNode = node => {
    if (Number(node.type) === 1) {
      location.hash = qs.stringify({ folderId: node.id });
    } else {
      this.props.openPreviewAttachments(
        { callFrom: 'kc', attachments: [node], showThumbnail: true },
        { shareFolderId: this.state.rootNode.id },
      );
    }
  };

  render() {
    const { loading, loadingMore, nodes, position, rootNode, account, status } = this.state;
    const paths = [{ pathNodeId: '', pathNodeName: _l('全部文件') }, ...position];
    const message = {
      closed: _l('已删除或分享已关闭，无法预览'),
      unavailable: _l('当前文件不存在或您没有查看权限'),
      error: _l('出错'),
    }[status];
    return (
      <div className="shareFolderCon">
        <div className="header">
          <span className="logo">
            <img src={get(md, 'global.SysSettings.brandLogoUrl') || get(md, 'global.Config.Logo')} alt="" />
          </span>
          {account?.avatar ? (
            <img className="headImage" src={account.avatar} alt="" />
          ) : (
            <button type="button" className="btnLogin" onClick={login}>
              {_l('登录')}
            </button>
          )}
        </div>
        {rootNode && status !== 'closed' && (
          <div className="path">
            {paths.map((path, index) => (
              <React.Fragment key={path.pathNodeId}>
                {index > 0 && <span className="spliter">&gt;</span>}
                <a
                  className="ellipsis"
                  title={path.pathNodeName}
                  href={`#${qs.stringify({ folderId: path.pathNodeId })}`}
                >
                  {path.pathNodeName}
                </a>
              </React.Fragment>
            ))}
          </div>
        )}
        <div className="main" ref={this.listRef} onScroll={this.handleScroll}>
          {loading ? (
            <LoadDiv className="mTop20" />
          ) : message || !nodes.length ? (
            <div className="statusCon">
              <i className="icon-error1" aria-hidden="true" />
              <div className="mTop20">{message || _l('没有文件')}</div>
            </div>
          ) : (
            <div className="fileList">
              {nodes.map(node => {
                const isPicture = RegExpValidator.fileIsPicture(`.${node.ext}`) && typeof node.previewUrl === 'string';
                return (
                  <button type="button" className="fileItem" key={node.id} onClick={() => this.openNode(node)}>
                    {isPicture ? (
                      <img className="filePreview" src={node.previewUrl.replace('w/160/h/100', 'w/22/h/26')} alt="" />
                    ) : (
                      <span
                        className={`fileIcon ${Number(node.type) === 1 ? 'fileIcon-folder' : getClassNameByExt(`.${node.ext}`)}`}
                      />
                    )}
                    <span className="name ellipsis">
                      {node.name}
                      {node.ext ? `.${node.ext}` : ''}
                    </span>
                  </button>
                );
              })}
              {loadingMore && <LoadDiv className="mTop10" />}
            </div>
          )}
        </div>
      </div>
    );
  }
}

function FolderSharePage() {
  const { open, holder } = usePreviewAttachments();
  return (
    <>
      <FolderShare openPreviewAttachments={open} />
      {holder}
    </>
  );
}

md.global.Config.disableKf5 = true;
const Page = preall(FolderSharePage, { allowNotLogin: true });
const root = createRoot(document.getElementById('app'));
root.render(<Page />);
