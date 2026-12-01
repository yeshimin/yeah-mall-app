<template>
  <view class="profile-page">
    <view v-if="loading" class="page-state">个人资料加载中...</view>
    <view v-else-if="loadError" class="page-state">
      <text>{{ loadError }}</text>
      <button class="state-action" @click="loadProfile">重新加载</button>
    </view>

    <template v-else>
      <view class="avatar-row" @click="chooseAvatar">
        <view v-if="formData.avatarUrl" class="avatar-wrap" @click.stop="previewAvatar">
          <image class="avatar" :src="formData.avatarUrl" mode="aspectFill" @error="formData.avatarUrl = ''" />
          <view v-if="uploadingAvatar" class="avatar-uploading"><view class="avatar-spinner"></view></view>
        </view>
        <view v-else class="avatar avatar-placeholder">{{ nicknameInitial }}</view>
        <view></view>
        <AppIcon class="row-chevron" name="chevron" tone="muted" :size="40" />
      </view>

      <view class="field-section">
        <view class="field-row">
          <text class="field-label">昵称</text>
          <input
            v-model="formData.nickname"
            class="field-input"
            maxlength="16"
            confirm-type="done"
            placeholder="请输入昵称"
          />
        </view>

        <view class="field-row">
          <text class="field-label">手机号</text>
          <view class="readonly-value">
            <text>{{ displayMobile }}</text>
            <text class="bound-tag">已绑定</text>
          </view>
        </view>

        <picker
          class="field-picker"
          mode="selector"
          :range="genderOptions"
          range-key="label"
          :value="genderIndex"
          @change="onGenderChange"
        >
          <view class="field-row">
            <text class="field-label">性别</text>
            <view class="field-value"><text>{{ genderLabel }}</text><AppIcon class="row-chevron" name="chevron" tone="muted" :size="32" /></view>
          </view>
        </picker>

        <picker
          class="field-picker"
          mode="date"
          :value="formData.birthday"
          start="1900-01-01"
          :end="maxDate"
          @change="onDateChange"
        >
          <view class="field-row">
            <text class="field-label">生日</text>
            <view class="field-value" :class="{ placeholder: !formData.birthday }">
              <text>{{ formData.birthday || '请选择生日' }}</text><AppIcon class="row-chevron" name="chevron" tone="muted" :size="32" />
            </view>
          </view>
        </picker>
      </view>

      <view class="save-section">
        <button class="save-btn" :disabled="saving || uploadingAvatar" @click="saveProfile">
          {{ uploadingAvatar ? '头像上传中...' : (saving ? '保存中...' : '保存修改') }}
        </button>
      </view>
    </template>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import { fetchUserDetail, updateProfile, uploadImage } from '../../utils/api.js'
import { handleAuthFailure } from '../../utils/auth.js'
import { getStoragePreviewUrl } from '../../utils/config.js'

const genderOptions = [
  { label: '不公开', value: 0 },
  { label: '男', value: 1 },
  { label: '女', value: 2 }
]

const formData = reactive({
  nickname: '',
  gender: 0,
  birthday: '',
  avatarUrl: '',
  avatar: ''
})

const userInfo = reactive({ mobile: '' })
const loading = ref(true)
const loadError = ref('')
const saving = ref(false)
const uploadingAvatar = ref(false)
const maxDate = new Date().toISOString().slice(0, 10)

const displayMobile = computed(() => {
  const mobile = userInfo.mobile
  if (!mobile) return '未绑定'
  return mobile.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2')
})

const nicknameInitial = computed(() => String(formData.nickname || '会').slice(0, 1))
const genderIndex = computed(() => {
  const index = genderOptions.findIndex((item) => item.value === Number(formData.gender))
  return index > -1 ? index : 0
})
const genderLabel = computed(() => genderOptions[genderIndex.value].label)

function loadProfile() {
  loading.value = true
  loadError.value = ''
  fetchUserDetail()
    .then((data) => {
      Object.assign(formData, {
        nickname: data.nickname || '',
        gender: Number(data.gender || 0),
        birthday: data.birthday || '',
        avatarUrl: data.avatar ? getStoragePreviewUrl(data.avatar) : '',
        avatar: data.avatar || ''
      })
      userInfo.mobile = data.mobile || ''
    })
    .catch((error) => {
      if (error?.message === 'AUTH_401') {
        handleAuthFailure()
        return
      }
      console.error('获取用户信息失败', error)
      loadError.value = error?.message || '个人资料加载失败，请稍后重试'
    })
    .finally(() => {
      loading.value = false
    })
}

function chooseAvatar() {
  if (uploadingAvatar.value) return
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: async (res) => {
      const tempFilePath = res.tempFilePaths?.[0]
      if (!tempFilePath) return
      const previousUrl = formData.avatarUrl
      formData.avatarUrl = tempFilePath
      uploadingAvatar.value = true
      try {
        formData.avatar = await uploadImage(tempFilePath, 'APP_AVATAR')
        uni.showToast({ title: '头像上传成功', icon: 'success' })
      } catch (error) {
        formData.avatarUrl = previousUrl
        console.error('头像上传失败', error)
        uni.showToast({ title: '头像上传失败', icon: 'none' })
      } finally {
        uploadingAvatar.value = false
      }
    }
  })
}

