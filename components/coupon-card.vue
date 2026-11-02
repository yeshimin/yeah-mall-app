<template>
  <view class="coupon-card" :class="[`state-${state}`, { 'is-disabled': disabled }]">
    <view class="coupon-value">
      <text class="coupon-value-text">{{ couponValue }}</text>
      <text class="coupon-condition">{{ couponCondition }}</text>
    </view>

    <view class="coupon-copy">
      <view class="coupon-title-line">
        <text class="coupon-title">{{ coupon.name || '优惠券' }}</text>
        <text class="coupon-range">{{ useRangeText }}</text>
      </view>
      <view class="coupon-shop">
        <AppIcon name="store" tone="muted" :size="24" />
        <text>{{ coupon.shopName || '店铺优惠券' }}</text>
      </view>
      <view class="coupon-tag-line">
        <text v-if="coupon.isSupportGroupBuy" class="group-buy-tag">支持拼团</text>
        <text v-if="center" class="limit-text">
          剩余 {{ remaining }} 张 · 每人限领 {{ coupon.perLimit || 1 }} 张
        </text>
      </view>
      <text class="coupon-time">{{ timeText }}</text>
    </view>

    <view class="coupon-action">
      <button :disabled="disabled" @click.stop="$emit('action', coupon)">{{ actionText }}</button>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import AppIcon from '@/components/app-icon.vue'

const props = defineProps({
  coupon: {
    type: Object,
    required: true
  },
  state: {
    type: String,
    default: 'available'
  },
  center: {
    type: Boolean,
    default: false
  },
  claimed: {
    type: Boolean,
    default: false
  }
})

defineEmits(['action'])

const disabled = computed(() => props.state !== 'available' || props.claimed)

const actionText = computed(() => {
  if (props.state === 'used') return '已使用'
  if (props.state === 'expired') return '已失效'
  if (props.claimed) return '已领取'
  return props.center ? '领取' : '去使用'
})

const couponValue = computed(() => {
  if (Number(props.coupon.type) === 2) {
    const value = Number(props.coupon.discount || 0) * 10
    return `${Number.isInteger(value) ? value : value.toFixed(1)}折`
  }
  return `¥${formatNumber(props.coupon.amount)}`
})

const couponCondition = computed(() => {
  const minAmount = Number(props.coupon.minAmount || 0)
  return minAmount > 0 ? `满 ¥${formatNumber(minAmount)} 可用` : '无门槛'
})

const useRangeText = computed(() => {
  const names = { 1: '店铺通用', 2: '指定商品', 3: '指定品类' }
  return names[Number(props.coupon.useRange)] || '指定范围'
})

const remaining = computed(() => {
  const quantity = Number(props.coupon.quantity || 0)
  const received = Number(props.coupon.received || 0)
  return Math.max(0, quantity - received)
})

const timeText = computed(() => {
  if (props.state === 'used') {
    return `使用时间 ${formatDateTime(props.coupon.usedTime)}`
  }
  return `有效期至 ${formatDateTime(props.coupon.endTime)}`
})

function formatNumber(value) {
  const number = Number(value || 0)
  return Number.isInteger(number) ? String(number) : number.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}

function formatDateTime(value) {
  return value ? String(value).replace('T', ' ') : '-'
}
</script>

<style scoped>
.coupon-card {
  display: grid;
  min-height: 232rpx;
  grid-template-columns: 160rpx minmax(0, 1fr) 128rpx;
  align-items: stretch;
  gap: 20rpx;
  margin-bottom: 20rpx;
  overflow: hidden;
  border: 1rpx solid var(--ym-line);
  border-radius: 22rpx;
  background: var(--ym-surface);
}

.coupon-card.is-disabled { opacity: 0.68; }

.coupon-value {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  padding: 24rpx 16rpx;
  border-right: 1rpx dashed #e5d6d1;
  background: var(--ym-price-soft);
}

.coupon-value-text {
  color: var(--ym-price);
  font-size: 44rpx;
  font-weight: 700;
  line-height: 1;
}

.coupon-condition {
  margin-top: 10rpx;
  color: #9a5a4e;
  font-size: 20rpx;
  line-height: 1.35;
  text-align: center;
}

.coupon-copy {
  display: flex;
  min-width: 0;
  justify-content: center;
  flex-direction: column;
  gap: 12rpx;
  padding: 22rpx 0;
}

.coupon-title-line {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12rpx;
}

.coupon-title {
  flex: 1;
  overflow: hidden;
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.coupon-range,
.group-buy-tag {
  flex: 0 0 auto;
  padding: 4rpx 10rpx;
  border-radius: 8rpx;
  color: var(--ym-brand);
  background: var(--ym-brand-soft);
  font-size: 20rpx;
}

.coupon-shop {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 8rpx;
  color: var(--ym-muted);
  font-size: 21rpx;
}

.coupon-shop text {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.coupon-tag-line {
  display: flex;
  min-height: 30rpx;
  align-items: center;
  gap: 10rpx;
}

.group-buy-tag {
  color: var(--ym-warning);
  background: var(--ym-warning-soft);
}

.limit-text,
.coupon-time {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.coupon-action {
  display: flex;
  align-items: center;
  justify-content: center;
  padding-right: 20rpx;
}

.coupon-action button {
  width: 116rpx;
  height: 60rpx;
  padding: 0;
  line-height: 58rpx;
  border: 1rpx solid var(--ym-price);
  border-radius: 30rpx;
  color: var(--ym-price);
  background: var(--ym-surface);
  font-size: 21rpx;
  font-weight: 600;
  white-space: nowrap;
}

.coupon-action button[disabled] {
  color: var(--ym-muted);
  border-color: var(--ym-line);
  background: var(--ym-surface-subtle);
}
</style>
