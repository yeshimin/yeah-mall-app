<template>
  <view class="page-container">
    <view class="service-conversation-nav">
      <scroll-view class="conversation-strip" scroll-x :show-scrollbar="false">
        <view class="conversation-strip-inner">
          <view
            v-for="conversation in recentConversations"
            :key="conversation.id"
            class="conversation-item"
            :class="{ active: String(conversation.id) === String(conversationId) }"
            @click="activateConversation(conversation)"
          >
            <view class="conversation-avatar-wrap">
              <view class="conversation-avatar" :class="avatarTone(conversation)">
                <image
                  v-if="canShowShopLogo(conversation)"
                  :src="previewUrl(conversation.shopLogo)"
                  mode="aspectFill"
                  @error="markShopLogoFailed(conversation)"
                />
                <text v-else>{{ shopInitial(conversation.shopName) }}</text>
              </view>
              <text v-if="unreadCount(conversation)" class="unread-badge">{{ unreadText(conversation) }}</text>
            </view>
            <text>{{ shortShopName(conversation.shopName) }}</text>
          </view>
        </view>
      </scroll-view>
      <view class="all-conversations" @click="showConversationSheet = true">
        <AppIcon name="more" tone="muted" :size="36" />
        <text>全部</text>
      </view>
    </view>

    <view class="merchant-presence" :class="`presence-${merchantPresence.state}`" role="status">
      <text class="presence-dot" />
      <text>{{ merchantPresence.label }}</text>
      <text v-if="currentUnreadCount" class="chat-unread">{{ unreadText({ memberUnreadCount: currentUnreadCount }) }} 条未读</text>
    </view>

    <scroll-view class="chat-content" scroll-y :show-scrollbar="false" :scroll-into-view="scrollToView" @scroll="onScroll">
      <view class="history-tip">{{ loadingMore ? '正在加载...' : (messages.length && hasMore) ? '下滑加载更早消息' : '没有更早消息' }}</view>
      <view class="message-list">
        <view
          v-for="(msg, index) in messages"
          :id="index === messages.length - 1 ? 'last-message' : ''"
          :key="msg.key"
          class="message-item"
          :class="msg.sender === 'user' ? 'user-message' : 'service-message'"
        >
          <view class="message-content" :class="`kind-${msg.kind}`">
            <text v-if="msg.kind === 'text'" class="message-text">{{ msg.content }}</text>
            <view v-else-if="msg.kind === 'image'" class="message-image-wrapper" @click="previewImage(msg.url)">
              <image class="message-image" :src="msg.url" mode="aspectFill" />
            </view>
            <video v-else-if="msg.kind === 'video'" class="message-video" :src="msg.url" :controls="true" :show-center-play-btn="true" />
            <view v-else class="message-file" @click="openFile(msg)">
              <view class="file-icon">{{ fileBadge(msg.fileName) }}</view>
              <view class="file-copy">
                <text>{{ msg.fileName || '附件文件' }}</text>
                <text>{{ formatFileSize(msg.fileSize) }}</text>
              </view>
            </view>
          </view>
          <text class="message-time">{{ msg.time }}</text>
          <text
            v-if="msg.sender === 'user' && msg.sendStatus"
            class="message-send-status"
            :class="msg.sendStatus"
            @click="retryMessage(msg)"
          >{{ msg.sendStatus === 'failed' ? '发送失败，点击重试' : '发送中...' }}</text>
        </view>
      </view>
    </scroll-view>

    <view class="input-section">
      <view v-if="selectedAttachment" class="attachment-preview">
        <image v-if="selectedAttachment.kind === 'image'" :src="selectedAttachment.path" mode="aspectFill" @click="previewImage(selectedAttachment.path)" />
        <video v-else-if="selectedAttachment.kind === 'video'" :src="selectedAttachment.path" :controls="true" :show-center-play-btn="true" />
        <view v-else class="selected-file-icon">{{ fileBadge(selectedAttachment.name) }}</view>
        <view class="attachment-preview-copy">
          <text>{{ selectedAttachment.name || attachmentLabel(selectedAttachment.kind) }}</text>
          <text>{{ selectedAttachment.kind === 'file' ? formatFileSize(selectedAttachment.size) : '准备发送' }}</text>
        </view>
        <view class="attachment-clear" @click="clearAttachment">×</view>
      </view>

      <view class="input-row">
        <view class="more-button" :class="{ active: showAttachmentPanel }" @click="showAttachmentPanel = !showAttachmentPanel">
          <AppIcon :name="showAttachmentPanel ? 'minus' : 'plus'" :tone="showAttachmentPanel ? 'white' : 'ink'" :size="36" />
        </view>
        <input
          v-model="inputMessage"
          class="message-input"
          placeholder="请输入消息"
          maxlength="255"
          confirm-type="send"
          @confirm="sendMessage"
        />
        <button
          class="send-button"
          :loading="sending"
          :disabled="sending || (!inputMessage.trim() && !selectedAttachment && !retryableMessage)"
          @click="sendMessage"
        >{{ retryableMessage ? '重试' : '发送' }}</button>
      </view>

      <view v-if="showAttachmentPanel" class="attachment-panel">
        <view @click="chooseImage"><view class="attachment-icon"><AppIcon name="image" tone="brand" :size="42" /></view><text>图片</text></view>
        <view @click="chooseVideo"><view class="attachment-icon"><AppIcon name="video" tone="brand" :size="42" /></view><text>视频</text></view>
        <view @click="chooseFile"><view class="attachment-icon"><AppIcon name="file" tone="brand" :size="42" /></view><text>文件</text></view>
      </view>
    </view>

    <view v-if="showConversationSheet" class="sheet-mask" @click="showConversationSheet = false">
      <view class="conversation-sheet" @click.stop>
        <view class="sheet-handle" />
        <view class="sheet-title">
          <view><text>{{ conversations.length }} 家店铺</text><text>全部店铺会话</text></view>
          <text @click="showConversationSheet = false">×</text>
        </view>
        <view class="conversation-search">
          <AppIcon name="search" tone="muted" :size="32" />
          <input :value="conversationKeyword" placeholder="输入店铺名称，实时筛选" @input="handleConversationSearch" />
          <text v-if="conversationKeyword" class="search-clear" @click="conversationKeyword = ''">×</text>
        </view>
        <scroll-view class="conversation-list" scroll-y :show-scrollbar="false">
          <view
            v-for="conversation in filteredConversations"
            :key="conversation.id"
            class="conversation-row"
            :class="{ active: String(conversation.id) === String(conversationId) }"
            @click="activateConversation(conversation)"
          >
            <view class="conversation-avatar sheet-avatar" :class="avatarTone(conversation)">
              <image
                v-if="canShowShopLogo(conversation)"
                :src="previewUrl(conversation.shopLogo)"
                mode="aspectFill"
                @error="markShopLogoFailed(conversation)"
              />
              <text v-else>{{ shopInitial(conversation.shopName) }}</text>
            </view>
            <view class="conversation-copy">
              <text class="conversation-shop-name">{{ conversation.shopName || '店铺客服' }}</text>
              <text class="conversation-preview">{{ conversation.lastMessage || '暂无消息' }}</text>
            </view>
            <view class="conversation-row-meta">
              <text class="conversation-row-time">{{ formatConversationTime(conversation.lastMessageTime) }}</text>
              <text v-if="unreadCount(conversation)" class="unread-badge list-unread-badge">{{ unreadText(conversation) }}</text>
              <text
                v-else-if="String(conversation.id) === String(conversationId)"
                class="current-conversation-label"
              >当前会话</text>
            </view>
          </view>
          <EmptyState
            v-if="!filteredConversations.length"
            icon="search"
            title="没有找到相关店铺"
            description="换个关键词试试"
            compact
          />
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { onHide, onLoad, onShow } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import EmptyState from '@/components/empty-state.vue'
import { createIdempotencyKey } from '../../utils/api.js'
import wsManager from '../../utils/websocket.js'
import { getToken, getUserId, handleAuthFailure } from '../../utils/auth.js'
import { BASE_API, STORAGE_UPLOAD_URL, getStoragePreviewUrl } from '../../utils/config.js'

