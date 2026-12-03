<template>
  <view class="search-page">
    <view class="search-header">
      <view class="search-shell">
        <view class="search-input-wrap">
          <view class="search-icon"></view>
          <input
            class="search-input"
            :placeholder="shopApp ? '搜索店内商品' : '搜索商品'"
            v-model="searchKeyword"
            confirm-type="search"
            @confirm="searchProducts"
          />
        </view>
        <button class="search-submit" :disabled="loadingProducts" @click="searchProducts">
          {{ loadingProducts ? '搜索中' : '搜索' }}
        </button>
      </view>

      <view class="toolbar-row">
        <view
          class="tool-pill"
          :class="{ active: currentSort === 'default-asc' || currentSort === 'default-desc' }"
          @click="sortProducts('default')"
        >
          <text class="pill-label">综合</text>
        </view>
        <view
          class="tool-pill"
          :class="{ active: currentSort === 'sales-asc' || currentSort === 'sales-desc' }"
          @click="sortProducts('sales')"
        >
          <text class="pill-label">销量</text>
        </view>
        <view
          class="tool-pill"
          :class="{ active: currentSort === 'price-asc' || currentSort === 'price-desc' }"
          @click="sortProducts('price')"
        >
          <text class="pill-label">价格</text>
        </view>
        <view
          class="tool-pill"
          :class="{ active: activeFilterCount > 0 }"
          @click="showFilter"
        >
          <text class="pill-label">筛选</text>
          <text v-if="activeFilterCount" class="pill-badge">{{ activeFilterCount }}</text>
        </view>
        <view
          class="tool-pill alt layout-toggle"
          :aria-label="isGridView ? '当前双列，切换为单列' : '当前单列，切换为双列'"
          @click="toggleView"
        >
          <image class="layout-icon" :src="isGridView ? gridLayoutIcon : listLayoutIcon" mode="aspectFit" />
        </view>
      </view>

      <view class="active-filter-row" v-if="activeFilterTags.length">
        <view class="filter-chip" v-for="tag in activeFilterTags" :key="tag">
          <text>{{ tag }}</text>
        </view>
      </view>
    </view>

    <view class="filter-popup" :class="{ show: showFilterPopup }" v-if="showFilterPopup">
      <view class="filter-overlay" @click="closeFilter"></view>
      <view class="filter-content">
        <view class="filter-header">
          <text class="filter-kicker">搜索筛选</text>
          <text class="filter-title">收窄结果范围</text>
          <text class="filter-close" @click="closeFilter">×</text>
        </view>
        <view class="filter-body">
          <view class="filter-section">
            <text class="filter-section-title">价格区间</text>
            <view class="price-range">
              <input class="price-input" type="digit" placeholder="最低价" v-model="filterOptions.minPrice" />
              <text class="price-divider">至</text>
              <input class="price-input" type="digit" placeholder="最高价" v-model="filterOptions.maxPrice" />
            </view>
          </view>

        </view>
        <view class="filter-footer">
          <button class="filter-reset" @click="resetFilter">重置</button>
          <button class="filter-confirm" @click="applyFilter">应用筛选</button>
        </view>
      </view>
    </view>

    <scroll-view class="results-scroll" scroll-y @scrolltolower="loadMore">
      <view class="results-content">
        <view class="state-card loading-card" v-if="!hasLoadedOnce || (loadingProducts && !products.length)">
          <text class="state-title">正在加载搜索结果</text>
          <text class="state-desc">正在根据当前关键词和排序条件拉取商品列表</text>
        </view>

        <template v-else>
          <view v-if="isGridView" class="waterfall-container">
            <view class="waterfall-column">
              <view class="product-item" :class="{ 'is-sold-out': isSoldOut(item) }" v-for="item in leftColumnProducts" :key="item.id" @click="goToProductDetail(item)">
                <image class="product-image" :src="item.image" mode="aspectFill"></image>
                <view v-if="isSoldOut(item)" class="sold-out-badge">已售罄</view>
                <view class="product-info">
                  <text class="product-name">{{ item.name }}</text>
                  <text v-if="item.subtitle" class="product-subtitle">{{ item.subtitle }}</text>
                  <view class="price-sales-container">
                    <text class="product-price">￥{{ item.price }}</text>
                    <text v-if="item.sales != null" class="product-sales">已售 {{ item.sales }}</text>
                  </view>
                </view>
              </view>
            </view>
            <view class="waterfall-column">
              <view class="product-item" :class="{ 'is-sold-out': isSoldOut(item) }" v-for="item in rightColumnProducts" :key="item.id" @click="goToProductDetail(item)">
                <image class="product-image" :src="item.image" mode="aspectFill"></image>
                <view v-if="isSoldOut(item)" class="sold-out-badge">已售罄</view>
                <view class="product-info">
                  <text class="product-name">{{ item.name }}</text>
                  <text v-if="item.subtitle" class="product-subtitle">{{ item.subtitle }}</text>
                  <view class="price-sales-container">
                    <text class="product-price">￥{{ item.price }}</text>
                    <text v-if="item.sales != null" class="product-sales">已售 {{ item.sales }}</text>
                  </view>
                </view>
              </view>
            </view>
          </view>

          <view v-else class="result-list">
            <view class="result-row" :class="{ 'is-sold-out': isSoldOut(item) }" v-for="item in products" :key="item.id" @click="goToProductDetail(item)">
              <image class="result-row-image" :src="item.image" mode="aspectFill"></image>
              <view class="result-row-body">
                <text class="result-row-name">{{ item.name }}</text>
                <text v-if="item.subtitle" class="result-row-subtitle">{{ item.subtitle }}</text>
                <view class="result-row-meta">
                  <text class="result-row-price">￥{{ item.price }}</text>
                  <text v-if="isSoldOut(item)" class="result-row-sold-out">已售罄</text>
                  <text v-else-if="item.sales != null" class="result-row-sales">已售 {{ item.sales }}</text>
                </view>
              </view>
            </view>
          </view>

          <EmptyState
            v-if="hasLoadedOnce && products.length === 0 && !loadingProducts"
            :icon="loadError ? 'close' : 'search'"
            :tone="loadError ? 'danger' : 'brand'"
            :title="loadError ? '商品加载失败' : '没有找到匹配商品'"
            :description="loadError || '换个关键词试试，或者放宽筛选条件。'"
            :action-text="loadError ? '重新加载' : ''"
            fill
            @action="fetchProducts"
          />

          <view class="list-footer" v-if="products.length > 0 && (loadingProducts || hasMore)">
            <text v-if="loadingProducts" class="footer-text">继续加载中...</text>
            <text v-else class="footer-text muted">上滑加载更多</text>
          </view>
          <ListBoundary v-if="products.length > 0 && !loadingProducts && !hasMore" text="没有更多结果了" />
        </template>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import EmptyState from '@/components/empty-state.vue'
