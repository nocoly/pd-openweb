export const EMPTY_BODY_COLLECTION_CLEANUP = () => {};

// editorRoot 用于定位所属 Modal，避免全屏层脱离当前弹窗。
export function configureFullscreenContainer({ editor, editorRoot }) {
  const modalWrap = editorRoot?.closest?.('.hap-modal-wrap');

  if (modalWrap && editor?.config?.set) {
    editor.config.set('fullscreen.container', modalWrap);
  }

  return modalWrap;
}

// 将 CKEditor 气泡、下拉面板挂入 dialog，返回值用于恢复原挂载关系。
export function mountBodyCollectionInDialog({ bodyCollectionContainer, editorRoot }) {
  if (!bodyCollectionContainer?.parentNode || !editorRoot?.closest) {
    return EMPTY_BODY_COLLECTION_CLEANUP;
  }

  const dialog = editorRoot.closest('[role="dialog"][aria-modal="true"]');

  if (!dialog) {
    return EMPTY_BODY_COLLECTION_CLEANUP;
  }

  const originalParent = bodyCollectionContainer.parentNode;
  const ownerDocument = dialog.ownerDocument || document;
  const ownerWindow = ownerDocument.defaultView || window;
  const host = ownerDocument.createElement('div');
  let cleaned = false;

  const syncBodyCollectionOffset = () => {
    host.style.setProperty('--md-rich-text-body-collection-offset-x', `${-(ownerWindow.scrollX || 0)}px`);
    host.style.setProperty('--md-rich-text-body-collection-offset-y', `${-(ownerWindow.scrollY || 0)}px`);
  };

  host.className = 'mdRichTextBodyCollectionHost';
  syncBodyCollectionOffset();
  ownerWindow.addEventListener('scroll', syncBodyCollectionOffset, { passive: true });
  dialog.appendChild(host);
  host.appendChild(bodyCollectionContainer);

  return () => {
    if (cleaned) return;

    cleaned = true;
    ownerWindow.removeEventListener('scroll', syncBodyCollectionOffset);

    if (bodyCollectionContainer.parentNode === host) {
      if (originalParent.isConnected) {
        originalParent.appendChild(bodyCollectionContainer);
      } else {
        bodyCollectionContainer.remove();
      }
    }

    host.remove();
  };
}

// 进入全屏时，将 CKEditor 外置 UI 切换到 fullscreenWrapper。
export function mountBodyCollectionInFullscreen({
  cleanup = EMPTY_BODY_COLLECTION_CLEANUP,
  bodyCollectionContainer,
  fullscreenWrapper,
}) {
  cleanup();
  const fullscreenBodyContainer = fullscreenWrapper?.querySelector?.('[data-ck-fullscreen="body-wrapper"]');

  if (!bodyCollectionContainer?.parentNode || !fullscreenBodyContainer) {
    return EMPTY_BODY_COLLECTION_CLEANUP;
  }

  const originalParent = bodyCollectionContainer.parentNode;
  let cleaned = false;

  fullscreenBodyContainer.appendChild(bodyCollectionContainer);

  return () => {
    if (cleaned) return;

    cleaned = true;

    if (bodyCollectionContainer.parentNode === fullscreenBodyContainer) {
      if (originalParent.isConnected) {
        originalParent.appendChild(bodyCollectionContainer);
      } else {
        bodyCollectionContainer.remove();
      }
    }
  };
}

export function remountBodyCollectionInDialog({ cleanup, bodyCollectionContainer, editorRoot }) {
  cleanup();
  return mountBodyCollectionInDialog({ bodyCollectionContainer, editorRoot });
}
