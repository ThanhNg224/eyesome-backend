const express = require("express");
const crypto = require("crypto");
const cors = require("cors");
const { parseAmount } = require("./payment-amount");

function createApp({
  merchantCode = process.env.VNPAY_MERCHANT_CODE,
  hashSecret = process.env.VNPAY_HASH_SECRET,
  gatewayUrl = process.env.VNPAY_GATEWAY_URL,
  returnUrl = process.env.VNPAY_RETURN_URL,
} = {}) {
  const config = {
    VNPAY_MERCHANT_CODE: merchantCode,
    VNPAY_HASH_SECRET: hashSecret,
    VNPAY_GATEWAY_URL: gatewayUrl,
    VNPAY_RETURN_URL: returnUrl,
  };
  const missing = Object.keys(config).filter(name => !config[name]?.trim());
  if (missing.length) throw new Error(`Missing configuration: ${missing.join(", ")}`);
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.post("/api/create-vnpay-url", (req, res) => {
    const amount = parseAmount(req.body?.amount);
    if (amount === null) {
      return res.status(400).json({ error: "amount must be a positive whole VND value" });
    }

    const date = new Date();
    const createDate = `${date.getFullYear()}${("0" + (date.getMonth() + 1)).slice(-2)}${("0" + date.getDate()).slice(-2)}${("0" + date.getHours()).slice(-2)}${("0" + date.getMinutes()).slice(-2)}${("0" + date.getSeconds()).slice(-2)}`;
    const ipAddr = "127.0.0.1";
    const orderId = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    // 🧾 Create payment parameters
    const inputData = {
      vnp_Version: "2.1.0",
      vnp_Command: "pay",
      vnp_TmnCode: merchantCode,
      vnp_Locale: "vn",
      vnp_CurrCode: "VND",
      vnp_TxnRef: orderId,
      vnp_OrderInfo: "Thanh toan Eyesome",
      vnp_OrderType: "other",
      vnp_Amount: amount * 100,
      vnp_ReturnUrl: returnUrl,
      vnp_IpAddr: ipAddr,
      vnp_CreateDate: createDate
    };

    // ✅ Sort keys alphabetically and append to URLSearchParams
    const params = new URLSearchParams();
    Object.entries(inputData)
      .sort(([k1], [k2]) => k1.localeCompare(k2))
      .forEach(([key, value]) => {
        if (!value || value === "" || value === undefined || value === null) return;
        params.append(key, value.toString());
      });

    // 🔐 Generate signature (do NOT encode)
    const signData = params.toString();
    const hmac = crypto.createHmac("sha512", hashSecret);
    const signed = hmac.update(Buffer.from(signData, "utf-8")).digest("hex");

    // ➕ Add signature to params
    params.append("vnp_SecureHash", signed);

    // 🔗 Return final payment URL
    const paymentUrl = `${gatewayUrl}?${params.toString()}`;

    res.json({ paymentUrl });
  });

  return app;
}

if (require.main === module) {
  const port = process.env.PORT || 3001;
  try {
    createApp().listen(port, () => {
      console.log(`VNPay sandbox backend listening on port ${port}`);
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { createApp };