const shopInfo = reactive({ name: '店铺客服', avatar: '', shopId: '', merchantId: '' })
const userInfo = reactive({ avatar: '', userId: getUserId() || '', nickname: '' })
const merchantInfo = reactive({ nickname: '', avatar: '' })
const conversations = ref([])
const messages = ref([])
const inputMessage = ref('')
const selectedAttachment = ref(null)
const conversationId = ref('')
const currentPage = ref(1)
const hasMore = ref(true)
const loadingMore = ref(false)
const historyLoading = ref(false)
const historyScrollReady = ref(false)
const scrollToView = ref('')
const sending = ref(false)
const showAttachmentPanel = ref(false)
const showConversationSheet = ref(false)
const conversationKeyword = ref('')
const failedShopLogos = reactive({})
const merchantPresence = ref({ state: 'unknown', label: '商家在线状态获取中' })
const pageVisible = ref(true)
let presenceTimer = null
let listRequestId = 0
let historyRequestId = 0
let historyTargetConversationId = ''
let reconnectRefreshPending = false
let presenceRequestId = 0
let readRequestId = 0
const MAX_CHAT_ATTACHMENT_SIZE = 50 * 1024 * 1024

const recentConversations = computed(() => conversations.value.slice(0, 6))
const retryableMessage = computed(() => {
  if (inputMessage.value.trim() || selectedAttachment.value) return null
  return messages.value.slice().reverse().find((item) => item.sender === 'user' && item.sendStatus === 'failed') || null
})
const currentUnreadCount = computed(() => {
  const conversation = conversations.value.find((item) => String(item.id) === String(conversationId.value))
  return unreadCount(conversation)
})
const filteredConversations = computed(() => {
  const keyword = normalizeSearchText(conversationKeyword.value)
  if (!keyword) return conversations.value
  return conversations.value.filter((item) => normalizeSearchText(item.shopName).includes(keyword))
})

function unreadCount(conversation) {
  return Math.max(0, Number(conversation?.memberUnreadCount || 0))
}

function unreadText(conversation) {
  const count = unreadCount(conversation)
  return count > 99 ? '99+' : String(count)
}

function normalizeSearchText(value) {
  return String(value ?? '').trim().toLocaleLowerCase()
}

function handleConversationSearch(event) {
  conversationKeyword.value = event?.detail?.value ?? event?.target?.value ?? ''
}

function request(options) {
  return new Promise((resolve, reject) => uni.request({ ...options, success: resolve, fail: reject }))
}

function uploadFile(options) {
  return new Promise((resolve, reject) => uni.uploadFile({ ...options, success: resolve, fail: reject }))
}

function buildAuthHeader(includeContentType = false) {
  const header = includeContentType ? { 'Content-Type': 'application/json' } : {}
  const token = getToken()
  if (token) header.Authorization = `Bearer ${token}`
  return header
}

function ensureAuthenticated() {
  if (getToken()) return true
  handleAuthFailure()
  return false
}

function previewUrl(fileKey) {
  return fileKey ? (getStoragePreviewUrl(fileKey) || '') : ''
}

function downloadUrl(fileKey) {
  return fileKey ? `${BASE_API}/public/storage/download?fileKey=${encodeURIComponent(fileKey)}` : ''
}

function shortShopName(name) {
  return name || '店铺客服'
}

function shopInitial(name) {
  return String(name || '店').trim().slice(0, 1) || '店'
}

function conversationKey(conversation) {
  return String(conversation?.id || conversation?.shopId || conversation?.shopName || '')
}

function canShowShopLogo(conversation) {
  return Boolean(conversation?.shopLogo) && !failedShopLogos[conversationKey(conversation)]
}

function markShopLogoFailed(conversation) {
  failedShopLogos[conversationKey(conversation)] = true
}

function avatarTone(conversation) {
  const source = String(conversation?.shopName || conversation?.shopId || '店')
  let hash = 0
  for (let index = 0; index < source.length; index += 1) {
    hash += source.charCodeAt(index)
  }
  return `avatar-tone-${hash % 4}`
}

function updatePageTitle(name) {
  uni.setNavigationBarTitle({ title: name || '店铺客服' })
}

