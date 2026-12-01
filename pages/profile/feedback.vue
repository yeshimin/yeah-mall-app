<template>
  <view class="feedback-page">
    <view class="feedback-compose">
      <view class="compose-header">
        <text class="compose-title">提交意见反馈</text>
        <text class="compose-copy">问题与建议将提交给平台运营团队</text>
      </view>

      <view class="textarea-shell">
        <textarea
          v-model="form.content"
          class="feedback-content"
          maxlength="500"
          placeholder="请描述你遇到的问题或建议，我们会认真处理"
          placeholder-class="placeholder"
        />
        <text class="content-count">{{ form.content.length }}/500</text>
      </view>

      <view class="field-heading">
        <text>反馈图片</text>
        <text>选填，最多 6 张</text>
      </view>
      <view class="image-grid">
        <view v-for="(image, index) in images" :key="image.id" class="image-item">
          <image :src="image.localPath" mode="aspectFill" />
          <view v-if="!image.uploading" class="image-remove" @click="removeImage(index)">×</view>
          <view v-if="image.uploading" class="image-uploading">上传中</view>
        </view>
        <view v-if="images.length < 6" class="image-add" @click="chooseImages">
          <view class="plus-icon"></view>
          <text>添加图片</text>
        </view>
      </view>

      <view class="contact-field">
        <view class="field-heading contact-heading">
          <text>联系方式</text>
          <text>选填</text>
        </view>
        <input
          v-model="form.contact"
          class="contact-input"
          maxlength="50"
          placeholder="手机号、微信或邮箱，方便我们联系你"
          placeholder-class="placeholder"
        />
      </view>

      <button class="submit-button" :disabled="submitting || uploadingCount > 0" @click="submit">
        {{ submitting ? '提交中...' : uploadingCount > 0 ? '图片上传中...' : '提交反馈' }}
      </button>
    </view>

    <view class="history-header">
      <text>我的反馈</text>
      <text>{{ total }} 条</text>
    </view>

    <view v-if="loading && !loaded" class="list-state">反馈记录加载中...</view>
    <view v-else-if="loadError && !feedbacks.length" class="list-state">
      <text>{{ loadError }}</text>
      <text class="state-action" @click="loadFeedbacks(true)">重新加载</text>
    </view>
    <view v-else-if="feedbacks.length" class="feedback-history">
      <view v-for="item in feedbacks" :key="item.feedback.id" class="history-item">
        <view class="history-heading">
          <text :class="['status-tag', `status-${item.feedback.status}`]">{{ statusText(item.feedback.status) }}</text>
          <text class="history-time">{{ item.feedback.createTime }}</text>
        </view>
        <text class="history-content">{{ item.feedback.content }}</text>
        <view v-if="item.images?.length" class="history-images">
          <image v-for="image in item.images" :key="image" :src="getStoragePreviewUrl(image)" mode="aspectFill" />
        </view>
        <view v-if="item.feedback.replyContent" class="reply-box">
          <text class="reply-label">平台回复</text>
          <text class="reply-content">{{ item.feedback.replyContent }}</text>
          <text v-if="item.feedback.replyTime" class="reply-time">{{ item.feedback.replyTime }}</text>
        </view>
      </view>
    </view>
    <view v-else class="empty-state">暂时还没有反馈记录</view>

    <ListBoundary v-if="feedbacks.length && noMore" text="没有更多反馈记录了" />
    <view v-else-if="feedbacks.length && loadError" class="list-footer state-action" @click="loadFeedbacks">加载失败，点击重试</view>
    <view v-else-if="feedbacks.length" class="list-footer">上拉加载更多</view>
  </view>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { onLoad, onReachBottom } from '@dcloudio/uni-app'
import ListBoundary from '@/components/list-boundary.vue'
import { fetchFeedbackList, submitFeedback, uploadImage } from '@/utils/api.js'
import { getStoragePreviewUrl } from '@/utils/config.js'

const PAGE_SIZE = 20
const form = reactive({ content: '', contact: '' })
const images = ref([])
const feedbacks = ref([])
const submitting = ref(false)
const uploadingCount = ref(0)
const loading = ref(false)
const loaded = ref(false)
const loadError = ref('')
const current = ref(1)
const total = ref(0)
const noMore = ref(false)

function statusText(status) {
  return ({ '1': '待处理', '2': '处理中', '3': '已解决' })[String(status)] || '未知状态'
}

