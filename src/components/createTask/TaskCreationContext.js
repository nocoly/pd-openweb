import { createContext } from 'react';

// 由业务页面提供默认归属与成功后的刷新行为，共享弹窗不读取页面状态。
export default createContext(null);
