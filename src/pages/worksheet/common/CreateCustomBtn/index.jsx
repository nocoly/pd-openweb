import React from 'react';
import ErrorBoundary from 'ming-ui/components/ErrorBoundary';
import { useDialogSelectIcon } from 'ming-ui/functions/dialogSelectIcon';
import CustomButtonDrawer from './components/CustomButtonDrawer';
import CustomButtonEditor from './components/CustomButtonEditor';
import './styles/buttonAppearance.less';
import './styles/dialogs.less';
import './styles/editor.less';

const CustomButtonEditorWithErrorBoundary = ErrorBoundary.wrap(CustomButtonEditor);

export default function CreateCustomBtn(props) {
  const { open: openDialogSelectIcon, holder: dialogSelectIconHolder } = useDialogSelectIcon();

  return (
    <CustomButtonDrawer
      {...props}
      ContentComponent={CustomButtonEditorWithErrorBoundary}
      openDialogSelectIcon={openDialogSelectIcon}
      modalContextHolder={dialogSelectIconHolder}
    />
  );
}
