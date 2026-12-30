import React, { createContext, useMemo } from 'react';
import useCreateCalendar from 'src/components/createCalendar/useCreateCalendar';
import useCreateTask from 'src/components/createTask/useCreateTask';

export const PostCreationContext = createContext(null);

// 列表和详情持有弹层，避免划词菜单关闭、列表项切换时一起卸载创建表单。
export default function PostCreationProvider({ children }) {
  const { open: openCreateCalendar, holder: calendarHolder } = useCreateCalendar();
  const { open: openCreateTask, holder: taskHolder } = useCreateTask();
  const value = useMemo(() => ({ openCreateCalendar, openCreateTask }), [openCreateCalendar, openCreateTask]);
  return (
    <PostCreationContext.Provider value={value}>
      {calendarHolder}
      {taskHolder}
      {children}
    </PostCreationContext.Provider>
  );
}
