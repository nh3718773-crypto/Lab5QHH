<script setup>
defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true },
  modelValue: { type: String, required: true },
  placeholder: { type: String, default: 'Nhập mật khẩu' },
  autocomplete: { type: String, default: 'current-password' },
  visible: { type: Boolean, default: false },
  showToggle: { type: Boolean, default: true },
  icon: { type: String, default: 'lock' },
})

const emit = defineEmits(['update:modelValue', 'toggle-visible'])
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <div class="input-wrap" :class="{ 'has-action': showToggle }">
      <svg
        v-if="icon === 'shield'"
        class="input-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
      >
        <path d="M9 12.75 11.25 15 15 9.75" />
        <path d="M12 3 4 7v5c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10V7l-8-4Z" />
      </svg>
      <svg
        v-else
        class="input-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
      >
        <rect x="5" y="11" width="14" height="10" rx="2.5" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>

      <input
        :id="id"
        :value="modelValue"
        :type="visible ? 'text' : 'password'"
        :placeholder="placeholder"
        :autocomplete="autocomplete"
        required
        @input="emit('update:modelValue', $event.target.value)"
      />

      <button
        v-if="showToggle"
        type="button"
        class="toggle-btn"
        :title="visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
        :aria-label="visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
        @click="emit('toggle-visible')"
      >
        <svg v-if="visible" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M3 3l18 18" />
          <path d="M10.58 10.58A2 2 0 0 0 13.42 13.42" />
          <path d="M9.88 5.09A10.94 10.94 0 0 1 12 4.9c6.5 0 10 7.1 10 7.1a17.7 17.7 0 0 1-3.17 4.31" />
          <path d="M6.61 6.61A17.7 17.7 0 0 0 2 12s3.5 7.1 10 7.1a10.9 10.9 0 0 0 5.39-1.41" />
        </svg>
        <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </button>
    </div>
  </div>
</template>
