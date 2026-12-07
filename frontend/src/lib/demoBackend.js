import { MARKET_CATALOG } from "./markets";

const DEMO_STORAGE_KEY = "nx:demo:state:v2";
const DEMO_USER_ID = "32196215-0000-4000-8000-000000000001";
const DEMO_TRADE_DURATION_MS = 10 * 1000;
const SPOT_FEE_RATE = 0.001;
const WITHDRAW_FEE_RATE = 0.005;

export const IS_DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";

function money(val) {
  return Number(val || 0).toFixed(2);
}

function qtyFmt(val) {
  return Number(val || 0).toFixed(8);
}

function priceFmt(val) {
  return Number(val || 0).toFixed(4);
}

function makeUuid(prefix = "demo") {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function defaultPriceFor(symbol) {
  const item = MARKET_CATALOG.find((m) => m.symbol === symbol);
  return item ? item.price : 100;
}

function createInitialDemoState() {
  const now = Date.now();
  const seededTrade = {
    trade_id: "00000000-0000-4000-8000-000000000101",
    status: "COMPLETED",
    stake_amount: "40.00",
    payout_amount: "60.00",
    profit_amount: "20.00",
    unlock_time: new Date(now - 900_000).toISOString(),
    created_at: new Date(now - 960_000).toISOString(),
    completed_at: new Date(now - 900_000).toISOString(),
  };

  return {
    user: {
      user_id: DEMO_USER_ID,
      uid: 32196215,
      email: "demo@nx-sim.local",
      phone: null,
      referral_code: "32196215",
      display_name: "Marian Zaiachuk",
      status: "Verified",
      balance: "2000.00",
      spot_balance: "8000.00",
      total_deposit: "10000.00",
      today_profit: "20.00",
      is_admin: true,
      has_signals_access: true,
      agent_level: 0,
      active_trade: null,
      latest_trade: seededTrade,
    },
    spotHoldings: [
      { asset: "BTC", quantity: "0.04500000", avg_entry_price: "91800.0000" },
      { asset: "ETH", quantity: "0.85000000", avg_entry_price: "2720.0000" },
    ],
    spotOrders: [
      {
        id: "ord-demo-btc",
        symbol: "BTCUSDT",
        asset: "BTC",
        side: "BUY",
        quantity: "0.04500000",
        price: "91800.0000",
        notional_usdt: "4131.00",
        fee_usdt: "4.1310",
        created_at: new Date(now - 7_200_000).toISOString(),
      },
      {
        id: "ord-demo-eth",
        symbol: "ETHUSDT",
        asset: "ETH",
        side: "BUY",
        quantity: "0.85000000",
        price: "2720.0000",
        notional_usdt: "2312.00",
        fee_usdt: "2.3120",
        created_at: new Date(now - 3_600_000).toISOString(),
      },
    ],
    tradeHistory: [seededTrade],
    transactions: [
      {
        id: "tx-demo-1",
        type: "deposit",
        amount: "10000.00",
        status: "Completed",
        created_at: new Date(now - 86_400_000 * 2).toISOString(),
      },
    ],
    adminUsers: [
      {
        id: DEMO_USER_ID,
        email: "demo@nx-sim.local",
        display_name: "Marian Zaiachuk",
        status: "Verified",
        is_admin: true,
        balance: "2000.00",
        spot_balance: "8000.00",
        has_signals_access: true,
        created_at: new Date(now - 86_400_000 * 14).toISOString(),
        referral_code: "32196215",
        referred_by_code: null,
      },
      {
        id: "32196215-0000-4000-8000-000000000002",
        email: "alex.quant@demo.local",
        display_name: "Alex Quant",
        status: "Verified",
        is_admin: false,
        balance: "1450.00",
        spot_balance: "4200.00",
        has_signals_access: true,
        created_at: new Date(now - 86_400_000 * 7).toISOString(),
        referral_code: "910244",
        referred_by_code: null,
      },
      {
        id: "32196215-0000-4000-8000-000000000003",
        email: "olena.dev@demo.local",
        display_name: "Olena K.",
        status: "Pending",
        is_admin: false,
        balance: "500.00",
        spot_balance: "2500.00",
        has_signals_access: true,
        created_at: new Date(now - 86_400_000 * 2).toISOString(),
        referral_code: "884120",
        referred_by_code: null,
      },
    ],
    adminWithdrawals: [
      {
        id: "wd-demo-101",
        user_id: "32196215-0000-4000-8000-000000000002",
        user_email: "alex.quant@demo.local",
        user_uid: "910244",
        amount: "150.00",
        fee: "0.75",
        wallet_address: "TDemoRecipient99999999999999999999",
        status: "Pending",
        created_at: new Date(now - 3_600_000).toISOString(),
      },
    ],
    kycRecords: {},
    settings: {
      referral_deposit_threshold: "500.00",
    },
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.user && Array.isArray(parsed.spotHoldings)) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  const initial = createInitialDemoState();
  saveState(initial);
  return initial;
}

function saveState(state) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
}

