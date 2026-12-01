<template>
  <view class="evaluate-container" :class="{ 'is-state': loading || loadError }">
    <view v-if="loading" class="review-page-state">评价信息加载中...</view>
    <EmptyState
      v-else-if="loadError"
      icon="close"
      tone="danger"
      title="评价信息加载失败"
      :description="loadError"
      :action-text="orderId ? '重新加载' : '返回订单列表'"
      fill
      @action="handleStateAction"
    />
    <template v-else>
      <view class="review-publish-content">
        <view
          v-for="(item, index) in order.shopProducts"
          :key="item.orderItemId || item.id || index"
          class="review-publish-item"
        >
          <view class="review-product-head-v2">
            <image class="review-product-image" :src="item.spuMainImage ? getImageUrl(item.spuMainImage) : '/static/logo.png'" mode="aspectFill" />
            <view>
              <text class="review-product-name">{{ item.spuName }}</text>
              <text class="review-product-spec">{{ getSpecString(item.specs) || '默认规格' }}</text>
            </view>
          </view>

          <view class="review-rating-row">
            <text>商品评分</text>
            <RatingStars
              :value="form.items[index].overallRating"
              :size="40"
              :gap="4"
              interactive
              @change="setGoodsRate(index, $event)"
            />
            <text class="review-rating-text">{{ getRatingText(form.items[index].overallRating) }}</text>
          </view>

          <view class="review-textarea-shell">
            <textarea
              v-model="form.items[index].content"
              maxlength="500"
              placeholder="分享真实使用体验，帮助更多人做选择"
            />
            <text>{{ form.items[index].content.length }}/500</text>
          </view>

          <view class="review-image-grid">
            <view
              v-for="(img, imgIndex) in form.items[index].images"
              :key="`${img}-${imgIndex}`"
              class="review-image-item"
              @click="previewGoodsImages(index, imgIndex)"
            >
              <image :src="getImageSrc(img)" mode="aspectFill" />
              <view class="review-image-delete" @click.stop="deleteGoodsImage(index, imgIndex)">×</view>
            </view>
            <view
              v-if="form.items[index].images.length < 6"
              class="review-image-add"
              :class="{ disabled: uploadingByItem[index] > 0 }"
              @click="chooseGoodsImage(index)"
            >
              <AppIcon :name="uploadingByItem[index] > 0 ? 'clock' : 'plus'" tone="brand" :size="36" />
              <text>{{ uploadingByItem[index] > 0 ? '上传中' : '添加图片' }}</text>
              <text>{{ form.items[index].images.length }}/6</text>
            </view>
          </view>
        </view>

        <view class="review-shop-section">
          <view class="review-shop-header">
            <text>店铺评分</text>
            <text>综合评价本次购物体验</text>
          </view>
          <view v-for="rate in shopRatingItems" :key="rate.field" class="review-shop-rating-row">
            <text>{{ rate.label }}</text>
            <RatingStars
              :value="form[rate.field]"
              :size="40"
              :gap="4"
              interactive
              @change="setRate(rate.field, $event)"
            />
            <text>{{ form[rate.field] }}分</text>
          </view>
          <view class="review-anonymous-row" @click="toggleAnonymous">
            <view>
              <text>匿名评价</text>
              <text>隐藏头像和昵称后公开展示评价</text>
            </view>
            <view class="review-switch" :class="{ active: form.isAnonymous }"><view /></view>
          </view>
        </view>
      </view>

      <view class="review-submit-bar">
        <button :disabled="uploadingCount > 0 || submitting" @click="submit">
          {{ uploadingCount > 0 ? '图片上传中' : (submitting ? '发布中...' : '发布评价') }}
        </button>
      </view>
    </template>
  </view>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import EmptyState from '@/components/empty-state.vue'
import RatingStars from '@/components/rating-stars.vue'
import { fetchOrderDetail, submitReview, uploadImage } from '@/utils/api.js'
import { getStoragePreviewUrl } from '@/utils/config.js'

const orderId = ref('')
const order = ref(null)
const uploadedImages = reactive({})
const uploadingByItem = reactive({})
const uploadingCount = ref(0)
const submitting = ref(false)
const loading = ref(true)
const loadError = ref('')
const form = reactive({
  descriptionRating: 5,
  deliveryRating: 5,
  serviceRating: 5,
  isAnonymous: false,
  items: []
})
const shopRatingItems = [
  { field: 'descriptionRating', label: '描述相符' },
  { field: 'deliveryRating', label: '物流服务' },
  { field: 'serviceRating', label: '服务态度' }
]

