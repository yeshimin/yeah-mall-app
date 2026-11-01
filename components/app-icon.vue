<template>
  <image
    class="app-icon"
    :src="`/static/ui-icons/${tone}/${name}.svg`"
    :style="iconStyle"
    mode="aspectFit"
    :draggable="false"
  />
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  name: {
    type: String,
    required: true
  },
  tone: {
    type: String,
    default: 'ink'
  },
  size: {
    type: [Number, String],
    default: 36
  }
})

const iconStyle = computed(() => ({
  width: `${props.size}rpx`,
  height: `${props.size}rpx`
}))
</script>

<style scoped>
.app-icon {
  display: block;
  flex: 0 0 auto;
  background: transparent;
}
</style>
