module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      error: "Metode tidak diizinkan."
    });
  }

  try {
    const cookies = (req.headers.cookie || "")
      .split(";")
      .map(item => item.trim());

    const tokenCookie = cookies.find(item =>
      item.startsWith("fb_user_token=")
    );

    if (!tokenCookie) {
      return res.status(401).json({
        success: false,
        error: "Silakan hubungkan akun Facebook terlebih dahulu."
      });
    }

    const accessToken = decodeURIComponent(
      tokenCookie.substring("fb_user_token=".length)
    );

    const version = process.env.FB_GRAPH_VERSION || "v23.0";

    const response = await fetch(
      `https://graph.facebook.com/${version}/me/accounts?fields=id,name,tasks&access_token=${encodeURIComponent(accessToken)}`
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Facebook API error:", data.error?.type);

      return res.status(400).json({
        success: false,
        error: "Facebook gagal mengambil daftar Halaman."
      });
    }

    return res.status(200).json({
      success: true,
      pages: (data.data || []).map(page => ({
        id: page.id,
        name: page.name,
        tasks: page.tasks || []
      }))
    });
  } catch (error) {
    console.error("Pages API error:", error.message);

    return res.status(500).json({
      success: false,
      error: "Terjadi kesalahan saat mengambil daftar Halaman."
    });
  }
};
