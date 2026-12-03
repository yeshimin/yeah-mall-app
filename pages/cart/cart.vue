<template>
  <view class="page-container">
    <!-- 顶部导航栏 -->
    <!-- <view class="cart-header">
      <text class="header-title">购物车</text>
      <text class="edit-btn" @click="toggleEdit">{{ isEditing ? '完成' : '编辑' }}</text>
    </view> -->

    <!-- 购物车商品列表 -->
    <scroll-view class="cart-content" scroll-y>
      <view v-if="loading" class="cart-state">购物车加载中...</view>
      <view v-else-if="loadError" class="cart-state">
        <text>{{ loadError }}</text>
        <view class="cart-state-action" @click="fetchCartData">重新加载</view>
      </view>
      <template v-else>
      <!-- 按店铺分组展示商品 -->
      <view class="shop-group" v-for="(shop, shopIndex) in groupedCartItems" :key="shop.shopId">
        <!-- 店铺头部 -->
        <view v-if="!shopApp" class="shop-header">
          <view class="shop-selector" @click="toggleShopSelection(shopIndex)">
            <view class="selector" :class="{ selected: shop.selected }">
              <AppIcon v-if="shop.selected" name="check" tone="white" :size="26" />
            </view>
          </view>
          <AppIcon name="storefront" tone="brand" :size="36" />
          <text class="shop-name">{{ shop.shopName }}</text>
          <text class="shop-item-count">共 {{ shop.items.length }} 件商品</text>
        </view>

        <!-- 店铺内商品列表 -->
        <view class="cart-item" :class="{ unavailable: !item.available, 'sold-out': item.soldOut }" v-for="(item, itemIndex) in shop.items" :key="item.id">
          <view class="item-selector" @click="toggleItemSelection(shopIndex, itemIndex)">
            <view class="selector" :class="{ selected: item.selected, disabled: !isPurchasable(item) }">
              <AppIcon v-if="item.selected" name="check" tone="white" :size="26" />
            </view>
          </view>
          <view class="item-image">
            <image v-if="item.image && !item.imageFailed" :src="item.image" mode="aspectFill" @error="handleCartImageError(item)"></image>
            <view v-else class="item-image-placeholder"></view>
          </view>
          <view class="item-info">
            <text class="item-name">{{ item.name }}</text>
            <text v-if="!item.available" class="item-unavailable">商品已下架</text>
            <text v-else-if="item.soldOut" class="item-unavailable">已售罄</text>
            <text class="item-spec">{{ item.spec.map(spec => `${spec.specName}:${spec.optName}`).join(';') }}</text>
            <view class="item-price-controls">
              <text class="item-price">¥{{ item.price }}</text>
              <view class="quantity-controls" v-if="!isEditing && item.available && !item.soldOut">
                <view class="control-btn" @click="decreaseQuantity(shopIndex, itemIndex)"><AppIcon name="minus" tone="ink" :size="24" /></view>
                <text class="quantity">{{ item.quantity }}</text>
                <view class="control-btn" @click="increaseQuantity(shopIndex, itemIndex)"><AppIcon name="plus" tone="ink" :size="24" /></view>
              </view>
              <text class="item-delete" v-else @click="deleteItem(shopIndex, itemIndex)">删除</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 空购物车提示 -->
      <view class="empty-cart" v-if="groupedCartItems.length === 0">
        <view class="empty-cart-icon">
          <view class="empty-cart-handle"></view>
        </view>
        <text class="empty-text">购物车还是空的</text>
        <text class="empty-hint">去挑选一些喜欢的商品吧</text>
        <view class="empty-action" @click="goShopping">去逛逛</view>
      </view>
      </template>
    </scroll-view>

    <!-- 底部结算栏 -->
    <view v-if="!loading && !loadError && groupedCartItems.length > 0" class="cart-footer">
      <view class="footer-left">
        <view class="select-all" @click="toggleSelectAll">
          <view class="selector" :class="{ selected: isAllSelected }">
            <AppIcon v-if="isAllSelected" name="check" tone="white" :size="26" />
          </view>
          <text class="select-all-text">全选</text>
        </view>
        <view class="delete-selected" @click="deleteSelectedItems" v-if="selectedCount > 0">
          <text class="delete-text">删除({{ selectedCount }})</text>
        </view>
      </view>
      <view class="footer-right">
        <view class="total-info">
          <text class="total-text">合计:</text>
          <text class="total-price">¥{{ totalPrice }}</text>
        </view>
        <view class="checkout-btn" @click="checkout">结算({{ selectedCount }})</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import { deleteCartItems, fetchCartItems, updateCartItemQuantity } from '../../utils/api.js'
