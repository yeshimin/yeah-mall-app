<template>
	<view class="address-edit">
		
		<!-- 表单内容 -->
		<view class="form-content">
			<!-- 姓名 -->
			<view class="form-item">
				<text class="label">
					<text class="required">*</text>
					收货人
				</text>
				<input class="input" v-model="formData.name" placeholder="请输入收货人姓名" />
			</view>
			
			<!-- 手机号 -->
			<view class="form-item">
				<text class="label">
					<text class="required">*</text>
					手机号
				</text>
				<input class="input" v-model="formData.contact" placeholder="请输入手机号" type="number" />
			</view>
			
			<!-- 所在地区 -->
			<view class="form-item">
				<text class="label">
					<text class="required">*</text>
					所在地区
				</text>
				<view class="region-picker" @click="showRegionPicker">
				<text v-if="formData.provinceName && formData.cityName && formData.districtName" class="region-text">{{ formData.provinceName }} {{ formData.cityName }} {{ formData.districtName }}</text>
				<text v-else class="placeholder">请选择所在地区</text>
				<AppIcon class="arrow-icon" name="chevron" tone="muted" :size="32" />
			</view>
			</view>
			
			<!-- 详细地址 -->
			<view class="form-item">
				<text class="label">
					<text class="required">*</text>
					详细地址
				</text>
				<textarea class="textarea" v-model="formData.detailAddress" placeholder="请输入详细地址信息" rows="3"></textarea>
			</view>
			
			<!-- 邮政编码 -->
			<view class="form-item">
				<text class="label">邮政编码</text>
				<input class="input" v-model="formData.postalCode" placeholder="请输入邮政编码" type="number" />
			</view>
			
			<!-- 默认地址 -->
			<view class="form-item default-item">
				<text class="label">默认地址</text>
				<view class="switch-container">
					<view class="default-checkbox" :class="{ 'is-active': formData.isDefault }" @click="toggleDefault">
						<AppIcon v-if="formData.isDefault" name="check" tone="white" :size="24" />
					</view>
				</view>
			</view>
		</view>
		
		<!-- 地区选择器 -->
		<view v-if="showPicker" class="picker-container">
			<!-- 选择器顶部操作栏 -->
			<view class="picker-header">
				<text class="cancel-btn" @click="hideRegionPicker">取消</text>
				<text class="confirm-btn" @click="confirmRegion">确定</text>
			</view>
			<!-- 选择器内容 -->
			<picker-view class="picker-view" :value="pickerValue" @change="pickerChange">
				<picker-view-column>
					<view v-for="province in provinces" :key="province.code" class="picker-item">{{ province.name }}</view>
				</picker-view-column>
				<picker-view-column>
					<view v-for="city in cities" :key="city.code" class="picker-item">{{ city.name }}</view>
				</picker-view-column>
				<picker-view-column>
					<view v-for="district in districts" :key="district.code" class="picker-item">{{ district.name }}</view>
				</picker-view-column>
			</picker-view>
		</view>
		
		<!-- 选择器遮罩 -->
		<view v-if="showPicker" class="picker-mask" @click="hideRegionPicker"></view>
		
		<!-- 底部保存按钮 -->
		<view class="bottom-save-bar">
			<button class="save-btn" :disabled="saving" @click="saveAddress">{{ saving ? '保存中...' : (isEdit ? '更新地址' : '保存地址') }}</button>
		</view>
	</view>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import { createAddress, fetchCities, fetchDistricts, fetchProvinces, getAddressDetail, updateAddress } from '../../utils/api.js'

const formData = reactive({
  id: null,
  name: '',
  contact: '',
  provinceCode: '',
  provinceName: '',
  cityCode: '',
  cityName: '',
  districtCode: '',
  districtName: '',
  detailAddress: '',
  postalCode: '',
  isDefault: false
})

const tempRegion = reactive({
  provinceCode: '',
  provinceName: '',
  cityCode: '',
  cityName: '',
  districtCode: '',
  districtName: ''
})

