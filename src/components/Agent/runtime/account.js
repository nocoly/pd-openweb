// 当前登录账号 id（会话登记表据此在切换账号时清空上一账号的会话）
export function getCurrentAccountId() {
  return (window.md && window.md.global && window.md.global.Account && window.md.global.Account.accountId) || '';
}