import { getStoragePreviewUrl } from '@/utils/config.js'
import { handleAuthFailure, isAuthenticated } from '../../utils/auth.js'
import { isShopAppBuild } from '@/utils/mall-app-context.js'

const shopApp = isShopAppBuild()
const isEditing = ref(false)
const groupedCartItems = ref([])
const loading = ref(true)
const loadError = ref('')
// 同一 SKU 的数量变更必须串行；版本号用于忽略旧请求失败后的同步结果。
const quantityQueues = new Map()
const quantityVersions = new Map()
const confirmedQuantities = new Map()
let cartRequestId = 0

const totalPrice = computed(() => {
  return groupedCartItems.value
    .flatMap((shop) => shop.items)
    .filter((item) => item.selected)
    .reduce((total, item) => total + item.price * item.quantity, 0)
    .toFixed(2)
})

const selectedCount = computed(() => {
  return groupedCartItems.value
    .flatMap((shop) => shop.items)
    .filter((item) => item.selected)
    .reduce((count, item) => count + item.quantity, 0)
})

const isAllSelected = computed(() => {
  const allItems = groupedCartItems.value.flatMap((shop) => shop.items).filter(isPurchasable)
  return allItems.length > 0 && allItems.every((item) => item.selected)
})

function ensureLogin() {
  if (isAuthenticated()) {
    return true
  }

  handleAuthFailure()
  return false
}

function toggleEdit() {
  isEditing.value = !isEditing.value
}

function handleCartImageError(item) {
  item.imageFailed = true
}

function isPurchasable(item) {
  return item && item.available && !item.soldOut
}

function toggleItemSelection(shopIndex, itemIndex) {
  const item = groupedCartItems.value[shopIndex].items[itemIndex]
  if (!isPurchasable(item)) return
  item.selected = !item.selected

  const shop = groupedCartItems.value[shopIndex]
  const availableItems = shop.items.filter(isPurchasable)
  shop.selected = availableItems.length > 0 && availableItems.every((shopItem) => shopItem.selected)
}

function toggleShopSelection(shopIndex) {
  const shop = groupedCartItems.value[shopIndex]
  shop.selected = !shop.selected
  shop.items.forEach((item) => {
    item.selected = isPurchasable(item) ? shop.selected : false
  })
}

function toggleSelectAll() {
  const nextValue = !isAllSelected.value
  groupedCartItems.value.forEach((shop) => {
    shop.selected = nextValue
    shop.items.forEach((item) => {
      item.selected = isPurchasable(item) ? nextValue : false
    })
  })
}

function removeItemFromGroupedData(shopIndex, itemIndex) {
  groupedCartItems.value[shopIndex].items.splice(itemIndex, 1)
  if (groupedCartItems.value[shopIndex].items.length === 0) {
    groupedCartItems.value.splice(shopIndex, 1)
  }
}

function findCartItem(skuId) {
  return groupedCartItems.value
    .flatMap((shop) => shop.items)
    .find((item) => String(item.skuId) === String(skuId))
}

