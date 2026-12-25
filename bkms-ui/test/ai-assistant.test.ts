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

import { defineComponent, h, shallowRef } from 'vue';

import { render, waitFor } from '@testing-library/vue';
import { flushPromises } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import App from '~/App.vue';
import { i18n } from '~/modules/i18n';
import { useFrontendFeaturesStore } from '~/stores/frontend-features';
import { useSpaceStore } from '~/stores/space';
import { useUserStore } from '~/stores/user';

const { mountAssistant } = vi.hoisted(() => ({
  mountAssistant: vi.fn(),
}));
const currentSession = shallowRef<null | { sessionName: string }>(null);

vi.mock('@blueking/ai-blueking', () => ({
  AIBlueking: defineComponent({
    props: {
      alwaysCreateNewSession: Boolean,
      defaultHeight: { type: Number, required: true },
      defaultLeft: { type: Number, required: true },
      defaultSessionName: { type: String, required: true },
      defaultTop: { type: Number, required: true },
      defaultWidth: { type: Number, required: true },
      enableChatSession: Boolean,
      hideHeader: Boolean,
      hideNimbus: Boolean,
      loadRecentSessionOnMount: Boolean,
      minWidth: { type: Number, required: true },
      requestOptions: { type: Object, default: () => ({}) },
      showCompressionIcon: { type: Boolean, default: true },
      showHistoryIcon: Boolean,
      showNewChatIcon: Boolean,
      title: { type: String, default: '' },
      url: { type: String, required: true },
    },
    setup(props, { expose }) {
      expose({ getChatHelper: () => ({ session: { current: currentSession } }) });
      mountAssistant({ ...props });
      return () =>
        h(
          'div',
          {
            'data-testid': 'ai-assistant',
            'data-panel-bounds': [props.defaultLeft, props.defaultTop, props.defaultWidth, props.defaultHeight].join(
              ',',
            ),
          },
          props.title,
        );
    },
  }),
}));
vi.mock('@blueking/notice-component', () => ({ default: { render: () => null } }));
vi.mock('~/components/apply-perm.vue', () => ({ default: { render: () => null } }));
vi.mock('~/composables/use-platform', () => ({ default: () => ({ getPlatformInfo: vi.fn() }) }));
vi.mock('~/pages/home/space-selector.vue', () => ({ default: { render: () => null } }));

const apiUrlTmpl = 'https://{api_name}.example.test';
const agentUrl = 'https://bp-ai-bkms.example.test/prod/bk_plugin/plugin_api/';
const page = { render: () => h('div', { 'data-testid': 'page' }) };

