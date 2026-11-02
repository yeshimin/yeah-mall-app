<template>
  <view class="list-boundary">
    <view class="list-boundary-line"></view>
    <text>{{ text }}</text>
    <view class="list-boundary-line"></view>
  </view>
</template>

<script setup>
defineProps({
  text: {
    type: String,
    default: '已经到底了'
  }
})
</script>

<style scoped>
.list-boundary {
  display: flex;
  min-height: 96rpx;
  align-items: center;
  justify-content: center;
  gap: 20rpx;
  box-sizing: border-box;
  padding: 24rpx 32rpx 16rpx;
  color: var(--ym-muted);
  font-size: 22rpx;
  text-align: center;
}

.list-boundary-line {
  width: 72rpx;
  height: 1rpx;
  background: var(--ym-line);
}
</style>