function getImageUrl(path) {
  return getStoragePreviewUrl(path)
}

function getSpecString(specs) {
  if (!specs || !specs.length) return ''
  return specs.map((spec) => `${spec.specName}:${spec.optName}`).join('; ')
}

function getImageSrc(img) {
  return img
}

function getRatingText(value) {
  return ['', '很差', '较差', '一般', '满意', '非常满意'][Number(value) || 0] || ''
}

function handleStateAction() {
  if (orderId.value) {
    loadOrderDetail()
  } else {
    goOrderList()
  }
}

function loadOrderDetail() {
  loading.value = true
  loadError.value = ''
  uni.showLoading({ title: '加载中...' })
  fetchOrderDetail(orderId.value)
    .then((data) => {
      order.value = data
      initGoodsReviews()
      uni.hideLoading()
      loading.value = false
    })
    .catch((error) => {
      uni.hideLoading()
      console.error('获取订单详情失败', error)
      loadError.value = error?.message || '评价信息加载失败，请稍后重试'
      loading.value = false
    })
}

function goOrderList() {
  uni.redirectTo({ url: '/pages/order/list' })
}

function initGoodsReviews() {
  form.items = ((order.value && order.value.shopProducts) || []).map((item) => ({
    orderItemId: item.orderItemId || item.id || '',
    overallRating: 5,
    content: '',
    images: []
  }))
}

function setRate(field, value) {
  form[field] = value
}

function setGoodsRate(index, value) {
  if (form.items[index]) {
    form.items[index].overallRating = value
  }
}

function chooseGoodsImage(index) {
  if (!form.items[index] || uploadingByItem[index] > 0) return

  uni.chooseImage({
    count: 6 - form.items[index].images.length,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: (res) => {
      if (!form.items[index]) return
      form.items[index].images = [...form.items[index].images, ...res.tempFilePaths]
      uploadImagesInBackground(index, res.tempFilePaths)
    }
  })
}

async function uploadImagesInBackground(index, tempFilePaths) {
  if (!uploadedImages[index]) {
    uploadedImages[index] = {}
  }

  uploadingCount.value += tempFilePaths.length
  uploadingByItem[index] = (uploadingByItem[index] || 0) + tempFilePaths.length
  const uploadPromises = tempFilePaths.map(async (tempFilePath) => {
    try {
      const uploadResult = await uploadImage(tempFilePath, 'APP_REVIEW')
      uploadedImages[index][tempFilePath] = uploadResult
      return true
    } catch (error) {
      console.error('上传图片失败', error)
      if (form.items[index]) {
        const currentIndex = form.items[index].images.indexOf(tempFilePath)
        if (currentIndex > -1) {
          form.items[index].images.splice(currentIndex, 1)
        }
      }
      return false
    }
  })

  try {
    const results = await Promise.all(uploadPromises)
    const allSuccess = results.every(Boolean)
    const someSuccess = results.some(Boolean)

    if (allSuccess) {
      uni.showToast({ title: '图片上传成功', icon: 'success' })
    } else if (someSuccess) {
      uni.showToast({ title: '部分图片上传失败', icon: 'none' })
    } else {
      uni.showToast({ title: '图片上传失败', icon: 'none' })
    }
  } finally {
    uploadingCount.value -= tempFilePaths.length
    uploadingByItem[index] = Math.max(0, (uploadingByItem[index] || 0) - tempFilePaths.length)
  }
}

function previewGoodsImages(index, imageIndex) {
  const item = form.items[index]
  if (!item || !item.images.length) return
  const urls = item.images.map((image) => getImageSrc(image))
  uni.previewImage({
    urls,
    current: urls[imageIndex]
  })
}

function deleteGoodsImage(index, imgIndex) {
  if (!form.items[index]) {
    return
  }

  const imageToDelete = form.items[index].images[imgIndex]
  form.items[index].images.splice(imgIndex, 1)
  if (uploadedImages[index] && uploadedImages[index][imageToDelete]) {
    delete uploadedImages[index][imageToDelete]
  }
}

function toggleAnonymous() {
  form.isAnonymous = !form.isAnonymous
}