const isEdit = ref(false)
const saving = ref(false)
const fromOrder = ref(false)
const showPicker = ref(false)
const pickerValue = ref([0, 0, 0])
const provinces = ref([])
const cities = ref([])
const districts = ref([])

function assignFormData(data) {
  Object.assign(formData, {
    id: data.id ?? null,
    name: data.name || '',
    contact: data.contact || '',
    provinceCode: data.provinceCode || '',
    provinceName: data.provinceName || '',
    cityCode: data.cityCode || '',
    cityName: data.cityName || '',
    districtCode: data.districtCode || '',
    districtName: data.districtName || '',
    detailAddress: data.detailAddress || '',
    postalCode: data.postalCode || '',
    isDefault: !!data.isDefault
  })
}

function toggleDefault() {
  formData.isDefault = !formData.isDefault
}

function loadAddressDetail(id) {
  getAddressDetail(id)
    .then(async (data) => {
      assignFormData(data)
      await syncPickerByFormData()
    })
    .catch((error) => {
      console.error('获取地址详情失败:', error)
      uni.showToast({
        title: '获取地址详情失败',
        icon: 'none'
      })
    })
}

function normalizeFormData() {
  const textFields = [
    'name',
    'contact',
    'provinceCode',
    'provinceName',
    'cityCode',
    'cityName',
    'districtCode',
    'districtName',
    'detailAddress',
    'postalCode'
  ]
  textFields.forEach((field) => {
    formData[field] = String(formData[field] || '').trim()
  })
}

function validateForm() {
  if (!formData.name) {
    uni.showToast({ title: '请输入收货人姓名', icon: 'none' })
    return false
  }

  if (!formData.contact || !/^1[3-9]\d{9}$/.test(formData.contact)) {
    uni.showToast({ title: '请输入正确的手机号', icon: 'none' })
    return false
  }

  if (!formData.provinceCode || !formData.cityCode || !formData.districtCode) {
    uni.showToast({ title: '请选择所在地区', icon: 'none' })
    return false
  }

  if (!formData.detailAddress) {
    uni.showToast({ title: '请输入详细地址', icon: 'none' })
    return false
  }

  return true
}

function saveAddress() {
  if (saving.value) {
    return
  }

  normalizeFormData()
  if (!validateForm()) {
    return
  }

  saving.value = true
  const addressData = { ...formData }
  const request = isEdit.value ? updateAddress(addressData) : createAddress(addressData)

  request
    .then((result) => {
      uni.showToast({
        title: isEdit.value ? '更新地址成功' : '添加地址成功',
        icon: 'success'
      })

      const addressId = isEdit.value ? formData.id : result?.data
      if (fromOrder.value && !isEdit.value && addressId) {
        uni.setStorageSync('selectedAddress', {
          id: String(addressId),
          name: formData.name,
          phone: formData.contact,
          address: `${formData.provinceName}${formData.cityName}${formData.districtName}${formData.detailAddress}`,
          provinceCode: formData.provinceCode,
          cityCode: formData.cityCode,
          districtCode: formData.districtCode,
          isDefault: formData.isDefault
        })
        uni.navigateBack({ delta: 2 })
        return
      }

      uni.navigateBack()
    })
    .catch((error) => {
      console.error(isEdit.value ? '更新地址失败:' : '添加地址失败:', error)
      uni.showToast({
        title: error.message || (isEdit.value ? '更新地址失败' : '添加地址失败'),
        icon: 'none'
      })
    })
    .finally(() => {
      saving.value = false
    })
}

async function showRegionPicker() {
  if (formData.provinceCode) {
    Object.assign(tempRegion, {
      provinceCode: formData.provinceCode,
      provinceName: formData.provinceName,
      cityCode: formData.cityCode,
      cityName: formData.cityName,
      districtCode: formData.districtCode,
      districtName: formData.districtName
    })
    await syncPickerByFormData()
  } else {
    await assignFirstRegionToPicker()
  }
  showPicker.value = true
}

