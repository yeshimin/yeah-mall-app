<template>
  <view class="shop-page">
    <view v-if="loading" class="page-state">正在加载店铺...</view>
    <EmptyState
      v-else-if="error"
      icon="close"
      tone="danger"
      title="店铺加载失败"
      :description="error"
      action-text="重新加载"
      fill
      @action="loadPage"
    />

    <template v-else>
      <view class="shop-identity">
        <image class="shop-logo" :src="shopLogo" mode="aspectFill" />
        <view class="shop-copy" @click="showInfo = true">
          <text class="shop-name">{{ shop.shopName || fallbackShopName }}</text>
          <view class="shop-meta"><text>在售 {{ onSaleProductCount }} 件 · 店铺信息</text><AppIcon name="chevron" tone="muted" :size="22" /></view>
        </view>
        <view class="business-state" :class="{ closed: !isShopOpen }">
          <view class="business-state-dot"></view>
          <text>{{ shopBusinessState }}</text>
        </view>
        <!-- #ifdef MP-WEIXIN -->
        <button class="share-button" open-type="share" aria-label="分享店铺"><AppIcon name="share" tone="ink" :size="34" /></button>
        <!-- #endif -->
        <!-- #ifndef MP-WEIXIN -->
        <view class="share-button" aria-label="分享店铺" @click="shareShop"><AppIcon name="share" tone="ink" :size="34" /></view>
        <!-- #endif -->
      </view>

      <view v-if="distribution.enabled" class="distribution-shop-entry" @click="openDistribution">
        <view class="distribution-entry-icon"><AppIcon name="users" tone="brand" :size="36" /></view>
        <view class="distribution-entry-copy">
          <text class="distribution-entry-title">{{ distribution.promoterStatus === '2' ? '推广中心' : '成为店铺推广员' }}</text>
          <text class="distribution-entry-desc">{{ distribution.promoterStatus === '2' ? `我的邀请码 ${distribution.inviteCode}` : '邀请好友下单，赚取商家佣金' }}</text>
        </view>
        <AppIcon name="chevron" tone="muted" :size="26" />
      </view>

      <swiper
        v-if="activeTab === 'products' && banners.length"
        class="shop-banner"
        circular
        autoplay
        :interval="4200"
        indicator-dots
        indicator-color="rgba(255,255,255,.55)"
        indicator-active-color="#ffffff"
      >
        <swiper-item v-for="banner in banners" :key="banner.id">
          <image :src="previewUrl(banner.imageUrl)" mode="aspectFill" @click="openBannerTarget(banner.target)" />
        </swiper-item>
      </swiper>

      <scroll-view v-if="activeTab === 'products' && coupons.length" class="coupon-scroll" scroll-x :show-scrollbar="false">
        <view class="coupon-row">
          <view v-for="coupon in coupons" :key="coupon.id" class="coupon-card">
            <view class="coupon-value">{{ couponValue(coupon) }}</view>
            <view class="coupon-copy">
              <text>{{ coupon.name }}</text>
              <text>满 {{ money(coupon.minAmount) }} 可用</text>
            </view>
            <button
              :disabled="coupon.receivedCount >= coupon.perLimit"
              @click="claimCoupon(coupon)"
            >{{ coupon.receivedCount >= coupon.perLimit ? '已领' : '领取' }}</button>
          </view>
        </view>
      </scroll-view>

      <view v-if="activeTab === 'products'" class="products-view">
        <view class="shop-search">
          <AppIcon name="search" tone="muted" :size="32" />
          <input v-model="keyword" confirm-type="search" placeholder="搜索店内商品" @confirm="searchProducts" />
          <text v-if="keyword" class="search-action" @click="clearSearch">清除</text>
          <text v-else class="search-action" @click="searchProducts">搜索</text>
        </view>
        <view class="sort-row">
          <view v-for="item in sortOptions" :key="item.value" :class="{ active: isSortActive(item.value) }" @click="changeSort(item.value)">
            {{ item.label }}
          </view>
        </view>
        <view class="result-heading"><text>全部宝贝</text><text>{{ total }} 件</text></view>
        <view v-if="products.length" class="product-grid">
          <view v-for="product in products" :key="product.id" class="product-card" @click="openProduct(product.id)">
            <image class="product-image" :src="previewUrl(product.mainImage) || '/static/logo.png'" mode="aspectFill" />
            <text class="product-name">{{ product.name }}</text>
            <text v-if="product.subtitle" class="product-subtitle">{{ product.subtitle }}</text>
            <view class="product-meta"><text class="product-price">{{ formatProductPrice(product) }}</text><text class="product-sales">已售 {{ product.sales || 0 }}</text></view>
          </view>
        </view>
        <EmptyState
          v-else-if="!productLoading"
          icon="search"
          title="暂无相关商品"
          description="换个分类或关键词试试"
          compact
        />
        <view v-if="productLoading || (products.length && hasMore)" class="list-footer">{{ productLoading ? '正在加载...' : '上拉加载更多' }}</view>
        <ListBoundary v-else-if="products.length" />
      </view>

      <view v-else class="category-view">
        <scroll-view class="root-list" scroll-y :show-scrollbar="false">
          <view
            v-for="root in categories"
            :key="root.id"
            :class="{ active: String(activeRootId) === String(root.id) }"
            @click="selectRoot(root)"
          >{{ root.name }}</view>
        </scroll-view>
        <view class="category-content">
          <scroll-view class="child-scroll" scroll-x :show-scrollbar="false">
            <view class="child-row">
              <view
                v-for="child in activeChildren"
                :key="child.id"
                :class="{ active: String(activeCategoryId) === String(child.id) }"
                @click="selectCategory(child)"
              >
                <text>{{ child.name }}</text>
              </view>
            </view>
          </scroll-view>
          <view v-if="products.length" class="category-product-list">
            <view v-for="product in products" :key="product.id" class="category-product-item" @click="openProduct(product.id)">
              <image class="category-product-image" :src="previewUrl(product.mainImage) || '/static/logo.png'" mode="aspectFill" />
              <view class="category-product-copy">
                <text class="category-product-name">{{ product.name }}</text>
                <text v-if="product.subtitle" class="category-product-subtitle">{{ product.subtitle }}</text>
                <view class="category-product-meta">
                  <text class="category-product-price">{{ formatProductPrice(product) }}</text>
                  <text class="category-product-sales">已售 {{ product.sales || 0 }}</text>
                </view>
              </view>
            </view>
          </view>
          <EmptyState
            v-else-if="!productLoading"
            icon="box"
            title="该分类暂无商品"
            description="商品上架后会展示在这里"
            compact
          />
          <view v-if="productLoading || (products.length && hasMore)" class="list-footer">{{ productLoading ? '正在加载...' : '上拉加载更多' }}</view>
          <ListBoundary v-else-if="products.length" />
        </view>
      </view>
    </template>

    <view v-if="!loading && !error" class="shop-bottom-nav">
      <view :class="{ active: activeTab === 'products' }" @click="switchTab('products')">
        <image class="nav-icon" :src="activeTab === 'products' ? '/static/shop-nav/bag.svg' : '/static/shop-nav/bag-muted.svg'" mode="aspectFit" />
        <text>宝贝</text>
      </view>
      <view :class="{ active: activeTab === 'categories' }" @click="switchTab('categories')">
        <image class="nav-icon" :src="activeTab === 'categories' ? '/static/shop-nav/grid.svg' : '/static/shop-nav/grid-muted.svg'" mode="aspectFit" />
        <text>分类</text>
      </view>
      <view @click="contactService">
        <image class="nav-icon" src="/static/shop-nav/message-muted.svg" mode="aspectFit" />
        <text>客服</text>
      </view>
    </view>

    <view v-if="showInfo" class="sheet-mask" @click="showInfo = false">
      <view class="info-sheet" @click.stop>
        <view class="sheet-handle"></view>
        <view class="sheet-title">
          <view class="sheet-title-copy">
            <text class="sheet-eyebrow">店铺信息</text>
            <text class="sheet-shop-name">{{ shop.shopName || fallbackShopName }}</text>
          </view>
          <view class="sheet-close" @click="showInfo = false">×</view>
        </view>
        <view class="shop-intro">
          <text class="shop-intro-label">店铺简介</text>
          <text class="shop-intro-content">{{ shop.shopIntro || '店铺暂未填写简介' }}</text>
        </view>
        <view class="info-row"><text>店铺编号</text><text class="info-value">{{ shop.shopNo || '-' }}</text></view>
        <view class="info-row"><text>营业状态</text><text class="info-value">{{ shopBusinessState }}</text></view>
        <view class="info-row"><text>在售商品</text><text class="info-value">{{ onSaleProductCount }} 件</text></view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow, onReachBottom, onShareAppMessage, onShareTimeline } from '@dcloudio/uni-app'