function submit() {
  if (submitting.value) {
    return
  }
  if (uploadingCount.value > 0) {
    uni.showToast({
      title: '图片上传中，请稍候',
      icon: 'none'
    })
    return
  }
  const hasEmptyReview = form.items.some((item) => item.overallRating < 3 && !item.content)
  if (hasEmptyReview) {
    uni.showToast({
      title: '请为所有商品填写评价内容',
      icon: 'none'
    })
    return
  }

  const hasUnuploadedImage = form.items.some((item, index) =>
    item.images.some((image) => !uploadedImages[index]?.[image])
  )
  if (hasUnuploadedImage) {
    uni.showToast({
      title: '存在未上传完成的图片',
      icon: 'none'
    })
    return
  }

  submitting.value = true
  uni.showLoading({ title: '提交中...' })
  const submitItems = form.items.map((item, index) => ({
    ...item,
    images: item.images.map((img) => uploadedImages[index][img])
  }))

  submitReview({
    orderId: orderId.value,
    descriptionRating: form.descriptionRating,
    deliveryRating: form.deliveryRating,
    serviceRating: form.serviceRating,
    isAnonymous: form.isAnonymous,
    items: submitItems
  })
    .then(() => {
      uni.hideLoading()
      uni.showToast({
        title: '评价成功',
        icon: 'success'
      })
      setTimeout(() => {
        uni.navigateBack()
      }, 1500)
    })
    .catch((error) => {
      uni.hideLoading()
      uni.showToast({
        title: error.message || '评价失败',
        icon: 'none'
      })
    })
    .finally(() => {
      submitting.value = false
    })
}

onLoad((options = {}) => {
  if (options.orderId) {
    orderId.value = options.orderId
    loadOrderDetail()
  } else {
    loading.value = false
    loadError.value = '订单参数错误，暂时无法发表评价'
  }
})
</script>