function getCurrentTime() {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

function parseDate(value) {
  if (!value) return null
  const normalized = typeof value === 'string' && value.includes(' ') ? value.replace(' ', 'T') : value
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatMessageTime(value) {
  const date = parseDate(value)
  if (!date) return ''
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function formatConversationTime(value) {
  const date = parseDate(value)
  if (!date) return ''
  const now = new Date()
  if (date.toDateString() === now.toDateString()) return formatMessageTime(value)
  return `${date.getMonth() + 1}/${date.getDate()}`
}

function formatFileSize(size) {
  const bytes = Number(size || 0)
  if (!bytes) return '附件文件'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function attachmentLabel(kind) {
  return kind === 'video' ? '视频' : kind === 'file' ? '文件' : '图片'
}

function fileBadge(fileName) {
  const extension = fileExtension(fileName)
  const badges = {
    pdf: 'PDF',
    doc: 'DOC',
    docx: 'DOC',
    xls: 'XLS',
    xlsx: 'XLS',
    csv: 'CSV',
    ppt: 'PPT',
    pptx: 'PPT',
    txt: 'TXT',
    md: 'TXT',
    zip: 'ZIP',
    rar: 'RAR',
    '7z': '7Z'
  }
  return badges[extension] || 'FILE'
}

function fileExtension(fileName) {
  const name = String(fileName || '')
  return name.includes('.') ? name.split('.').pop().toLowerCase() : ''
}

function validateAttachmentSize(size) {
  if (Number(size || 0) <= MAX_CHAT_ATTACHMENT_SIZE) return true
  uni.showToast({ title: '附件不能超过50MB', icon: 'none' })
  return false
}

function parseAttachmentMetadata(content) {
  try {
    const result = JSON.parse(content || '{}')
    return result && typeof result === 'object' ? result : {}
  } catch (error) {
    return { fileKey: content }
  }
}

function normalizeMessage(msg, senderOverride) {
  const msgType = Number(msg.msgType ?? msg.type ?? 1)
  const rawContent = msg.msgContent ?? msg.content ?? ''
  const metadata = msgType >= 3 ? parseAttachmentMetadata(rawContent) : {}
  const fileKey = msgType === 2 ? rawContent : metadata.fileKey
  const createTime = msg.createTime || Date.now()
  const sender = senderOverride || (Number(msg.msgDirection) === 1 ? 'user' : 'service')
  const kind = msgType === 2 ? 'image' : msgType === 3 ? 'video' : msgType === 4 ? 'file' : 'text'
  const serverMessageId = msg.messageId ?? msg.id
  return {
    key: String(serverMessageId ?? msg.clientMsgId ?? `${sender}-${Date.now()}-${Math.random()}`),
    serverMessageId: serverMessageId == null ? '' : String(serverMessageId),
    clientMsgId: msg.clientMsgId || '',
    sendStatus: msg.sendStatus || '',
    sender,
    kind,
    content: kind === 'text' ? rawContent : '',
    fileKey,
    fileName: metadata.fileName || '',
    fileSize: metadata.fileSize || 0,
    url: fileKey ? (kind === 'file' ? downloadUrl(fileKey) : previewUrl(fileKey)) : '',
    time: msg.time || formatMessageTime(createTime) || getCurrentTime(),
    timestamp: parseDate(createTime)?.getTime() || Date.now()
  }
}

function mergeUniqueMessages(items) {
  const seen = new Set()
  return items.filter((item) => {
    const key = String(item.key)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function scrollToBottom() {
  setTimeout(() => {
    scrollToView.value = 'last-message'
    nextTick(() => setTimeout(() => {
      scrollToView.value = ''
      historyScrollReady.value = true
    }, 100))
  }, 120)
}

function previewImage(url) {
  if (url) uni.previewImage({ urls: [url], current: url })
}

function clearAttachment() {
  const previewObjectUrl = selectedAttachment.value?.previewObjectUrl
  if (previewObjectUrl && typeof URL !== 'undefined') {
    URL.revokeObjectURL(previewObjectUrl)
  }
  selectedAttachment.value = null
}

function createBrowserPreviewUrl(file, fallbackPath) {
  const source = file?.file || file
  if (typeof URL !== 'undefined' && typeof Blob !== 'undefined' && source instanceof Blob) {
    return URL.createObjectURL(source)
  }
  return fallbackPath
}

function setConversationUnread(id, count) {
  const conversation = conversations.value.find((item) => String(item.id) === String(id))
  if (conversation) conversation.memberUnreadCount = Math.max(0, Number(count || 0))
}

async function markCurrentConversationRead() {
  if (!pageVisible.value || !conversationId.value || !getToken()) return
  const lastMerchantMessage = messages.value.slice().reverse().find((item) => {
    return item.sender === 'service' && /^\d+$/.test(item.serverMessageId)
  })
  if (!lastMerchantMessage) return
  const targetConversationId = String(conversationId.value)
  const requestId = ++readRequestId
  try {
    const res = await request({
      url: `${BASE_API}/app/csConversation/read`,
      method: 'POST',
      header: buildAuthHeader(true),
      data: {
        conversationId: targetConversationId,
        lastReadMessageId: lastMerchantMessage.serverMessageId
      }
    })
    if (res.statusCode === 401) {
      handleAuthFailure()
      return
    }
    if (res.statusCode !== 200 || !res.data || res.data.code !== 0) return
    if (requestId !== readRequestId || targetConversationId !== String(conversationId.value)) return
    setConversationUnread(targetConversationId, 0)
  } catch (error) {
    // 已读失败不打断聊天，下次进入页面或收到商家消息时重试。
  }
}

async function loadConversationList() {
  const requestId = ++listRequestId
  const res = await request({
    url: `${BASE_API}/app/csConversation/query`,
    method: 'GET',
    header: buildAuthHeader(),
    data: { current: 1, size: 50 }
  })
  if (res.statusCode === 401) {
    handleAuthFailure()
    throw new Error('登录状态已失效')
  }
  if (res.statusCode !== 200 || !res.data || res.data.code !== 0) throw new Error(res.data?.message || '获取客服会话失败')
  if (requestId !== listRequestId) return conversations.value
  conversations.value = res.data.data?.records || []
  return conversations.value
}

async function loadMerchantPresence() {
  if (!conversationId.value || !getToken()) return
  const targetConversationId = String(conversationId.value)
  const requestId = ++presenceRequestId
  try {
    const res = await request({
      url: `${BASE_API}/app/csConversation/presence`,
      method: 'GET',
      header: buildAuthHeader(),
      data: { conversationId: targetConversationId }
    })
    if (res.statusCode === 401) {
      handleAuthFailure()
      return
    }
    if (requestId !== presenceRequestId || targetConversationId !== String(conversationId.value)) return
    if (res.statusCode !== 200 || !res.data || res.data.code !== 0) throw new Error('presence unavailable')
    const online = res.data.data?.mchOnline
    merchantPresence.value = online === true
      ? { state: 'online', label: '商家在线' }
      : online === false
        ? { state: 'offline', label: '商家离线' }
        : { state: 'unknown', label: '商家在线状态暂不可用' }
  } catch (error) {
    if (requestId === presenceRequestId && targetConversationId === String(conversationId.value)) {
      merchantPresence.value = { state: 'unknown', label: '商家在线状态暂不可用' }
    }
  }
}

function startPresencePolling() {
  if (presenceTimer) return
  presenceTimer = setInterval(() => {
    if (pageVisible.value && getToken()) loadMerchantPresence()
  }, 30000)
}

function stopPresencePolling() {
  if (!presenceTimer) return
  clearInterval(presenceTimer)
  presenceTimer = null
}

async function initConversation(showLoading = true) {
  if (!ensureAuthenticated()) throw new Error('未登录')
  if (!conversationId.value && !shopInfo.shopId) throw new Error('缺少客服会话或店铺信息')
  if (showLoading) uni.showLoading({ title: '打开会话...' })
  const targetConversationId = String(conversationId.value || shopInfo.shopId || '')
  merchantPresence.value = { state: 'unknown', label: '商家在线状态获取中' }
  try {
    const res = await request({
      url: `${BASE_API}/app/csConversation/init`,
      method: 'POST',
      header: buildAuthHeader(true),
      data: { conversationId: conversationId.value || undefined, shopId: shopInfo.shopId || undefined }
    })
    if (res.statusCode === 401) {
      handleAuthFailure()
      throw new Error('登录状态已失效')
    }
    if (res.statusCode !== 200 || !res.data || res.data.code !== 0) throw new Error(res.data?.message || '初始化会话失败')
    const data = res.data.data
    if (targetConversationId !== String(conversationId.value || shopInfo.shopId || '')) return null
    conversationId.value = data.id
    Object.assign(shopInfo, { name: data.shopName || '店铺客服', avatar: previewUrl(data.shopLogo), shopId: data.shopId, merchantId: data.mchId })
    updatePageTitle(shopInfo.name)
    Object.assign(userInfo, { avatar: previewUrl(data.memberAvatar), userId: data.memberId || userInfo.userId, nickname: data.memberNickname || '' })
    Object.assign(merchantInfo, { nickname: data.mchNickname || '', avatar: previewUrl(data.mchAvatar) })
    setConversationUnread(data.id, data.memberUnreadCount)
    await loadHistoryMessages()
    startPresencePolling()
    loadMerchantPresence()
    await markCurrentConversationRead()
    return data
  } finally {
    if (showLoading) uni.hideLoading()
  }
}

async function activateConversation(conversation) {
  if (!conversation || sending.value) return
  showConversationSheet.value = false
  conversationKeyword.value = ''
  if (String(conversation.id) === String(conversationId.value)) return
  conversationId.value = conversation.id
  shopInfo.shopId = conversation.shopId
  shopInfo.merchantId = conversation.mchId
  shopInfo.name = conversation.shopName || '店铺客服'
  shopInfo.avatar = previewUrl(conversation.shopLogo)
  updatePageTitle(shopInfo.name)
  clearAttachment()
  showAttachmentPanel.value = false
  try {
    await initConversation()
    await loadConversationList()
  } catch (error) {
    uni.showToast({ title: error?.message || '切换会话失败', icon: 'none' })
  }
}

async function loadHistoryMessages(isLoadMore = false, preserveMessages = false) {
  if (!conversationId.value || (historyLoading.value && historyTargetConversationId === String(conversationId.value)) || (isLoadMore && (loadingMore.value || !hasMore.value))) return
  const targetConversationId = String(conversationId.value)
  const requestId = ++historyRequestId
  historyTargetConversationId = targetConversationId
  historyLoading.value = true
  if (isLoadMore) loadingMore.value = true
  else {
    currentPage.value = 1
    hasMore.value = true
    if (!preserveMessages) {
      historyScrollReady.value = false
      messages.value = []
    }
  }
  const page = isLoadMore ? currentPage.value + 1 : 1
  try {
    const res = await request({
      url: `${BASE_API}/app/csConversation/messages`,
      method: 'GET',
      header: buildAuthHeader(),
      data: { conversationId: targetConversationId, current: page, size: 20 }
    })
    if (res.statusCode === 401) {
      handleAuthFailure()
      throw new Error('登录状态已失效')
    }
    if (res.statusCode !== 200 || !res.data || res.data.code !== 0) throw new Error(res.data?.message || '加载历史消息失败')
    if (requestId !== historyRequestId || targetConversationId !== String(conversationId.value)) return
    const records = res.data.data?.records || []
    const normalized = records.slice().reverse().map((msg) => normalizeMessage(msg))
    messages.value = isLoadMore ? mergeUniqueMessages(normalized.concat(messages.value)) : mergeUniqueMessages(normalized)
    const responsePage = Number(res.data.data?.current ?? page)
    const responseSize = Number(res.data.data?.size ?? 20)
    const responseTotal = Number(res.data.data?.total ?? 0)
    currentPage.value = responsePage
    hasMore.value = records.length > 0 && responsePage * responseSize < responseTotal
    if (!isLoadMore && !preserveMessages) nextTick(scrollToBottom)
  } catch (error) {
    uni.showToast({ title: error?.message || '加载消息失败', icon: 'none' })
  } finally {
    if (historyTargetConversationId === targetConversationId) {
      loadingMore.value = false
      historyLoading.value = false
      if (reconnectRefreshPending && targetConversationId === String(conversationId.value)) {
        reconnectRefreshPending = false
        refreshLatestMessages()
      }
    }
  }
}

function mergeLatestMessages(latest, existing) {
  const merged = existing.slice()
  latest.forEach((message) => {
    const index = merged.findIndex((item) => {
      return String(item.key) === String(message.key)
        || (message.clientMsgId && item.clientMsgId === message.clientMsgId)
    })
    if (index >= 0) {
      merged[index] = { ...merged[index], ...message, sendStatus: merged[index].sendStatus || message.sendStatus }
    } else {
      merged.push(message)
    }
  })
  return merged.sort((left, right) => left.timestamp - right.timestamp)
}

// 重连只补拉最新第一页，合并已加载历史与本地待确认消息；不能按 currentPage + 1 补拉旧页。
async function refreshLatestMessages() {
  if (!conversationId.value) return
  if (historyLoading.value) {
    reconnectRefreshPending = true
    return
  }
  const targetConversationId = String(conversationId.value)
  const requestId = ++historyRequestId
  historyTargetConversationId = targetConversationId
  historyLoading.value = true
  try {
    const res = await request({
      url: `${BASE_API}/app/csConversation/messages`,
      method: 'GET',
      header: buildAuthHeader(),
      data: { conversationId: targetConversationId, current: 1, size: 20 }
    })
    if (res.statusCode === 401) {
      handleAuthFailure()
      throw new Error('登录状态已失效')
    }
    if (res.statusCode !== 200 || !res.data || res.data.code !== 0) throw new Error(res.data?.message || '加载最新消息失败')
    if (requestId !== historyRequestId || targetConversationId !== String(conversationId.value)) return
    const data = res.data.data || {}
    const latest = (data.records || []).slice().reverse().map((msg) => normalizeMessage(msg))
    messages.value = mergeLatestMessages(latest, messages.value)
    const responseSize = Number(data.size || 20)
    const responseTotal = Number(data.total || 0)
    // 保留用户已翻到的页码；仅在最新页之后还有数据时允许继续向前加载。
    hasMore.value = hasMore.value || responseSize < responseTotal
  } catch (error) {
    uni.showToast({ title: error?.message || '加载最新消息失败', icon: 'none' })
  } finally {
    if (historyTargetConversationId === targetConversationId) {
      loadingMore.value = false
      historyLoading.value = false
      if (reconnectRefreshPending && targetConversationId === String(conversationId.value)) {
        reconnectRefreshPending = false
        refreshLatestMessages()
      }
    }
  }
}

function onScroll(event) {
  if (historyScrollReady.value && event.detail.scrollTop <= 40 && hasMore.value) loadHistoryMessages(true)
}

async function sendCustomerServiceMessage(content, type, clientMsgId, targetConversationId = conversationId.value) {
  const res = await request({
    url: `${BASE_API}/app/csConversation/sendMessage`,
    method: 'POST',
    header: buildAuthHeader(true),
    data: {
      category: 'biz-handle',
      command: 'cs-chat.mem',
      subCmd: 'msg.mem2mch',
      payload: { conversationId: targetConversationId, content, type, clientMsgId }
    }
  })
  if (res.statusCode === 401) {
    handleAuthFailure()
    throw new Error('登录状态已失效')
  }
  if (res.statusCode !== 200 || !res.data || res.data.code !== 0) throw new Error(res.data?.message || '发送失败，请稍后重试')
}

function createOutgoingMessage(content, type, metadata = {}) {
  const outgoing = normalizeMessage({
    content,
    type,
    clientMsgId: createIdempotencyKey(),
    conversationId: conversationId.value,
    time: getCurrentTime()
  }, 'user')
  outgoing.sendStatus = 'sending'
  outgoing.conversationId = String(conversationId.value)
  Object.assign(outgoing, metadata)
  return outgoing
}

async function dispatchOutgoingMessage(outgoing) {
  if (!outgoing || outgoing.sendStatus === 'sent' || outgoing.sendStatus === 'sending') return
  outgoing.sendStatus = 'sending'
  try {
    await sendCustomerServiceMessage(
      outgoing.kind === 'text' ? outgoing.content : outgoing.rawContent,
      outgoing.msgType,
      outgoing.clientMsgId,
      outgoing.conversationId
    )
    outgoing.sendStatus = 'sent'
  } catch (error) {
    outgoing.sendStatus = 'failed'
    throw error
  }
}

async function sendMessage() {
  if (sending.value || (!inputMessage.value.trim() && !selectedAttachment.value && !retryableMessage.value)) return
  sending.value = true
  try {
    if (!conversationId.value) await initConversation()
    if (!inputMessage.value.trim() && !selectedAttachment.value && retryableMessage.value) {
      await dispatchOutgoingMessage(retryableMessage.value)
      loadConversationList().catch(() => {})
      return
    }
    if (selectedAttachment.value) await sendAttachmentMessage()
    else await sendTextMessage()
    loadConversationList().catch(() => {})
  } catch (error) {
    uni.showToast({ title: error?.message || '发送失败，请稍后重试', icon: 'none' })
  } finally {
    sending.value = false
  }
}

async function retryMessage(message) {
  if (!message || message.sendStatus !== 'failed' || sending.value) return
  if (String(message.conversationId) !== String(conversationId.value)) {
    uni.showToast({ title: '请先切换到该消息所在会话', icon: 'none' })
    return
  }
  sending.value = true
  try {
    // 重试沿用首次发送生成的 clientMsgId，由后端按会话和发送方去重。
    await dispatchOutgoingMessage(message)
    nextTick(scrollToBottom)
    loadConversationList().catch(() => {})
  } catch (error) {
    uni.showToast({ title: error?.message || '发送失败，请稍后重试', icon: 'none' })
  } finally {
    sending.value = false
  }
}

async function sendTextMessage() {
  const content = inputMessage.value.trim()
  if (!content) return
  const outgoing = createOutgoingMessage(content, 1)
  outgoing.msgType = 1
  messages.value.push(outgoing)
  inputMessage.value = ''
  nextTick(scrollToBottom)
  await dispatchOutgoingMessage(outgoing)
}

function buildAttachmentContent(fileKey, attachment) {
  if (attachment.kind === 'image') return fileKey
  const metadata = {
    fileKey,
    fileName: String(attachment.name || attachmentLabel(attachment.kind)).slice(0, 72),
    fileSize: Number(attachment.size || 0)
  }
  if (attachment.kind === 'video' && attachment.duration) metadata.duration = Number(attachment.duration)
  return JSON.stringify(metadata)
}

async function sendAttachmentMessage() {
  const attachment = selectedAttachment.value
  if (!attachment?.path) return
  if (!validateAttachmentSize(attachment.size)) return
  uni.showLoading({ title: '上传中...' })
  try {
    const uploadRes = await uploadFile({
      url: STORAGE_UPLOAD_URL,
      filePath: attachment.uploadPath || attachment.path,
      name: 'file',
      formData: {
        scene: attachment.kind === 'image' ? 'APP_CHAT_IMAGE' : attachment.kind === 'video' ? 'APP_CHAT_VIDEO' : 'APP_CHAT_FILE'
      },
      header: { Authorization: `Bearer ${getToken()}` }
    })
    if (uploadRes.statusCode !== 200) throw new Error(`上传失败: ${uploadRes.statusCode}`)
    const response = JSON.parse(uploadRes.data)
    if (response.code !== 0) throw new Error(response.message || '上传失败')
    const fileKey = response.data.fileKey
    const type = attachment.kind === 'image' ? 2 : attachment.kind === 'video' ? 3 : 4
    const content = buildAttachmentContent(fileKey, attachment)
    const outgoing = createOutgoingMessage(content, type)
    outgoing.msgType = type
    outgoing.rawContent = content
    outgoing.conversationId = String(conversationId.value)
    messages.value.push(outgoing)
    nextTick(scrollToBottom)
    clearAttachment()
    showAttachmentPanel.value = false
    await dispatchOutgoingMessage(outgoing)
    nextTick(scrollToBottom)
  } finally {
    uni.hideLoading()
  }
}

function chooseImage() {
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: (res) => {
      const path = res.tempFilePaths[0]
      const file = res.tempFiles?.[0] || {}
      if (!validateAttachmentSize(file.size)) return
      clearAttachment()
      selectedAttachment.value = { kind: 'image', path, name: file.name || '图片', size: file.size || 0 }
      showAttachmentPanel.value = false
    }
  })
}

function chooseVideo() {
  // H5直接选择视频文件，避免chooseVideo读取和处理大文件造成长时间等待。
  // #ifdef H5
  if (typeof uni.chooseFile === 'function') {
    uni.chooseFile({
      count: 1,
      type: 'video',
      extension: ['mp4', 'mov', 'm4v', 'webm'],
      success: (res) => {
        const file = res.tempFiles?.[0]
        if (!file || !validateAttachmentSize(file.size)) return
        const uploadPath = res.tempFilePaths?.[0] || file.path || file.tempFilePath
        const previewPath = createBrowserPreviewUrl(file, uploadPath)
        clearAttachment()
        selectedAttachment.value = {
          kind: 'video',
          path: previewPath,
          uploadPath,
          previewObjectUrl: previewPath !== uploadPath ? previewPath : '',
          name: file.name || '视频',
          size: file.size || 0,
          duration: 0
        }
        showAttachmentPanel.value = false
      }
    })
    return
  }
  // #endif

  uni.chooseVideo({
    sourceType: ['album', 'camera'],
    compressed: true,
    success: (res) => {
      if (!validateAttachmentSize(res.size)) return
      clearAttachment()
      selectedAttachment.value = { kind: 'video', path: res.tempFilePath, name: res.name || '视频', size: res.size || 0, duration: res.duration || 0 }
      showAttachmentPanel.value = false
    }
  })
}

function chooseFile() {
  const onSuccess = (res) => {
    const file = res.tempFiles?.[0]
    if (!file || !validateAttachmentSize(file.size)) return
    clearAttachment()
    selectedAttachment.value = { kind: 'file', path: file.path || file.tempFilePath, name: file.name || '附件文件', size: file.size || 0 }
    showAttachmentPanel.value = false
  }
  if (typeof uni.chooseFile === 'function') {
    uni.chooseFile({ count: 1, success: onSuccess })
    return
  }
  if (typeof wx !== 'undefined' && typeof wx.chooseMessageFile === 'function') {
    wx.chooseMessageFile({ count: 1, type: 'file', success: onSuccess })
    return
  }
  uni.showToast({ title: '当前平台暂不支持选择文件', icon: 'none' })
}

function openFile(message) {
  if (!message.url) return
  if (typeof window !== 'undefined' && typeof window.open === 'function') {
    window.open(message.url, '_blank')
    return
  }
  const fileType = fileExtension(message.fileName)
  uni.showLoading({ title: '正在打开...' })
  uni.downloadFile({
    url: message.url,
    success: (res) => {
      if (res.statusCode !== 200) {
        uni.hideLoading()
        uni.showToast({ title: '文件下载失败', icon: 'none' })
        return
      }
      const openOptions = {
        filePath: res.tempFilePath,
        showMenu: true,
        success: () => uni.hideLoading(),
        fail: () => {
          uni.hideLoading()
          handleUnsupportedFile(message, res.tempFilePath)
        }
      }
      if (fileType) openOptions.fileType = fileType
      uni.openDocument(openOptions)
    },
    fail: () => {
      uni.hideLoading()
      uni.showToast({ title: '文件下载失败', icon: 'none' })
    }
  })
}

function handleUnsupportedFile(message, tempFilePath) {
  if (typeof wx === 'undefined' || typeof wx.shareFileMessage !== 'function') {
    uni.showToast({ title: '当前格式不支持预览', icon: 'none' })
    return
  }
  uni.showModal({
    title: '当前格式不支持预览',
    content: '文件仅下载到微信临时目录，可转发后使用其他应用打开。',
    confirmText: '转发文件',
    cancelText: '取消',
    success: (result) => {
      if (!result.confirm) return
      wx.shareFileMessage({
        filePath: tempFilePath,
        fileName: message.fileName || '附件文件',
        fail: () => uni.showToast({ title: '文件转发失败', icon: 'none' })
      })
    }
  })
}

function handleMerchantMessage(message) {
  if (message.subCmd !== 'msg.mch2mem') return
  const payload = message.payload || {}
  if (String(payload.conversationId || '') !== String(conversationId.value)) {
    loadConversationList().catch(() => {})
    return
  }
  const incomingMessage = normalizeMessage(payload, 'service')
  if (messages.value.some((item) => {
    return String(item.key) === String(incomingMessage.key)
      || (incomingMessage.clientMsgId && item.clientMsgId === incomingMessage.clientMsgId)
  })) return
  messages.value.push(incomingMessage)
  const conversation = conversations.value.find((item) => String(item.id) === String(conversationId.value))
  if (conversation) conversation.memberUnreadCount = unreadCount(conversation) + 1
  loadConversationList().catch(() => {})
  if (pageVisible.value) {
    nextTick(scrollToBottom)
    markCurrentConversationRead()
    loadMerchantPresence()
  }
}

function handleBuyerMessage(message) {
  if (message.subCmd !== 'msg.mem2mch') return
  const payload = message.payload || {}
  if (String(payload.conversationId || '') !== String(conversationId.value)) return
  const outgoing = messages.value.find((item) => {
    return item.clientMsgId && item.clientMsgId === payload.clientMsgId
  })
  if (!outgoing) return
  const confirmed = normalizeMessage(payload, 'user')
  const duplicate = messages.value.some((item) => String(item.key) === String(confirmed.key))
  if (duplicate) {
    outgoing.sendStatus = 'sent'
    return
  }
  outgoing.key = confirmed.key
  outgoing.serverMessageId = confirmed.serverMessageId
  outgoing.timestamp = confirmed.timestamp
  outgoing.time = confirmed.time || outgoing.time
  outgoing.sendStatus = 'sent'
}

function handleWebSocketReconnect() {
  loadConversationList().catch(() => {})
  refreshLatestMessages().catch(() => {})
  loadMerchantPresence()
  markCurrentConversationRead()
}

let pageInitialized = false
let initInFlight = false
let wsBound = false
const pendingOptions = {}

function bindWebSocket() {
  if (wsBound || !getToken()) return
  wsManager.on('biz-handle', 'cs-chat.mch', handleMerchantMessage)
  wsManager.on('biz-handle', 'cs-chat.mem', handleBuyerMessage)
  wsManager.onReconnect(handleWebSocketReconnect)
  wsBound = true
}

async function initPage() {
  if (pageInitialized || initInFlight) return
  // 未登录时跳转登录页；登录成功返回后由 onShow 重新触发本方法
  if (!ensureAuthenticated()) return
  initInFlight = true
  try {
    if (pendingOptions.shopId) shopInfo.shopId = pendingOptions.shopId
    if (pendingOptions.mchId) shopInfo.merchantId = pendingOptions.mchId
    if (pendingOptions.conversationId) conversationId.value = pendingOptions.conversationId
    if (!conversationId.value && !shopInfo.shopId) {
      const list = await loadConversationList()
      if (!list.length) throw new Error('暂无客服会话，请从店铺或订单页面联系商家')
      conversationId.value = list[0].id
      shopInfo.shopId = list[0].shopId
      shopInfo.merchantId = list[0].mchId
    }
    await initConversation()
    await loadConversationList()
    pageInitialized = true
  } catch (error) {
    uni.showToast({ title: error?.message || '打开客服会话失败', icon: 'none' })
  } finally {
    initInFlight = false
  }
}

onLoad((options = {}) => {
  Object.assign(pendingOptions, options)
})

// 登录成功返回本页时 onLoad 不会重跑，这里补做初始化与 WebSocket 绑定
onShow(() => {
  pageVisible.value = true
  bindWebSocket()
  initPage()
  if (pageInitialized && conversationId.value) {
    loadConversationList().catch(() => {})
    markCurrentConversationRead()
    loadMerchantPresence()
    startPresencePolling()
  }
})

onHide(() => {
  pageVisible.value = false
  stopPresencePolling()
})

onMounted(() => {
  bindWebSocket()
})

onUnmounted(() => {
  pageVisible.value = false
  stopPresencePolling()
  clearAttachment()
  wsBound = false
  wsManager.off('biz-handle', 'cs-chat.mch', handleMerchantMessage)
  wsManager.off('biz-handle', 'cs-chat.mem', handleBuyerMessage)
  wsManager.offReconnect(handleWebSocketReconnect)
})
</script>

<style scoped>
.page-container { display: flex; width: 100%; height: 100vh; overflow: hidden; flex-direction: column; color: var(--ym-ink); background: #eef2ef; }
.service-conversation-nav { display: grid; width: 100%; height: 164rpx; flex: 0 0 164rpx; grid-template-columns: minmax(0, 1fr) 104rpx; border-bottom: 1rpx solid var(--ym-line); background: #fff; }
.conversation-strip { width: 100%; min-width: 0; height: 164rpx; white-space: nowrap; }
.conversation-strip-inner { display: inline-flex; height: 100%; align-items: center; gap: 8rpx; box-sizing: border-box; padding: 16rpx 10rpx 20rpx; }
.conversation-item { display: inline-flex; width: 112rpx; flex: 0 0 112rpx; align-items: center; flex-direction: column; gap: 8rpx; color: var(--ym-muted); font-size: 20rpx; line-height: 1.25; }
.conversation-avatar-wrap { position: relative; display: flex; flex: 0 0 auto; }
.conversation-avatar { position: relative; display: flex; width: 72rpx; height: 72rpx; flex: 0 0 72rpx; align-items: center; justify-content: center; overflow: hidden; box-sizing: border-box; border: 4rpx solid transparent; border-radius: 22rpx; color: #365f4d; background: #dfece5; font-size: 27rpx; font-weight: 700; }
.unread-badge { position: absolute; top: -6rpx; right: -10rpx; display: flex; min-width: 32rpx; height: 32rpx; align-items: center; justify-content: center; box-sizing: border-box; padding: 0 8rpx; border: 2rpx solid #fff; border-radius: 18rpx; color: #fff; background: #d94841; font-size: 18rpx; font-weight: 700; line-height: 1; }
.merchant-presence { display: flex; min-height: 56rpx; flex: 0 0 auto; align-items: center; justify-content: center; gap: 12rpx; border-bottom: 1rpx solid var(--ym-line); color: var(--ym-muted); background: #f8faf8; font-size: 21rpx; }
.presence-dot { width: 12rpx; height: 12rpx; flex: 0 0 12rpx; border-radius: 50%; background: #aab2ad; }
.presence-online { color: #337653; }
.presence-online .presence-dot { background: #35a46b; }
.presence-offline .presence-dot { background: #aab2ad; }
.presence-unknown .presence-dot { background: #c4a35a; }
.chat-unread { margin-left: 16rpx; color: #c63c35; font-weight: 600; }
.conversation-avatar image { width: 100%; height: 100%; }
.conversation-avatar.avatar-tone-1 { color: #6b5832; background: #f1e7ce; }
.conversation-avatar.avatar-tone-2 { color: #49606e; background: #e0ebf0; }
.conversation-avatar.avatar-tone-3 { color: #68516e; background: #ebe3ee; }
.conversation-item text { display: block; width: 104rpx; overflow: hidden; text-align: center; text-overflow: ellipsis; white-space: nowrap; }
.conversation-item.active { color: var(--ym-brand); font-weight: 700; }
.conversation-item.active .conversation-avatar { border-color: var(--ym-brand); }
.all-conversations { display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 8rpx; border-left: 1rpx solid var(--ym-line); color: var(--ym-muted); background: #fff; font-size: 20rpx; }
.more-dots { display: flex; align-items: center; gap: 5rpx; }
.more-dots text { display: block; width: 7rpx; height: 7rpx; border-radius: 50%; background: currentColor; }
.chat-content { min-width: 0; min-height: 0; flex: 1; box-sizing: border-box; padding: 0 24rpx 28rpx; }
.history-tip { padding: 20rpx 0 16rpx; color: #929a95; font-size: 20rpx; text-align: center; }
.message-list { display: flex; width: 100%; flex-direction: column; gap: 20rpx; }
.message-item { display: flex; max-width: 76%; flex-direction: column; gap: 8rpx; }
.service-message { align-self: flex-start; align-items: flex-start; }
.user-message { align-self: flex-end; align-items: flex-end; }
.message-content { max-width: 100%; overflow: hidden; box-sizing: border-box; }
.service-message .message-content { border: 1rpx solid var(--ym-line); border-radius: 6rpx 18rpx 18rpx 18rpx; background: #fff; }
.user-message .message-content { border-radius: 18rpx 6rpx 18rpx 18rpx; color: #fff; background: var(--ym-brand); }
.message-text { display: block; padding: 20rpx 24rpx; font-size: 26rpx; line-height: 1.55; word-break: break-all; }
.message-time { padding: 0 6rpx; color: var(--ym-muted); font-size: 20rpx; line-height: 1; }
.message-send-status { padding: 0 6rpx; color: var(--ym-muted); font-size: 20rpx; line-height: 1.3; }
.message-send-status.failed { color: #c63c35; }
.message-content.kind-image,
.message-content.kind-video { border: 0; background: transparent; }
.message-image-wrapper { display: flex; flex-direction: column; }
.message-image { display: block; width: 264rpx; height: 184rpx; border-radius: 18rpx; background: #e8ece9; }
.message-video { display: block; width: 360rpx; height: 240rpx; border-radius: 18rpx; background: #101512; }
.message-file { display: flex; width: 380rpx; min-height: 116rpx; align-items: center; gap: 16rpx; box-sizing: border-box; padding: 18rpx; color: var(--ym-ink); background: #fff; }
.file-icon, .selected-file-icon { display: flex; width: 64rpx; height: 72rpx; flex: 0 0 64rpx; align-items: center; justify-content: center; border-radius: 10rpx; color: #fff; background: #607b69; font-size: 20rpx; font-weight: 700; }
.file-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 10rpx; }
.file-copy text:first-child { overflow: hidden; font-size: 24rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.file-copy text:last-child { color: var(--ym-muted); font-size: 20rpx; }
.input-section { position: relative; z-index: 10; flex: 0 0 auto; box-sizing: border-box; padding: 14rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)) 20rpx; border-top: 1rpx solid var(--ym-line); background: #fff; }
.input-row { display: grid; grid-template-columns: 80rpx minmax(0, 1fr) 112rpx; align-items: center; gap: 16rpx; }
.more-button { display: flex; width: 80rpx; height: 80rpx; align-items: center; justify-content: center; border: 0; border-radius: 12rpx; color: var(--ym-ink-secondary); background: var(--ym-paper); font-size: 40rpx; font-weight: 300; line-height: 1; }
.more-button.active { color: #fff; background: var(--ym-brand); }
.message-input { width: 100%; min-width: 0; height: 80rpx; box-sizing: border-box; padding: 0 18rpx; border: 1rpx solid var(--ym-line); border-radius: 12rpx; background: #fff; font-size: 24rpx; line-height: 80rpx; }
.send-button { width: 112rpx; height: 80rpx; margin: 0; padding: 0; border: 0; border-radius: 16rpx; color: #fff; background: var(--ym-brand); font-size: 22rpx; font-weight: 600; line-height: 80rpx; white-space: nowrap; }
.send-button::after { border: 0; }
.send-button[disabled] { color: var(--ym-muted); background: var(--ym-paper); }
.attachment-panel { position: absolute; z-index: 4; right: 0; bottom: 100%; left: 0; display: grid; grid-template-columns: repeat(3, 1fr); padding: 30rpx 36rpx 36rpx; border-top: 1rpx solid var(--ym-line); background: #fff; box-shadow: 0 -24rpx 56rpx rgba(18,38,29,.07); }
.attachment-panel > view { display: flex; align-items: center; flex-direction: column; gap: 12rpx; color: var(--ym-muted); font-size: 21rpx; }
.attachment-icon { display: flex; width: 88rpx; height: 88rpx; align-items: center; justify-content: center; border-radius: 24rpx; color: var(--ym-brand); background: var(--ym-brand-soft); font-size: 26rpx; }
.video-icon { font-size: 23rpx; }
.attachment-preview { display: flex; min-height: 104rpx; align-items: center; gap: 16rpx; margin-bottom: 14rpx; box-sizing: border-box; padding: 12rpx; border-radius: 18rpx; background: var(--ym-paper); }
.attachment-preview > image, .attachment-preview > video { width: 84rpx; height: 84rpx; flex: 0 0 84rpx; border-radius: 12rpx; background: #dfe5e1; }
.attachment-preview-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 8rpx; }
.attachment-preview-copy text:first-child { overflow: hidden; font-size: 23rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.attachment-preview-copy text:last-child { color: var(--ym-muted); font-size: 20rpx; }
.attachment-clear { display: flex; width: 48rpx; height: 48rpx; align-items: center; justify-content: center; color: var(--ym-muted); font-size: 34rpx; }
.sheet-mask { position: fixed; z-index: 80; inset: 0; display: flex; align-items: flex-end; background: rgba(18,32,25,.34); }
.conversation-sheet { width: 100%; max-height: 82vh; box-sizing: border-box; padding: 24rpx 0 calc(48rpx + env(safe-area-inset-bottom)); overflow: hidden; border-radius: 40rpx 40rpx 0 0; background: #fff; }
.sheet-handle { width: 72rpx; height: 8rpx; margin: 0 auto 34rpx; border-radius: 4rpx; background: var(--ym-line); }
.sheet-title { display: flex; align-items: flex-start; justify-content: space-between; padding: 0 36rpx 30rpx; }
.sheet-title > view { display: flex; flex-direction: column; gap: 10rpx; }
.sheet-title > view text:first-child { color: var(--ym-brand); font-size: 20rpx; font-weight: 700; letter-spacing: 1rpx; }
.sheet-title > view text:last-child { color: var(--ym-ink); font-size: 32rpx; font-weight: 700; }
.sheet-title > text { display: flex; width: 64rpx; height: 64rpx; align-items: center; justify-content: center; border-radius: 50%; color: var(--ym-muted); background: var(--ym-paper); font-size: 36rpx; font-weight: 400; }
.conversation-search { display: grid; height: 84rpx; grid-template-columns: 36rpx minmax(0, 1fr) auto; align-items: center; gap: 16rpx; box-sizing: border-box; margin: 0 36rpx 24rpx; padding: 0 20rpx 0 24rpx; border-radius: 20rpx; background: var(--ym-paper); }
.conversation-search-icon { position: relative; width: 32rpx; height: 32rpx; }
.conversation-search-icon::before { position: absolute; top: 4rpx; left: 4rpx; width: 17rpx; height: 17rpx; box-sizing: border-box; border: 3rpx solid var(--ym-muted); border-radius: 50%; content: ''; }
.conversation-search-icon::after { position: absolute; top: 21rpx; left: 20rpx; width: 10rpx; height: 3rpx; border-radius: 2rpx; background: var(--ym-muted); transform: rotate(45deg); transform-origin: left center; content: ''; }
.conversation-search input { width: 100%; min-width: 0; height: 64rpx; font-size: 20rpx; line-height: 64rpx; }
.search-clear { display: flex; width: 48rpx; height: 48rpx; align-items: center; justify-content: center; border-radius: 50%; color: var(--ym-muted); background: #e3e8e5; font-size: 26rpx; }
.conversation-list { max-height: 54vh; }
.conversation-row { display: flex; min-height: 116rpx; align-items: center; gap: 16rpx; margin: 0 36rpx; padding: 14rpx 0; border-bottom: 1rpx solid var(--ym-line); }
.conversation-row.active { background: linear-gradient(90deg, transparent, var(--ym-brand-soft), transparent); }
.sheet-avatar { width: 76rpx; height: 76rpx; flex-basis: 76rpx; border-width: 0; border-radius: 20rpx; }
.conversation-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 10rpx; }
.conversation-shop-name { overflow: hidden; color: var(--ym-ink); font-size: 25rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.conversation-preview { overflow: hidden; color: var(--ym-muted); font-size: 21rpx; text-overflow: ellipsis; white-space: nowrap; }
.conversation-row-meta { display: flex; min-width: 108rpx; align-items: flex-end; flex-direction: column; gap: 12rpx; }
.conversation-row-time { flex: 0 0 auto; align-self: center; color: var(--ym-muted); font-size: 20rpx; white-space: nowrap; }
.list-unread-badge { position: static; min-width: 34rpx; height: 34rpx; border: 0; }
.current-conversation-label { color: var(--ym-brand); font-size: 19rpx; white-space: nowrap; }
.conversation-empty { display: flex; min-height: 260rpx; align-items: center; justify-content: center; color: var(--ym-muted); font-size: 23rpx; }
</style>