import EmptyState from '@/components/empty-state.vue'
import ListBoundary from '@/components/list-boundary.vue'
import AppIcon from '@/components/app-icon.vue'
import {
  fetchProductCategoryTree,
  fetchShopBanners,
  fetchShopCoupons,
  fetchShopDetail,
  fetchShopProducts,
  receiveShopCoupon
} from '@/utils/api.js'
import { getToken } from '@/utils/auth.js'
import {
  bindDistributionInvite,
  buildShopInviteLink,
  captureInviteCodeFromQuery,
  fetchDistributionCenter,
  getMyInviteCode,
  recordDistributionVisit,
  saveMyInviteCode
} from '@/utils/distribution.js'
import { getStoragePreviewUrl } from '@/utils/config.js'

const shopId = ref('')
const fallbackShopName = ref('店铺')
const shop = reactive({ id: '', shopNo: '', shopName: '', shopLogo: '', shopIntro: '', isEnabled: true, isOpen: true, productCount: 0, onSaleProductCount: 0 })
const distribution = reactive({ enabled: false, promoterStatus: '', inviteCode: '' })
const banners = ref([])
const coupons = ref([])
const categories = ref([])
const activeRootId = ref('')
const activeCategoryId = ref('')
const activeTab = ref('products')
const products = ref([])
const keyword = ref('')
const sortBy = ref('1')
const current = ref(1)
const pages = ref(1)
const total = ref(0)
const loading = ref(true)
const productLoading = ref(false)
const error = ref('')
const showInfo = ref(false)
const pageSize = 10