/**
 * 首次打开地区选择器时，将已加载的第一组省市区作为待确认值。
 */
async function assignFirstRegionToPicker() {
  if (!provinces.value.length) {
    await fetchProvinceList()
  }

  const province = provinces.value[0]
  if (province && !cities.value.length) {
    await fetchCityList(province.code)
  }

  const city = cities.value[0]
  if (city && !districts.value.length) {
    await fetchDistrictList(city.code)
  }

  const district = districts.value[0]

  if (!province || !city || !district) {
    return
  }

  Object.assign(tempRegion, {
    provinceCode: province.code,
    provinceName: province.name,
    cityCode: city.code,
    cityName: city.name,
    districtCode: district.code,
    districtName: district.name
  })
  pickerValue.value = [0, 0, 0]
}

function hideRegionPicker() {
  showPicker.value = false
}

function fetchProvinceList() {
  return fetchProvinces()
    .then((data) => {
      provinces.value = data || []
      if (provinces.value.length > 0 && !formData.provinceCode) {
        return fetchCityList(provinces.value[0].code)
      }
      return Promise.resolve()
    })
    .catch((error) => {
      console.error('获取省份列表失败:', error)
      uni.showToast({ title: '获取省份列表失败', icon: 'none' })
    })
}

function fetchCityList(provinceCode) {
  return fetchCities(provinceCode)
    .then((data) => {
      cities.value = data || []
      if (cities.value.length > 0 && !formData.cityCode) {
        return fetchDistrictList(cities.value[0].code)
      }
      if (cities.value.length === 0) {
        districts.value = []
      }
      return Promise.resolve()
    })
    .catch((error) => {
      console.error('获取城市列表失败:', error)
      uni.showToast({ title: '获取城市列表失败', icon: 'none' })
    })
}

function fetchDistrictList(cityCode) {
  return fetchDistricts(cityCode)
    .then((data) => {
      districts.value = data || []
    })
    .catch((error) => {
      console.error('获取区县列表失败:', error)
      uni.showToast({ title: '获取区县列表失败', icon: 'none' })
    })
}

async function syncPickerByFormData() {
  if (!formData.provinceCode) {
    return
  }

  const provinceIndex = provinces.value.findIndex((item) => item.code === formData.provinceCode)
  if (provinceIndex > -1) {
    pickerValue.value[0] = provinceIndex
    await fetchCityList(formData.provinceCode)
  }

  const cityIndex = cities.value.findIndex((item) => item.code === formData.cityCode)
  if (cityIndex > -1) {
    pickerValue.value[1] = cityIndex
    await fetchDistrictList(formData.cityCode)
  }

  const districtIndex = districts.value.findIndex((item) => item.code === formData.districtCode)
  if (districtIndex > -1) {
    pickerValue.value[2] = districtIndex
  }
}

async function pickerChange(event) {
  const value = [...event.detail.value]
  const oldValue = [...pickerValue.value]
  pickerValue.value = value

  const province = provinces.value[value[0]]
  if (!province) {
    return
  }

  tempRegion.provinceCode = province.code
  tempRegion.provinceName = province.name

  if (oldValue[0] !== value[0]) {
    pickerValue.value = [value[0], 0, 0]
    await fetchCityList(province.code)
  }

  const city = cities.value[pickerValue.value[1]]
  if (!city) {
    return
  }

  tempRegion.cityCode = city.code
  tempRegion.cityName = city.name

  if (oldValue[1] !== pickerValue.value[1]) {
    pickerValue.value = [pickerValue.value[0], pickerValue.value[1], 0]
    await fetchDistrictList(city.code)
  }

  const district = districts.value[pickerValue.value[2]]
  if (district) {
    tempRegion.districtCode = district.code
    tempRegion.districtName = district.name
  }
}