import ListBoundary from '@/components/list-boundary.vue'
import { BASE_API, getStoragePreviewUrl } from '@/utils/config.js'
import { getToken } from '@/utils/auth.js'
import { isShopAppBuild } from '@/utils/mall-app-context.js'
import { createProductSubtitle } from '@/utils/product.js'
import gridLayoutIcon from '@/static/ui-icons/layout/grid.svg'
import listLayoutIcon from '@/static/ui-icons/layout/list.svg'

const shopApp = isShopAppBuild()
const categoryName = ref('')
const categoryId = ref('')
const currentSort = ref('default-asc')
const isGridView = ref(true)
const searchKeyword = ref('')
const showFilterPopup = ref(false)
const filterOptions = reactive({
  minPrice: '',
  maxPrice: ''
})
const products = ref([])
const scrollToken = ref(null)
const hasMore = ref(false)
const pageSize = 20
const loadingProducts = ref(false)
const hasLoadedOnce = ref(false)
const loadError = ref('')

const activeFilterCount = computed(() => {
  let count = 0
  if (filterOptions.minPrice) count += 1
  if (filterOptions.maxPrice) count += 1
  return count
})

const activeFilterTags = computed(() => {
  const tags = []
  if (filterOptions.minPrice || filterOptions.maxPrice) {
    tags.push(`价格 ${filterOptions.minPrice || '0'}-${filterOptions.maxPrice || '不限'}`)
  }
  return tags
})

const leftColumnProducts = computed(() => {
  return products.value.filter((_, index) => index % 2 === 0)
})

const rightColumnProducts = computed(() => {
  return products.value.filter((_, index) => index % 2 === 1)
})