const sortOptions = [
  { label: '综合', value: '1' },
  { label: '销量', value: '2' },
  { label: '价格', value: '3' },
  { label: '上新', value: '5' }
]
const shopLogo = computed(() => previewUrl(shop.shopLogo) || '/static/logo.png')
const isShopOpen = computed(() => shop.isEnabled !== false && shop.isOpen !== false)
const shopBusinessState = computed(() => shop.isEnabled === false ? '平台停用' : shop.isOpen === false ? '暂停营业' : '营业中')
const onSaleProductCount = computed(() => Number(shop.onSaleProductCount ?? shop.productCount ?? 0))
const hasMore = computed(() => current.value < pages.value)
const activeRoot = computed(() => categories.value.find((item) => String(item.id) === String(activeRootId.value)))
const activeChildren = computed(() => {
  const root = activeRoot.value
  if (!root) return []
  return root.children?.length ? root.children : [root]
})
function applyDistributionData(data) {
  Object.assign(distribution, {
    enabled: Boolean(data.enabled),
    promoterStatus: data.promoterStatus || '',
    inviteCode: data.inviteCode || ''
  })
  if (distribution.promoterStatus === '2' && distribution.inviteCode) {
    // 缓存自己的邀请码，供商品页等其他分享场景携带
    saveMyInviteCode(distribution.inviteCode)
  }
}