async function syncQuantityFromServer(skuId, version) {
  try {
    const data = await fetchCartItems()
    // 同步期间又有新数量请求时，以新请求的乐观值为准，旧响应不能覆盖。
    if (version !== quantityVersions.get(String(skuId))) return false
    const serverItem = (data || [])
      .flatMap((shop) => shop.items || [])
      .find((item) => String(item.skuId) === String(skuId))
    const localItem = findCartItem(skuId)
    if (serverItem && localItem) {
      localItem.quantity = Number(serverItem.quantity)
      localItem.price = serverItem.price
      localItem.available = serverItem.available !== false
      localItem.stock = serverItem.stock != null ? Number(serverItem.stock) : null
      localItem.soldOut = localItem.available && localItem.stock != null && localItem.stock <= 0
      confirmedQuantities.set(String(skuId), localItem.quantity)
      return true
    }
    return false
  } catch (error) {
    console.error('同步购物车数量失败:', error)
    return false
  }
}

function enqueueQuantityUpdate(item, quantity) {
  const skuKey = String(item.skuId)
  const version = Number(quantityVersions.get(skuKey) || 0) + 1
  quantityVersions.set(skuKey, version)
  item.quantity = quantity
  const previous = quantityQueues.get(skuKey) || Promise.resolve()
  const task = previous.catch(() => {}).then(async () => {
    try {
      await updateCartItemQuantity(item.id, quantity)
      confirmedQuantities.set(skuKey, quantity)
    } catch (error) {
      console.error('商品数量更新失败:', error)
      if (version === quantityVersions.get(skuKey)) {
        const synced = await syncQuantityFromServer(skuKey, version)
        if (version === quantityVersions.get(skuKey) && !synced) {
          const currentItem = findCartItem(item.skuId)
          const confirmed = confirmedQuantities.get(skuKey)
          if (currentItem && confirmed != null) currentItem.quantity = confirmed
        }
        uni.showToast({
          title: error?.message === 'AUTH_401' ? '请先登录' : (synced ? '数量更新失败，已同步最新数量' : '数量更新失败，请稍后重试'),
          icon: 'none'
        })
      }
    } finally {
      if (quantityQueues.get(skuKey) === task) quantityQueues.delete(skuKey)
    }
  })
  quantityQueues.set(skuKey, task)
}

function increaseQuantity(shopIndex, itemIndex) {
  const item = groupedCartItems.value[shopIndex].items[itemIndex]
  if (item.stock != null && item.quantity >= item.stock) {
    uni.showToast({ title: '库存不足', icon: 'none' })
    return
  }
  enqueueQuantityUpdate(item, item.quantity + 1)
}

function decreaseQuantity(shopIndex, itemIndex) {
  const item = groupedCartItems.value[shopIndex].items[itemIndex]

  if (item.quantity > 1) {
    enqueueQuantityUpdate(item, item.quantity - 1)
    return
  }

  uni.showModal({
    title: '提示',
    content: '是否删除该商品？',
    success: (res) => {
      if (!res.confirm) {
        return
      }

      deleteCartItems([item.id])
        .then(() => {
          removeItemFromGroupedData(shopIndex, itemIndex)
        })
        .catch((error) => {
          console.error('商品删除失败:', error)
          uni.showToast({
            title: '删除失败',
            icon: 'none'
          })
        })
    }
  })
}

function deleteItem(shopIndex, itemIndex) {
  const item = groupedCartItems.value[shopIndex].items[itemIndex]
  deleteCartItems([item.id])
    .then(() => {
      removeItemFromGroupedData(shopIndex, itemIndex)
    })
    .catch((error) => {
      console.error('商品删除失败:', error)
      uni.showToast({
        title: '删除失败',
        icon: 'none'
      })
    })
}