function createRequestHeader() {
  const header = {
    'Content-Type': 'application/json'
  }
  const token = getToken()
  if (token) {
    header.Authorization = `Bearer ${token}`
  }
  return header
}

function resetPagination() {
  scrollToken.value = null
  hasMore.value = false
  products.value = []
  hasLoadedOnce.value = false
}

function showFilter() {
  showFilterPopup.value = true
}

function closeFilter() {
  showFilterPopup.value = false
}

function sortProducts(sortType) {
  if (sortType === 'sales') {
    currentSort.value = currentSort.value === 'sales-asc' ? 'sales-desc' : 'sales-asc'
  } else if (sortType === 'price') {
    currentSort.value = currentSort.value === 'price-asc' ? 'price-desc' : 'price-asc'
  } else if (sortType === 'default') {
    currentSort.value = 'default-asc'
  } else {
    currentSort.value = sortType
  }

  resetPagination()
  fetchProducts()
}

function goToProductDetail(item) {
  uni.navigateTo({
    url: `/pages/product/detail?productId=${item.id}`
  })
}

function toggleView() {
  isGridView.value = !isGridView.value
}

function searchProducts() {
  resetPagination()
  fetchProducts()
}

function prepareFilters() {
  const minText = String(filterOptions.minPrice || '').trim()
  const maxText = String(filterOptions.maxPrice || '').trim()
  const minPrice = minText === '' ? null : Number(minText)
  const maxPrice = maxText === '' ? null : Number(maxText)

  if ((minPrice !== null && (!Number.isFinite(minPrice) || minPrice < 0))
      || (maxPrice !== null && (!Number.isFinite(maxPrice) || maxPrice < 0))
      || (minPrice !== null && maxPrice !== null && minPrice > maxPrice)) {
    uni.showToast({ title: '请输入有效价格区间', icon: 'none' })
    return false
  }

  filterOptions.minPrice = minText
  filterOptions.maxPrice = maxText
  return true
}

function resetFilter() {
  filterOptions.minPrice = ''
  filterOptions.maxPrice = ''
  closeFilter()
  resetPagination()
  fetchProducts()
}

function applyFilter() {
  closeFilter()
  resetPagination()
  fetchProducts()
}

function loadMore() {
  if (hasMore.value && scrollToken.value && !loadingProducts.value) {
    fetchProducts()
  }
}

function getSortBy() {
  switch (currentSort.value) {
    case 'sales-asc':
      return '2'
    case 'sales-desc':
      return '3'
    case 'price-asc':
      return '4'
    case 'price-desc':
      return '5'
    case 'default-desc':
      return '6'
    default:
      return '1'
  }
}

function buildQueryParams() {
  const params = [
    `keyword=${encodeURIComponent(searchKeyword.value || '')}`,
    `sortBy=${getSortBy()}`,
    `pageSize=${pageSize}`
  ]

  if (scrollToken.value) {
    params.push(`scrollToken=${encodeURIComponent(scrollToken.value)}`)
  }
  if (categoryId.value) {
    params.push(`categoryId=${encodeURIComponent(categoryId.value)}`)
  }
  if (filterOptions.minPrice) {
    params.push(`minPrice=${encodeURIComponent(filterOptions.minPrice)}`)
  }
  if (filterOptions.maxPrice) {
    params.push(`maxPrice=${encodeURIComponent(filterOptions.maxPrice)}`)
  }

  return params
}

function fetchProducts() {
  if (!prepareFilters() || loadingProducts.value) {
    return
  }
  loadingProducts.value = true
  loadError.value = ''
  uni.request({
    url: `${BASE_API}/app/product/query?${buildQueryParams().join('&')}`,
    method: 'GET',
    header: createRequestHeader(),
    success: (res) => {
      if (res.statusCode !== 200 || res.data.code !== 0) {
        console.error('获取商品列表失败:', res.data && res.data.message)
        loadError.value = (res.data && res.data.message) || '请稍后重试'
        hasLoadedOnce.value = true
        loadingProducts.value = false
        return
      }

      const responseData = res.data.data || {}
      const incomingProducts = (responseData.data || []).map((item) => ({
        ...item,
        subtitle: createProductSubtitle(item),
        price: formatOptionalPrice(item.minPrice),
        sales: item.sales != null ? item.sales : null,
        stock: item.stock != null ? Number(item.stock) : null,
        image: getStoragePreviewUrl(item.mainImage) || '/static/logo.png'
      }))

      scrollToken.value = responseData.scrollToken || null
      hasMore.value = !!responseData.hasMore

      if (scrollToken.value && products.value.length > 0) {
        products.value = [...products.value, ...incomingProducts]
      } else {
        products.value = incomingProducts
      }

      if (incomingProducts.length === 0) {
        hasMore.value = false
      }
      hasLoadedOnce.value = true
      loadingProducts.value = false
    },
    fail: (error) => {
      console.error('请求商品列表失败:', error)
      loadError.value = '网络错误，请稍后重试'
      hasLoadedOnce.value = true
      loadingProducts.value = false
    }
  })
}

