// 固定在输入区的卡片（提问卡 / 确认卡）在面板上的辅助：消息流末尾的状态提示、卡片与输入区的高度差。
import { useEffect, useRef, useState } from 'react';
import { BLOCK_STATUS, CARD_ASK_TYPE, CARD_CONFIRM_TYPE } from '../ui/embed/protocol';

// 新协议固定卡片在消息流末尾的状态提示：流式中「生成问题...」，待答「等待你的回复...」，确认卡「等待你的确认...」
export function getDockedStatusText(dockedBlock, blockInfo) {
  if (dockedBlock.streaming) return dockedBlock.type === CARD_ASK_TYPE ? _l('生成问题...') : '';
  if (blockInfo && blockInfo.status === BLOCK_STATUS.DONE) return '';
  if (dockedBlock.type === CARD_ASK_TYPE) return _l('等待你的回复...');
  if (dockedBlock.type === CARD_CONFIRM_TYPE) return _l('等待你的确认...');
  return '';
}

// 卡片悬浮在底部、输入框隐藏占位：返回卡片层 / 输入区的 ref 与卡片高出输入区的高度（作为对话末尾留白）。
// layerKey 区分骨架层与真卡层（两个节点），切换时重新观察新节点
export function useDockOverlap(docked, layerKey) {
  const layerRef = useRef(null);
  const composerSlotRef = useRef(null);
  const [overlap, setOverlap] = useState(0);

  useEffect(() => {
    const layer = layerRef.current;

    if (!docked || !layer || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      const slot = composerSlotRef.current;

      setOverlap(Math.max(0, layer.offsetHeight - (slot ? slot.offsetHeight : 0)));
    });

    ro.observe(layer);
    return () => ro.disconnect();
  }, [docked, layerKey]);

  return { layerRef, composerSlotRef, overlap: docked ? overlap : 0 };
}
