<template>
  <view class="preference-page notification-page">
    <view class="preference-hero">
      <text class="hero-eyebrow">NOTIFICATION</text>
      <text class="hero-title">只保留真正重要的提醒</text>
      <text class="hero-copy">客服提醒偏好保存在当前设备，关闭后仍可在客服页面查看完整会话记录。</text>
    </view>
    <view class="preference-list">
      <view v-for="item in items" :key="item.key" class="preference-row" @click="togglePreference(item.key)">
        <view class="preference-copy">
          <text class="preference-title">{{ item.title }}</text>
          <text class="preference-desc">{{ item.description }}</text>
        </view>
        <view
          class="preference-switch"
          :class="{ active: preferences[item.key] }"
          :aria-label="preferences[item.key] ? '已开启' : '已关闭'"
        >
          <view></view>
        </view>
      </view>
    </view>
    <view class="preference-link" @click="openAbout">
      <text>查看隐私政策与服务协议</text>
      <AppIcon name="chevron" tone="muted" :size="32" />
    </view>
  </view>
</template>

<script setup>
import { reactive } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import { getNotificationPreferences, saveNotificationPreferences } from '@/utils/preferences.js'

const preferences = reactive(getNotificationPreferences())
const items = [
  { key: 'service', title: '客服消息通知', description: '控制当前设备收到客服新消息时的前台提醒' }
]

function togglePreference(key) {
  preferences[key] = !preferences[key]
  saveNotificationPreferences(preferences)
}

function openAbout() {
  uni.navigateTo({ url: '/pages/profile/about?type=legal' })
}

onLoad(() => Object.assign(preferences, getNotificationPreferences()))
</script>

<style scoped>
.preference-page { min-height: 100vh; box-sizing: border-box; background: var(--ym-paper); }
.notification-page { padding-top: var(--ym-section-gap); }
.preference-hero { display: flex; padding: 48rpx 32rpx 42rpx; flex-direction: column; background: #fff; }
.hero-eyebrow { color: var(--ym-brand); font-size: 20rpx; font-weight: 700; letter-spacing: 3rpx; }
.hero-title { margin-top: 18rpx; color: var(--ym-ink); font-size: 34rpx; font-weight: 700; }
.hero-copy { margin-top: 14rpx; color: var(--ym-muted); font-size: 23rpx; line-height: 1.7; }
.preference-list { margin-top: var(--ym-section-gap); padding: 0 28rpx; background: #fff; }
.preference-row { position: relative; display: flex; min-height: 132rpx; align-items: center; justify-content: space-between; gap: 24rpx; }
.preference-row:not(:last-child)::after { position: absolute; right: 0; bottom: 0; left: 0; height: 1rpx; background: var(--ym-line); content: ''; }
.preference-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 8rpx; }
.preference-title { color: var(--ym-ink); font-size: 28rpx; font-weight: 600; }
.preference-desc { color: var(--ym-muted); font-size: 22rpx; line-height: 1.45; }
.preference-switch {
  position: relative;
  width: 76rpx;
  height: 44rpx;
  flex: 0 0 76rpx;
  border-radius: 24rpx;
  background: #dfe4e1;
  transition: background 0.18s ease;
}

.preference-switch > view {
  position: absolute;
  top: 6rpx;
  left: 6rpx;
  width: 32rpx;
  height: 32rpx;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 2rpx 8rpx rgba(17, 38, 28, 0.14);
  transition: transform 0.18s ease;
}

.preference-switch.active { background: var(--ym-brand); }
.preference-switch.active > view { transform: translateX(32rpx); }

.preference-link {
  display: flex;
  min-height: 96rpx;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--ym-section-gap);
  padding: 0 32rpx;
  color: var(--ym-ink-secondary);
  background: var(--ym-surface);
  font-size: 24rpx;
}

</style>
