import { useEffect, useRef } from 'react';

const MIN_LEAVE_DEADLINE = 1000;

function getLeaveDeadline(node, view) {
  const { transitionDuration, transitionDelay } = view.getComputedStyle(node);
  const toMilliseconds = value => parseFloat(value) * (value.trim().endsWith('ms') ? 1 : 1000) || 0;
  const durations = transitionDuration.split(',').map(toMilliseconds);
  const delays = transitionDelay.split(',').map(toMilliseconds);
  return Math.max(
    MIN_LEAVE_DEADLINE,
    ...durations.map((duration, index) => duration + delays[index % delays.length] + 100),
  );
}

export default function useNotificationMotion(enabled = true) {
  const ref = useRef(null);

  useEffect(() => {
    if (!enabled) return;
    const notice = ref.current?.closest('.hap-notification.hap-notification-notice');
    if (!notice) return;

    const doc = notice.ownerDocument;
    const view = doc.defaultView;
    const noticeClass = Array.from(notice.classList).find(name => name.endsWith('-notification-notice'));
    if (!view || !noticeClass) return;

    const leaveClass = `${noticeClass.slice(0, -'-notice'.length)}-fade-leave-active`;
    let timer;
    let deadline = 0;

    const clearDeadline = () => {
      view.clearTimeout(timer);
      timer = undefined;
      deadline = 0;
      doc.removeEventListener('visibilitychange', onVisibilityChange);
    };

    const finishLeave = () => {
      clearDeadline();
      if (notice.isConnected && notice.classList.contains(leaveClass)) {
        // Antd 未开放 motionDeadline。补发结束事件，让 CSSMotion 清理 React 状态及 DOM。
        notice.dispatchEvent(new view.Event('transitionend'));
      }
    };

    function onVisibilityChange() {
      if (!doc.hidden && deadline && Date.now() >= deadline) finishLeave();
    }

    const syncMotion = () => {
      if (!notice.classList.contains(leaveClass)) {
        clearDeadline();
      } else if (timer === undefined) {
        const delay = getLeaveDeadline(notice, view);
        deadline = Date.now() + delay;
        timer = view.setTimeout(finishLeave, delay);
        doc.addEventListener('visibilitychange', onVisibilityChange);
      }
    };

    // 只观察当前卡片的动画状态；相同 key 重新打开时取消旧的离场兜底。
    const observer = new view.MutationObserver(syncMotion);
    observer.observe(notice, { attributes: true, attributeFilter: ['class'] });
    syncMotion();
    return () => {
      observer.disconnect();
      clearDeadline();
    };
  }, [enabled]);

  return ref;
}