function formatOptionalPrice(value) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) {
    return '--'
  }
  return Number(value).toFixed(2)
}

function isSoldOut(item) {
  return item && item.stock != null && Number(item.stock) <= 0
}

onLoad((options = {}) => {
  if (shopApp) {
    uni.setNavigationBarTitle({ title: '店内商品' })
  }
  if (options.categoryId) {
    categoryId.value = decodeURIComponent(options.categoryId)
  }
  if (options.categoryName) {
    categoryName.value = decodeURIComponent(options.categoryName)
  }
  if (options.searchKeyword) {
    searchKeyword.value = decodeURIComponent(options.searchKeyword)
  } else if (options.query) {
    searchKeyword.value = decodeURIComponent(options.query)
  }

  fetchProducts()
})
</script>

<style scoped>
.search-page {
  --search-surface: var(--ym-surface);
  --search-surface-soft: var(--ym-paper);
  --search-text: var(--ym-ink);
  --search-muted: var(--ym-muted);
  --search-border: var(--ym-line);
  --search-border-strong: var(--ym-line-strong);
  --search-accent: var(--ym-brand);
  --search-accent-soft: var(--ym-brand-soft);
  --search-shadow: var(--ym-shadow-card);
  min-height: 100vh;
  background: #fff;
  display: flex;
  flex-direction: column;
}

.search-header {
  position: sticky;
  top: 0;
  z-index: 20;
  padding: 20rpx 20rpx 0;
  background: rgba(255, 255, 255, 0.98);
}

