// utils/api.js
import { getToken, handleAuthFailure } from './auth.js';
import { BASE_API } from './config.js';

function createRequestHeader(includeContentType = true, extraHeaders = {}) {
  const header = {}
  if (includeContentType) {
    header['Content-Type'] = 'application/json'
  }
  const token = getToken()
  if (token) {
    header.Authorization = `Bearer ${token}`
  }
  return { ...header, ...extraHeaders }
}

// 后端 @Idempotent 仅接受 UUID 格式；兼容没有 Web Crypto 的小程序运行环境。
export function createIdempotencyKey() {
  const bytes = new Uint8Array(16)
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes)
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256)
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

// Function to fetch product category tree
export const fetchProductCategoryTree = (shopId = '') => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/productCategory/${shopId ? 'shopTree' : 'tree'}`,
      method: 'GET',
      data: shopId ? { shopId } : {},
      header: createRequestHeader(),
      success: (res) => {
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || 'Failed to fetch category data'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 查询店铺详情
export const fetchShopDetail = (shopId) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/shop/detail`,
      method: 'GET',
      data: { shopId },
      success: (res) => {
        if (res.statusCode === 200 && res.data && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error((res.data && res.data.message) || '获取店铺信息失败'));
        }
      },
      fail: reject
    });
  });
};

// 分页查询店铺
export const fetchShops = (params = {}) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/shop/query`,
      method: 'GET',
      data: compactQueryParams(params),
      success: (res) => {
        if (res.statusCode === 200 && res.data && res.data.code === 0) {
          resolve(res.data.data)
        } else {
          reject(new Error((res.data && res.data.message) || '获取店铺列表失败'))
        }
      },
      fail: reject
    })
  })
}

// 分页查询店铺商品
export const fetchShopProducts = (shopId, current = 1, size = 10, filters = {}) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/shop/product/query`,
      method: 'GET',
      data: compactQueryParams({ shopId, current, size, ...filters }),
      success: (res) => {
        if (res.statusCode === 200 && res.data && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error((res.data && res.data.message) || '获取店铺商品失败'));
        }
      },
      fail: reject
    });
  });
};

// 查询店铺Banner
export const fetchShopBanners = (shopId) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/shop/banner/query`,
      method: 'GET',
      data: { shopId },
      success: (res) => {
        if (res.statusCode === 200 && res.data && res.data.code === 0) {
          resolve(res.data.data || [])
        } else {
          reject(new Error((res.data && res.data.message) || '获取店铺Banner失败'))
        }
      },
      fail: reject
    })
  })
}

// 查询店铺可领取优惠券
export const fetchShopCoupons = (shopId, size = 3) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/coupon/centerList`,
      method: 'GET',
      data: { shopId, current: 1, size },
      header: createRequestHeader(),
      success: (res) => {
        if (res.statusCode === 200 && res.data && res.data.code === 0) {
          resolve(res.data.data?.records || [])
        } else {
          reject(new Error((res.data && res.data.message) || '获取店铺优惠券失败'))
        }
      },
      fail: reject
    })
  })
}

// 领取店铺优惠券
export const receiveShopCoupon = (couponId) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/coupon/receive`,
      method: 'POST',
      data: { id: couponId },
      header: createRequestHeader(),
      success: (res) => {
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure()
          reject(new Error('AUTH_401'))
        } else if (res.statusCode === 200 && res.data && res.data.code === 0) {
          resolve(res.data)
        } else {
          reject(new Error((res.data && res.data.message) || '领取失败'))
        }
      },
      fail: reject
    })
  })
}

// 生成支付信息接口
export const genPayInfo = (orderId) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/order/genPayInfo`,
      method: 'POST',
      header: createRequestHeader(),
      data: {
        orderId: orderId
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '生成支付信息失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

export const fetchMockPayConfig = () => new Promise((resolve, reject) => {
  uni.request({
    url: `${BASE_API}/app/order/mockPayConfig`,
    method: 'GET',
    header: createRequestHeader(),
    success: (res) => {
      if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
        handleAuthFailure()
        reject(new Error('AUTH_401'))
        return
      }
      if (res.statusCode === 200 && res.data.code === 0) resolve(res.data.data)
      else reject(new Error(res.data.message || '获取模拟支付配置失败'))
    },
    fail: reject
  })
})

