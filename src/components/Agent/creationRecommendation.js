import { buildEmbedFence, CREATION_RECOMMENDATION_SUFFIX, EMBED_LANGUAGE_PREFIX } from './ui/embed/protocol';

export function getCreationLabel(type) {
  return {
    worksheet: _l('工作表'),
    view: _l('视图'),
    custom_page: _l('自定义页面'),
    workflow: _l('工作流'),
    role: _l('角色'),
    business_rule: _l('业务规则'),
    custom_action: _l('自定义动作'),
    print_template: _l('打印模板'),
  }[type];
}

// 历史标题可能截断在 JSON 中间，因此只读取触发语开头的对象类型，不依赖完整围栏。
export function getCreationSessionTitle(text) {
  if (typeof text !== 'string') return '';
  const source = text.trimStart();
  const marker = `\`\`\`${EMBED_LANGUAGE_PREFIX}${CREATION_RECOMMENDATION_SUFFIX}`;
  if (!source.startsWith(marker) || (source.length > marker.length && !/\s/.test(source[marker.length]))) return '';
  const objectType = source.match(/"objectType"\s*:\s*"([^"]+)"/)?.[1];
  const roleScope = source.match(/"roleScope"\s*:\s*"([^"]+)"/)?.[1];
  const label =
    objectType === 'role' && roleScope === 'externalPortal' ? _l('外部门户角色') : getCreationLabel(objectType);

  return label ? _l('创建%0', label) : _l('创建应用对象');
}

export function summarizeCreationObjects(items) {
  if (!Array.isArray(items)) return null;
  return items
    .filter(item => item && typeof item === 'object')
    .map(item => ({
      id: item.id || item.viewId || item.roleId || item.ruleId || item.btnId,
      name: item.name || item.title || '',
      type: item.type ?? item.viewType ?? item.roleType,
      description: typeof item.description === 'string' ? item.description.slice(0, 300) : undefined,
    }));
}

export function buildCreationRecommendation({ objectType, roleScope, existingObjects, constraints }) {
  const label =
    objectType === 'role' && roleScope === 'externalPortal' ? _l('外部门户角色') : getCreationLabel(objectType);
  if (!label) return '';
  return buildEmbedFence(CREATION_RECOMMENDATION_SUFFIX, {
    objectType,
    roleScope,
    existingObjects: summarizeCreationObjects(existingObjects),
    constraints: constraints || null,
    instruction: _l(
      '根据当前应用和工作表上下文，推荐新增%0。使用 ask-user 一次性列出有价值、不重复的推荐方案，支持多选，不凑数。问题标题和选项名称均不超过20字，每项说明不超过40字，只说明核心用途，不展开配置细节或输出长篇分析。用户选择前不创建，选择后按需追问，确认并创建；没有合适的推荐时，简要说明并询问需求。',
      label,
    ),
  });
}
