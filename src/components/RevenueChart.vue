<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Chart from 'chart.js/auto'
import { formatVnd } from '../services/cartService'

const props = defineProps({
  orders: {
    type: Array,
    default: () => [],
  },
})

const barCanvasRef = ref(null)
const doughnutCanvasRef = ref(null)

let barChartInstance = null
let doughnutChartInstance = null

/**
 * Kiểm tra đơn hàng đã ghi nhận doanh thu thực (đã thanh toán hoặc hoàn thành).
 */
const isPaidOrDone = (order) =>
  order.paymentStatus === 'paid' ||
  order.status === 'Đã thanh toán' ||
  order.status === 'Hoàn thành'

/**
 * Tính toán các chỉ số tổng quan doanh thu trực tiếp từ danh sách orders.
 */
const metrics = computed(() => {
  const validOrders = props.orders.filter((o) => o.status !== 'Đã hủy')
  const paidOrders = validOrders.filter(isPaidOrDone)
  const pendingOrders = validOrders.filter((o) => !isPaidOrDone(o))

  const realizedRevenue = paidOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0)
  const pendingRevenue = pendingOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0)
  const averageOrder = validOrders.length
    ? Math.round((realizedRevenue + pendingRevenue) / validOrders.length)
    : 0
  const cancelledCount = props.orders.filter((o) => o.status === 'Đã hủy').length

  return {
    realizedRevenue,
    pendingRevenue,
    averageOrder,
    paidCount: paidOrders.length,
    cancelledCount,
    totalValid: validOrders.length,
  }
})

/**
 * Gom doanh thu 7 ngày gần nhất từ orders để cung cấp dữ liệu cho Chart.js Bar Chart.
 */
const chartSeries = computed(() => {
  const byDay = new Map()

  for (const order of props.orders) {
    if (order.status === 'Đã hủy') continue
    const dateObj = order.createdAt ? new Date(order.createdAt) : new Date()
    if (Number.isNaN(dateObj.getTime())) continue

    const key = dateObj.toISOString().slice(0, 10)
    if (!byDay.has(key)) {
      byDay.set(key, {
        key,
        label: `${String(dateObj.getDate()).padStart(2, '0')}/${String(dateObj.getMonth() + 1).padStart(2, '0')}`,
        paid: 0,
        pending: 0,
        count: 0,
      })
    }
    const bucket = byDay.get(key)
    const amount = Number(order.total) || 0
    if (isPaidOrDone(order)) {
      bucket.paid += amount
    } else {
      bucket.pending += amount
    }
    bucket.count += 1
  }

  const today = new Date()
  for (let offset = 5; offset >= 0; offset -= 1) {
    const d = new Date(today)
    d.setDate(today.getDate() - offset)
    const key = d.toISOString().slice(0, 10)
    if (!byDay.has(key)) {
      byDay.set(key, {
        key,
        label: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`,
        paid: 0,
        pending: 0,
        count: 0,
      })
    }
  }

  return Array.from(byDay.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(-7)
})

/**
 * Thống kê tỷ trọng doanh thu theo phương thức thanh toán từ orders cho Doughnut Chart.
 */
const paymentBreakdown = computed(() => {
  const valid = props.orders.filter((o) => o.status !== 'Đã hủy')
  const sepayTotal = valid
    .filter((o) => o.paymentMethod === 'sepay_qr')
    .reduce((sum, o) => sum + (Number(o.total) || 0), 0)
  const codTotal = valid
    .filter((o) => o.paymentMethod !== 'sepay_qr')
    .reduce((sum, o) => sum + (Number(o.total) || 0), 0)

  return {
    sepayTotal,
    codTotal,
  }
})

/**
 * Hủy và vẽ lại biểu đồ cột doanh thu & biểu đồ tròn phương thức thanh toán bằng Chart.js.
 */
const renderCharts = () => {
  if (barChartInstance) {
    barChartInstance.destroy()
    barChartInstance = null
  }
  if (doughnutChartInstance) {
    doughnutChartInstance.destroy()
    doughnutChartInstance = null
  }

  if (barCanvasRef.value) {
    const labels = chartSeries.value.map((d) => d.label)
    const paidData = chartSeries.value.map((d) => d.paid)
    const pendingData = chartSeries.value.map((d) => d.pending)

    barChartInstance = new Chart(barCanvasRef.value, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Đã thanh toán / Hoàn thành',
            data: paidData,
            backgroundColor: '#16a34a',
            borderRadius: 0,
          },
          {
            label: 'Chờ thanh toán / Đang xử lý',
            data: pendingData,
            backgroundColor: '#93c5fd',
            borderRadius: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 12,
              font: { size: 12 },
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${formatVnd(ctx.parsed.y || 0)}`,
              footer: (items) => {
                const idx = items[0]?.dataIndex ?? 0
                const day = chartSeries.value[idx]
                return day ? `Số đơn: ${day.count} • Tổng ngày: ${formatVnd(day.paid + day.pending)}` : ''
              },
            },
          },
        },
        scales: {
          x: {
            stacked: true,
            grid: { display: false },
          },
          y: {
            stacked: true,
            beginAtZero: true,
            ticks: {
              callback: (value) => formatVnd(value),
            },
          },
        },
      },
    })
  }

  if (doughnutCanvasRef.value) {
    const { sepayTotal, codTotal } = paymentBreakdown.value
    const hasData = sepayTotal + codTotal > 0

    doughnutChartInstance = new Chart(doughnutCanvasRef.value, {
      type: 'doughnut',
      data: {
        labels: hasData ? ['Chuyển khoản SePay QR', 'Thanh toán COD'] : ['Chưa có doanh thu'],
        datasets: [
          {
            data: hasData ? [sepayTotal, codTotal] : [1],
            backgroundColor: hasData ? ['#2563eb', '#16a34a'] : ['#e5e7eb'],
            borderWidth: 1,
            borderColor: '#ffffff',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 12,
              font: { size: 12 },
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) =>
                hasData ? `${ctx.label}: ${formatVnd(ctx.parsed || 0)}` : 'Chưa có đơn hàng hợp lệ',
            },
          },
        },
      },
    })
  }
}