export const mockPayOrder = (orderId) => new Promise((resolve, reject) => {
  uni.request({
    url: `${BASE_API}/app/order/mockPay`,
    method: 'POST',
    header: createRequestHeader(),
    data: { orderId },
    success: (res) => {
      if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
        handleAuthFailure()
        reject(new Error('AUTH_401'))
        return
      }
      if (res.statusCode === 200 && res.data.code === 0) resolve(res.data.data)
      else reject(new Error(res.data.message || '模拟支付失败'))
    },
    fail: reject
  })
})

// 获取支付信息接口（与genPayInfo功能相同，用于兼容旧代码）
export const fetchPaymentInfo = (orderId) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/order/genPayInfo`,
      method: 'POST',
      header: createRequestHeader(),
      data: {
        orderId: orderId
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '获取支付信息失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 查询订单支付结果接口（用于支付状态轮询）
export const queryPayOrderInfo = (orderNo) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/order/queryPayOrderInfo?orderNo=${orderNo}`,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '查询订单支付结果失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 查询支付结果接口（新的接口，使用不同的URL）
export const queryPayResult = (orderId) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/order/queryPayResult?orderId=${orderId}`,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '查询支付结果失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// Function to fetch cart items
export const fetchCartItems = () => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/cartItem/query`,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || 'Failed to fetch cart data'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// Function to fetch order preview data
export const fetchOrderPreview = (items, addressId = null) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/order/preview`,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      data: {
        items: items,
        ...(addressId ? { addressId } : {})
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || 'Failed to fetch order preview data'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// Function to submit order
export const submitOrder = (data, idempotencyKey = createIdempotencyKey(), extraHeaders = {}) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/order/submit`,
      method: 'POST',
      header: createRequestHeader(true, { 'Idempotency-Key': idempotencyKey, ...extraHeaders }),
      data: data,
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data);
        } else {
          reject(new Error(res.data.message || 'Failed to submit order'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// Function to update cart item quantity
export const updateCartItemQuantity = (id, quantity) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/cartItem/update`,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      data: {
        id: id,
        quantity: quantity
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data);
        } else {
          reject(new Error(res.data.message || 'Failed to update cart item quantity'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// Function to delete cart items
export const deleteCartItems = (ids) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/cartItem/delete`,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      data: ids,
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data);
        } else {
          reject(new Error(res.data.message || 'Failed to delete cart items'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// Function to fetch personal order counts
export const fetchOrderCounts = () => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/order/count`,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || 'Failed to fetch order counts'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// Function to fetch order list
export const fetchOrderList = (aggreStatus, page = 1, size = 10, conditions = '') => {
  return new Promise((resolve, reject) => {
    const params = {};
    if (conditions) {
      params.conditions_ = conditions;
    }
    
    // 如果指定了聚合状态，则添加到参数中
    if (aggreStatus && aggreStatus !== 0) {
      params.aggreStatus = aggreStatus;
    }
    
    // 添加分页参数
    params.current = page;
    params.size = size;
    
    uni.request({
      url: `${BASE_API}/app/order/query`,
      method: 'GET',
      data: params,
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || 'Failed to fetch order list'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 地址相关API接口
// 创建地址
export const createAddress = (addressData) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/memberAddress/create`,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      data: addressData,
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data);
        } else {
          reject(new Error(res.data.message || '创建地址失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 查询地址列表
export const queryAddressList = (params) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/memberAddress/query`,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      data: params,
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '查询地址列表失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 获取地址详情
export const getAddressDetail = (id) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/memberAddress/detail?id=${id}`,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '获取地址详情失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 更新地址
export const updateAddress = (addressData) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/memberAddress/update`,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      data: addressData,
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data);
        } else {
          reject(new Error(res.data.message || '更新地址失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 删除地址
export const deleteAddress = (id) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/memberAddress/delete`,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      data: { id },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data);
        } else {
          reject(new Error(res.data.message || '删除地址失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 查询省份列表
export const fetchProvinces = () => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/area/province/query`,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '查询省份列表失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 查询城市列表
export const fetchCities = (provinceCode) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/area/city/query?provinceCode=${provinceCode}`,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '查询城市列表失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 查询区县列表
export const fetchDistricts = (cityCode) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/area/district/query?cityCode=${cityCode}`,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '查询区县列表失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 确认收货
export const confirmReceive = (orderId) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/order/confirmReceive`,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      data: {
        orderId: orderId
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '确认收货失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 取消订单
export const cancelOrder = (orderId) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/order/cancel`,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      data: {
        id: orderId
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '取消订单失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 申请退款
export const applyRefund = (payload) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/order/applyRefund`,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      data: payload,
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '申请退款失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 回填退货物流（退货退款且商家已同意后）
export const submitReturnLogistics = (payload) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/order/submitReturnLogistics`,
      method: 'POST',
      header: createRequestHeader(),
      data: payload,
      success: (res) => {
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure()
          reject(new Error('AUTH_401'))
          return
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data)
        } else {
          reject(new Error(res.data.message || '提交退货物流失败'))
        }
      },
      fail: reject
    })
  })
}

// 获取订单详情
export const fetchOrderDetail = (orderId) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/order/detail?orderId=${orderId}`,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '获取订单详情失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 查询物流信息
export const queryTracking = (orderId) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/order/queryTracking?orderId=${orderId}`,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '查询物流信息失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 提交评价
export const submitReview = (data) => {
  return new Promise((resolve, reject) => {
    // 构建请求数据
    const requestData = {
      orderId: data.orderId,
      descriptionRating: data.descriptionRating,
      deliveryRating: data.deliveryRating,
      serviceRating: data.serviceRating,
      isAnonymous: data.isAnonymous,
      items: data.items
    };
    
    uni.request({
      url: `${BASE_API}/app/review/publish`,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      data: requestData,
      success: (res) => {
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data);
        } else {
          reject(new Error(res.data.message || '评价失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 上传图片
export const uploadImage = (filePath, scene = 'APP_IMAGE') => {
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: `${BASE_API}/app/storage/upload`,
      filePath: filePath,
      name: 'file',
      formData: { scene },
      header: createRequestHeader(false),
      success: (res) => {
        if (res.statusCode === 401 || (JSON.parse(res.data) && JSON.parse(res.data).code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200) {
          const response = JSON.parse(res.data);
          if (response.code === 0) {
            // 返回fileKey值
            resolve(response.data.fileKey);
          } else {
            reject(new Error(response.message || '上传失败'));
          }
        } else {
          reject(new Error('上传失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 提交意见反馈
export const submitFeedback = (data) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/feedback/submit`,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      data,
      success: (res) => {
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure()
          reject(new Error('AUTH_401'))
          return
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data)
        } else {
          reject(new Error(res.data.message || '提交反馈失败'))
        }
      },
      fail: reject
    })
  })
}