function chooseImages() {
  uni.chooseImage({
    count: 6 - images.value.length,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: async (result) => {
      const batchId = Date.now()
      const selected = (result.tempFilePaths || []).map((localPath, index) => ({
        id: `${batchId}-${images.value.length + index}`,
        localPath,
        fileKey: '',
        uploading: true
      }))
      images.value.push(...selected)
      uploadingCount.value += selected.length
      await Promise.all(selected.map(async (image) => {
        try {
          const fileKey = await uploadImage(image.localPath, 'APP_FEEDBACK')
          const trackedImage = images.value.find((item) => item.id === image.id)
          if (trackedImage) trackedImage.fileKey = fileKey
        } catch (error) {
          images.value = images.value.filter((item) => item.id !== image.id)
          uni.showToast({ title: error?.message || '图片上传失败', icon: 'none' })
        } finally {
          const trackedImage = images.value.find((item) => item.id === image.id)
          if (trackedImage) trackedImage.uploading = false
          uploadingCount.value -= 1
        }
      }))
    }
  })
}

function removeImage(index) {
  if (images.value[index]?.uploading) return
  images.value.splice(index, 1)
}

async function submit() {
  if (submitting.value) return
  const content = form.content.trim()
  if (!content) {
    uni.showToast({ title: '请填写反馈内容', icon: 'none' })
    return
  }
  if (uploadingCount.value > 0 || images.value.some((image) => !image.fileKey)) {
    uni.showToast({ title: '请等待图片上传完成', icon: 'none' })
    return
  }

  submitting.value = true
  try {
    await submitFeedback({
      content,
      contact: form.contact.trim(),
      images: images.value.map((image) => image.fileKey)
    })
    form.content = ''
    form.contact = ''
    images.value = []
    await loadFeedbacks(true)
    uni.showToast({ title: '反馈已提交', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error?.message || '提交反馈失败', icon: 'none' })
  } finally {
    submitting.value = false
  }
}

async function loadFeedbacks(reset = false) {
  if (loading.value || (!reset && noMore.value)) return
  if (reset) {
    current.value = 1
    total.value = 0
    noMore.value = false
    feedbacks.value = []
    loaded.value = false
  }

  loading.value = true
  loadError.value = ''
  try {
    const page = await fetchFeedbackList(current.value, PAGE_SIZE)
    const records = page?.records || []
    const pageCurrent = Number(page?.current || current.value)
    const pageCount = Number(page?.pages || 0)
    feedbacks.value = reset ? records : feedbacks.value.concat(records)
    total.value = Number(page?.total || feedbacks.value.length)
    noMore.value = pageCount === 0 || pageCurrent >= pageCount || records.length < PAGE_SIZE
    if (!noMore.value) current.value = pageCurrent + 1
  } catch (error) {
    if (error?.message !== 'AUTH_401') {
      loadError.value = error?.message || '获取反馈记录失败，请稍后重试'
    }
  } finally {
    loading.value = false
    loaded.value = true
  }
}

onLoad(() => loadFeedbacks(true))
onReachBottom(() => loadFeedbacks())
</script>

<style scoped>
.feedback-page {
  min-height: 100vh;
  box-sizing: border-box;
  padding-bottom: 40rpx;
  color: var(--ym-ink);
  background: var(--ym-paper);
}

.feedback-compose {
  padding: 30rpx 32rpx;
  background: var(--ym-surface);
}

.compose-header {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.compose-title {
  font-size: 32rpx;
  font-weight: 700;
}

.compose-copy,
.placeholder {
  color: var(--ym-muted);
}

.compose-copy {
  font-size: 23rpx;
}

.textarea-shell {
  position: relative;
  margin-top: 24rpx;
}

.feedback-content {
  width: 100%;
  min-height: 240rpx;
  box-sizing: border-box;
  padding: 20rpx 20rpx 48rpx;
  border-radius: 18rpx;
  color: var(--ym-ink-secondary);
  background: var(--ym-surface-subtle);
  font-size: 28rpx;
  line-height: 1.6;
}

.content-count {
  position: absolute;
  right: 20rpx;
  bottom: 14rpx;
  color: var(--ym-muted);
  font-size: 21rpx;
}

.field-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 28rpx;
}

.field-heading text:first-child {
  color: var(--ym-ink-secondary);
  font-size: 26rpx;
}

