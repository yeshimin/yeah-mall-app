<template>
  <view class="rating-stars" :style="{ gap: `${gap}rpx` }" :aria-label="`${value}星`">
    <view
      v-for="star in 5"
      :key="star"
      class="rating-star"
      :style="{ width: `${size}rpx`, height: `${size}rpx` }"
      hover-class="none"
      @click="selectStar(star)"
    >
      <AppIcon
        name="star"
        :tone="star <= value ? 'rating-active' : 'rating-muted'"
        :size="size"
      />
    </view>
  </view>
</template>

<script setup>
import AppIcon from '@/components/app-icon.vue'

const props = defineProps({
  value: {
    type: Number,
    default: 0
  },
  size: {
    type: Number,
    default: 32
  },
  gap: {
    type: Number,
    default: 4
  },
  interactive: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['change'])

function selectStar(star) {
  if (props.interactive) {
    emit('change', star)
  }
}
</script>

<style scoped>
.rating-stars {
  display: flex;
  align-items: center;
}

.rating-star {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
}
</style>