async function loadPage() {
  if (!shopId.value) {
    loading.value = false
    error.value = '缺少店铺ID'
    return
  }
  loading.value = true
  error.value = ''
  try {
    // 分销入口配置是店铺级公开信息，匿名也请求；未登录时后端仅返回 enabled 等配置
    const distributionPromise = fetchDistributionCenter(shopId.value).catch(() => null)
    const [detail, bannerList, couponList, categoryTree, distributionData] = await Promise.all([
      fetchShopDetail(shopId.value),
      fetchShopBanners(shopId.value).catch(() => []),
      fetchShopCoupons(shopId.value).catch(() => []),
      fetchProductCategoryTree(shopId.value).catch(() => []),
      distributionPromise
    ])
    Object.assign(shop, detail || {})
    if (distributionData) {
      applyDistributionData(distributionData)
    }
    banners.value = bannerList
    coupons.value = couponList
    categories.value = categoryTree
    const firstRoot = categoryTree[0]
    activeRootId.value = firstRoot?.id || ''
    activeCategoryId.value = firstRoot?.children?.[0]?.id || firstRoot?.id || ''
    await loadProducts(true)
  } catch (loadError) {
    error.value = loadError?.message || '请稍后重试'
  } finally {
    loading.value = false
  }
}

async function loadProducts(reset = false) {
  if (productLoading.value || (!reset && !hasMore.value)) return
  if (activeTab.value === 'categories' && !activeCategoryId.value) {
    products.value = []
    total.value = 0
    current.value = 1
    pages.value = 1
    return
  }
  productLoading.value = true
  try {
    const targetPage = reset ? 1 : current.value + 1
    const result = await fetchShopProducts(shopId.value, targetPage, pageSize, {
      keyword: activeTab.value === 'products' ? keyword.value.trim() : '',
      categoryId: activeTab.value === 'categories' ? activeCategoryId.value : '',
      sortBy: sortBy.value
    })
    products.value = reset ? (result?.records || []) : products.value.concat(result?.records || [])
    current.value = Number(result?.current || targetPage)
    pages.value = Number(result?.pages || 1)
    total.value = Number(result?.total || 0)
  } finally {
    productLoading.value = false
  }
}

function switchTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  loadProducts(true)
}

function selectRoot(root) {
  activeRootId.value = root.id
  activeCategoryId.value = root.children?.[0]?.id || root.id
  loadProducts(true)
}

function selectCategory(category) {
  activeCategoryId.value = category.id
  loadProducts(true)
}

function searchProducts() { loadProducts(true) }
function clearSearch() { keyword.value = ''; loadProducts(true) }
function isSortActive(value) { return value === '3' ? ['3', '4'].includes(sortBy.value) : sortBy.value === value }
function changeSort(value) {
  sortBy.value = value === '3' && sortBy.value === '3' ? '4' : value
  loadProducts(true)
}
function openProduct(id) { uni.navigateTo({ url: `/pages/product/detail?id=${id}` }) }
function previewUrl(fileKey) { return getStoragePreviewUrl(fileKey) || '' }
function money(value) { return Number(value || 0).toFixed(2) }

function couponValue(coupon) {
  if (Number(coupon.type) === 2) return `${Number(coupon.discount || 0) * 10}折`
  return `¥${money(coupon.amount)}`
}

async function claimCoupon(coupon) {
  if (!getToken()) {
    uni.navigateTo({ url: '/pages/login/index' })
    return
  }
  try {
    await receiveShopCoupon(coupon.id)
    uni.showToast({ title: '领取成功', icon: 'success' })
    coupons.value = await fetchShopCoupons(shopId.value)
  } catch (claimError) {
    if (claimError?.message !== 'AUTH_401') {
      uni.showToast({ title: claimError?.message || '领取失败', icon: 'none' })
    }
  }
}

function openBannerTarget(target) {
  const url = String(target || '').trim()
  if (!url.startsWith('/pages/')) return
  const tabPages = ['/pages/index/index', '/pages/category/category', '/pages/cart/cart', '/pages/profile/profile']
  if (tabPages.includes(url.split('?')[0])) uni.switchTab({ url: url.split('?')[0] })
  else uni.navigateTo({ url })
}