// 查询我的反馈
export const fetchFeedbackList = (current = 1, size = 20) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/feedback/query?current=${current}&size=${size}`,
      method: 'GET',
      header: { 'Authorization': `Bearer ${getToken()}` },
      success: (res) => {
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure()
          reject(new Error('AUTH_401'))
          return
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data)
        } else {
          reject(new Error(res.data.message || '获取反馈记录失败'))
        }
      },
      fail: reject
    })
  })
}

// 查询关于我们内容
export const fetchAboutContent = () => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/content/about`,
      method: 'GET',
      success: (res) => {
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data || '')
        } else {
          reject(new Error(res.data.message || '获取关于我们内容失败'))
        }
      },
      fail: reject
    })
  })
}

// 查询服务协议与隐私政策
export const fetchLegalContent = () => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/content/legal`,
      method: 'GET',
      success: (res) => {
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data || {})
        } else {
          reject(new Error(res.data.message || '获取服务协议与隐私政策失败'))
        }
      },
      fail: reject
    })
  })
}

// 记录当前登录会员同意的协议版本
export const recordLegalConsent = (docType, docVersionId, versionNo) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/legal/consent`,
      method: 'POST',
      header: createRequestHeader(),
      data: { docType, docVersionId, versionNo },
      success: (res) => {
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve()
        } else {
          reject(new Error(res.data.message || '记录协议同意失败'))
        }
      },
      fail: reject
    })
  })
}

// 登录或注册成功后记录服务协议与隐私政策同意
export const recordAcceptedLegalDocuments = async () => {
  const content = await fetchLegalContent()
  const documents = [
    ['SERVICE_AGREEMENT', content.serviceAgreementVersionId, content.serviceAgreementVersionNo],
    ['PRIVACY_POLICY', content.privacyPolicyVersionId, content.privacyPolicyVersionNo]
  ].filter(([, id]) => Boolean(id))
  await Promise.all(documents.map(([type, id, versionNo]) => recordLegalConsent(type, id, versionNo)))
}

