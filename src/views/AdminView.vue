<script setup>
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import CartDrawer from '../components/CartDrawer.vue'
import OrderStatusPage from '../components/OrderStatusPage.vue'
import RevenueChart from '../components/RevenueChart.vue'
import StoreHeader from '../components/StoreHeader.vue'
import { useAuthStore } from '../stores/authStore'
import { useShopStore } from '../stores/shopStore'

const authStore = useAuthStore()
const shopStore = useShopStore()

const { currentUser } = storeToRefs(authStore)
const { allOrders } = storeToRefs(shopStore)

onMounted(() => {
  shopStore.loadShopData(currentUser.value?.id || '')
})
</script>

<template>
  <section class="home-shell">
    <StoreHeader />

    <div class="home-main">
      <RevenueChart :orders="allOrders" />
      <OrderStatusPage default-scope="all" />
    </div>

    <CartDrawer />
  </section>
</template>
