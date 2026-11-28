<script setup>
defineProps({
  disabled: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['select-provider'])
</script>

<template>
  <div class="social-auth">
    <div class="social-divider">
      <span>Hoặc tiếp tục với</span>
    </div>

    <div class="social-buttons">
      <button
        type="button"
        class="social-btn social-btn-facebook"
        :disabled="disabled"
        @click="emit('select-provider', 'facebook')"
      >
        <svg class="social-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#1877F2"
            d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073c0 6.026 4.388 11.022 10.125 11.927v-8.437H7.078v-3.49h3.047V9.412c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.514c-1.491 0-1.956.93-1.956 1.886v2.266h3.328l-.532 3.49h-2.796V24C19.612 23.095 24 18.1 24 12.073Z"
          />
        </svg>
        <span>Facebook</span>
      </button>

      <button
        type="button"
        class="social-btn social-btn-google"
        :disabled="disabled"
        @click="emit('select-provider', 'google')"
      >
        <svg class="social-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M12 5.04c1.94 0 3.68.67 5.05 1.98l3.77-3.77C18.54 1.14 15.5 0 12 0 7.31 0 3.25 2.69 1.27 6.62l4.39 3.41C6.7 6.91 9.14 5.04 12 5.04Z"
          />
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.51h6.45c-.28 1.49-1.12 2.75-2.38 3.6l3.69 2.86c2.16-1.99 3.73-4.92 3.73-8.7Z"
          />
          <path
            fill="#FBBC05"
            d="M5.66 14.97a7.2 7.2 0 0 1 0-4.94L1.27 6.62a12 12 0 0 0 0 10.76l4.39-3.41Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.69-2.86c-1.07.72-2.45 1.15-4.26 1.15-2.86 0-5.3-1.87-6.34-4.41l-4.39 3.41C3.25 21.31 7.31 24 12 24Z"
          />
        </svg>
        <span>Google</span>
      </button>
    </div>
  </div>
</template>