export function resetDemoState() {
  const fresh = createInitialDemoState();
  saveState(fresh);
  localStorage.setItem("token", "demo-jwt-token");
  localStorage.removeItem("nx:demo:logged_out");
  return fresh;
}

function settleExpiredTrade(state) {
  const active = state.user.active_trade;
  if (!active || active.status !== "IN_PROGRESS") {
    return;
  }
  if (Date.now() >= new Date(active.unlock_time).getTime()) {
    const completed = {
      ...active,
      status: "COMPLETED",
      completed_at: new Date().toISOString(),
    };
    state.user.balance = money(Number(state.user.balance) + Number(active.payout_amount));
    state.user.today_profit = money(Number(state.user.today_profit) + Number(active.profit_amount));
    state.user.latest_trade = completed;
    state.user.active_trade = null;
    state.tradeHistory = (state.tradeHistory || []).map((item) =>
      item.trade_id === completed.trade_id ? completed : item
    );
    const adminUser = state.adminUsers.find((u) => u.id === state.user.user_id);
    if (adminUser) {
      adminUser.balance = state.user.balance;
    }
    saveState(state);
  }
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function parseJsonBody(init) {
  if (!init || !init.body) return {};
  try {
    return JSON.parse(init.body);
  } catch {
    return {};
  }
}

async function handleDemoRequest(urlString, init = {}) {
  const url = new URL(urlString, window.location.origin);
  const path = url.pathname;
  const method = (init.method || "GET").toUpperCase();
  const state = loadState();
  settleExpiredTrade(state);

  if (path === "/api/auth/login" && method === "POST") {
    const body = parseJsonBody(init);
    if (body.email && body.email.trim()) {
      state.user.email = body.email.trim();
      saveState(state);
    }
    localStorage.removeItem("nx:demo:logged_out");
    return jsonResponse({ access_token: "demo-jwt-token", token_type: "bearer" });
  }

  if (path === "/api/auth/register" && method === "POST") {
    const body = parseJsonBody(init);
    if (body.display_name) state.user.display_name = body.display_name;
    if (body.email) state.user.email = body.email;
    saveState(state);
    localStorage.removeItem("nx:demo:logged_out");
    return jsonResponse({ access_token: "demo-jwt-token", token_type: "bearer" });
  }

  if (path === "/api/auth/send-code" && method === "POST") {
    return jsonResponse({ status: "ok", message: "Demo code sent (use any 6 digits)" });
  }

  if (path === "/api/users/me/state" && method === "GET") {
    return jsonResponse({
      ...state.user,
      server_time: new Date().toISOString(),
    });
  }

  if (path === "/api/trades/delegate" && method === "POST") {
    if (state.user.active_trade) {
      return jsonResponse({ detail: "An active strategy run is already in progress." }, 409);
    }
    const currentBal = Number(state.user.balance);
    const stake = Number((currentBal * 0.02).toFixed(2));
    if (stake < 1 || currentBal < stake) {
      return jsonResponse({ detail: "Insufficient strategy vault balance." }, 409);
    }
    const profit = Number((stake * 0.5).toFixed(2));
    const payout = Number((stake + profit).toFixed(2));
    const now = Date.now();
    const trade = {
      trade_id: makeUuid("trade"),
      status: "IN_PROGRESS",
      stake_amount: money(stake),
      payout_amount: money(payout),
      profit_amount: money(profit),
      unlock_time: new Date(now + DEMO_TRADE_DURATION_MS).toISOString(),
      created_at: new Date(now).toISOString(),
      completed_at: null,
    };
    state.user.balance = money(currentBal - stake);
    state.user.active_trade = trade;
    state.tradeHistory = [trade, ...(state.tradeHistory || [])];
    saveState(state);
    return jsonResponse({
      user_id: state.user.user_id,
      balance: state.user.balance,
      trade,
      server_time: new Date().toISOString(),
    });
  }

  if (path.startsWith("/api/trades/status/") && method === "GET") {
    const tradeId = path.split("/").pop();
    const trade =
      (state.user.active_trade && state.user.active_trade.trade_id === tradeId
        ? state.user.active_trade
        : null) ||
      (state.user.latest_trade && state.user.latest_trade.trade_id === tradeId
        ? state.user.latest_trade
        : null) ||
      (state.tradeHistory || []).find((item) => item.trade_id === tradeId) ||
      state.user.active_trade ||
      state.user.latest_trade;
    if (!trade) {
      return jsonResponse({ detail: "Trade not found" }, 404);
    }
    return jsonResponse({
      user_id: state.user.user_id,
      balance: state.user.balance,
      trade,
      server_time: new Date().toISOString(),
    });
  }

  if (path === "/api/trades/history" && method === "GET") {
    return jsonResponse({ trades: state.tradeHistory || [] });
  }

  if (path === "/api/spot/order" && method === "POST") {
    const body = parseJsonBody(init);
    const symbol = String(body.symbol || "").trim().toUpperCase();
    const side = String(body.side || "").trim().toUpperCase();
    if (!symbol.endsWith("USDT") || !["BUY", "SELL"].includes(side)) {
      return jsonResponse({ detail: "Invalid symbol or side" }, 400);
    }
    const asset = symbol.replace(/USDT$/, "");
    const execPrice = Number(body.price) > 0 ? Number(body.price) : defaultPriceFor(symbol);
    let spotBal = Number(state.user.spot_balance);
    const holdings = state.spotHoldings || [];
    const existingIdx = holdings.findIndex((h) => h.asset === asset);
    let qty = 0;
    let notional = 0;
    let fee = 0;

    if (side === "BUY") {
      notional = body.amount_usdt ? Number(body.amount_usdt) : Number(body.quantity || 0) * execPrice;
      if (!notional || notional < 1) {
        return jsonResponse({ detail: "Minimum spot order size is 1.00 USDT" }, 400);
      }
      qty = body.quantity && !body.amount_usdt ? Number(body.quantity) : notional / execPrice;
      fee = Number((notional * SPOT_FEE_RATE).toFixed(4));
      const totalDebit = Number((notional + fee).toFixed(2));
      if (spotBal < totalDebit) {
        return jsonResponse({ detail: "Insufficient USDT spot balance" }, 409);
      }
      spotBal = Number((spotBal - totalDebit).toFixed(2));
      if (existingIdx >= 0) {
        const current = holdings[existingIdx];
        const prevQty = Number(current.quantity);
        const prevAvg = Number(current.avg_entry_price);
        const nextQty = prevQty + qty;
        const nextAvg = (prevQty * prevAvg + qty * execPrice) / nextQty;
        holdings[existingIdx] = {
          asset,
          quantity: qtyFmt(nextQty),
          avg_entry_price: priceFmt(nextAvg),
        };
      } else {
        holdings.push({
          asset,
          quantity: qtyFmt(qty),
          avg_entry_price: priceFmt(execPrice),
        });
      }
    } else {
      if (existingIdx < 0 || Number(holdings[existingIdx].quantity) <= 0) {
        return jsonResponse({ detail: `No ${asset} holdings available to sell` }, 409);
      }
      const heldQty = Number(holdings[existingIdx].quantity);
      qty = body.quantity ? Number(body.quantity) : Number(body.amount_usdt || 0) / execPrice;
      if (!qty || qty <= 0) {
        return jsonResponse({ detail: "Invalid sell quantity" }, 400);
      }
      if (heldQty + 1e-8 < qty) {
        return jsonResponse({ detail: `Insufficient ${asset} holdings` }, 409);
      }
      qty = Math.min(heldQty, qty);
      notional = Number((qty * execPrice).toFixed(2));
      if (notional < 1) {
        return jsonResponse({ detail: "Minimum spot order size is 1.00 USDT" }, 400);
      }
      fee = Number((notional * SPOT_FEE_RATE).toFixed(4));
      spotBal = Number((spotBal + Math.max(0, notional - fee)).toFixed(2));
      const remaining = heldQty - qty;
      if (remaining <= 1e-8) {
        holdings.splice(existingIdx, 1);
      } else {
        holdings[existingIdx] = {
          ...holdings[existingIdx],
          quantity: qtyFmt(remaining),
        };
      }
    }

    const order = {
      id: makeUuid("ord"),
      symbol,
      asset,
      side,
      quantity: qtyFmt(qty),
      price: priceFmt(execPrice),
      notional_usdt: money(notional),
      fee_usdt: priceFmt(fee),
      created_at: new Date().toISOString(),
    };
    state.user.spot_balance = money(spotBal);
    state.spotHoldings = holdings;
    state.spotOrders = [order, ...(state.spotOrders || [])].slice(0, 50);
    saveState(state);
    return jsonResponse({
      order,
      spot_balance: state.user.spot_balance,
    });
  }

  if (path === "/api/spot/holdings" && method === "GET") {
    return jsonResponse({
      holdings: state.spotHoldings || [],
      orders: state.spotOrders || [],
    });
  }

  if (path === "/api/spot/orders" && method === "GET") {
    return jsonResponse(state.spotOrders || []);
  }

  if (path === "/api/session/current" && method === "GET") {
    const now = Date.now();
    return jsonResponse({
      is_active: true,
      is_locked: false,
      session_start: new Date(now - 600_000).toISOString(),
      session_end: new Date(now + 3_000_000).toISOString(),
      server_time: new Date(now).toISOString(),
    });
  }

  if (path === "/api/wallet/transfer" && method === "POST") {
    const body = parseJsonBody(init);
    const amount = Number(body.amount);
    if (!amount || amount <= 0) {
      return jsonResponse({ detail: "Invalid amount" }, 400);
    }
    const funds = Number(state.user.balance);
    const spot = Number(state.user.spot_balance);
    if (body.from_wallet === "Funds" && body.to_wallet === "Spot") {
      if (funds < amount) return jsonResponse({ detail: "Insufficient funds" }, 400);
      state.user.balance = money(funds - amount);
      state.user.spot_balance = money(spot + amount);
    } else if (body.from_wallet === "Spot" && body.to_wallet === "Funds") {
      if (spot < amount) return jsonResponse({ detail: "Insufficient funds" }, 400);
      state.user.spot_balance = money(spot - amount);
      state.user.balance = money(funds + amount);
    } else {
      return jsonResponse({ detail: "Invalid wallets" }, 400);
    }
    saveState(state);
    return jsonResponse({
      status: "ok",
      balance: state.user.balance,
      spot_balance: state.user.spot_balance,
    });
  }

  if (path === "/api/wallet/deposit-info" && method === "GET") {
    return jsonResponse({
      type: "static",
      address: "TDemoAddress000000000000000000NXSIM",
      currency: "USDT",
      network: "TRC20",
    });
  }

  if ((path === "/api/wallet/faucet" || path === "/api/wallet/demo-faucet") && method === "POST") {
    const credit = 1000.0;
    state.user.spot_balance = money(Number(state.user.spot_balance) + credit);
    state.user.total_deposit = money(Number(state.user.total_deposit) + credit);
    state.transactions.unshift({
      id: makeUuid("dep"),
      type: "deposit",
      amount: money(credit),
      status: "Completed",
      created_at: new Date().toISOString(),
    });
    saveState(state);
    return jsonResponse({
      status: "ok",
      credited: money(credit),
      spot_balance: state.user.spot_balance,
    });
  }

  if (path === "/api/wallet/withdraw" && method === "POST") {
    const body = parseJsonBody(init);
    const amount = Number(body.amount);
    if (!amount || amount < 10) {
      return jsonResponse({ detail: "Minimum withdrawal is 10 USDT" }, 400);
    }
    const spot = Number(state.user.spot_balance);
    if (spot < amount) {
      return jsonResponse({ detail: "Insufficient spot balance" }, 400);
    }
    state.user.spot_balance = money(spot - amount);
    const wdId = makeUuid("wd");
    const createdAt = new Date().toISOString();
    state.transactions.unshift({
      id: wdId,
      type: "withdrawal",
      amount: money(amount),
      status: "Pending",
      created_at: createdAt,
    });
    state.adminWithdrawals.unshift({
      id: wdId,
      user_id: state.user.user_id,
      user_email: state.user.email,
      user_uid: String(state.user.uid),
      amount: money(amount),
      fee: money(amount * WITHDRAW_FEE_RATE),
      wallet_address: body.wallet_address || "TDemoWallet",
      status: "Pending",
      created_at: createdAt,
    });
    saveState(state);
    return jsonResponse({
      status: "ok",
      message: "Withdrawal requested successfully",
      withdrawal_id: wdId,
    });
  }

  if (path === "/api/wallet/history" && method === "GET") {
    return jsonResponse(state.transactions);
  }

  if (path === "/api/session/kyc" && method === "POST") {
    const body = parseJsonBody(init);
    state.user.status = "Pending";
    state.kycRecords[state.user.user_id] = {
      ...body,
      created_at: new Date().toISOString(),
    };
    const u = state.adminUsers.find((item) => item.id === state.user.user_id);
    if (u) u.status = "Pending";
    saveState(state);
    return jsonResponse({ status: "ok" });
  }

  if (path === "/api/users/me/phone" && method === "POST") {
    const body = parseJsonBody(init);
    state.user.phone = body.phone || null;
    saveState(state);
    return jsonResponse({ status: "ok" });
  }

  if (
    (path === "/api/users/me/password" || path === "/api/users/me/fund-password") &&
    method === "POST"
  ) {
    return jsonResponse({ status: "ok" });
  }

  if (path === "/api/admin/users" && method === "GET") {
    const search = (url.searchParams.get("search") || "").toLowerCase();
    const statusFilter = url.searchParams.get("status");
    const filtered = state.adminUsers.filter((u) => {
      const matchSearch =
        !search ||
        (u.email && u.email.toLowerCase().includes(search)) ||
        (u.display_name && u.display_name.toLowerCase().includes(search));
      const matchStatus = !statusFilter || u.status === statusFilter;
      return matchSearch && matchStatus;
    });
    return jsonResponse({
      users: filtered,
      total: filtered.length,
      page: 1,
      total_pages: 1,
    });
  }

  const userPatchMatch = path.match(/^\/api\/admin\/users\/([^/]+)$/);
  if (userPatchMatch && method === "PATCH") {
    const userId = userPatchMatch[1];
    const body = parseJsonBody(init);
    const target = state.adminUsers.find((u) => u.id === userId);
    if (!target) return jsonResponse({ detail: "User not found" }, 404);
    if (body.status !== undefined) target.status = body.status;
    if (body.balance !== undefined) target.balance = money(body.balance);
    if (body.spot_balance !== undefined) target.spot_balance = money(body.spot_balance);
    if (body.has_signals_access !== undefined) target.has_signals_access = body.has_signals_access;
    if (userId === state.user.user_id) {
      state.user.status = target.status;
      state.user.balance = target.balance;
      if (target.spot_balance !== undefined) state.user.spot_balance = target.spot_balance;
    }
    saveState(state);
    return jsonResponse({ message: "User updated successfully" });
  }

  const impMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/impersonate$/);
  if (impMatch && method === "POST") {
    return jsonResponse({ access_token: "demo-jwt-token", token_type: "bearer" });
  }

  const kycMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/kyc$/);
  if (kycMatch && method === "GET") {
    return jsonResponse(state.kycRecords[kycMatch[1]] || null);
  }

  if (path === "/api/admin/withdrawals" && method === "GET") {
    const statusFilter = url.searchParams.get("status");
    const filtered =
      statusFilter && statusFilter !== "All"
        ? state.adminWithdrawals.filter((w) => w.status === statusFilter)
        : state.adminWithdrawals;
    return jsonResponse(filtered);
  }

  const wdActionMatch = path.match(/^\/api\/admin\/withdrawals\/([^/]+)\/(approve|reject)$/);
  if (wdActionMatch && method === "POST") {
    const [, wdId, action] = wdActionMatch;
    const wd = state.adminWithdrawals.find((w) => w.id === wdId);
    if (!wd) return jsonResponse({ detail: "Withdrawal not found" }, 404);
    wd.status = action === "approve" ? "Approved" : "Rejected";
    const tx = state.transactions.find((t) => t.id === wdId);
    if (tx) tx.status = wd.status;
    if (action === "reject" && wd.user_id === state.user.user_id) {
      state.user.spot_balance = money(Number(state.user.spot_balance) + Number(wd.amount));
    }
    saveState(state);
    return jsonResponse({ message: `Withdrawal ${wd.status.toLowerCase()}` });
  }

  if (path === "/api/admin/settings" && method === "GET") {
    return jsonResponse(state.settings);
  }

  if (path === "/api/admin/settings" && method === "PATCH") {
    const body = parseJsonBody(init);
    if (body.referral_deposit_threshold !== undefined) {
      state.settings.referral_deposit_threshold = money(body.referral_deposit_threshold);
    }
    saveState(state);
    return jsonResponse(state.settings);
  }

  return jsonResponse({ detail: `Unhandled demo endpoint: ${method} ${path}` }, 404);
}

export function installDemoFetch() {
  if (!IS_DEMO_MODE || typeof window === "undefined") {
    return;
  }
  if (window.__nxDemoFetchInstalled) {
    return;
  }
  window.__nxDemoFetchInstalled = true;

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const urlStr = typeof input === "string" ? input : input?.url || "";
    if (urlStr.startsWith("/api/")) {
      return handleDemoRequest(urlStr, init);
    }
    return originalFetch(input, init);
  };
}
