import { RouteObject } from 'react-router-dom';
import { AiChatPage } from '@/pages/ai/chat/AiChatPage';

/**
 * CRM 智能助手（fe-n-06）
 *
 * 旧版为 index 顶栏入口 + layer iframe（crm/ai/chat.html），非独立菜单页；
 * React 用独立路由 /ai/chat 承载，顶栏按钮先探测 /crm/ai/status 再跳转。
 */
export const aiRoutes: RouteObject[] = [
  {
    path: '/ai/chat',
    element: <AiChatPage />,
  },
];
