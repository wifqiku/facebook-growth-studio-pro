const crypto = require("crypto");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).send("Metode tidak diizinkan.");
  }

  const appId = process.env.FB_APP_ID;
  const configId = process.env.FB_CONFIG_ID;
  const redirectUri = process.env.FB_REDIRECT_URI;

  if (!appId || !configId || !redirectUri) {
    return res.status(500).send("Konfigurasi Facebook belum lengkap.");
  }

  const state = crypto.randomBytes(24).toString("hex");

  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Set-Cookie",
    `fb_oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`
  );

  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    config_id: configId,
    response_type: "code",
override_default_response_type: "true",
state
  });

  return res.redirect(
    `https://www.facebook.com/v23.0/dialog/oauth?${params.toString()}`
  );
};
