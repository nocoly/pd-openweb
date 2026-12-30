import React, { lazy, Suspense, useContext } from 'react';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import { useCreateShare } from 'src/components/createShare/createShare';
import TaskCreationContext from './TaskCreationContext';

const LoadableCreateTaskModal = lazy(() => import('./CreateTaskModal'));

function CreateTaskModalLoader(props) {
  return (
    <Suspense fallback={null}>
      <LoadableCreateTaskModal {...props} />
    </Suspense>
  );
}

export default function useCreateTask(pageContext) {
  const inheritedContext = useContext(TaskCreationContext);
  const context = pageContext || inheritedContext;
  const { open: openCreateShare, holder: createShareHolder } = useCreateShare();
  const getComponentProps = React.useCallback(
    props => ({ ...context?.getDefaults(), ...props, visibleName: 'open', openCreateShare }),
    [context, openCreateShare],
  );
  const { open, holder: createTaskHolder } = useFunctionWrapComponent(CreateTaskModalLoader, getComponentProps);

  return {
    open,
    holder: (
      <>
        {createTaskHolder}
        {createShareHolder}
      </>
    ),
  };
}
