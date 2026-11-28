<script setup>
import { computed } from 'vue'

const props = defineProps({
  user: {
    type: Object,
    required: true,
  },
  notice: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['logout'])

const userInitial = computed(() => {
  const name = props.user?.fullName?.trim()
  return name ? name.charAt(0).toUpperCase() : 'U'
})

const providerInfo = computed(() => {
  const provider = props.user?.provider
  if (provider === 'facebook') {
    return { label: 'Facebook', badgeClass: 'is-facebook' }
  }
  if (provider === 'google') {
    return { label: 'Google', badgeClass: 'is-google' }
  }
  return { label: 'Email & Mật khẩu', badgeClass: 'is-local' }
})
</script>

<template>
  <section class="home-shell">
    <header class="home-navbar">
      <div class="home-brand">
        <span class="home-brand-dot" aria-hidden="true"></span>
        <span>Trang chính</span>
      </div>

      <div class="home-user-bar">
        <div class="home-avatar-sm">
          <img
            v-if="user.avatarUrl"
            :src="user.avatarUrl"
            :alt="user.fullName"
            class="avatar-img"
            referrerpolicy="no-referrer"
          />
          <span v-else>{{ userInitial }}</span>
        </div>
        <div class="home-user-text">
          <strong>{{ user.fullName }}</strong>
          <small>{{ user.email }}</small>
        </div>
        <button type="button" class="home-logout-btn" @click="emit('logout')">
          Đăng xuất
        </button>
      </div>
    </header>

    <Transition name="alert-pop">
      <div v-if="notice" class="alert alert-success">{{ notice }}</div>
    </Transition>

    <div class="home-hero">
      <div class="home-hero-avatar">
        <img
          v-if="user.avatarUrl"
          :src="user.avatarUrl"
          :alt="user.fullName"
          class="avatar-img"
          referrerpolicy="no-referrer"
        />
        <span v-else>{{ userInitial }}</span>
      </div>
      <div class="home-hero-content">
        <span class="provider-badge" :class="providerInfo.badgeClass">
          Đăng nhập qua {{ providerInfo.label }}
        </span>
        <h1>Chào mừng, {{ user.fullName }}!</h1>
        <p>Bạn đã đăng nhập thành công và được chuyển đến trang chính của hệ thống.</p>
      </div>
    </div>

    <div class="home-grid">
      <article class="home-stat-card">
        <span class="stat-label">Trạng thái tài khoản</span>
        <strong class="stat-value stat-active">Đang hoạt động</strong>
        <p class="stat-desc">Phiên đăng nhập đã được lưu an toàn trên trình duyệt.</p>
      </article>

      <article class="home-stat-card">
        <span class="stat-label">Phương thức đăng nhập</span>
        <strong class="stat-value">{{ providerInfo.label }}</strong>
        <p class="stat-desc">Email liên kết: {{ user.email }}</p>
      </article>

      <article class="home-stat-card">
        <span class="stat-label">Mã người dùng</span>
        <strong class="stat-value">#{{ user.id }}</strong>
        <p class="stat-desc">Tài khoản sẵn sàng sử dụng đầy đủ các tính năng.</p>
      </article>
    </div>
  </section>
</template>