function deleteSelectedItems() {
  const selectedItems = groupedCartItems.value
    .flatMap((shop) => shop.items)
    .filter((item) => item.selected)

  if (selectedItems.length === 0) {
    uni.showToast({
      title: '请选择要删除的商品',
      icon: 'none'
    })
    return
  }

  const itemIds = selectedItems.map((item) => item.id)
  uni.showModal({
    title: '提示',
    content: `确定要删除选中的${selectedItems.length}件商品吗？`,
    success: (res) => {
      if (!res.confirm) {
        return
      }

      deleteCartItems(itemIds)
        .then(() => {
          groupedCartItems.value = groupedCartItems.value
            .map((shop) => ({
              ...shop,
              items: shop.items.filter((item) => !itemIds.includes(item.id))
            }))
            .filter((shop) => shop.items.length > 0)

          uni.showToast({
            title: '删除成功',
            icon: 'success'
          })
        })
        .catch((error) => {
          console.error('商品批量删除失败:', error)
          uni.showToast({
            title: '删除失败',
            icon: 'none'
          })
        })
    }
  })
}

function fetchCartData() {
  if (!ensureLogin()) {
    loading.value = false
    return
  }

  loading.value = true
  loadError.value = ''
  const requestId = ++cartRequestId
  fetchCartItems()
    .then((data) => {
      if (requestId !== cartRequestId) return
      groupedCartItems.value = (data || []).map((shop) => ({
        shopId: shop.shopId,
        shopName: shop.shopName,
        selected: false,
        items: (shop.items || []).map((item) => {
          const pending = quantityQueues.has(String(item.skuId))
          const localItem = pending ? findCartItem(item.skuId) : null
          if (!pending) confirmedQuantities.set(String(item.skuId), Number(item.quantity))
          return {
            id: item.id,
            skuId: item.skuId,
            name: item.spuName,
            spec: item.specs || [],
            price: item.price,
            quantity: localItem ? localItem.quantity : item.quantity,
            available: item.available !== false,
            stock: item.stock != null ? Number(item.stock) : null,
            soldOut: item.available !== false && item.stock != null && Number(item.stock) <= 0,
            image: getStoragePreviewUrl(item.spuMainImage),
            imageFailed: false,
            selected: false
          }
        })
      }))
    })
    .catch((error) => {
      if (requestId !== cartRequestId) return
      if (error && error.message === 'AUTH_401') {
        handleAuthFailure()
        return
      }

      console.error('获取购物车数据失败:', error)
      loadError.value = '购物车加载失败，请稍后重试'
      uni.showToast({
        title: '获取购物车数据失败',
        icon: 'none'
      })
    })
    .finally(() => {
      if (requestId === cartRequestId) loading.value = false
    })
}

function checkout() {
  if (selectedCount.value === 0) {
    uni.showToast({
      title: '请选择商品',
      icon: 'none'
    })
    return
  }

  const selectedItems = groupedCartItems.value
    .flatMap((shop) => shop.items)
    .filter((item) => item.selected)
    .map((item) => ({
      skuId: item.skuId,
      quantity: item.quantity
    }))

  uni.navigateTo({
    url: '/pages/order/confirm',
    success: (res) => {
      res.eventChannel.emit('acceptDataFromCartPage', {
        selectedItems
      })
    }
  })
}

function goShopping() {
  uni.switchTab({
    url: '/pages/index/index'
  })
}

onShow(() => {
  if (ensureLogin()) {
    fetchCartData()
  }
})
</script>

<style scoped>
/* 购物车容器 */
.page-container {
  background-color: var(--ym-paper);
  display: flex;
  flex-direction: column;

  height: 100vh;
  margin-bottom: 10rpx;
  padding-top: var(--status-bar-height);
}

/* 顶部导航栏 */
.cart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  /* height: 200rpx; */
  background-color: var(--ym-surface);
  padding: 0 30rpx;
  padding-top: 16rpx;
  padding-bottom: 16rpx;
  border-bottom: 1rpx solid var(--ym-line);
}

.header-title {
  font-size: 36rpx;
  font-weight: bold;
  color: var(--ym-ink);
}

.edit-btn {
  font-size: 28rpx;
  color: var(--ym-brand);
}

