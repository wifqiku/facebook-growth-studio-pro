
const crypto = require("crypto");

function getCookie(req, name) {
  const cookies = (req.headers.cookie || "")
    .split(";")
    .map(item => item.trim());

  const found = cookies.find(item =>
    item.startsWith(name + "=")
  );

  return found
    ? decodeURIComponent(found.substring(name.length + 1))
    : "";
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    return res.status(405).send("Metode tidak diizinkan.");
  }

  const clearState =
    "fb_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0";

  const code = req.query?.code;
  const returnedState = req.query?.state;
  const savedState = getCookie(req, "fb_oauth_state");

  if (req.query?.error) {
    res.setHeader("Set-Cookie", clearState);
    return res.redirect("/?fb_error=login_cancelled");
  }

  if (!code || !returnedState || !savedState) {
    res.setHeader("Set-Cookie", clearState);
    return res.status(400).send("Data login Facebook tidak lengkap.");
  }

  const stateA = Buffer.from(returnedState);
  const stateB = Buffer.from(savedState);

  if (
    stateA.length !== stateB.length ||
    !crypto.timingSafeEqual(stateA, stateB)
  ) {
    res.setHeader("Set-Cookie", clearState);
    return res.status(400).send("Verifikasi keamanan gagal.");
  }

  const appId = process.env.FB_APP_ID;
  const appSecret = process.env.FB_APP_SECRET;
  const redirectUri = process.env.FB_REDIRECT_URI;
  const version = process.env.FB_GRAPH_VERSION || "v23.0";

  if (!appId || !appSecret || !redirectUri) {
    res.setHeader("Set-Cookie", clearState);
    return res.status(500).send("Konfigurasi Facebook belum lengkap.");
  }

  try {
    const tokenUrl = new URL(
      `https://graph.facebook.com/${version}/oauth/access_token`
    );

    tokenUrl.search = new URLSearchParams({
      client_id: appId,
      client_secret: appSecret,
      redirect_uri: redirectUri,
      code: code
    }).toString();

    const response = await fetch(tokenUrl);
    const data = await response.json();

    if (!response.ok || !data.access_token) {
      console.error("Facebook token error:", data.error?.type);
      res.setHeader("Set-Cookie", clearState);
      return res.status(400).send(
        "Facebook gagal memberikan token akses."
      );
    }

    let accessToken = data.access_token;

    // Coba menukar token menjadi token berumur lebih panjang.
    const longUrl = new URL(
      `https://graph.facebook.com/${version}/oauth/access_token`
    );

    longUrl.search = new URLSearchParams({
      grant_type: "fb_exchange_token",
      client_id: appId,
      client_secret: appSecret,
      fb_exchange_token: accessToken
    }).toString();

    const longResponse = await fetch(longUrl);
    const longData = await longResponse.json();

    if (longResponse.ok && longData.access_token) {
      accessToken = longData.access_token;
    }

    const tokenCookie =
      `fb_user_token=${encodeURIComponent(accessToken)}; ` +
      "HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=5184000";

    res.setHeader("Set-Cookie", [
      clearState,
      tokenCookie
    ]);

    return res.redirect("/?fb_connected=1");

  } catch (error) {
    console.error("Facebook callback error:", error.message);
    res.setHeader("Set-Cookie", clearState);
    return res.status(500).send(
      "Terjadi kesalahan saat menghubungkan Facebook."
    );
  }
};
