import React, { useEffect, useState } from 'react';
import cx from 'classnames';
import { useMingoExecutionGlow } from 'src/components/Agent/host';
import './executionGlow.css';

const FADE_DURATION_MS = 450;
const COMPLETION_DURATION_MS = 2000;
const COMPLETION_FALLBACK_MS = COMPLETION_DURATION_MS + 100;

export default function ExecutionGlow({ right, drawerSessionScope }) {
  const { activeScopes, completion, completionScope, completing } = useMingoExecutionGlow();
  const active = activeScopes?.includes(drawerSessionScope) ?? false;
  // 重新打开抽屉时，只播放之后发生的完成事件。
  const [playedCompletion, setPlayedCompletion] = useState(completion);
  const [shown, setShown] = useState(false);
  const playing = completing && completionScope === drawerSessionScope && completion !== playedCompletion;

  useEffect(() => {
    if (playing) {
      const timer = setTimeout(() => {
        setPlayedCompletion(completion);
        setShown(false);
      }, COMPLETION_FALLBACK_MS);
      return () => clearTimeout(timer);
    }

    if (!active) {
      if (!shown) return undefined;
      const timer = setTimeout(() => setShown(false), FADE_DURATION_MS);
      return () => clearTimeout(timer);
    }

    if (shown) return undefined;
    // 先绘制 opacity: 0，再切换为可见，让首次挂载也能过渡。
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setShown(true));
    });
    return () => cancelAnimationFrame(frame);
  }, [active, completion, playing, shown]);

  if (!active && !shown && !playing) return null;

  return (
    <div
      className={cx('mingo-revision-glow', {
        'is-visible': (active && shown) || playing,
        'is-completing': playing,
      })}
      style={{ right, '--mingo-ring-duration': `${COMPLETION_DURATION_MS}ms` }}
      aria-hidden="true"
      onAnimationEnd={event => {
        if (!playing || event.pseudoElement) return;
        if (event.animationName === 'mingo-ring-travel' || event.animationName === 'mingo-reduced-out') {
          setPlayedCompletion(completion);
          setShown(false);
        }
      }}
    >
      <div className="mingo-revision-glow__wave-wide">
        <div className="mingo-revision-glow__spin-disc" />
      </div>
      <div className="mingo-revision-glow__wave-mid">
        <div className="mingo-revision-glow__spin-disc" />
      </div>
      {playing && (
        <div className="mingo-revision-glow__completion-wave">
          <div className="mingo-revision-glow__completion-ring" />
        </div>
      )}
    </div>
  );
}