/* 购物车内容区域 */
.cart-content {
  flex: 1;
  padding-bottom: calc(var(--window-bottom) + 100rpx);
}

/* 店铺分组 */
.shop-group {
  background-color: #fff;
  border-radius: 10rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 10rpx rgba(0, 0, 0, 0.05);
}

.shop-header {
  display: flex;
  align-items: center;
  height: 80rpx;
  padding: 0 20rpx;
  border-bottom: 1rpx solid var(--ym-line);
}

.shop-selector {
  margin-right: 20rpx;
}

.shop-name {
  font-size: 30rpx;
  font-weight: bold;
  color: var(--ym-ink);
}

.cart-item {
  display: flex;
  padding: 20rpx;
}

.cart-item.unavailable .item-image,
.cart-item.unavailable .item-name,
.cart-item.unavailable .item-spec,
.cart-item.sold-out .item-image,
.cart-item.sold-out .item-name,
.cart-item.sold-out .item-spec {
  opacity: 0.55;
}

.item-unavailable {
  margin-bottom: 8rpx;
  padding: 4rpx 10rpx;
  color: #8a918d;
  border-radius: 6rpx;
  background: #eef0ef;
  font-size: 20rpx;
}

.selector.disabled {
  border-color: #e3e6e4;
  background: #f0f2f1;
}

.item-selector {
  display: flex;
  align-items: center;
  margin-right: 20rpx;
}

.selector {
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  border: 2rpx solid var(--ym-line-strong);
  display: flex;
  justify-content: center;
  align-items: center;
}

.selector.selected {
  background-color: var(--ym-brand);
  border-color: var(--ym-brand);
}

.checkmark {
  color: #fff;
  font-size: 24rpx;
  font-weight: bold;
}

.item-image {
  width: 160rpx;
  height: 160rpx;
  margin-right: 20rpx;
}

.item-image image {
  width: 100%;
  height: 100%;
  border-radius: 10rpx;
}

.item-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.item-name {
  font-size: 30rpx;
  font-weight: bold;
  margin-bottom: 10rpx;
}

.item-spec {
  font-size: 24rpx;
  color: var(--ym-muted);
  margin-bottom: 20rpx;
}

