const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

function buildUrl(path) {
  return API_BASE_URL ? `${API_BASE_URL}${path}` : path;
}

export async function request(path, options = {}) {
  const token = localStorage.getItem("token");
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(buildUrl(path), {
    ...options,
    headers,
  });

  if (response.status === 401) {
    localStorage.removeItem("token");
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.detail || `Request failed with ${response.status}`);
  }

  return data;
}

export function loginUser(email, password) {
  return request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function registerUser(displayName, email, password, fundPassword, code, referralCode) {
  return request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      display_name: displayName,
      email,
      password,
      fund_password: fundPassword,
      code,
      referral_code: referralCode || null,
    }),
  });
}

export function sendVerificationCode(email) {
  return request("/api/auth/send-code", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function getUserState() {
  return request("/api/users/me/state");
}

export function delegateTrade() {
  return request("/api/trades/delegate", {
    method: "POST",
  });
}

export function fetchTradeStatus(tradeId) {
  return request(`/api/trades/status/${tradeId}`);
}

export function getTradeHistory() {
  return request("/api/trades/history");
}

export function placeSpotOrder({ symbol, side, amount_usdt, quantity, price }) {
  return request("/api/spot/order", {
    method: "POST",
    body: JSON.stringify({ symbol, side, amount_usdt, quantity, price }),
  });
}

export function getSpotHoldings() {
  return request("/api/spot/holdings");
}

export function transferWallet(amount, fromWallet, toWallet) {
  return request("/api/wallet/transfer", {
    method: "POST",
    body: JSON.stringify({
      amount,
      from_wallet: fromWallet,
      to_wallet: toWallet,
    }),
  });
}

export function claimFaucet() {
  return request("/api/wallet/faucet", {
    method: "POST",
  });
}

export function getTransactionHistory() {
  return request("/api/wallet/history");
}

export function bindPhone(phone) {
  return request("/api/users/me/phone", {
    method: "POST",
    body: JSON.stringify({ phone }),
  });
}

export function changePassword(oldPassword, newPassword) {
  return request("/api/users/me/password", {
    method: "POST",
    body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
  });
}

export function changeFundPassword(oldFundPassword, newFundPassword) {
  return request("/api/users/me/fund-password", {
    method: "POST",
    body: JSON.stringify({
      old_fund_password: oldFundPassword,
      new_fund_password: newFundPassword,
    }),
  });
}
