import React from 'react';
import moment from 'moment';
import TaskCreationContext from 'src/components/createTask/TaskCreationContext';
import useCreateTask from 'src/components/createTask/useCreateTask';
import Store from 'src/redux/configureStore';
import { addTask } from '../redux/actions';

const taskCreationContext = {
  getDefaults() {
    const defaults = {};
    // 顶栏与任务页不在同一 React 子树；只在打开时读取旧任务页的挂载标记。
    const tasks = document.getElementById('tasks');
    const { taskConfig, folderSettings } = Store.getState().task;

    if (tasks?.dataset.fid) {
      defaults.ProjectID = tasks.dataset.pid;
      defaults.FolderID = tasks.dataset.fid;
      defaults.folderName = taskConfig.folderId === folderSettings.folderID ? folderSettings.folderName : '';
    }

    if (document.getElementById('taskGantt')) {
      defaults.StartTime = moment().startOf('day').hour(9).format('YYYY-MM-DD HH:mm');
      defaults.Deadline = moment().startOf('day').hour(18).format('YYYY-MM-DD HH:mm');
    }

    if (/\/apps\/(task|taskcenter)(\/|$)/.test(location.pathname)) {
      defaults.onCreated = task => Store.dispatch(addTask(task));
    }

    return defaults;
  },
};

export function useTaskCreation() {
  return useCreateTask(taskCreationContext);
}

export default function TaskCreationScope({ children }) {
  return <TaskCreationContext.Provider value={taskCreationContext}>{children}</TaskCreationContext.Provider>;
}
