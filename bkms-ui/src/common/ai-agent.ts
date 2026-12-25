/*
 * TencentBlueKing is pleased to support the open source community by making
 * 蓝鲸智云 - 服务治理 (BlueKing Service Governance) available.
 * Copyright (C) Tencent. All rights reserved.
 * Licensed under the MIT License (the "License"); you may not use this file except
 * in compliance with the License. You may obtain a copy of the License at
 *
 *  http://opensource.org/licenses/MIT
 *
 * Unless required by applicable law or agreed to in writing, software distributed under
 * the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND,
 * either express or implied. See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * We undertake not to change the open source license (MIT license) applicable
 * to the current version of the project delivered to anyone in the future.
 */

const AI_AGENT_API_NAME = 'bp-ai-bkms';
const AI_AGENT_API_PATH = 'prod/bk_plugin/plugin_api/';

/**
 * AI 小鲸助手 Agent API 基地址。
 * 由 BK_API_URL_TMPL 替换 {api_name} 后拼接固定网关路径。
 * 模板为空、仍是运行时占位符，或不含 {api_name} 时返回空字符串，助手不挂载。
 */
export function getAiAgentUrl() {
  const template = import.meta.env.BK_API_URL_TMPL?.trim().replace(/\/+$/, '') || '';
  if (!template || template.startsWith('__BKMS_RT_') || !template.includes('{api_name}')) return '';
  return `${template.replace('{api_name}', AI_AGENT_API_NAME)}/${AI_AGENT_API_PATH}`;
}