function contactService() {
  uni.navigateTo({ url: `/pages/customer-service/index?shopId=${encodeURIComponent(shopId.value)}` })
}

function sharePayload() {
  const inviteCode = distribution.inviteCode || getMyInviteCode()
  const inviteQuery = inviteCode
    ? `&inviteCode=${encodeURIComponent(inviteCode)}`
    : ''
  return {
    title: shop.shopName || '店铺',
    path: `/pages/shop/detail?shopId=${encodeURIComponent(shopId.value)}&shopName=${encodeURIComponent(shop.shopName || '')}${inviteQuery}`,
    imageUrl: previewUrl(banners.value[0]?.imageUrl || shop.shopLogo)
  }
}

function openDistribution() {
  if (!getToken()) {
    uni.navigateTo({ url: '/pages/login/index' })
    return
  }
  uni.navigateTo({
    url: `/pages/distribution/center?shopId=${encodeURIComponent(shopId.value)}&shopName=${encodeURIComponent(shop.shopName || '')}`
  })
}

async function shareShop() {
  const payload = sharePayload()
  // #ifdef H5
  // H5 复制带邀请码的完整链接，对方打开即可绑定关系
  const url = buildShopInviteLink(shopId.value, distribution.inviteCode || getMyInviteCode())
  if (typeof navigator !== 'undefined' && navigator.share) {
    await navigator.share({ title: payload.title, url }).catch(() => {})
    return
  }
  uni.setClipboardData({ data: url, success: () => uni.showToast({ title: '链接已复制', icon: 'none' }) })
  // #endif
  // #ifndef H5
  uni.setClipboardData({ data: payload.path, success: () => uni.showToast({ title: '分享信息已复制', icon: 'none' }) })
  // #endif
}

function formatProductPrice(product) {
  const min = Number(product.minPrice || 0)
  const max = Number(product.maxPrice || min)
  return max > min ? `¥${min.toFixed(2)} 起` : `¥${min.toFixed(2)}`
}

onShareAppMessage(() => sharePayload())
onShareTimeline(() => {
  const payload = sharePayload()
  return { title: payload.title, query: `shopId=${encodeURIComponent(shopId.value)}&shopName=${encodeURIComponent(shop.shopName || '')}${distribution.inviteCode ? `&inviteCode=${encodeURIComponent(distribution.inviteCode)}` : ''}`, imageUrl: payload.imageUrl }
})

onLoad((options = {}) => {
  shopId.value = options.shopId || ''
  const inviteCode = captureInviteCodeFromQuery(options)
  if (inviteCode && getToken() && shopId.value) {
    bindDistributionInvite(inviteCode, shopId.value).catch(() => {})
    recordDistributionVisit(inviteCode).catch(() => {})
  }
  uni.setNavigationBarTitle({ title: '店铺' })
  fallbackShopName.value = options.shopName ? decodeURIComponent(options.shopName) : '店铺'
  loadPage()
})

// 登录成功返回店铺页时刷新分销入口：成为店铺推广员 → 推广中心
let firstShow = true
onShow(() => {
  if (firstShow) {
    firstShow = false
    return
  }
  if (!getToken() || !shopId.value) return
  fetchDistributionCenter(shopId.value)
    .then((data) => data && applyDistributionData(data))
    .catch(() => {})
})

onReachBottom(() => loadProducts())
</script>

