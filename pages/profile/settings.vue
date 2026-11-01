<template>
  <view class="settings-page">
    <view class="settings-group">
      <view class="setting-row" @click="openProfileEdit">
        <view class="setting-main">
          <AppIcon name="user" tone="ink" :size="36" />
          <text class="setting-title">个人资料</text>
        </view>
        <AppIcon name="chevron" tone="muted" :size="32" />
      </view>
      <view class="setting-row" @click="openNotifications">
        <view class="setting-main">
          <AppIcon name="message" tone="ink" :size="36" />
          <text class="setting-title">消息通知</text>
        </view>
        <AppIcon name="chevron" tone="muted" :size="32" />
      </view>
      <view class="setting-row" @click="openPrivacy">
        <view class="setting-main">
          <AppIcon name="settings" tone="ink" :size="36" />
          <text class="setting-title">隐私设置</text>
        </view>
        <AppIcon name="chevron" tone="muted" :size="32" />
      </view>
      <view class="setting-row" @click="openAbout">
        <view class="setting-main">
          <AppIcon name="spark" tone="ink" :size="36" />
          <text class="setting-title">{{ shopApp ? '品牌信息' : '关于我们' }}</text>
        </view>
        <AppIcon name="chevron" tone="muted" :size="32" />
      </view>
    </view>

    <view class="logout-area">
      <button class="logout-button" @click="confirmLogout">退出登录</button>
    </view>
  </view>
</template>

<script setup>
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import { clearAuthInfo, handleAuthFailure, isAuthenticated } from '../../utils/auth.js'
import { isShopAppBuild } from '@/utils/mall-app-context.js'

const shopApp = isShopAppBuild()

function openProfileEdit() {
  uni.navigateTo({ url: '/pages/profile/edit' })
}

function openNotifications() {
  uni.navigateTo({ url: '/pages/profile/notifications' })
}

function openPrivacy() {
  uni.navigateTo({ url: '/pages/profile/privacy' })
}

function openAbout() {
  uni.navigateTo({ url: '/pages/profile/about' })
}

function confirmLogout() {
  uni.showModal({
    title: '退出登录',
    content: '确认退出当前账号吗？',
    success: (result) => {
      if (!result.confirm) {
        return
      }
      clearAuthInfo()
      uni.reLaunch({ url: '/pages/login/index' })
    }
  })
}

onLoad(() => {
  if (!isAuthenticated()) {
    handleAuthFailure()
  }
})
</script>

<style scoped>
.settings-page {
  min-height: 100vh;
  padding: 20rpx 0 40rpx;
  background: var(--ym-paper);
  box-sizing: border-box;
}

.settings-group {
  background: var(--ym-surface);
}

.setting-row {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 92rpx;
  padding: 0 32rpx;
}

.setting-main {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 18rpx;
}

.setting-row:not(:last-child) { border-bottom: 1rpx solid var(--ym-line); }

.setting-title {
  display: block;
  color: var(--ym-ink);
  font-size: 26rpx;
  font-weight: 500;
}

.logout-area {
  margin: 32rpx;
}

.logout-button {
  width: 100%;
  height: 88rpx;
  color: var(--ym-price);
  font-size: 26rpx;
  line-height: 88rpx;
  border: 0;
  border-radius: 0;
  background: var(--ym-surface);
}

.logout-button::after {
  border: 0;
}
</style>