function previewAvatar() {
  if (!formData.avatarUrl) return
  uni.previewImage({
    urls: [formData.avatarUrl],
    current: formData.avatarUrl
  })
}

function onGenderChange(event) {
  const selected = genderOptions[Number(event.detail.value)]
  if (selected) formData.gender = selected.value
}

function onDateChange(event) {
  formData.birthday = event.detail.value
}

async function saveProfile() {
  if (saving.value || uploadingAvatar.value) return
  const nickname = formData.nickname.trim()
  const nicknameLength = Array.from(nickname).length
  if (nicknameLength < 3 || nicknameLength > 16) {
    uni.showToast({ title: '昵称请输入3至16个字符', icon: 'none' })
    return
  }

  saving.value = true
  try {
    await updateProfile({
      nickname,
      gender: formData.gender,
      birthday: formData.birthday || null,
      ...(formData.avatar ? { avatar: formData.avatar } : {})
    })
    formData.nickname = nickname
    uni.showToast({ title: '保存成功', icon: 'success' })
    setTimeout(() => uni.navigateBack(), 800)
  } catch (error) {
    console.error('保存个人资料失败', error)
    uni.showToast({ title: error?.message || '保存失败', icon: 'none' })
  } finally {
    saving.value = false
  }
}

onLoad(loadProfile)
</script>

<style scoped>
.profile-page {
  min-height: 100vh;
  box-sizing: border-box;
  padding-bottom: calc(40rpx + env(safe-area-inset-bottom));
  color: var(--ym-ink);
  background: var(--ym-paper);
}

.page-state {
  display: flex;
  min-height: 60vh;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 22rpx;
  padding: 48rpx;
  color: var(--ym-muted);
  font-size: 26rpx;
  text-align: center;
}

.state-action {
  height: 68rpx;
  margin: 0;
  padding: 0 32rpx;
  border-radius: 34rpx;
  color: #fff;
  background: var(--ym-brand);
  font-size: 24rpx;
  line-height: 68rpx;
}

.state-action::after,
.save-btn::after {
  border: 0;
}

.avatar-row {
  display: grid;
  min-height: 168rpx;
  grid-template-columns: 112rpx minmax(0, 1fr) 32rpx;
  align-items: center;
  gap: 22rpx;
  box-sizing: border-box;
  padding: 28rpx 32rpx;
  background: var(--ym-surface);
}

.avatar {
  display: flex;
  width: 112rpx;
  height: 112rpx;
  align-items: center;
  justify-content: center;
  border-radius: 20rpx;
  background: var(--ym-brand-soft);
}

.avatar-wrap {
  position: relative;
  width: 112rpx;
  height: 112rpx;
}

.avatar-uploading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 20rpx;
  background: rgba(20, 41, 32, .42);
}

.avatar-spinner {
  width: 30rpx;
  height: 30rpx;
  box-sizing: border-box;
  border: 3rpx solid rgba(255,255,255,.45);
  border-top-color: #fff;
  border-radius: 50%;
  animation: avatar-spin .8s linear infinite;
}

@keyframes avatar-spin {
  to { transform: rotate(360deg); }
}

.avatar-placeholder {
  color: var(--ym-brand);
  font-size: 38rpx;
  font-weight: 700;
}

.row-chevron {
  justify-self: end;
}

.field-section {
  margin-top: var(--ym-section-gap);
  background: var(--ym-surface);
}

.field-row {
  position: relative;
  display: grid;
  min-height: 100rpx;
  grid-template-columns: 150rpx minmax(0, 1fr);
  align-items: center;
  box-sizing: border-box;
  padding: 0 32rpx;
}

.field-row::after {
  position: absolute;
  right: 32rpx;
  bottom: 0;
  left: 32rpx;
  height: 1rpx;
  background: var(--ym-line);
  content: '';
}

.field-picker:last-child .field-row::after {
  display: none;
}

.field-label {
  color: var(--ym-ink-secondary);
  font-size: 27rpx;
}

.field-input {
  width: 100%;
  height: 98rpx;
  box-sizing: border-box;
  padding: 0;
  color: var(--ym-ink);
  font-size: 27rpx;
  text-align: right;
}

.field-value,
.readonly-value {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: flex-end;
  gap: 12rpx;
  color: var(--ym-ink);
  font-size: 27rpx;
}

.field-value.placeholder {
  color: var(--ym-muted);
}

.bound-tag {
  padding: 5rpx 10rpx;
  border-radius: 8rpx;
  color: var(--ym-brand);
  background: var(--ym-brand-soft);
  font-size: 20rpx;
}

.save-section {
  margin-top: var(--ym-section-gap);
  padding: 20rpx 24rpx 0;
  background: transparent;
}

.save-btn {
  width: 100%;
  height: 88rpx;
  margin: 0;
  border-radius: 20rpx;
  color: #fff;
  background: var(--ym-brand);
  font-size: 28rpx;
  font-weight: 700;
  line-height: 88rpx;
}

.save-btn[disabled] {
  color: rgba(255,255,255,.82);
  background: var(--ym-brand-disabled);
}
</style>