// 获取商品评价列表
export const fetchProductReviews = (productId, params) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/review/list?spuId=${productId}`,
      method: 'GET',
      data: params,
      header: createRequestHeader(),
      success: (res) => {
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data)
        } else {
          reject(new Error(res.data?.message || '获取评价失败'))
        }
      },
      fail: reject
    });
  });
};

// 获取商品评价概览（用于详情页展示）
export const fetchReviewSummary = (productId) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/review/summary?spuId=${productId}`,
      method: 'GET',
      header: createRequestHeader(false),
      success: (res) => {
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data)
        } else {
          reject(new Error(res.data?.message || '获取评价摘要失败'))
        }
      },
      fail: reject
    })
  })
};

// 回复商品评价
export const replyProductReview = (data) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/review/reply`,
      method: 'POST',
      data,
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      success: (res) => {
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data)
        } else {
          reject(new Error(res.data?.message || '回复失败'))
        }
      },
      fail: reject
    })
  })
}

// 获取订单评价详情
export const fetchOrderReviewDetail = (orderId) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/review/orderDetail?orderId=${orderId}`,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${getToken()}`
      },
      success: (res) => {
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data)
        } else {
          reject(new Error(res.data?.message || '获取评价详情失败'))
        }
      },
      fail: reject
    })
  })
}

// 获取用户信息
export const fetchUserDetail = () => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/member/detail`,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '获取用户信息失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};

// 获取会员等级列表
export const fetchMemberLevels = () => requestWithAuth('/app/member/level/list')

// 获取会员成长值流水
export const fetchGrowthLedger = (params = {}) => requestWithAuth('/app/member/growthLedger', {
  current: 1,
  size: 10,
  ...params
})

// 获取积分概览
export const fetchPointsOverview = () => requestWithAuth('/app/memberPoints/overview')

// 获取积分流水
export const fetchPointsLedger = (params) => requestWithAuth('/app/memberPoints/ledger', params)

// 获取积分规则
export const fetchPointsRules = () => requestWithAuth('/app/memberPoints/rules')

// 获取积分商品分类
export const fetchPointsMallCategories = () => requestWithAuth('/app/pointsMall/categories')

// 获取积分商品列表
export const fetchPointsMallProducts = (params) => requestWithAuth('/app/pointsMall/products', params)

// 获取积分商品详情
export const fetchPointsMallDetail = (id) => requestWithAuth('/app/pointsMall/detail', { id })

// 获取积分商品规格
export const fetchPointsMallSkus = (spuId) => requestWithAuth('/app/pointsMall/skus', { spuId })

// 获取积分订单列表
export const fetchPointsOrders = (params) => requestWithAuth('/app/pointsMall/orders', params)

// 获取积分订单详情
export const fetchPointsOrderDetail = (id) => requestWithAuth('/app/pointsMall/order/detail', { id })

// 兑换积分商品
export const exchangePointsProduct = (data) => requestWithAuth('/app/pointsMall/exchange', data, 'POST')

// 取消积分订单
export const cancelPointsOrder = (id) => requestWithAuth(`/app/pointsMall/cancel?id=${encodeURIComponent(id)}`, {}, 'POST')

// 确认收货
export const confirmPointsOrder = (id) => requestWithAuth(`/app/pointsMall/confirm?id=${encodeURIComponent(id)}`, {}, 'POST')

function requestWithAuth(path, data = {}, method = 'GET') {
  const requestData = method === 'GET' ? compactQueryParams(data) : data
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}${path}`,
      method,
      data: requestData,
      header: createRequestHeader(),
      success: (res) => {
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure()
          reject(new Error('AUTH_401'))
          return
        }
        if (res.statusCode === 200 && res.data.code === 0) resolve(res.data.data)
        else reject(new Error(res.data?.message || '请求失败'))
      },
      fail: reject
    })
  })
}

// uni.request 在部分运行端会把 undefined 序列化成字符串，后端数值参数会因此转换失败。
function compactQueryParams(params) {
  const result = {}
  Object.keys(params || {}).forEach((key) => {
    const value = params[key]
    if (value !== undefined && value !== null && value !== '') {
      result[key] = value
    }
  })
  return result
}

// 更新个人信息
export const updateProfile = (data) => {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/member/updateProfile`,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      data: data,
      success: (res) => {
        // 全局认证失败处理
        if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
          handleAuthFailure();
          reject(new Error('AUTH_401'));
          return;
        }
        if (res.statusCode === 200 && res.data.code === 0) {
          resolve(res.data.data);
        } else {
          reject(new Error(res.data.message || '更新个人信息失败'));
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
};
