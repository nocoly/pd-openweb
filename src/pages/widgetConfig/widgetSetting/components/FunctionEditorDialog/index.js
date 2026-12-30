import React, { forwardRef, lazy, Suspense, useImperativeHandle, useRef } from 'react';
import { func } from 'prop-types';
import { Modal } from 'ming-ui/antd-components';

const LoadableFunction = lazy(() => import('./Func'));

const FunctionEditorContent = forwardRef(function FunctionEditorContent(props, ref) {
  const { onClose } = props;
  const [modal, contextHolder] = Modal.useModal();
  const editor = useRef({});
  const cache = useRef({});

  useImperativeHandle(
    ref,
    () => ({
      requestClose: () => {
        if (cache.current.changed) {
          modal.confirm({
            title: _l('是否保存对函数的更改'),
            onOk: () => editor.current.handleSave(),
            onCancel: onClose,
          });
        } else {
          onClose();
        }
      },
    }),
    [modal, onClose],
  );

  return (
    <>
      {contextHolder}
      <Suspense fallback={null}>
        <LoadableFunction
          {...props}
          setRef={(key, value) => (editor.current[key] = value)}
          onChange={() => (cache.current.changed = true)}
        />
      </Suspense>
    </>
  );
});

export default function FunctionEditorDialog(props) {
  const editorContent = useRef(null);
  let width = 960;
  let height = 600;

  if (document.body.clientWidth * 0.8 > 960) {
    width = document.body.clientWidth * 0.8;
  }

  if (document.body.clientWidth * 0.8 > 1060) {
    width = 1060;
  }

  if (document.body.clientHeight * 0.8 > 600) {
    height = document.body.clientHeight * 0.8;
  }

  if (document.body.clientHeight * 0.8 > 700) {
    height = 700;
  }

  return (
    <Modal
      open
      verticalAlign="bottom"
      onCancel={() => editorContent.current?.requestClose()}
      style={{
        minWidth: width,
      }}
      styles={{
        container: {
          padding: 0,
        },
        body: {
          padding: 0,
          position: 'relative',
          height,
          flex: 'none',
        },
      }}
    >
      <FunctionEditorContent {...props} ref={editorContent} dialogWidth={width} dialogHeight={height} />
    </Modal>
  );
}

FunctionEditorDialog.propTypes = {
  onClose: func,
};