.search-shell {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 128rpx;
  align-items: center;
  gap: 0;
  overflow: visible;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.search-input-wrap {
  flex: 1;
  min-width: 0;
  height: 68rpx;
  display: flex;
  align-items: center;
  gap: 12rpx;
  box-sizing: border-box;
  padding: 0 20rpx;
  border: 1rpx solid var(--search-border);
  border-right: 0;
  border-radius: var(--ym-radius-control) 0 0 var(--ym-radius-control);
  background: var(--search-surface);
}

.search-submit {
  display: flex;
  width: 128rpx;
  height: 68rpx;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 0 var(--ym-radius-control) var(--ym-radius-control) 0;
  color: #fff;
  background: var(--ym-brand);
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1;
}

.search-submit::after {
  border: 0;
}

.search-submit[disabled] {
  color: rgba(255,255,255,.82);
  background: var(--ym-brand-disabled);
}

.search-icon {
  position: relative;
  width: 22rpx;
  height: 22rpx;
  flex: 0 0 22rpx;
  box-sizing: border-box;
  border: 2rpx solid var(--search-muted);
  border-radius: 50%;
}

.search-icon::after {
  position: absolute;
  right: -8rpx;
  bottom: -5rpx;
  width: 9rpx;
  height: 2rpx;
  border-radius: 2rpx;
  background: var(--search-muted);
  content: '';
  transform: rotate(45deg);
  transform-origin: left center;
}

.search-input {
  flex: 1;
  min-width: 0;
  font-size: 28rpx;
  color: var(--search-text);
}

.toolbar-row {
  display: flex;
  gap: 0;
  margin-top: 12rpx;
  border-bottom: 1rpx solid var(--search-border);
}

.tool-pill {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  min-width: 0;
  min-height: 72rpx;
  padding: 0 12rpx;
  border: 0;
  border-radius: 0;
  color: var(--search-muted);
  background: transparent;
  box-shadow: none;
}

.tool-pill.active {
  color: var(--ym-brand);
  background: transparent;
  font-weight: 700;
}

.tool-pill.active::after {
  position: absolute;
  right: 24rpx;
  bottom: -1rpx;
  left: 24rpx;
  height: 3rpx;
  border-radius: 3rpx;
  background: var(--ym-brand);
  content: '';
}

.tool-pill.alt {
  flex: 0 0 88rpx;
  padding: 0;
  background: transparent;
}

.layout-icon {
  width: 32rpx;
  height: 32rpx;
  background: transparent;
}

.pill-label {
  font-size: 24rpx;
  font-weight: 500;
}

.pill-arrow {
  font-size: 22rpx;
  color: var(--search-muted);
}

.pill-badge {
  min-width: 34rpx;
  height: 34rpx;
  padding: 0 10rpx;
  border-radius: 999rpx;
  background: var(--ym-brand);
  color: #ffffff;
  font-size: 20rpx;
  line-height: 34rpx;
  text-align: center;
}

.active-filter-row {
  display: flex;
  gap: 12rpx;
  flex-wrap: wrap;
  margin-top: 16rpx;
}

.filter-chip {
  padding: 10rpx 18rpx;
  border-radius: 999rpx;
  background: var(--search-surface);
  color: var(--search-muted);
  font-size: 22rpx;
  border: 1rpx solid var(--search-border);
}

.results-scroll {
  flex: 1;
  min-height: 0;
  background: #fff;
}

.results-content {
  padding: 20rpx 20rpx 40rpx;
  background: #fff;
}

.state-card {
  border-radius: var(--ym-radius-card);
  padding: 34rpx 30rpx;
  background: var(--search-surface);
  border: 1rpx solid var(--search-border);
  box-shadow: none;
}

.state-title {
  display: block;
  font-size: 32rpx;
  color: var(--search-text);
  font-weight: 600;
}

.state-desc {
  display: block;
  margin-top: 12rpx;
  line-height: 1.6;
  font-size: 25rpx;
  color: var(--search-muted);
}

.empty-card {
  margin-top: 24rpx;
  text-align: center;
}

.state-retry {
  display: inline-flex;
  min-width: 176rpx;
  height: 68rpx;
  align-items: center;
  justify-content: center;
  margin-top: 24rpx;
  padding: 0 24rpx;
  color: #fff;
  border-radius: var(--ym-radius-control);
  background: var(--ym-brand);
  font-size: 25rpx;
  font-weight: 600;
}

.waterfall-container {
  display: flex;
  justify-content: space-between;
  padding: 4rpx 0 0;
}

.waterfall-column {
  flex: 1;
  width: 50%;
}

.waterfall-column:first-child {
  margin-right: 8rpx;
}

.waterfall-column:last-child {
  margin-left: 8rpx;
}

.product-item {
  position: relative;
  background: #fff;
  border: 0;
  border-radius: 0;
  overflow: visible;
  box-shadow: none;
  margin-bottom: 28rpx;
}

.is-sold-out .product-image {
  opacity: 0.55;
}

.sold-out-badge {
  position: absolute;
  top: 16rpx;
  left: 16rpx;
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  background: rgba(24, 24, 24, 0.72);
  color: #fff;
  font-size: 22rpx;
  line-height: 32rpx;
}

.product-image {
  width: 100%;
  height: auto;
  aspect-ratio: 100 / 80;
  overflow: hidden;
  border: 0;
  border-radius: 20rpx;
  background: #f0f0f0;
}

.product-info {
  padding: 18rpx 10rpx 0;
}

.product-name {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  min-height: 39rpx;
  line-height: 1.4;
  font-size: 28rpx;
  font-weight: bold;
  color: var(--ym-ink);
  white-space: nowrap;
}

.product-subtitle {
  display: block;
  overflow: hidden;
  margin-top: 6rpx;
  color: var(--ym-muted);
  font-size: 22rpx;
  line-height: 32rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.price-sales-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12rpx;
  margin-top: 12rpx;
}

.product-price {
  font-size: 42rpx;
  font-weight: 700;
  color: var(--ym-price);
}

.product-sales {
  font-size: 20rpx;
  color: var(--ym-muted);
}

.result-list {
  display: flex;
  flex-direction: column;
  gap: 0;
  background: #fff;
}

.result-row {
  display: flex;
  align-items: center;
  overflow: visible;
  padding: 20rpx 0;
  border: 0;
  border-bottom: 1rpx solid var(--ym-line);
  border-radius: 0;
  background: #fff;
  box-shadow: none;
}

.result-row:last-child {
  border-bottom: 0;
}

.result-row-image {
  width: 230rpx;
  height: 184rpx;
  flex-shrink: 0;
  border-radius: 16rpx;
  background: #f0f0f0;
}

.result-row.is-sold-out .result-row-image {
  opacity: 0.55;
}

.result-row-sold-out {
  font-size: 20rpx;
  color: var(--ym-muted);
}

.result-row-body {
  display: flex;
  align-self: stretch;
  flex: 1;
  min-width: 0;
  box-sizing: border-box;
  flex-direction: column;
  padding: 8rpx 18rpx 6rpx;
}

.result-row-name {
  display: block;
  overflow: hidden;
  min-height: 0;
  color: var(--search-text);
  font-size: 26rpx;
  line-height: 38rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-row-subtitle {
  display: block;
  overflow: hidden;
  margin-top: 8rpx;
  color: var(--search-muted);
  font-size: 22rpx;
  line-height: 32rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-row-meta {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12rpx;
  margin-top: auto;
}

.result-row-price {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--ym-price);
}

.result-row-sales {
  font-size: 22rpx;
  color: var(--search-muted);
}

.list-footer {
  padding: 28rpx 0 10rpx;
  text-align: center;
}

.footer-text {
  font-size: 24rpx;
  color: var(--search-text);
}

.footer-text.muted {
  color: var(--search-muted);
}

.filter-popup {
  position: fixed;
  inset: 0;
  z-index: 1000;
}

.filter-overlay {
  position: absolute;
  inset: 0;
  background: rgba(23, 37, 31, 0.42);
}

.filter-content {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  max-height: 82%;
  padding: 30rpx 24rpx calc(24rpx + env(safe-area-inset-bottom));
  border-top-left-radius: 22rpx;
  border-top-right-radius: 22rpx;
  background: var(--search-surface);
  box-shadow: 0 -12rpx 36rpx rgba(17, 17, 17, 0.12);
}

.filter-header {
  position: relative;
  padding-bottom: 20rpx;
  border-bottom: 1rpx solid var(--search-border);
}

.filter-kicker {
  display: block;
  font-size: 22rpx;
  color: var(--search-muted);
  letter-spacing: 2rpx;
}

.filter-title {
  display: block;
  margin-top: 8rpx;
  font-size: 34rpx;
  color: var(--search-text);
  font-weight: 600;
}

.filter-close {
  position: absolute;
  top: 0;
  right: 6rpx;
  font-size: 40rpx;
  color: var(--search-muted);
}

.filter-body {
  padding-top: 14rpx;
}

.filter-section {
  margin-top: 24rpx;
}

.filter-section-title {
  display: block;
  margin-bottom: 18rpx;
  font-size: 26rpx;
  color: var(--search-text);
  font-weight: 600;
}

.price-range {
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.price-input {
  flex: 1;
  height: 72rpx;
  padding: 0 22rpx;
  border-radius: 14rpx;
  background: var(--search-surface-soft);
  border: 1rpx solid var(--search-border);
  font-size: 26rpx;
  color: var(--search-text);
}

.price-divider {
  color: var(--search-muted);
  font-size: 24rpx;
}

.filter-footer {
  display: flex;
  gap: 18rpx;
  margin-top: 34rpx;
}

.filter-reset,
.filter-confirm {
  flex: 1;
  height: 82rpx;
  line-height: 82rpx;
  border-radius: 14rpx;
  border: none;
  font-size: 28rpx;
}

.filter-reset {
  background: var(--search-surface-soft);
  border: 1rpx solid var(--search-border);
  color: var(--search-text);
}

.filter-confirm {
  background: var(--ym-brand);
  color: #ffffff;
}

@media (max-width: 380px) {
  .search-shell {
    gap: 0;
    padding: 0;
  }

  .toolbar-row {
    gap: 0;
  }

  .tool-pill {
    padding: 0 8rpx;
  }

  .result-row-image {
    width: 200rpx;
  }
}
</style>