function confirmRegion() {
  Object.assign(formData, {
    provinceCode: tempRegion.provinceCode,
    provinceName: tempRegion.provinceName,
    cityCode: tempRegion.cityCode,
    cityName: tempRegion.cityName,
    districtCode: tempRegion.districtCode,
    districtName: tempRegion.districtName
  })
  hideRegionPicker()
}

onLoad(async (options = {}) => {
  fromOrder.value = options.fromOrder === 'true'
  uni.setNavigationBarTitle({ title: options.id ? '编辑地址' : '新增地址' })
  await fetchProvinceList()
  if (options.id) {
    isEdit.value = true
    formData.id = options.id
    loadAddressDetail(options.id)
  }
})
</script>

<style scoped>
	/* 图标字体 */
	@font-face {
		font-family: "iconfont";
		src: url('data:font/woff2;charset=utf-8;base64,d09GMgABAAAAAAVMAAsAAAAACkQAAAT+AAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHFQGYACDMgqHVIYnATYCJAMUCwwABCAFhGcHSRvSCFGUTk6Q7CtsynAvFKKiUBQVK6okqrb39mhve0MwPPH9fvzOvXOfmUkyCZJookmkkyYxkUQoJEKlE6Lh/2ua/QFbYauha6OmdRXRVZTVRKpkZa7Di6ScvDk5OW8+Jy/xEqF4Eo1EIiRCIiRC8TQaiRBCJEQjEbKZZO7p3wHEADYDGwxsa6C2FjGIZlsTBGDhf66ZXpIWTdvs5uTmXuGKqvCrAqsAq8IqcEX1c3wNqMrfNy9fZCpgo6Dw1r6z5mzk7QvvU3oK/xOkADfnB7jjQAFtgAGxUOhdBgdl2zAMXcapYQwk2xEo9sX4+5T3Ke9T3qe+T/3/E0yAJILjv3hAodAQG4SoQVQBCu8zZfApJYYvIFPhC0ZU+EISDb4QRIsvJCnhCwkKQJYCQDvAeYBYA0jfIbehCBSxsYsJm1AwmJycpNFIJHK5RKlUqHQ6rVar0WrVcrlMJpOKRCIez+dZLHqnU+/z6QIBfTCo93iMJpPBYNB7vSa73RwO2+Nxe0+PY3DQNTLiHhvzjI97Jia8U1O+2Vnf/Lx/YSGwtBRcWQmtrUU2NqJbW7Hd3fj+fvzoKHF8nDw9TZ2dpS8u0tls5vIye3WVu77O5/P5m5vC7W3x7q50f1+G4+m0Nh5XRyKKUEgWCEj9fqnXK3G7JS6X2OkUOxxCm01gsQjMZoHJxDcY+Dod4HYDHg/g9QL9/cDAADAyAoyPA1NTwOws8PAAnJ8DuRyQzwO3t8DjI/D0BLy8AK+vwNsb8P4OfHwAn5/A1xfw/Q38/AJ/f8Df3+9/wPcP8P0LfP0BX7/A5w/w8Q28vwGvr8DLC/D8DDw9Ao8PwP0dcHcL3FwD+Wtgbw/Y3QV2doDtbWBrC9jcBDY2gLU1YHUVWFkBlpeBxUVgfh6YmwNmZ4GZGWBqCpicBMbHgdFRYHgYGBwEBgaA/n6grw/o7QV6eoDubqCrC+jsBI6OgMNDIJMB0mkglQISCSAeB2IxIBoFIhEgHAZCISAYBAIBwO8HfD7A6wU8HsDtBlwuwOkEHA7AbgdsNsBqBSwWwGwGTCbAaAQMBkCvB3Q6QKsFNBpArQZUKkCpBBQKQC4HZDJAKgXEYkAkAoRCQCAA+HyA1wt4PIDLBTgcgM0GWCyAyQQYDIBOB2g0gEoFyOWARCIQCPl8Hk/I5Qq4XD6Hw+dweBwOl81ms1gsJovFYLEYbDaDw2Fw/2MwGEwmk8VisVgsNpvN4XC4XC6Px+Pz+QKBQCgUisRiiUQilUplMplcLlcoFEqlUqVSqdVqjUaj1Wp1Op1er8cxHA9gWADHAyQJUBRA0wDDABwHCAKgKIBhAJYFOA7gecDnA4GALxKJJBKJTCZTKBQqlUqj0eh0OoPBYDKZLBaLzWZzOBwul8vj8QQCgVAoFIvFUqlUJpMplUqNRqPVanU6ncFgMJlMFovFZrM5HA6Xy+XxeHw+XyAQiEQiiUQik8mUSqVKpdJoNFqtVqfTGQwGk8lksVhsNpvD4XC5XB6Px+fzBQKBSCQSi8VSqVQmkymVSo1Go9VqdTqdwWAwmUwWi8Vms//8+QcmQZKo') format('woff2');
	}

	.iconfont {
		font-family: "iconfont" !important;
		font-size: 32rpx;
		font-style: normal;
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
	}

	.address-edit {
		background-color: var(--ym-paper);
		min-height: 100vh;
	}

	/* 表单内容 */
	.form-content {
		background-color: #fff;
		margin-top: 20rpx;
	}

	.form-item {
		display: flex;
		align-items: flex-start;
		padding: 20rpx;
		border-bottom: 1rpx solid var(--ym-line);
		transition: background-color 0.2s ease;
	}

	.form-item:active {
		background-color: var(--ym-surface-subtle);
	}

	.label {
		width: 140rpx;
		font-size: 28rpx;
		color: var(--ym-ink);
		display: flex;
		align-items: center;
	}
	
	.required {
		color: var(--ym-price);
		margin-right: 5rpx;
		font-size: 32rpx;
	}

	.input {
		flex: 1;
		font-size: 28rpx;
		color: var(--ym-ink);
		padding: 15rpx;
		border: 1rpx solid #e5e5e5;
		border-radius: 8rpx;
		background-color: var(--ym-surface-subtle);
		transition: all 0.2s ease;
	}

	.input:focus {
		border-color: var(--ym-brand);
		background-color: #fff;
		outline: none;
	}

	.textarea {
		flex: 1;
		font-size: 28rpx;
		color: var(--ym-ink);
		padding: 15rpx;
		height: 150rpx;
		resize: none;
		border: 1rpx solid #e5e5e5;
		border-radius: 8rpx;
		background-color: var(--ym-surface-subtle);
		transition: all 0.2s ease;
	}

	.textarea:focus {
		border-color: var(--ym-brand);
		background-color: #fff;
		outline: none;
	}

	.placeholder {
		color: var(--ym-muted);
		font-size: 28rpx;
	}

	.region-picker {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.region-text {
		font-size: 28rpx;
		color: var(--ym-ink);
	}

	.arrow-icon {
		font-size: 24rpx;
		color: var(--ym-muted);
	}

	.default-item {
		justify-content: space-between;
	}

	.switch-container {
		flex: 1;
		display: flex;
		justify-content: flex-end;
	}

	/* 地区选择器容器 */
	.picker-container {
		position: fixed;
		bottom: 0;
		left: 0;
		right: 0;
		z-index: 1000;
		background-color: #fff;
	}
	
	/* 选择器顶部操作栏 */
	.picker-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		height: 80rpx;
		padding: 0 30rpx;
		border-bottom: 1rpx solid var(--ym-line);
	}
	
	.picker-header .cancel-btn {
		font-size: 32rpx;
		color: var(--ym-muted);
	}
	
	.picker-header .confirm-btn {
		font-size: 32rpx;
		color: var(--ym-brand);
		font-weight: bold;
	}
	
	/* 选择器内容 */
	.picker-view {
		height: 500rpx;
		background-color: #fff;
	}

	.picker-item {
		height: 80rpx;
		line-height: 80rpx;
		text-align: center;
		font-size: 28rpx;
	}

	.picker-mask {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: var(--ym-mask);
		z-index: 999;
	}
	
	/* 底部保存按钮 */
	.bottom-save-bar {
		position: fixed;
		bottom: 0;
		left: 0;
		right: 0;
		height: 100rpx;
		background-color: #fff;
		display: flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 -2rpx 10rpx rgba(0, 0, 0, 0.05);
		z-index: 100;
	}
	
	.save-btn {
		width: 90%;
		height: 70rpx;
		line-height: 70rpx;
		background-color: var(--ym-brand);
		color: #fff;
		border-radius: 35rpx;
		font-size: 30rpx;
		border: none;
		box-shadow: none;
	}
	
	.save-btn:active {
		transform: scale(0.98);
		background-color: var(--ym-brand-strong);
	}

	.save-btn[disabled] {
		opacity: 0.65;
	}
