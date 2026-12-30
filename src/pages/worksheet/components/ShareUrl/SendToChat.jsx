import React, { useCallback, useEffect, useRef, useState } from 'react';
import { debounce } from 'lodash';
import { Icon, UserHead } from 'ming-ui';
import { Button, Flex, Input, Select, Spin, Tooltip } from 'ming-ui/antd-components';
import { useDialogSelectUser } from 'ming-ui/functions/dialogSelectUser';
import { withOpeners } from 'ming-ui/hooks/useFunctionWrapComponent';
import chatAjax from 'src/api/chat';

const SELECT_STYLE = { width: 280 };
const DESCRIPTION_STYLE = { minHeight: 67, resize: 'none' };
const CHAT_HEADER_STYLE = { padding: '4px 12px' };

function renderAccount(account) {
  return (
    <Flex align="center" gap={10}>
      <UserHead secretType={account.type} user={{ userHead: account.logo, accountId: account.value }} size={24} />
      <span className="ellipsis" title={account.name}>
        {account.name}
      </span>
    </Flex>
  );
}

function SendToChat(props) {
  const { card, url, onClose = () => {} } = props;
  const [description, setDescription] = useState();
  const [selectedUser, setSelectedUser] = useState();
  const [listActive, setListActive] = useState(false);
  const [list, setList] = useState([]);
  const [searchValue, setSearchValue] = useState('');
  const [loading, setLoading] = useState(false);
  const requestIdRef = useRef(0);
  const debounceLoadChatRef = useRef();
  const descriptionRef = useRef();

  const loadChat = useCallback(async (keywords, requestId) => {
    try {
      const data = await chatAjax.getChatList({ keywords, size: 20 });

      if (requestId === requestIdRef.current) {
        setList(data);
      }
    } catch {
      // 请求层统一提示错误，当前搜索恢复为空列表。
      if (requestId === requestIdRef.current) {
        setList([]);
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);
  useEffect(() => {
    const debounceLoadChat = debounce(loadChat, 300);
    debounceLoadChatRef.current = debounceLoadChat;
    return () => {
      debounceLoadChat.cancel();
      requestIdRef.current += 1;
    };
  }, [loadChat]);

  function handleOpenChange(open) {
    setListActive(open);
    setSearchValue('');
    debounceLoadChatRef.current?.cancel();
    const requestId = ++requestIdRef.current;
    const shouldLoad = open && !list.length;
    setLoading(shouldLoad);
    if (shouldLoad) {
      loadChat('', requestId);
    }
  }

  function handleSearch(keywords) {
    setSearchValue(keywords);
    setLoading(true);
    setList([]);
    debounceLoadChatRef.current?.(keywords, ++requestIdRef.current);
  }

  function handleSend() {
    chatAjax
      .sendCardToChat({
        cards: card ? [{ ...card, url: card.url || url }] : [],
        message: description,
        [selectedUser.type === 1 ? 'toAccountId' : 'toGroupId']: selectedUser.value,
      })
      .then(data => {
        if (data) {
          onClose();
          alert(_l('发送成功'));
        } else {
          alert(_l('发送失败'), 3);
        }
      });
  }

  function handleDialogSelectUser() {
    handleOpenChange(false);
    props.openDialogSelectUser({
      showMoreInvite: false,
      overlayClosable: false,
      SelectUserSettings: {
        projectId: localStorage.currentProjectId || undefined,
        selectedAccountIds: [],
        filterAccountIds: [md.global.Account.accountId],
        includeMySelf: false,
        unique: true,
        callback: users => {
          const user = users[0];
          if (!user) return;
          setSelectedUser({
            name: user.fullname,
            value: user.accountId,
            logo: user.avatar,
            type: 1,
          });
          descriptionRef.current?.focus();
        },
      },
    });
  }

  return (
    <Flex vertical gap={12} className="mTop20">
      <span className="Bold">{_l('发送到')}</span>
      <Select
        style={SELECT_STYLE}
        placeholder={_l('请选择')}
        allowClear
        onClear={() => {
          setSelectedUser(undefined);
          setList([]);
          handleOpenChange(false);
        }}
        open={listActive}
        onOpenChange={handleOpenChange}
        showSearch={{ searchValue, onSearch: handleSearch, filterOption: false }}
        loading={loading}
        notFoundContent={
          loading ? (
            <Flex justify="center" align="center">
              <Spin />
            </Flex>
          ) : (
            _l('未找到相关的人员或群聊')
          )
        }
        labelInValue
        value={
          selectedUser
            ? { value: `${selectedUser.type}:${selectedUser.value}`, label: renderAccount(selectedUser) }
            : undefined
        }
        options={list.map(account => ({
          value: `${account.type}:${account.value}`,
          label: renderAccount(account),
          title: account.name,
          account,
        }))}
        onSelect={(_, option) => {
          setSelectedUser(option.account);
          handleOpenChange(false);
          descriptionRef.current?.focus();
        }}
        popupRender={menu => (
          <>
            <Flex align="center" justify="space-between" style={CHAT_HEADER_STYLE}>
              <span className="textSecondary">{_l('最近聊天')}</span>
              <Tooltip title={_l('从通讯录中选择')}>
                <Button
                  type="text"
                  size="small"
                  aria-label={_l('从通讯录中选择')}
                  icon={<Icon icon="topbar-addressList" className="Font15" />}
                  onMouseDown={event => event.preventDefault()}
                  onClick={handleDialogSelectUser}
                />
              </Tooltip>
            </Flex>
            {menu}
          </>
        )}
      />
      <Input.TextArea
        ref={descriptionRef}
        className="shareDescription"
        style={DESCRIPTION_STYLE}
        placeholder={_l('添加说明内容')}
        value={description}
        onChange={e => setDescription(e.target.value)}
      />
      <Flex justify="flex-end">
        <Button type="primary" disabled={!selectedUser} onClick={handleSend}>
          {_l('发送')}
        </Button>
      </Flex>
    </Flex>
  );
}

export default withOpeners(SendToChat, { openDialogSelectUser: useDialogSelectUser });