onMounted(() => {
  renderCharts()
})

watch(
  () => props.orders,
  () => {
    renderCharts()
  },
  { deep: true },
)

onBeforeUnmount(() => {
  if (barChartInstance) barChartInstance.destroy()
  if (doughnutChartInstance) doughnutChartInstance.destroy()
})
</script>

<template>
  <section class="revenue-panel" aria-label="Biểu đồ doanh thu">
    <div class="revenue-header">
      <div>
        <span class="revenue-kicker">THỐNG KÊ DOANH THU (CHART.JS)</span>
        <h2>Biểu đồ doanh thu từ dữ liệu đơn hàng</h2>
      </div>
      <span class="revenue-order-badge">{{ metrics.totalValid }} đơn hợp lệ</span>
    </div>

    <div class="revenue-kpi-grid">
      <article class="kpi-card">
        <span>Doanh thu thực thu</span>
        <strong class="is-green">{{ formatVnd(metrics.realizedRevenue) }}</strong>
        <small>{{ metrics.paidCount }} đơn đã thanh toán</small>
      </article>
      <article class="kpi-card">
        <span>Doanh thu chờ thu</span>
        <strong class="is-blue">{{ formatVnd(metrics.pendingRevenue) }}</strong>
        <small>Đơn COD / đang xử lý</small>
      </article>
      <article class="kpi-card">
        <span>Giá trị TB / đơn</span>
        <strong>{{ formatVnd(metrics.averageOrder) }}</strong>
        <small>{{ metrics.totalValid }} đơn hợp lệ</small>
      </article>
      <article class="kpi-card">
        <span>Đơn đã hủy</span>
        <strong class="is-red">{{ metrics.cancelledCount }} đơn</strong>
        <small>Không tính vào doanh thu</small>
      </article>
    </div>

    <div class="revenue-body">
      <div class="chart-box">
        <h3>Doanh thu theo ngày (7 ngày gần nhất)</h3>
        <div class="chart-canvas-wrap">
          <canvas ref="barCanvasRef" aria-label="Biểu đồ cột doanh thu theo ngày"></canvas>
        </div>
      </div>

      <div class="payment-split-box">
        <h3>Tỷ trọng theo phương thức thanh toán</h3>
        <div class="doughnut-canvas-wrap">
          <canvas ref="doughnutCanvasRef" aria-label="Biểu đồ tròn phương thức thanh toán"></canvas>
        </div>
        <div class="split-summary">
          <div>
            <span>SePay QR</span>
            <strong>{{ formatVnd(paymentBreakdown.sepayTotal) }}</strong>
          </div>
          <div>
            <span>COD</span>
            <strong>{{ formatVnd(paymentBreakdown.codTotal) }}</strong>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.revenue-panel {
  padding: 22px 24px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.revenue-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.revenue-kicker {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #2563eb;
  margin-bottom: 4px;
}

.revenue-header h2 {
  margin: 0;
  font-size: 20px;
  color: #111827;
}

.revenue-order-badge {
  padding: 5px 10px;
  border: 1px solid #d1d5db;
  background: #f9fafb;
  font-size: 12px;
  font-weight: 700;
  color: #111827;
}

.revenue-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.kpi-card {
  padding: 14px;
  border: 1px solid #e5e7eb;
  background: #f9fafb;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kpi-card span {
  font-size: 12px;
  color: #6b7280;
}

.kpi-card strong {
  font-size: 20px;
  color: #111827;
}

.kpi-card strong.is-green {
  color: #15803d;
}

.kpi-card strong.is-blue {
  color: #1d4ed8;
}

.kpi-card strong.is-red {
  color: #dc2626;
}

.kpi-card small {
  font-size: 11.5px;
  color: #6b7280;
}

.revenue-body {
  display: grid;
  grid-template-columns: 1.8fr 1fr;
  gap: 16px;
}

.chart-box,
.payment-split-box {
  padding: 16px;
  border: 1px solid #e5e7eb;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.chart-box h3,
.payment-split-box h3 {
  margin: 0;
  font-size: 14.5px;
  color: #111827;
}

.chart-canvas-wrap {
  position: relative;
  height: 260px;
}

.doughnut-canvas-wrap {
  position: relative;
  height: 200px;
}

.split-summary {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid #e5e7eb;
}

.split-summary > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
}

.split-summary span {
  font-size: 11.5px;
  color: #6b7280;
}

.split-summary strong {
  font-size: 13.5px;
  color: #111827;
}

@media (max-width: 960px) {
  .revenue-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .revenue-body {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 540px) {
  .revenue-kpi-grid {
    grid-template-columns: 1fr;
  }
}
</style>
