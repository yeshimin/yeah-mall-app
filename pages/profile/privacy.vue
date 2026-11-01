<template>
  <view class="preference-page">
    <view class="preference-hero">
      <text class="hero-eyebrow">PRIVACY CONTROL</text>
      <text class="hero-title">你的信息，由你决定如何使用</text>
      <text class="hero-copy">个性化体验与基础购物服务分开管理，关闭推荐不会影响订单履约与售后。</text>
    </view>
    <view class="preference-list">
      <view class="preference-row" @click="togglePreference('personalizedRecommendation')">
        <view class="preference-copy">
          <text class="preference-title">个性化商品推荐</text>
          <text class="preference-desc">关闭后首页继续展示平台通用热门商品</text>
        </view>
        <view
          class="preference-switch"
          :class="{ active: preferences.personalizedRecommendation }"
          :aria-label="preferences.personalizedRecommendation ? '已开启' : '已关闭'"
        >
          <view></view>
        </view>
      </view>
      <view class="preference-row" @click="togglePreference('browseHistory')">
        <view class="preference-copy">
          <text class="preference-title">记录浏览足迹</text>
          <text class="preference-desc">关闭后新查看的普通商品不再写入浏览足迹</text>
        </view>
        <view
          class="preference-switch"
          :class="{ active: preferences.browseHistory }"
          :aria-label="preferences.browseHistory ? '已开启' : '已关闭'"
        >
          <view></view>
        </view>
      </view>
    </view>
    <view class="preference-note">
      <view class="note-icon"><AppIcon name="check" tone="brand" :size="32" /></view>
      <view class="note-copy">
        <text class="note-title">基础服务不受影响</text>
        <text>订单、支付、退款、收货地址和客服会话仍会在必要范围内处理。当前设置保存在本机。</text>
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
import { getPrivacyPreferences, savePrivacyPreferences } from '@/utils/preferences.js'

const preferences = reactive(getPrivacyPreferences())

function togglePreference(key) {
  preferences[key] = !preferences[key]
  savePrivacyPreferences(preferences)
}

function openAbout() {
  uni.navigateTo({ url: '/pages/profile/about?type=legal' })
}

onLoad(() => Object.assign(preferences, getPrivacyPreferences()))
</script>

<style scoped>
.preference-page { min-height: 100vh; box-sizing: border-box; background: var(--ym-paper); }
.preference-hero { display: flex; padding: 48rpx 32rpx 42rpx; flex-direction: column; background: #fff; }
.hero-eyebrow { color: var(--ym-brand); font-size: 17rpx; font-weight: 700; letter-spacing: 3rpx; }
.hero-title { margin-top: 18rpx; color: var(--ym-ink); font-size: 34rpx; font-weight: 700; }
.hero-copy { margin-top: 14rpx; color: var(--ym-muted); font-size: 23rpx; line-height: 1.7; }
.preference-list { margin-top: var(--ym-section-gap); padding: 0 28rpx; background: #fff; }
.preference-row { position: relative; display: flex; min-height: 132rpx; align-items: center; justify-content: space-between; gap: 24rpx; }
.preference-row:not(:last-child)::after { position: absolute; right: 0; bottom: 0; left: 0; height: 1rpx; background: var(--ym-line); content: ''; }
.preference-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 8rpx; }
.preference-title { color: var(--ym-ink); font-size: 28rpx; font-weight: 650; }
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

.preference-note {
  display: grid;
  grid-template-columns: 64rpx minmax(0, 1fr);
  gap: 18rpx;
  margin-top: var(--ym-section-gap);
  padding: 28rpx 32rpx;
  color: var(--ym-muted);
  background: var(--ym-brand-soft);
  font-size: 22rpx;
  line-height: 1.65;
}

.note-icon {
  display: grid;
  width: 64rpx;
  height: 64rpx;
  place-items: center;
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.76);
}

.note-copy { display: flex; min-width: 0; flex-direction: column; gap: 8rpx; }
.note-title { color: var(--ym-ink); font-size: 27rpx; font-weight: 700; }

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
