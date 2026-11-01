<template>
  <view
    class="ym-empty-state"
    :class="[
      `tone-${tone}`,
      { 'is-fill': fill, 'is-compact': compact }
    ]"
  >
    <view class="empty-icon-shell">
      <AppIcon :name="icon" :tone="tone" :size="compact ? 42 : 56" />
    </view>
    <text class="empty-title">{{ title }}</text>
    <text v-if="description" class="empty-description">{{ description }}</text>
    <button v-if="actionText" class="empty-action" @click="$emit('action')">
      {{ actionText }}
    </button>
  </view>
</template>

<script setup>
import AppIcon from '@/components/app-icon.vue'

defineProps({
  icon: {
    type: String,
    default: 'box'
  },
  tone: {
    type: String,
    default: 'brand'
  },
  title: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ''
  },
  actionText: {
    type: String,
    default: ''
  },
  fill: {
    type: Boolean,
    default: false
  },
  compact: {
    type: Boolean,
    default: false
  }
})

defineEmits(['action'])
</script>

<style scoped>
.ym-empty-state {
  display: flex;
  width: 100%;
  min-height: 420rpx;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  box-sizing: border-box;
  padding: 72rpx 40rpx;
  background: var(--ym-surface);
  text-align: center;
}

.ym-empty-state.is-fill {
  height: 100%;
  min-height: 62vh;
  flex: 1 1 auto;
}

.ym-empty-state.is-compact {
  min-height: 280rpx;
  padding: 48rpx 24rpx;
}

.empty-icon-shell {
  display: grid;
  width: 112rpx;
  height: 112rpx;
  place-items: center;
  margin-bottom: 26rpx;
  border-radius: 32rpx;
  background: var(--ym-brand-soft);
}

.is-compact .empty-icon-shell {
  width: 88rpx;
  height: 88rpx;
  margin-bottom: 22rpx;
  border-radius: 26rpx;
}

.tone-danger .empty-icon-shell {
  background: #fff1f0;
}

.empty-title {
  color: var(--ym-ink);
  font-size: 30rpx;
  font-weight: 650;
  line-height: 1.4;
}

.is-compact .empty-title {
  font-size: 28rpx;
}

.empty-description {
  max-width: 500rpx;
  margin-top: 12rpx;
  color: var(--ym-muted);
  font-size: 23rpx;
  line-height: 1.65;
}

.empty-action {
  min-width: 176rpx;
  height: 72rpx;
  margin: 30rpx 0 0;
  padding: 0 34rpx;
  color: #fff;
  border: 0;
  border-radius: var(--ym-radius-control);
  background: var(--ym-brand);
  font-size: 25rpx;
  font-weight: 600;
  line-height: 72rpx;
}

.empty-action::after {
  border: 0;
}
</style>