<style scoped>
	.evaluate-container {
			min-height: 100vh;
			background-color: var(--ym-paper);
			padding-bottom: 120rpx;
		}

		.goods-list {
			background-color: #fff;
			padding: 20rpx;
			margin-bottom: 20rpx;
		}

		.goods-item {
			display: flex;
			padding: 10rpx 0;
		}

		.goods-image {
			width: 100rpx;
			height: 100rpx;
			border-radius: 8rpx;
			margin-right: 20rpx;
			background-color: #f9f9f9;
		}

		.goods-info {
			display: flex;
			align-items: center;
		}

		.goods-details {
			flex: 1;
			display: flex;
			flex-direction: column;
			justify-content: center;
		}

		.goods-name {
			font-size: 28rpx;
			color: var(--ym-ink);
			margin-bottom: 10rpx;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		.goods-spec {
			font-size: 24rpx;
			color: var(--ym-muted);
		}

		.goods-reviews {
			background-color: #fff;
			margin-bottom: 20rpx;
		}

		.goods-review-item {
			padding: 30rpx;
		}

		.review-form {
			margin-top: 20rpx;
		}

		.divider {
			height: 1rpx;
			background-color: var(--ym-line);
			margin: 20rpx 0;
		}

		.order-review {
			background-color: #fff;
			padding: 30rpx;
			margin-bottom: 20rpx;
		}

	.rate-section {
		display: flex;
		align-items: center;
		margin-bottom: 30rpx;
		padding-bottom: 30rpx;
		border-bottom: 1rpx solid var(--ym-line);
	}

	.label {
		font-size: 30rpx;
		color: var(--ym-ink);
		margin-right: 30rpx;
		font-weight: bold;
	}

	.stars {
		display: flex;
		margin-right: 30rpx;
	}

	.star-icon {
		font-size: 50rpx;
		color: var(--ym-line-strong);
		margin-right: 10rpx;
		transition: color 0.2s;
	}

	.star-icon.active {
		color: var(--ym-rating);
	}

	.rate-text {
		font-size: 28rpx;
		color: var(--ym-muted);
	}

	.rate-options {
		display: flex;
		gap: 20rpx;
	}

	.rate-option {
		padding: 10rpx 30rpx;
		border: 1rpx solid var(--ym-line-strong);
		border-radius: 20rpx;
		cursor: pointer;
		transition: all 0.2s;
	}

	.rate-option.active {
		background-color: var(--ym-brand);
		border-color: var(--ym-brand);
	}

	.rate-option.active .rate-text {
		color: #fff;
		font-weight: bold;
	}

	.content-section {
		position: relative;
		margin-bottom: 30rpx;
		background-color: #f9f9f9;
		border-radius: 12rpx;
		padding: 20rpx;
	}

	.review-textarea {
		width: 100%;
		height: 200rpx;
		font-size: 28rpx;
		line-height: 1.5;
	}

	.word-count {
		text-align: right;
		font-size: 24rpx;
		color: var(--ym-line-strong);
		margin-top: 10rpx;
	}

	.upload-section {
		margin-bottom: 40rpx;
	}

	.upload-list {
		display: flex;
		flex-wrap: wrap;
	}

	.upload-item, .upload-btn {
		width: 160rpx;
		height: 160rpx;
		margin-right: 20rpx;
		margin-bottom: 20rpx;
		position: relative;
		border-radius: 8rpx;
	}
    
    .upload-item:nth-child(4n) {
        margin-right: 0;
    }

	.upload-img {
		width: 100%;
		height: 100%;
		border-radius: 8rpx;
	}

	.delete-btn {
		position: absolute;
		top: -10rpx;
		right: -10rpx;
		width: 36rpx;
		height: 36rpx;
		background-color: rgba(0,0,0,0.5);
		color: #fff;
		border-radius: 50%;
		text-align: center;
		line-height: 34rpx;
		font-size: 24rpx;
	}

	.upload-btn {
		border: 2rpx dashed var(--ym-line-strong);
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		background-color: #fafafa;
	}

	.camera-icon {
		font-size: 48rpx;
		color: var(--ym-muted);
		margin-bottom: 10rpx;
	}

	.upload-text {
		font-size: 24rpx;
		color: var(--ym-muted);
	}

	.upload-limit {
		font-size: 20rpx;
		color: var(--ym-line-strong);
		margin-top: 5rpx;
	}

	.uploading-tip {
		display: block;
		margin-top: 12rpx;
		font-size: 22rpx;
		color: var(--ym-muted);
	}

	.sub-rates {
		margin-bottom: 30rpx;
	}

	.rate-row {
		display: flex;
		align-items: center;
		margin-bottom: 20rpx;
	}

	.rate-row .label {
		font-size: 28rpx;
		font-weight: normal;
		width: 140rpx;
	}

	.stars.sm .star-icon {
		font-size: 40rpx;
	}

	.rate-score {
		font-size: 28rpx;
		color: var(--ym-muted);
		margin-left: 20rpx;
	}

	.anonymous-section {
		display: flex;
		justify-content: space-between;
		align-items: center;
		border-top: 1rpx solid var(--ym-line);
		padding-top: 30rpx;
	}

	.checkbox-label {
		display: flex;
		align-items: center;
		font-size: 28rpx;
		color: var(--ym-ink);
	}

	.anonymous-tip {
		font-size: 24rpx;
		color: var(--ym-muted);
	}

	.submit-btn-container {
		position: fixed;
		bottom: 0;
		left: 0;
		width: 100%;
		padding: 20rpx 30rpx;
		background-color: #fff;
		box-shadow: 0 -2rpx 10rpx rgba(0,0,0,0.05);
		box-sizing: border-box;
		padding-bottom: calc(20rpx + env(safe-area-inset-bottom));
	}

	.submit-btn {
		background: var(--ym-brand);
		color: #fff;
		border-radius: 40rpx;
		font-size: 32rpx;
		font-weight: bold;
		border: none;
	}
</style>

<style scoped>
.evaluate-container {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 0;
  color: var(--ym-ink);
  background: var(--ym-paper);
}

.evaluate-container.is-state {
  background: var(--ym-surface);
}

.review-page-state {
  display: flex;
  min-height: 100vh;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  padding: 48rpx 32rpx;
  color: var(--ym-muted);
  background: var(--ym-surface);
  font-size: 26rpx;
  text-align: center;
}

.review-publish-content {
  padding-bottom: calc(156rpx + env(safe-area-inset-bottom));
}

.review-publish-item {
  margin-bottom: 16rpx;
  padding: 0 32rpx 34rpx;
  background: var(--ym-surface);
}

.review-product-head-v2 {
  display: grid;
  grid-template-columns: 144rpx minmax(0, 1fr);
  align-items: center;
  gap: 22rpx;
  padding: 30rpx 0 26rpx;
}

.review-product-image {
  width: 144rpx;
  height: 128rpx;
  border-radius: 20rpx;
  background: var(--ym-paper);
}

.review-product-head-v2 > view {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 12rpx;
}

.review-product-name,
.review-product-spec {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-product-name {
  color: var(--ym-ink);
  font-size: 27rpx;
  font-weight: 600;
}

.review-product-spec {
  color: var(--ym-muted);
  font-size: 22rpx;
}

.review-rating-row {
  display: grid;
  min-height: 84rpx;
  grid-template-columns: 132rpx minmax(0, 1fr) 108rpx;
  align-items: center;
}

.review-rating-row > text:first-child,
.review-shop-rating-row > text:first-child {
  color: var(--ym-ink-secondary);
  font-size: 25rpx;
}

.review-rating-text,
.review-shop-rating-row > text:last-child {
  color: var(--ym-muted);
  font-size: 21rpx;
  text-align: right;
}

.review-stars {
  display: flex;
  align-items: center;
  gap: 4rpx;
}

.review-star {
  display: flex;
  width: 48rpx;
  height: 56rpx;
  align-items: center;
  justify-content: center;
  color: #d2d8d4;
  font-size: 42rpx;
  line-height: 1;
}

.review-star.active {
  color: var(--ym-rating);
}

.review-stars.small .review-star {
  width: 44rpx;
  font-size: 38rpx;
}

.review-textarea-shell {
  position: relative;
  margin-top: 12rpx;
}

.review-textarea-shell textarea {
  width: 100%;
  height: 208rpx;
  box-sizing: border-box;
  padding: 24rpx 24rpx 50rpx;
  border: 0;
  border-radius: 20rpx;
  color: var(--ym-ink-secondary);
  background: var(--ym-surface-subtle);
  font-size: 26rpx;
  line-height: 1.6;
}

.review-textarea-shell > text {
  position: absolute;
  right: 22rpx;
  bottom: 16rpx;
  color: var(--ym-muted);
  font-size: 20rpx;
}

.review-image-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16rpx;
  margin-top: 24rpx;
}

.review-image-item,
.review-image-add {
  position: relative;
  height: 136rpx;
  overflow: hidden;
  border-radius: 20rpx;
  background: var(--ym-surface-subtle);
}

.review-image-item > image {
  width: 100%;
  height: 100%;
}

.review-image-delete {
  position: absolute;
  top: 8rpx;
  right: 8rpx;
  display: flex;
  width: 36rpx;
  height: 36rpx;
  align-items: center;
  justify-content: center;
  color: #fff;
  border-radius: 50%;
  background: rgba(18, 38, 29, 0.64);
  font-size: 24rpx;
}

.review-image-add {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 6rpx;
  color: var(--ym-brand);
}

.review-image-add.disabled {
  opacity: 0.62;
}

.review-image-add text:nth-child(2) {
  font-size: 21rpx;
}

.review-image-add text:last-child {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.review-shop-section {
  padding: 30rpx 32rpx 36rpx;
  background: var(--ym-surface);
}

.review-shop-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 12rpx;
}

.review-shop-header text:first-child {
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 700;
}

.review-shop-header text:last-child {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.review-shop-rating-row {
  display: grid;
  min-height: 92rpx;
  grid-template-columns: 132rpx minmax(0, 1fr) 84rpx;
  align-items: center;
}

.review-anonymous-row {
  display: flex;
  min-height: 116rpx;
  align-items: center;
  justify-content: space-between;
  margin-top: 12rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid var(--ym-line);
}

.review-anonymous-row > view:first-child {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.review-anonymous-row > view:first-child text:first-child {
  color: var(--ym-ink);
  font-size: 25rpx;
  font-weight: 600;
}

.review-anonymous-row > view:first-child text:last-child {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.review-switch {
  position: relative;
  width: 76rpx;
  height: 44rpx;
  flex: 0 0 76rpx;
  border-radius: 22rpx;
  background: #d7ddda;
  transition: background 0.16s ease;
}

.review-switch view {
  position: absolute;
  top: 6rpx;
  left: 6rpx;
  width: 32rpx;
  height: 32rpx;
  border-radius: 50%;
  background: #fff;
  transition: transform 0.16s ease;
}

.review-switch.active {
  background: var(--ym-brand);
}

.review-switch.active view {
  transform: translateX(32rpx);
}

.review-submit-bar {
  position: fixed;
  z-index: 30;
  right: 0;
  bottom: 0;
  left: 0;
  box-sizing: border-box;
  padding: 14rpx 24rpx calc(14rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--ym-line);
  background: rgba(255, 255, 255, 0.98);
}

.review-submit-bar button {
  width: 100%;
  height: 88rpx;
  margin: 0;
  padding: 0;
  color: #fff;
  border: 0;
  border-radius: 20rpx;
  background: var(--ym-brand);
  font-size: 28rpx;
  font-weight: 700;
  line-height: 88rpx;
}

.review-submit-bar button::after {
  border: 0;
}

.review-submit-bar button[disabled] {
  color: #fff;
  background: #aebdb5;
  opacity: 1;
}
</style>
