// 选择性分享的多选态：按「对话组」勾选、全选与分享参数（由 ChatPanel 迁出）。
import { useMemo } from 'react';
import { getSessionTitleFromMessages, groupTurns } from '../runtime/messages';
import { buildSessionShareProps } from '../sessionShare';

// 选择性分享单次最多勾选的消息数（后端 messageIds 硬上限）
const MAX_SHARE_MESSAGES = 100;

export function useMessageSelection(
  controller,
  { messages, selectedMessageIds, sessionId, backendSessionTitle, shareSelectionVisible },
) {
  const { set } = controller;

  // —— 选择性分享的多选态 ——
  // 可勾选的只有带后端 messageId 的消息（历史加载而来）；实时流出的消息没有 id，不参与勾选与全选计数。
  // 勾选与计数都以「对话组」为单位：一组 = 一条用户提问 + 其后到下一条提问之间的所有回复（卡片作答回传并入同组）。
  // 不能按 messageId 条数计数——一问一答会被算成 2 组，一问多答（含工具轮次）更会成倍虚高。
  const messageGroups = useMemo(
    () =>
      groupTurns(messages)
        .map(indexes => indexes.map(index => messages[index].messageId).filter(Boolean))
        // 整组都没有后端 messageId（本轮实时消息）时不可勾选，不计入分母
        .filter(ids => ids.length),
    [messages],
  );
  // messageId → 所属组的全部 id，供勾选、取消与勾选态回显复用同一份分组结果
  const groupIdsByMessageId = useMemo(() => {
    const map = {};

    messageGroups.forEach(ids => ids.forEach(id => (map[id] = ids)));

    return map;
  }, [messageGroups]);
  const isGroupSelected = ids => ids.some(id => selectedMessageIds.includes(id));
  const selectedGroupCount = messageGroups.filter(isGroupSelected).length;
  const selecting = selectedMessageIds.length > 0;
  const allSelected = !!messageGroups.length && selectedGroupCount === messageGroups.length;
  const selectionShareProps = shareSelectionVisible
    ? buildSessionShareProps({
        sessionId,
        title: backendSessionTitle || getSessionTitleFromMessages(messages),
        projectId: controller.getContextProjectId(),
        messageIds: selectedMessageIds,
        groupCount: selectedGroupCount,
      })
    : null;

  const toggleSelectMessage = messageId => {
    const ids = groupIdsByMessageId[messageId] || [messageId];

    if (isGroupSelected(ids)) {
      set.selectedMessageIds(selectedMessageIds.filter(id => !ids.includes(id)));
      return;
    }

    // 上限是后端 messageIds 的条数硬限，按整组累加判断，避免一组被拆到只分享一半
    if (selectedMessageIds.length + ids.length > MAX_SHARE_MESSAGES) {
      alert(_l('最多分享 %0 条消息', MAX_SHARE_MESSAGES), 3);
      return;
    }

    set.selectedMessageIds(selectedMessageIds.concat(ids));
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      set.selectedMessageIds([]);
      return;
    }

    const ids = [];
    let groupCount = 0;

    messageGroups.forEach(groupIds => {
      if (ids.length + groupIds.length > MAX_SHARE_MESSAGES) return;
      ids.push(...groupIds);
      groupCount += 1;
    });

    if (groupCount < messageGroups.length) {
      alert(_l('最多分享 %0 条消息，已为你选中前 %1 组对话', MAX_SHARE_MESSAGES, groupCount), 3);
    }

    set.selectedMessageIds(ids);
  };

  // 待回答的 mingo_ask 提问卡：最后一条 assistant 消息文本里的 ask 围栏（assistant 围栏走 markdown 文本）。
  // 流式结束（!submitting）后固定到底部输入区（隐藏输入框）；作答后该消息不再是最后一条、自动收起。
  // 提问围栏在气泡正文里一律剥掉不内联渲染（见 PartView），作答后由 ask_reply 回顾进入对话。

  return {
    messageGroups,
    groupIdsByMessageId,
    isGroupSelected,
    selectedGroupCount,
    selecting,
    allSelected,
    selectionShareProps,
    toggleSelectMessage,
    toggleSelectAll,
  };
}