function renderApp(template?: string) {
  vi.stubEnv('BK_API_URL_TMPL', template);
  mountAssistant.mockClear();
  currentSession.value = null;

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/home', name: 'home', component: page },
      { path: '/space-list', name: 'spaceList', component: page },
      { path: '/:space/app', name: 'app', component: page },
      { path: '/:space/env', name: 'env', component: page },
      { path: '/platform/workspace', name: 'platformItem', component: page, meta: { menuId: 'PLATFORM' } },
      { path: '/__designer', name: 'designer', component: page },
      { path: '/__designer-frame', name: 'designerFrame', component: page },
      { path: '/403', name: '403', component: page },
      { path: '/:pathMatch(.*)*', name: '404', component: page },
    ],
  });
  const pinia = createPinia();
  const user = useUserStore(pinia);
  user.setUserInfo({ tenant_id: 'tenant-a', user_id: 'user-a' });
  vi.spyOn(user, 'getRoleInfo').mockResolvedValue(undefined);
  vi.spyOn(useSpaceStore(pinia), 'handleGetWorkspaceList').mockResolvedValue([]);
  vi.spyOn(useFrontendFeaturesStore(pinia), 'getFrontendFeatures').mockResolvedValue(null);

  const view = render(App, {
    global: {
      plugins: [pinia, router, i18n],
      stubs: { Navigation: { template: '<main><slot /></main>' } },
    },
  });
  return {
    ...view,
    user,
    async go(path: string) {
      await router.push(path);
      await flushPromises();
    },
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('AI 小鲸助手', () => {
  it.each([undefined, '  ', '__BKMS_RT_BK_API_URL_TMPL__', 'https://agent.example.test/api/'])(
    '网关模板不可用（%s）时不挂载助手',
    async template => {
      const view = renderApp(template);
      await view.go('/home');

      expect(view.getByTestId('page')).toBeInTheDocument();
      expect(view.queryByTestId('ai-assistant')).toBeNull();
      expect(mountAssistant).not.toHaveBeenCalled();
    },
  );

  it('业务页面和空间切换时复用助手，启用历史会话', async () => {
    const view = renderApp(` ${apiUrlTmpl} `);
    expect(view.queryByTestId('ai-assistant')).toBeNull();

    await view.go('/home');
    const assistant = await view.findByTestId('ai-assistant');
    for (const path of ['/space-list', '/ws-a/app', '/ws-b/app', '/ws-b/env', '/platform/workspace']) {
      await view.go(path);
      expect(view.getByTestId('ai-assistant')).toBe(assistant);
    }
    expect(mountAssistant).toHaveBeenCalledTimes(1);
    expect(mountAssistant).toHaveBeenCalledWith(
      expect.objectContaining({
        alwaysCreateNewSession: false,
        defaultSessionName: '服务治理 AI 助手',
        enableChatSession: true,
        hideHeader: false,
        hideNimbus: false,
        loadRecentSessionOnMount: true,
        requestOptions: { headers: { 'X-Bk-Tenant-Id': 'tenant-a' } },
        showCompressionIcon: false,
        showHistoryIcon: true,
        showNewChatIcon: true,
        title: '服务治理 AI 助手',
        url: agentUrl,
      }),
    );
  });

  it('默认浮窗在右下角留边，并随视口缩放', async () => {
    vi.stubGlobal('innerWidth', 1189);
    vi.stubGlobal('innerHeight', 1253);
    const view = renderApp(apiUrlTmpl);
    await view.go('/home');
    const assistant = await view.findByTestId('ai-assistant');
    expect(assistant).toHaveAttribute('data-panel-bounds', '499,501,666,720');

    vi.stubGlobal('innerWidth', 900);
    vi.stubGlobal('innerHeight', 640);
    window.dispatchEvent(new Event('resize'));

    await waitFor(() => expect(assistant).toHaveAttribute('data-panel-bounds', '316,32,560,576'));
  });

  it('默认只展示助手名称，会话命名后在标题中展示会话名', async () => {
    const view = renderApp(apiUrlTmpl);
    await view.go('/home');
    const assistant = await view.findByTestId('ai-assistant');

    currentSession.value = { sessionName: '服务治理 AI 助手' };
    await flushPromises();
    expect(assistant.textContent).toBe('服务治理 AI 助手');

    currentSession.value = { sessionName: '部署排查' };
    await flushPromises();
    expect(assistant.textContent).toBe('服务治理 AI 助手-部署排查');

    currentSession.value = { sessionName: '新会话' };
    await flushPromises();
    expect(assistant.textContent).toBe('服务治理 AI 助手');
  });

  it('进入设计器、预览或错误页时卸载助手', async () => {
    const view = renderApp(apiUrlTmpl);
    for (const path of ['/__designer', '/__designer-frame', '/403', '/missing']) {
      await view.go('/home');
      expect(await view.findByTestId('ai-assistant')).toBeInTheDocument();
      await view.go(path);
      expect(view.getByTestId('page')).toBeInTheDocument();
      expect(view.queryByTestId('ai-assistant')).toBeNull();
    }
  });

  it('更换用户或租户时重新挂载助手，并使用当前租户请求头', async () => {
    const view = renderApp(apiUrlTmpl);
    await view.go('/home');
    const firstAssistant = await view.findByTestId('ai-assistant');

    view.user.setUserInfo({ tenant_id: 'tenant-a', user_id: 'user-b' });
    await flushPromises();
    const secondAssistant = view.getByTestId('ai-assistant');
    expect(secondAssistant).not.toBe(firstAssistant);

    view.user.setUserInfo({ tenant_id: 'tenant-b', user_id: 'user-b' });
    await flushPromises();
    expect(view.getByTestId('ai-assistant')).not.toBe(secondAssistant);
    expect(mountAssistant).toHaveBeenLastCalledWith(
      expect.objectContaining({ requestOptions: { headers: { 'X-Bk-Tenant-Id': 'tenant-b' } } }),
    );
  });
});
