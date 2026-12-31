<!--
 - TencentBlueKing is pleased to support the open source community by making
 - 蓝鲸智云 - 服务治理 (BlueKing Service Governance) available.
 - Copyright (C) Tencent. All rights reserved.
 - Licensed under the MIT License (the "License"); you may not use this file except
 - in compliance with the License. You may obtain a copy of the License at
 -
 -  http://opensource.org/licenses/MIT
 -
 - Unless required by applicable law or agreed to in writing, software distributed under
 - the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND,
 - either express or implied. See the License for the specific language governing permissions and
 - limitations under the License.
 -
 - We undertake not to change the open source license (MIT license) applicable
 - to the current version of the project delivered to anyone in the future.
-->

<template>
  <AIBlueking
    ref="assistantRef"
    :always-create-new-session="false"
    :default-height="floatingPanel.height"
    :default-left="floatingPanel.left"
    :default-session-name="assistantName"
    :default-top="floatingPanel.top"
    :default-width="floatingPanel.width"
    enable-chat-session
    ext-cls="bkms-ai-assistant"
    :hide-header="false"
    :hide-nimbus="false"
    load-recent-session-on-mount
    :min-width="Math.min(320, floatingPanel.width)"
    :request-options="requestOptions"
    :show-compression-icon="false"
    show-history-icon
    show-new-chat-icon
    :title="title"
    :url="url"
  />
</template>

<script setup lang="ts">
  import { computed, useTemplateRef } from 'vue';

  import AIBlueking from '@blueking/ai-blueking';
  import { useWindowSize } from '@vueuse/core';
  import { useI18n } from 'vue-i18n';

  import '@blueking/ai-blueking/dist/vue3/style.css';

  const { tenantId, url } = defineProps<{ tenantId: string; url: string }>();
  const { t } = useI18n();
  const assistantRef = useTemplateRef<InstanceType<typeof AIBlueking>>('assistantRef');
  const { width: viewportWidth, height: viewportHeight } = useWindowSize();

  const floatingPanel = computed(() => {
    const right = 24;
    const bottom = 32;
    const availableWidth = Math.max(1, viewportWidth.value - right * 2);
    const availableHeight = Math.max(1, viewportHeight.value - bottom * 2);
    const width = Math.min(900, Math.max(560, Math.round(viewportWidth.value * 0.56)), availableWidth);
    const height = Math.min(720, availableHeight);
    return {
      height,
      left: Math.max(0, viewportWidth.value - width - right),
      top: Math.max(0, viewportHeight.value - height - bottom),
      width,
    };
  });

  const assistantName = computed(() => t('服务治理 AI 助手'));
  const title = computed(() => {
    const sessionName = assistantRef.value?.getChatHelper()?.session.current.value?.sessionName;
    if (sessionName && sessionName !== assistantName.value && sessionName !== '新会话') {
      return `${assistantName.value}-${sessionName}`;
    }
    return assistantName.value;
  });

  const requestOptions = tenantId ? { headers: { 'X-Bk-Tenant-Id': tenantId } } : undefined;
</script>

<style scoped>
  :global(.bkms-ai-assistant) {
    /* 业务全屏、弹窗和侧滑栏优先接收操作。 */
    z-index: 999;
  }

  /* 移除侧栏切换入口及其分隔线。 */
  :global(.bkms-ai-assistant .aside-toggle),
  :global(.bkms-ai-assistant .header-toolbar-divider) {
    display: none;
  }
</style>