</style>

<style scoped>
.address-edit {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 0 0 calc(132rpx + env(safe-area-inset-bottom));
  color: var(--ym-ink);
  background: var(--ym-paper);
}

.form-content {
  margin-top: 0;
  overflow: hidden;
  border: 0;
  border-radius: 0;
  background: var(--ym-surface);
}

.form-item {
  position: relative;
  min-height: 96rpx;
  box-sizing: border-box;
  padding: 24rpx 32rpx;
  border-bottom: 0;
  align-items: stretch;
  flex-direction: column;
  gap: 14rpx;
}

.form-item:not(:last-child)::after {
  position: absolute;
  right: 32rpx;
  bottom: 0;
  left: 32rpx;
  height: 1rpx;
  background: var(--ym-line);
  content: '';
}

.label,
.region-text,
.input,
.textarea {
  color: var(--ym-ink);
}

.label {
  width: auto;
  flex-shrink: 0;
  white-space: nowrap;
}

.input,
.textarea,
.region-picker {
  width: 100%;
  box-sizing: border-box;
}

.textarea {
  min-height: 160rpx;
  height: 160rpx;
  padding: 20rpx;
  line-height: 1.55;
}

.region-picker {
  min-height: 72rpx;
  padding: 0 20rpx;
  border-radius: 18rpx;
  background: var(--ym-surface-subtle);
}

