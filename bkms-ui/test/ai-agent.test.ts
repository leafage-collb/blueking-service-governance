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

import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAiAgentUrl } from '~/common/ai-agent';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('getAiAgentUrl', () => {
  it('replaces {api_name} and appends the plugin API path', () => {
    vi.stubEnv('BK_API_URL_TMPL', ' https://{api_name}.apigw.example.com/ ');

    expect(getAiAgentUrl()).toBe('https://bp-ai-bkms.apigw.example.com/prod/bk_plugin/plugin_api/');
  });

  it.each([undefined, '', '  ', '__BKMS_RT_BK_API_URL_TMPL__', 'https://agent.example.com/api/'])(
    'returns empty when the gateway template is unavailable (%s)',
    template => {
      vi.stubEnv('BK_API_URL_TMPL', template);

      expect(getAiAgentUrl()).toBe('');
    },
  );
});
