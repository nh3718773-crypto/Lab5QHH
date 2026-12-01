const SEPAY_API_BASE = '/sepay-api'

export function getSepayConfig() {
  const bankCode = (import.meta.env.VITE_SEPAY_BANK_CODE || '').trim()
  const accountNumber = (import.meta.env.VITE_SEPAY_ACCOUNT_NUMBER || '').trim()
  const accountName = (import.meta.env.VITE_SEPAY_ACCOUNT_NAME || '').trim()
  const apiToken = (import.meta.env.VITE_SEPAY_API_TOKEN || '').trim()

  return {
    bankCode: bankCode || 'MBBank',
    accountNumber: accountNumber || '0000000000',
    accountName: accountName || 'TECHSTORE DEMO',
    hasBankConfig: Boolean(bankCode && accountNumber),
    hasApiToken: Boolean(apiToken),
    apiToken,
  }
}

export function buildPaymentCode(orderId) {
  const clean = String(orderId || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
  return `DH${clean || Date.now()}`
}

export function buildSepayQrUrl({ amount, paymentCode }) {
  const { bankCode, accountNumber } = getSepayConfig()
  const params = new URLSearchParams({
    acc: accountNumber,
    bank: bankCode,
    amount: String(Math.round(Number(amount) || 0)),
    des: paymentCode,
    template: 'compact',
  })
  return `https://qr.sepay.vn/img?${params.toString()}`
}

export async function checkSepayTransaction({ amount, paymentCode }) {
  const { accountNumber, apiToken, hasApiToken, hasBankConfig } = getSepayConfig()

  if (!hasBankConfig) {
    throw new Error(
      'Chưa cấu hình VITE_SEPAY_BANK_CODE và VITE_SEPAY_ACCOUNT_NUMBER trong file .env.',
    )
  }

  if (!hasApiToken) {
    throw new Error('Chưa cấu hình VITE_SEPAY_API_TOKEN trong file .env để kiểm tra giao dịch tự động.')
  }

  const query = new URLSearchParams({
    limit: '20',
  })

  let response
  try {
    response = await fetch(`${SEPAY_API_BASE}/transactions?${query.toString()}`, {
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
    })
  } catch {
    throw new Error('Không thể kết nối tới SePay API.')
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data?.message || `SePay API trả về lỗi (${response.status}).`)
  }

  const transactions = Array.isArray(data?.data)
    ? data.data
    : Array.isArray(data?.transactions)
      ? data.transactions
      : []
  const expectedCode = String(paymentCode || '').trim().toUpperCase()
  const expectedAmount = Math.round(Number(amount) || 0)

  const matched = transactions.find((tx) => {
    const amountIn = Math.round(Number(tx?.amount_in) || 0)
    const content = String(tx?.transaction_content || '').toUpperCase()
    return amountIn >= expectedAmount && expectedCode && content.includes(expectedCode)
  })

  if (!matched) {
    return { paid: false, transaction: null }
  }

  return {
    paid: true,
    transaction: {
      id: matched.id,
      referenceNumber: matched.reference_number || '',
      amountIn: Number(matched.amount_in) || expectedAmount,
      transactionDate: matched.transaction_date || '',
      content: matched.transaction_content || '',
    },
  }
}
