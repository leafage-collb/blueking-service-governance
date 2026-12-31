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

import { useChatHelper } from '@blueking/ai-blueking';
import { afterEach, describe, expect, it, vi } from 'vitest';

const sessionCode = 'session-a';
const originalName = '灰度发布排查';
const errorName = '{ "error": { "message": "upstream request failed" } }';

function createChatHelper() {
  return useChatHelper({ requestData: { urlPrefix: 'https://agent.example.test/' } });
}

function mockResponse(data: unknown, status = 200) {
  const request = vi.fn<typeof fetch>().mockImplementation(
    async () =>
      new Response(JSON.stringify({ code: 0, data }), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
  );
  vi.stubGlobal('fetch', request);
  return request;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AI 小鲸会话名称', () => {
  it.each([
    errorName,
    '{ "message": "request failed", "error": { "code": "upstream_error" } }',
    '  { "error": {',
    '',
    '  ',
    null,
    { error: 'request failed' },
  ])('自动命名返回异常名称（%j）时保留当前名称', async sessionName => {
    const request = mockResponse({ session_code: sessionCode, session_name: sessionName });
    const helper = createChatHelper();
    const session = { sessionCode, sessionName: originalName };
    helper.session.list.value = [session];
    helper.session.current.value = session;

    await expect(helper.session.renameSession(sessionCode)).rejects.toThrow('Invalid generated session name');

    expect(helper.session.current.value?.sessionName).toBe(originalName);
    expect(helper.session.list.value[0].sessionName).toBe(originalName);
    expect(request).toHaveBeenCalledWith(
      `https://agent.example.test/session/${sessionCode}/ai_rename/`,
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it.each(['两种灰度发布方式', '如何排查 error 日志', '{ "topic": "error" }'])(
    '正常自动命名（%s）同步更新当前会话和历史列表',
    async sessionName => {
      mockResponse({ session_code: sessionCode, session_name: sessionName });
      const helper = createChatHelper();
      const session = { sessionCode, sessionName: originalName };
      helper.session.list.value = [session];
      helper.session.current.value = session;

      await helper.session.renameSession(sessionCode);

      expect(helper.session.current.value?.sessionName).toBe(sessionName);
      expect(helper.session.list.value[0].sessionName).toBe(sessionName);
    },
  );

  it('读取历史列表时为异常名称兜底，保留正常名称和会话信息', async () => {
    mockResponse({
      page: 1,
      num_pages: 1,
      count: 2,
      results: [
        { session_code: sessionCode, session_name: errorName, session_content_count: 2 },
        { session_code: 'session-b', session_name: originalName },
      ],
    });
    const helper = createChatHelper();

    await helper.session.getSessions();
    await helper.session.chooseSession(sessionCode, { loadMessages: false });

    expect(helper.session.list.value).toMatchObject([
      { sessionCode, sessionName: '新会话', sessionContentCount: 2 },
      { sessionCode: 'session-b', sessionName: originalName },
    ]);
    expect(helper.session.current.value?.sessionName).toBe('新会话');
    expect(helper.session.count.value).toBe(2);
  });

  it('直接读取历史会话详情时为异常名称兜底', async () => {
    mockResponse({ session_code: sessionCode, session_name: errorName });
    const helper = createChatHelper();

    await helper.session.getSession(sessionCode);

    expect(helper.session.current.value).toMatchObject({ sessionCode, sessionName: '新会话' });
  });

  it('自动命名接口失败时保留当前会话和历史列表名称', async () => {
    mockResponse(null, 502);
    const helper = createChatHelper();
    const session = { sessionCode, sessionName: originalName };
    helper.session.list.value = [session];
    helper.session.current.value = session;

    await expect(helper.session.renameSession(sessionCode)).rejects.toThrow();

    expect(helper.session.current.value?.sessionName).toBe(originalName);
    expect(helper.session.list.value[0].sessionName).toBe(originalName);
  });
});