.item-price-controls {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.item-price {
  font-size: 32rpx;
  font-weight: bold;
  color: var(--ym-price);
}

.quantity-controls {
  display: flex;
  align-items: center;
}

.control-btn {
  width: 40rpx;
  height: 40rpx;
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: var(--ym-paper);
  border-radius: 5rpx;
}

.quantity {
  margin: 0 15rpx;
  font-size: 28rpx;
}

.item-delete {
  color: var(--ym-price);
  font-size: 28rpx;
}

.cart-footer {
  position: fixed;
  bottom: var(--window-bottom);
  width: 100%;
  height: 100rpx;
  /* height: 100rpx; */
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20rpx;
  /* padding-bottom: 100rpx; */
  background-color: var(--ym-surface);
  border-top: 1px solid var(--ym-line);
  z-index: 999;
}

.footer-left {
  display: flex;
  align-items: center;
}

.select-all {
  display: flex;
  align-items: center;
}

.select-all-text {
  margin-left: 10rpx;
  font-size: 28rpx;
}

.delete-selected {
  margin-left: 30rpx;
  display: flex;
  align-items: center;
}

.delete-text {
  font-size: 28rpx;
  color: var(--ym-price);
}

.footer-right {
  display: flex;
  align-items: center;
}

.total-info {
  margin-right: 30rpx;
  text-align: right;
}

.total-text {
  font-size: 26rpx;
  color: var(--ym-muted);
}

.total-price {
  display: block;
  font-size: 36rpx;
  font-weight: bold;
  color: var(--ym-price);
}

.checkout-btn {
  width: 200rpx;
  height: 70rpx;
  background-color: var(--ym-brand);
  border-radius: 35rpx;
  display: flex;
  justify-content: center;
  align-items: center;
  color: #fff;
  font-size: 30rpx;
  font-weight: bold;
}

/* 空购物车样式 */
.empty-cart {
  text-align: center;
  padding: 100rpx 0;
}

.empty-text {
  font-size: 30rpx;
  color: var(--ym-muted);
}
</style>

<style scoped>
.page-container {
  height: 100%;
  margin-bottom: 0;
  padding-top: 0;
  background: var(--ym-paper);
}

.cart-content {
  box-sizing: border-box;
  padding: 0 0 calc(var(--window-bottom, 0px) + 136rpx);
  background: var(--ym-paper);
}

.cart-state {
  display: flex;
  min-height: 50vh;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 20rpx;
  color: var(--ym-muted);
  font-size: 26rpx;
  text-align: center;
}

.cart-state-action {
  padding: 14rpx 30rpx;
  border-radius: 999rpx;
  color: #fff;
  background: var(--ym-brand);
}

.shop-group {
  margin-bottom: 20rpx;
  overflow: hidden;
  border: 0;
  border-radius: 0;
  background: var(--ym-surface);
  box-shadow: none;
}

.shop-header {
  display: grid;
  height: 84rpx;
  grid-template-columns: 38rpx 32rpx minmax(0, 1fr) auto;
  align-items: center;
  gap: 14rpx;
  box-sizing: border-box;
  padding: 0 32rpx;
  border-bottom: 0;
}

.shop-header::after {
  display: none;
}

.shop-selector {
  display: flex;
  align-items: center;
  margin: 0;
}

.shop-store-icon {
  position: relative;
  box-sizing: border-box;
  width: 34rpx;
  height: 34rpx;
}

.shop-store-awning {
  position: absolute;
  top: 1rpx;
  left: 0;
  display: flex;
  box-sizing: border-box;
  width: 34rpx;
  height: 13rpx;
  border: 3rpx solid var(--ym-brand);
  border-radius: 3rpx 3rpx 7rpx 7rpx;
  background: transparent;
  overflow: hidden;
}

.shop-store-awning view {
  box-sizing: border-box;
  width: 33.333%;
  height: 100%;
  border-right: 2rpx solid var(--ym-brand);
}

.shop-store-awning view:last-child {
  border-right: 0;
}

.shop-store-body {
  position: absolute;
  top: 13rpx;
  left: 3rpx;
  box-sizing: border-box;
  width: 28rpx;
  height: 20rpx;
  border-right: 3rpx solid var(--ym-brand);
  border-bottom: 3rpx solid var(--ym-brand);
  border-left: 3rpx solid var(--ym-brand);
  background: transparent;
}

.shop-store-door {
  position: absolute;
  right: 4rpx;
  bottom: 0;
  box-sizing: border-box;
  width: 8rpx;
  height: 11rpx;
  border-top: 2rpx solid var(--ym-brand);
  border-right: 2rpx solid var(--ym-brand);
  border-left: 2rpx solid var(--ym-brand);
}

.shop-name {
  overflow: hidden;
  min-width: 0;
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.shop-item-count {
  flex: 0 0 auto;
  color: var(--ym-muted);
  font-size: 21rpx;
}

.cart-item {
  position: relative;
  box-sizing: border-box;
  padding: 28rpx 32rpx;
  border-top: 0;
  border-bottom: 0;
  background: var(--ym-surface);
}

.cart-item + .cart-item::before {
  position: absolute;
  top: 0;
  right: 32rpx;
  left: 288rpx;
  display: block;
  height: 1rpx;
  background: var(--ym-line);
  content: '';
}

.item-selector {
  width: 48rpx;
  flex: 0 0 48rpx;
  justify-content: flex-start;
  margin-right: 18rpx;
}

.selector {
  width: 36rpx;
  height: 36rpx;
  border-color: var(--ym-line-strong);
}

.selector.selected {
  border-color: var(--ym-brand);
  background: var(--ym-brand);
}

.item-image {
  width: 172rpx;
  height: 172rpx;
  flex: 0 0 172rpx;
  margin-right: 18rpx;
  overflow: hidden;
  border-radius: 20rpx;
  background: var(--ym-paper);
}

.item-image image {
  border-radius: 20rpx;
}

.item-image-placeholder {
  width: 100%;
  height: 100%;
  background: var(--ym-image-placeholder);
}

.item-info {
  min-width: 0;
}

.item-name {
  display: -webkit-box;
  overflow: hidden;
  margin-bottom: 6rpx;
  color: var(--ym-ink);
  font-size: 28rpx;
  line-height: 1.4;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.item-spec {
  overflow: hidden;
  margin-bottom: 14rpx;
  color: var(--ym-muted);
  font-size: 22rpx;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.item-price {
  color: var(--ym-price);
  font-size: 32rpx;
}

.quantity-controls {
  display: flex;
  width: 232rpx;
  height: 72rpx;
  box-sizing: border-box;
  align-items: stretch;
  overflow: hidden;
  border: 1rpx solid var(--ym-line);
  border-radius: var(--ym-radius-control);
  background: var(--ym-surface);
}

.control-btn {
  width: 72rpx;
  height: 100%;
  flex: 0 0 72rpx;
  box-sizing: border-box;
  border-radius: 0;
  background: var(--ym-paper);
  color: var(--ym-ink);
  font-size: 30rpx;
}

.quantity {
  display: flex;
  width: auto;
  height: 100%;
  min-width: 0;
  align-items: center;
  justify-content: center;
  flex: 1;
  box-sizing: border-box;
  margin: 0;
  color: var(--ym-ink);
  font-size: 26rpx;
  font-weight: 600;
}

.item-delete,
.delete-text {
  color: var(--ym-price);
}

.cart-footer {
  bottom: var(--window-bottom, 0px);
  width: 100%;
  height: 124rpx;
  box-sizing: border-box;
  padding: 12rpx 24rpx;
  border-top: 1rpx solid var(--ym-line);
  background: rgba(255, 255, 255, 0.98);
}

.footer-left,
.footer-right {
  min-width: 0;
}

.select-all-text {
  color: var(--ym-muted);
  font-size: 24rpx;
}

.total-info {
  margin-right: 18rpx;
}

.total-text {
  color: var(--ym-muted);
  font-size: 22rpx;
}

.total-price {
  color: var(--ym-price);
  font-size: 36rpx;
}

.checkout-btn {
  width: 228rpx;
  height: 84rpx;
  border-radius: var(--ym-radius-control);
  background: var(--ym-brand);
  font-size: 28rpx;
}

.empty-cart {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  padding: 180rpx 0 100rpx;
}

.empty-text {
  margin-top: 26rpx;
  color: var(--ym-ink);
  font-size: 30rpx;
  font-weight: 700;
}

.empty-hint {
  margin-top: 10rpx;
  color: var(--ym-muted);
  font-size: 23rpx;
}

.empty-cart-icon {
  position: relative;
  width: 108rpx;
  height: 92rpx;
  box-sizing: border-box;
  border: 5rpx solid var(--ym-brand);
  border-radius: 20rpx;
  background: var(--ym-brand-soft);
}

.empty-cart-handle {
  position: absolute;
  top: -34rpx;
  left: 50%;
  width: 48rpx;
  height: 36rpx;
  box-sizing: border-box;
  border: 5rpx solid var(--ym-brand);
  border-bottom: 0;
  border-radius: 24rpx 24rpx 0 0;
  transform: translateX(-50%);
}

.empty-action {
  display: flex;
  min-width: 180rpx;
  height: 72rpx;
  align-items: center;
  justify-content: center;
  margin-top: 32rpx;
  padding: 0 28rpx;
  color: #fff;
  border-radius: var(--ym-radius-control);
  background: var(--ym-brand);
  font-size: 26rpx;
  font-weight: 700;
}
</style>
