#!/usr/bin/env python3
"""AssetBot - Downloads assets from Freepik/Magnific and Envato Elements via Telegram."""

import os
import re
import logging
import asyncio
import mimetypes
from pathlib import Path
from http.cookiejar import MozillaCookieJar

import requests
from dotenv import load_dotenv
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout
from telegram import Update
from telegram.ext import Application, CommandHandler, MessageHandler, filters, ContextTypes

load_dotenv()

BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "")
MAGNIFIC_API_KEY = os.environ.get("MAGNIFIC_API_KEY", "")
# Comma-separated Telegram user IDs allowed to use the bot (empty = allow all)
ALLOWED_USERS = set(filter(None, os.environ.get("ALLOWED_USERS", "").split(",")))

DOWNLOADS_DIR = Path("downloads")
COOKIES_DIR = Path("cookies")
DOWNLOADS_DIR.mkdir(exist_ok=True)
COOKIES_DIR.mkdir(exist_ok=True)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
    handlers=[logging.FileHandler("assetbot.log"), logging.StreamHandler()],
)
log = logging.getLogger(__name__)

BROWSER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.5",
    "Accept-Encoding": "gzip, deflate, br",
}

TG_MAX_BYTES = 50 * 1024 * 1024  # 50 MB Telegram bot upload limit


# ---------------------------------------------------------------------------
# Freepik / Magnific downloader (official API)
# ---------------------------------------------------------------------------


class FreepikDownloader:
    """Downloads Freepik resources via the Magnific API."""

    API_BASE = "https://api.magnific.com/v1"
    # Matches the numeric resource ID in Freepik URLs, e.g. _12345678.htm
    _ID_RE = re.compile(r"[_/](\d{6,})(?:\.htm)?(?:[?#&]|$)")

    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update(
            {"x-magnific-api-key": MAGNIFIC_API_KEY, "Accept": "application/json"}
        )

    def extract_id(self, url: str) -> str | None:
        m = self._ID_RE.search(url)
        return m.group(1) if m else None

    def get_info(self, resource_id: str) -> dict:
        resp = self.session.get(
            f"{self.API_BASE}/resources/{resource_id}", timeout=30
        )
        resp.raise_for_status()
        return resp.json().get("data", {})

    def download(self, url: str, out_dir: Path, fmt: str | None = None) -> tuple[Path, str]:
        resource_id = self.extract_id(url)
        if not resource_id:
            raise ValueError(f"Could not extract resource ID from URL: {url}")

        log.info("Freepik resource_id=%s", resource_id)

        info = self.get_info(resource_id)
        title = info.get("name", f"freepik_{resource_id}")

        # Download endpoint returns JSON: {"data": {"url": "...", "filename": "..."}}
        endpoint = f"{self.API_BASE}/resources/{resource_id}/download"
        if fmt:
            endpoint += f"/{fmt}"

        dl_resp = self.session.get(endpoint, timeout=30)
        dl_resp.raise_for_status()
        dl_data = dl_resp.json().get("data", {})

        download_url = dl_data.get("url")
        filename = dl_data.get("filename") or f"freepik_{resource_id}.zip"

        if not download_url:
            raise RuntimeError(f"No download URL in API response: {dl_data}")

        log.info("Downloading from %s", download_url[:80])
        file_resp = self.session.get(download_url, timeout=120, stream=True, allow_redirects=True)
        file_resp.raise_for_status()

        out_path = out_dir / filename
        _stream_to_file(file_resp, out_path)

        log.info("Saved %s (%d bytes)", out_path, out_path.stat().st_size)
        return out_path, title


# ---------------------------------------------------------------------------
# Envato Elements downloader (Playwright + cookie-based)
# ---------------------------------------------------------------------------