<style scoped>
.distribution-shop-entry {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin: 20rpx 32rpx 24rpx;
  padding: 24rpx;
  border-radius: 24rpx;
  background: var(--ym-brand-soft);
  border: 1rpx solid var(--ym-line);
}
.distribution-entry-icon {
  display: flex;
  width: 76rpx;
  height: 76rpx;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 20rpx;
  background: #ffffff;
}
.distribution-entry-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.distribution-entry-title { color: var(--ym-ink); font-size: 26rpx; font-weight: 700; }
.distribution-entry-desc { color: var(--ym-muted); font-size: 21rpx; }
.shop-page { min-height: 100vh; box-sizing: border-box; padding-bottom: calc(160rpx + env(safe-area-inset-bottom)); background: #fff; color: var(--ym-ink); }
.page-state { display: flex; min-height: 70vh; align-items: center; justify-content: center; flex-direction: column; gap: 18rpx; color: var(--ym-muted); font-size: 26rpx; }
.state-title { color: var(--ym-ink); font-size: 34rpx; font-weight: 700; }
.retry-button { width: 220rpx; height: 72rpx; color: #fff; border: 0; border-radius: 36rpx; background: var(--ym-brand); font-size: 25rpx; }
.shop-identity { display: flex; align-items: center; gap: 18rpx; padding: 34rpx 28rpx 26rpx; background: #fff; }
.shop-logo { width: 104rpx; height: 104rpx; flex: 0 0 104rpx; border-radius: 28rpx; background: var(--ym-surface-subtle); }
.shop-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 12rpx; }
.shop-name { overflow: hidden; font-size: 28rpx; font-weight: 700; letter-spacing: -.4rpx; text-overflow: ellipsis; white-space: nowrap; }
.shop-meta { display: flex; align-items: center; gap: 4rpx; color: var(--ym-muted); font-size: 20rpx; }
.business-state { display: flex; align-items: center; gap: 8rpx; color: var(--ym-brand); font-size: 20rpx; white-space: nowrap; }
.business-state-dot { width: 10rpx; height: 10rpx; flex: 0 0 10rpx; border-radius: 50%; background: var(--ym-brand); }
.business-state.closed { color: var(--ym-muted); }
.business-state.closed .business-state-dot { background: var(--ym-muted); }
.share-button { display: flex; width: 68rpx; height: 68rpx; flex: 0 0 68rpx; align-items: center; justify-content: center; margin: 0; padding: 0; border: 0; border-radius: 50%; color: var(--ym-ink-secondary); background: var(--ym-surface-subtle); line-height: 68rpx; }
.share-button::after { border: 0; }
.shop-banner { width: calc(100% - 56rpx); height: 286rpx; margin: 0 28rpx; overflow: hidden; border-radius: 24rpx; }
.shop-banner image { width: 100%; height: 100%; }
.coupon-scroll { width: 100%; margin-top: 26rpx; white-space: nowrap; }
.coupon-row { display: inline-flex; gap: 18rpx; padding: 0 28rpx; }
.coupon-card { display: flex; width: auto; min-width: 540rpx; max-width: 680rpx; min-height: 118rpx; align-items: center; gap: 16rpx; box-sizing: border-box; padding: 18rpx 20rpx; border-radius: 18rpx; background: #fff3ee; }
.coupon-value { flex: none; min-width: 104rpx; color: var(--ym-price); font-size: 40rpx; font-weight: 700; }
.coupon-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 10rpx; }
.coupon-copy text:first-child { overflow: hidden; font-size: 24rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.coupon-copy text:last-child { color: var(--ym-muted); font-size: 20rpx; }
.coupon-card button { flex: none; width: 92rpx; height: 54rpx; padding: 0; border: 0; border-radius: 27rpx; color: #fff; background: var(--ym-price); font-size: 21rpx; line-height: 54rpx; }
.coupon-card button::after { border: 0; }
.coupon-card button[disabled] { color: var(--ym-muted); background: #e6e8e7; }
.products-view { padding: 28rpx; }
.shop-search { display: flex; height: 84rpx; align-items: center; gap: 14rpx; padding: 0 22rpx; border-radius: 20rpx; background: var(--ym-surface-subtle); }
.search-icon { position: relative; width: 32rpx; height: 32rpx; flex: 0 0 32rpx; }
.search-icon::before { position: absolute; top: 4rpx; left: 4rpx; width: 17rpx; height: 17rpx; box-sizing: border-box; border: 3rpx solid var(--ym-muted); border-radius: 50%; content: ''; }
.search-icon::after { position: absolute; top: 21rpx; left: 20rpx; width: 10rpx; height: 3rpx; border-radius: 2rpx; background: var(--ym-muted); transform: rotate(45deg); transform-origin: left center; content: ''; }
.shop-search input { min-width: 0; flex: 1; font-size: 25rpx; }
.search-action { color: var(--ym-brand); font-size: 23rpx; }
.sort-row { display: grid; grid-template-columns: repeat(4, 1fr); margin-top: 12rpx; border-bottom: 1rpx solid var(--ym-line); }
.sort-row view { position: relative; display: flex; height: 82rpx; align-items: center; justify-content: center; color: var(--ym-muted); font-size: 24rpx; }
.sort-row view.active { border-bottom: 4rpx solid var(--ym-brand); color: var(--ym-brand); font-weight: 700; }
.result-heading { display: flex; height: 82rpx; align-items: center; justify-content: space-between; font-size: 27rpx; font-weight: 600; }
.result-heading text:last-child { color: var(--ym-muted); font-size: 21rpx; font-weight: 400; }
.product-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; gap: 20rpx; }
.product-card { align-self: start; overflow: hidden; border: 1rpx solid var(--ym-line); border-radius: 22rpx; background: #fff; }
.product-image { width: 100%; height: 310rpx; background: var(--ym-surface-subtle); }
.product-name { display: -webkit-box; padding: 18rpx 18rpx 0; overflow: hidden; font-size: 25rpx; font-weight: 600; line-height: 38rpx; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.product-subtitle { display: block; overflow: hidden; padding: 4rpx 18rpx 0; color: var(--ym-muted); font-size: 21rpx; line-height: 32rpx; text-overflow: ellipsis; white-space: nowrap; }
.product-meta { display: flex; min-height: 44rpx; align-items: center; justify-content: space-between; padding: 6rpx 18rpx 18rpx; }
.product-price { display: flex; align-items: center; color: var(--ym-price); font-size: 42rpx; font-weight: 700; line-height: 42rpx; }
.product-sales { display: flex; align-items: center; color: var(--ym-muted); font-size: 20rpx; line-height: 28rpx; }
.empty-products { display: flex; min-height: 360rpx; align-items: center; justify-content: center; flex-direction: column; gap: 12rpx; color: var(--ym-muted); font-size: 23rpx; }
.empty-products text:first-child { color: var(--ym-ink); font-size: 27rpx; font-weight: 600; }
.list-footer { min-height: 82rpx; padding-top: 24rpx; color: var(--ym-muted); font-size: 22rpx; text-align: center; }
.category-view { display: grid; min-height: calc(100vh - 180rpx); grid-template-columns: 176rpx minmax(0, 1fr); margin-top: 0; background: #f5f7f6; }
.root-list { height: calc(100vh - 156rpx); background: #f2f4f3; }
.root-list view { position: relative; display: flex; min-height: 96rpx; align-items: center; padding: 0 22rpx; color: var(--ym-muted); font-size: 24rpx; }
.root-list view.active { color: var(--ym-ink); background: #fff; font-weight: 700; }
.root-list view.active::before { position: absolute; top: 30rpx; bottom: 30rpx; left: 0; width: 6rpx; border-radius: 3rpx; background: var(--ym-brand); content: ''; }
.category-content { min-width: 0; padding: 0 24rpx; background: #fff; }
.child-scroll { width: 100%; white-space: nowrap; }
.child-row { display: inline-flex; min-width: 100%; gap: 38rpx; box-sizing: border-box; padding: 0 4rpx; }
.child-row > view { position: relative; display: flex; height: 92rpx; flex: 0 0 auto; align-items: center; justify-content: center; padding: 0 8rpx; color: var(--ym-muted); font-size: 23rpx; white-space: nowrap; }
.child-row text { display: block; white-space: nowrap; }
.child-row > view.active { color: var(--ym-brand); font-weight: 600; }
.child-row > view.active::after { position: absolute; right: 18%; bottom: 0; left: 18%; height: 4rpx; border-radius: 2rpx; background: var(--ym-brand); content: ''; }
.category-product-list { display: flex; flex-direction: column; }
.category-product-item { position: relative; display: flex; min-height: 182rpx; gap: 20rpx; padding: 24rpx 0; }
.category-product-item::after { position: absolute; right: 0; bottom: 0; left: 174rpx; height: 1rpx; background: var(--ym-line); content: ''; }
.category-product-item:last-child::after { display: none; }
.category-product-image { width: 154rpx; height: 154rpx; flex: 0 0 154rpx; border-radius: 16rpx; background: var(--ym-surface-subtle); }
.category-product-copy { display: flex; min-width: 0; flex: 1; justify-content: space-between; flex-direction: column; padding: 4rpx 0; }
.category-product-name { display: -webkit-box; overflow: hidden; color: var(--ym-ink); font-size: 25rpx; font-weight: 600; line-height: 38rpx; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.category-product-subtitle { display: block; overflow: hidden; margin-top: 4rpx; color: var(--ym-muted); font-size: 21rpx; line-height: 30rpx; text-overflow: ellipsis; white-space: nowrap; }
.category-product-meta { display: flex; min-height: 40rpx; align-items: center; justify-content: space-between; }
.category-product-price { display: flex; align-items: center; color: var(--ym-price); font-size: 42rpx; font-weight: 700; line-height: 42rpx; }
.category-product-sales { display: flex; align-items: center; color: var(--ym-muted); font-size: 20rpx; line-height: 28rpx; }
.shop-bottom-nav { position: fixed; z-index: 30; right: 0; bottom: 0; left: 0; display: grid; height: calc(108rpx + env(safe-area-inset-bottom)); grid-template-columns: repeat(3, 1fr); padding-bottom: env(safe-area-inset-bottom); border-top: 1rpx solid var(--ym-line); background: rgba(255,255,255,.98); }
.shop-bottom-nav > view { display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 7rpx; color: var(--ym-muted); font-size: 22rpx; }
.shop-bottom-nav > view.active { color: var(--ym-brand); font-weight: 600; }
.nav-icon { width: 38rpx; height: 38rpx; background: transparent; }
.sheet-mask { position: fixed; z-index: 80; top: 0; right: 0; bottom: 0; left: 0; display: flex; align-items: flex-end; background: rgba(18,32,25,.34); }
.info-sheet { width: 100%; box-sizing: border-box; padding: 14rpx 32rpx calc(44rpx + env(safe-area-inset-bottom)); border-radius: 34rpx 34rpx 0 0; background: #fff; }
.sheet-handle { width: 72rpx; height: 8rpx; margin: 0 auto 24rpx; border-radius: 4rpx; background: var(--ym-line); }
.sheet-title { display: flex; align-items: flex-start; justify-content: space-between; padding: 12rpx 0 24rpx; }
.sheet-title-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 8rpx; }
.sheet-eyebrow { color: var(--ym-muted); font-size: 20rpx; }
.sheet-shop-name { overflow: hidden; color: var(--ym-ink); font-size: 30rpx; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.sheet-close { display: flex; width: 60rpx; height: 60rpx; flex: 0 0 60rpx; align-items: center; justify-content: center; border-radius: 50%; color: var(--ym-muted); background: var(--ym-surface-subtle); font-size: 36rpx; font-weight: 400; line-height: 1; }
.shop-intro { display: flex; padding: 24rpx 0 32rpx; flex-direction: column; gap: 14rpx; border-bottom: 1rpx solid var(--ym-line); }
.shop-intro-label { color: var(--ym-brand); font-size: 20rpx; font-weight: 700; }
.shop-intro-content { color: var(--ym-ink-secondary); font-size: 20rpx; line-height: 1.7; }
.info-row { display: flex; min-height: 88rpx; align-items: center; justify-content: space-between; border-bottom: 1rpx solid var(--ym-line); font-size: 20rpx; }
.info-row text:first-child { color: var(--ym-muted); }
.info-value { color: var(--ym-ink); font-weight: 700; }
</style>