.default-item {
  align-items: center;
  flex-direction: row;
  gap: 20rpx;
}

.required {
  color: var(--ym-price);
}

.input,
.textarea {
  border-color: transparent;
  border-radius: 18rpx;
  background: var(--ym-surface-subtle);
}

.input:focus,
.textarea:focus {
  border-color: var(--ym-brand);
}

.picker-header .confirm-btn {
  color: var(--ym-brand);
}

.bottom-save-bar {
  min-height: 0;
  height: auto;
  box-sizing: border-box;
  padding: 18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--ym-line);
  box-shadow: none;
}

.save-btn {
  width: 100%;
  height: 88rpx;
  color: #fff;
  border-radius: 20rpx;
  background: var(--ym-brand);
  box-shadow: none;
  line-height: 88rpx;
}

/* 新增/编辑地址与地址列表共用白色主页面和轻量分隔。 */
.address-edit {
  background: var(--ym-surface);
}

.form-content {
  padding: 28rpx 32rpx 32rpx;
  border-bottom: 0;
}

.form-item {
  min-height: 0;
  padding: 0;
  gap: 12rpx;
}

.form-item + .form-item {
  margin-top: 28rpx;
}

.form-item:not(:last-child)::after {
  display: none;
}

.required {
  margin-right: 4rpx;
  font-size: 28rpx;
  line-height: 1;
}

.default-checkbox {
  position: relative;
  display: flex;
  width: 44rpx;
  height: 44rpx;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  border: 1rpx solid var(--ym-line-strong);
  border-radius: 10rpx;
  background: #fff;
}

.default-checkbox.is-active {
  border-color: var(--ym-brand);
  background: var(--ym-brand);
}
</style>