class EnvatoDownloader:
    """
    Downloads Envato Elements items via a Playwright browser with injected cookies.

    Envato's auth is Cloudflare-protected and IP-bound on account.envato.com.
    Using a real Chromium engine is the most reliable way to pass CF checks.
    Cookies must be exported from a browser session on the SAME IP/network as
    the VPS (e.g., export on the server itself or via a VPN).
    """

    _SLUG_RE = re.compile(r"elements\.envato\.com/(?:[^/]+/)*([^/?#]+)$")

    _CHROMIUM_ARGS = [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-blink-features=AutomationControlled",
    ]

    def extract_slug(self, url: str) -> str | None:
        m = self._SLUG_RE.search(url)
        return m.group(1) if m else None

    def _load_netscape_cookies(self) -> list[dict]:
        cookie_file = COOKIES_DIR / "envato.txt"
        if not cookie_file.exists():
            log.warning("Envato cookie file not found: %s", cookie_file)
            return []
        cookies = []
        with open(cookie_file) as fh:
            for line in fh:
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                parts = line.split("\t")
                if len(parts) < 7:
                    continue
                domain, _inc, path, secure, expires, name, value = parts[:7]
                cookies.append({
                    "name": name,
                    "value": value,
                    "domain": domain,           # keep leading dot for subdomain matching
                    "path": path,
                    "expires": int(expires) if expires != "0" else -1,
                    "httpOnly": True,
                    "secure": secure == "TRUE",
                    "sameSite": "None",
                })
        log.info("Loaded %d Envato cookies from file", len(cookies))
        return cookies

    def download(self, url: str, out_dir: Path) -> tuple[Path, str]:
        slug = self.extract_slug(url)
        if not slug:
            raise ValueError(f"Could not extract slug from: {url}")

        log.info("Envato slug=%s", slug)
        pw_cookies = self._load_netscape_cookies()
        if not pw_cookies:
            raise RuntimeError(
                "No Envato cookies found. Save exported browser cookies to cookies/envato.txt"
            )

        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                headless=True,
                args=self._CHROMIUM_ARGS,
            )
            try:
                return self._run(browser, url, slug, pw_cookies, out_dir)
            finally:
                browser.close()

    def _run(self, browser, url, slug, pw_cookies, out_dir) -> tuple[Path, str]:
        title = slug
        error_detail = ""
        ctx = browser.new_context(
            user_agent=(
                "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            ),
            viewport={"width": 1920, "height": 1080},
            ignore_https_errors=True,
            accept_downloads=True,
        )

        for c in pw_cookies:
            try:
                ctx.add_cookies([c])
            except Exception:
                pass

        page = ctx.new_page()
        page.add_init_script(
            "Object.defineProperty(navigator, 'webdriver', {get: () => undefined});"
        )

        # Capture network calls to find the download URL
        download_url: str | None = None
        dl_filename: str | None = None

        def on_response(resp):
            nonlocal download_url, dl_filename
            if download_url:
                return
            r_url = resp.url
            # Intercept the signed CDN download URL that Envato returns
            if any(x in r_url for x in ["envatousercontent.com", "envato-downloadable"]):
                if resp.status == 200:
                    cd = resp.headers.get("content-disposition", "")
                    m = re.search(r'filename\*?=(?:UTF-8\'\')?["\']?([^"\';\n]+)', cd, re.I)
                    dl_filename = m.group(1).strip() if m else None
                    download_url = r_url
                    log.info("Intercepted download URL: %s", r_url[:80])

        page.on("response", on_response)

        try:
            page.goto(url, wait_until="networkidle", timeout=45000)
        except PlaywrightTimeout:
            page.wait_for_timeout(3000)

        title = _extract_page_title(page.content()) or slug

        # Check authentication status
        auth_result = page.evaluate("""async () => {
            try {
                const r = await fetch('/api/v3/session', {credentials: 'include'});
                return {status: r.status, ok: r.ok};
            } catch(e) { return {error: e.toString()}; }
        }""")
        log.info("Auth probe: %s", auth_result)

        # Try to trigger download via browser's fetch (cookies included automatically)
        item_code = slug.split("-")[-1].upper()
        dl_result = page.evaluate("""async (code) => {
            const payloads = [{item_code: code}, {item_id: code}];
            for (const body of payloads) {
                try {
                    const r = await fetch('/api/v3/download', {
                        method: 'POST',
                        headers: {'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest'},
                        body: JSON.stringify(body),
                        credentials: 'include',
                    });
                    const text = await r.text();
                    if (r.ok) return {status: r.status, body: text};
                    return {status: r.status, body: text.substring(0, 300)};
                } catch(e) {}
            }
            return {error: 'all payloads failed'};
        }""", item_code)

        log.info("Download API result: %s", str(dl_result)[:200])

        if isinstance(dl_result, dict) and dl_result.get("status") == 200:
            import json as _json
            data = _json.loads(dl_result["body"])
            cdn_url = (
                data.get("download_url")
                or data.get("url")
                or (data.get("data") or {}).get("download_url")
            )
            if cdn_url:
                # Download the file via requests (URL is a signed CDN link)
                r = requests.get(cdn_url, stream=True, timeout=120, allow_redirects=True)
                r.raise_for_status()
                filename = _extract_filename(r, f"envato_{slug}")
                out_path = out_dir / filename
                _stream_to_file(r, out_path)
                log.info("Saved %s (%d bytes)", out_path, out_path.stat().st_size)
                return out_path, title

        status = dl_result.get("status", "?") if isinstance(dl_result, dict) else "?"
        error_detail = dl_result.get("body", "")[:200] if isinstance(dl_result, dict) else str(dl_result)

    # Auth failed — most likely cause: Envato's account.envato.com auth is
    # IP-bound; cookies exported from a different IP/device won't authenticate.
    raise RuntimeError(
        f"Envato download failed (API status {status}). "
        "Envato's authentication is IP-bound — cookies must be exported from "
        "a browser running on the SAME network as this VPS. "
        f"Detail: {error_detail[:100]}"
    )


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _re_first(text: str, patterns: list[str]) -> str | None:
    for pat in patterns:
        m = re.search(pat, text, re.I)
        if m:
            return m.group(1)
    return None


def _extract_filename(resp: requests.Response, fallback: str) -> str:
    cd = resp.headers.get("Content-Disposition", "")
    if "filename" in cd:
        m = re.search(r"filename\*?=(?:UTF-8'')?['\"]?([^\"';\n]+)", cd, re.I)
        if m:
            return m.group(1).strip()
    ct = resp.headers.get("Content-Type", "application/zip").split(";")[0].strip()
    ext = mimetypes.guess_extension(ct) or ".zip"
    if ext == ".jpe":
        ext = ".jpg"
    return f"{fallback}{ext}"


def _extract_page_title(html: str) -> str | None:
    m = re.search(r"<title>([^<]+)</title>", html, re.I)
    if not m:
        return None
    title = m.group(1).strip()
    return re.sub(r"\s*[-|]\s*(Envato Elements|Freepik).*$", "", title, flags=re.I).strip()


def _stream_to_file(resp: requests.Response, path: Path):
    with open(path, "wb") as fh:
        for chunk in resp.iter_content(chunk_size=65536):
            fh.write(chunk)


# ---------------------------------------------------------------------------
# Platform detection
# ---------------------------------------------------------------------------

_FREEPIK_RE = re.compile(r"https?://(?:www\.)?freepik\.com/")
_MAGNIFIC_RE = re.compile(r"https?://(?:www\.)?magnific(?:\.ai|\.com)/")
_ENVATO_RE = re.compile(r"https?://elements\.envato\.com/")


def detect_platform(url: str) -> str | None:
    if _FREEPIK_RE.match(url) or _MAGNIFIC_RE.match(url):
        return "freepik"
    if _ENVATO_RE.match(url):
        return "envato"
    return None


# Singleton downloaders (initialised once at startup)
_freepik = FreepikDownloader()
_envato = EnvatoDownloader()


# ---------------------------------------------------------------------------
# Auth guard
# ---------------------------------------------------------------------------


def is_allowed(user_id: int) -> bool:
    return not ALLOWED_USERS or str(user_id) in ALLOWED_USERS


def _md_escape(text: str) -> str:
    return re.sub(r"([_*`\[])", r"\\\1", text)


# ---------------------------------------------------------------------------
# Telegram handlers
# ---------------------------------------------------------------------------


async def cmd_start(update: Update, _ctx: ContextTypes.DEFAULT_TYPE):
    if not is_allowed(update.effective_user.id):
        await update.message.reply_text("Unauthorized.")
        return
    await update.message.reply_text(
        "*AssetBot*\n\n"
        "Send a Freepik/Magnific or Envato Elements URL to download the asset.\n\n"
        "Commands: /start /status /help",
        parse_mode="Markdown",
    )


async def cmd_help(update: Update, _ctx: ContextTypes.DEFAULT_TYPE):
    if not is_allowed(update.effective_user.id):
        await update.message.reply_text("Unauthorized.")
        return
    await update.message.reply_text(
        "*Supported URLs*\n"
        "• `freepik.com/free-psd/…`\n"
        "• `freepik.com/free-vector/…`\n"
        "• `freepik.com/free-photo/…`\n"
        "• `magnific.com/premium-…`\n"
        "• `elements.envato.com/…`\n\n"
        "*Freepik/Magnific* — uses the official API, no setup needed.\n\n"
        "*Envato setup*\n"
        "1. Export cookies from your logged-in Chrome/Firefox (use a 'Get cookies.txt' extension)\n"
        "2. Save as `cookies/envato.txt` (Netscape format) on the VPS\n"
        "3. ⚠️ Cookies must be exported from a browser on the *same IP* as the VPS, "
        "otherwise Envato's Cloudflare auth will reject the session.",
        parse_mode="Markdown",
    )


async def cmd_status(update: Update, _ctx: ContextTypes.DEFAULT_TYPE):
    if not is_allowed(update.effective_user.id):
        await update.message.reply_text("Unauthorized.")
        return

    api_ok = bool(MAGNIFIC_API_KEY)
    envato_path = COOKIES_DIR / "envato.txt"
    envato_ok = envato_path.exists()

    envato_detail = ""
    if envato_ok:
        cj = MozillaCookieJar(str(envato_path))
        try:
            cj.load(ignore_discard=True, ignore_expires=True)
            envato_detail = f" ({sum(1 for _ in cj)} cookies)"
        except Exception as exc:
            envato_detail = f" (parse error: {exc})"

    lines = [
        f"Freepik/Magnific API key: {'✅' if api_ok else '❌ not set'}",
        f"Envato cookies: {'✅' + envato_detail if envato_ok else '❌ missing cookies/envato.txt'}",
    ]
    await update.message.reply_text("\n".join(lines))


async def handle_message(update: Update, _ctx: ContextTypes.DEFAULT_TYPE):
    if not is_allowed(update.effective_user.id):
        await update.message.reply_text("Unauthorized.")
        return

    text = (update.message.text or "").strip()
    url_m = re.search(r"https?://\S+", text)
    if not url_m:
        return

    url = url_m.group(0).rstrip(".,)>")
    platform = detect_platform(url)

    if not platform:
        await update.message.reply_text(
            "Unsupported URL. Send a Freepik or Envato Elements link."
        )
        return

    status_msg = await update.message.reply_text(f"⏳ Fetching from {platform.title()}…")

    try:
        loop = asyncio.get_running_loop()

        if platform == "freepik":
            file_path, title = await loop.run_in_executor(
                None, lambda: _freepik.download(url, DOWNLOADS_DIR)
            )
        else:
            file_path, title = await loop.run_in_executor(
                None, lambda: _envato.download(url, DOWNLOADS_DIR)
            )

        size = file_path.stat().st_size
        size_mb = size / (1024 * 1024)

        if size > TG_MAX_BYTES:
            await status_msg.edit_text(
                f"✅ *{_md_escape(title)}*\n"
                f"Size: {size_mb:.1f} MB (too large for Telegram)\n"
                f"Saved to: `{file_path}`",
                parse_mode="Markdown",
            )
        else:
            await status_msg.edit_text(f"⬆️ Uploading {file_path.name} ({size_mb:.1f} MB)…")
            with open(file_path, "rb") as fh:
                await update.message.reply_document(
                    document=fh,
                    filename=file_path.name,
                    caption=f"*{_md_escape(title)}*",
                    parse_mode="Markdown",
                )
            await status_msg.delete()
            file_path.unlink(missing_ok=True)

    except Exception as exc:
        log.exception("Download failed for %s", url)
        await status_msg.edit_text(f"❌ {exc}")


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------


def main():
    if not BOT_TOKEN:
        raise RuntimeError("TELEGRAM_BOT_TOKEN is not set")
    if not MAGNIFIC_API_KEY:
        log.warning("MAGNIFIC_API_KEY not set — Freepik downloads will fail")

    app = Application.builder().token(BOT_TOKEN).build()
    app.add_handler(CommandHandler("start", cmd_start))
    app.add_handler(CommandHandler("help", cmd_help))
    app.add_handler(CommandHandler("status", cmd_status))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_message))

    log.info("AssetBot starting…")
    app.run_polling(drop_pending_updates=True)


if __name__ == "__main__":
    main()