.field-heading text:last-child {
  color: var(--ym-muted);
  font-size: 21rpx;
}

.image-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16rpx;
  margin-top: 16rpx;
}

.image-item,
.image-add {
  position: relative;
  height: 150rpx;
  overflow: hidden;
  border-radius: 14rpx;
}

.image-item image {
  width: 100%;
  height: 100%;
}

.image-add {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 10rpx;
  box-sizing: border-box;
  color: var(--ym-brand);
  border: 1rpx dashed var(--ym-line-strong);
  background: var(--ym-surface-subtle);
  font-size: 21rpx;
}

.plus-icon {
  position: relative;
  width: 34rpx;
  height: 34rpx;
}

.plus-icon::before,
.plus-icon::after {
  position: absolute;
  top: 16rpx;
  left: 5rpx;
  width: 24rpx;
  height: 2rpx;
  border-radius: 2rpx;
  background: var(--ym-brand);
  content: '';
}

.plus-icon::after {
  transform: rotate(90deg);
}

.image-remove {
  position: absolute;
  top: 5rpx;
  right: 5rpx;
  display: flex;
  width: 38rpx;
  height: 38rpx;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  color: #fff;
  background: rgba(16,31,24,.64);
}

.image-uploading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  background: rgba(16,31,24,.48);
  font-size: 22rpx;
}

.contact-heading {
  margin-top: 0;
}

.contact-field {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  margin-top: 28rpx;
}

.contact-input {
  width: 100%;
  height: 84rpx;
  box-sizing: border-box;
  padding: 0 22rpx;
  border-radius: 18rpx;
  color: var(--ym-ink-secondary);
  background: var(--ym-surface-subtle);
  font-size: 27rpx;
}

.submit-button {
  width: 100%;
  height: 88rpx;
  margin-top: 36rpx;
  border: 0;
  border-radius: 20rpx;
  color: #fff;
  background: var(--ym-brand);
  font-size: 28rpx;
  font-weight: 700;
  line-height: 88rpx;
}

.submit-button::after {
  border: 0;
}

.submit-button[disabled] {
  color: rgba(255,255,255,.82);
  background: var(--ym-brand-disabled);
}

.history-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--ym-section-gap);
  padding: 28rpx 32rpx 20rpx;
  background: var(--ym-surface);
}

.history-header text:first-child {
  font-size: 30rpx;
  font-weight: 700;
}

.history-header text:last-child {
  color: var(--ym-muted);
  font-size: 22rpx;
}

.feedback-history {
  background: var(--ym-surface);
}

.history-item {
  padding: 28rpx 32rpx;
  border-bottom: 1rpx solid var(--ym-line);
}

.history-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.status-tag {
  padding: 6rpx 14rpx;
  border-radius: 8rpx;
  font-size: 22rpx;
}

.status-1 { color: #a15c00; background: #fff3d9; }
.status-2 { color: #175cd3; background: #e8f1ff; }
.status-3 { color: #067647; background: #dcfae6; }

.history-time,
.reply-time {
  color: var(--ym-muted);
  font-size: 21rpx;
}

.history-content {
  display: block;
  margin-top: 18rpx;
  color: var(--ym-ink-secondary);
  font-size: 27rpx;
  line-height: 1.6;
  white-space: pre-wrap;
}

.history-images {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
  margin-top: 18rpx;
}

.history-images image {
  width: 116rpx;
  height: 116rpx;
  border-radius: 12rpx;
  background: var(--ym-surface-subtle);
}

.reply-box {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  margin-top: 20rpx;
  padding: 18rpx;
  border-radius: 12rpx;
  color: var(--ym-ink-secondary);
  background: var(--ym-brand-soft);
  font-size: 25rpx;
  line-height: 1.6;
}

.reply-label {
  color: var(--ym-brand);
  font-size: 23rpx;
  font-weight: 700;
}

.reply-time {
  align-self: flex-end;
}

.list-state,
.empty-state {
  display: flex;
  min-height: 220rpx;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 18rpx;
  padding: 32rpx;
  color: var(--ym-muted);
  background: var(--ym-surface);
  font-size: 26rpx;
  text-align: center;
}

.state-action {
  color: var(--ym-brand);
  font-weight: 600;
}

.list-footer {
  padding: 28rpx 0 12rpx;
  color: var(--ym-muted);
  font-size: 23rpx;
  text-align: center;
}
</style>
