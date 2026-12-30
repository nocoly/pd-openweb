import { createContext } from 'react';

// 应用内宿主可接管交付对象的打开方式；分享页、移动端等无宿主时保留新标签页打开。
export const DeliveryNavigationContext = createContext(null);
