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
        return resp.json()

    def download(self, url: str, out_dir: Path, fmt: str | None = None) -> tuple[Path, str]:
        resource_id = self.extract_id(url)
        if not resource_id:
            raise ValueError(f"Could not extract resource ID from URL: {url}")

        log.info("Freepik resource_id=%s", resource_id)

        info = self.get_info(resource_id)
        title = info.get("title", f"freepik_{resource_id}")

        endpoint = f"{self.API_BASE}/resources/{resource_id}/download"
        if fmt:
            endpoint += f"/{fmt}"

        resp = self.session.get(endpoint, timeout=120, stream=True, allow_redirects=True)
        resp.raise_for_status()

        filename = _extract_filename(resp, f"freepik_{resource_id}")
        out_path = out_dir / filename
        _stream_to_file(resp, out_path)

        log.info("Saved %s (%d bytes)", out_path, out_path.stat().st_size)
        return out_path, title


# ---------------------------------------------------------------------------
# Envato Elements downloader (cookie-based)
# ---------------------------------------------------------------------------


class EnvatoDownloader:
    """Downloads Envato Elements items using exported browser cookies."""

    _SLUG_RE = re.compile(r"elements\.envato\.com/(?:[^/]+/)*([^/?#]+)$")

    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update(BROWSER_HEADERS)
        self._load_cookies()

    def _load_cookies(self):
        cookie_file = COOKIES_DIR / "envato.txt"
        if not cookie_file.exists():
            log.warning("Envato cookie file not found: %s", cookie_file)
            return
        cj = MozillaCookieJar(str(cookie_file))
        try:
            cj.load(ignore_discard=True, ignore_expires=True)
            self.session.cookies.update(cj)
            log.info("Loaded %d Envato cookies", sum(1 for _ in cj))
        except Exception as exc:
            log.warning("Could not load Envato cookies: %s", exc)

    def extract_slug(self, url: str) -> str | None:
        m = self._SLUG_RE.search(url)
        return m.group(1) if m else None

    def download(self, url: str, out_dir: Path) -> tuple[Path, str]:
        slug = self.extract_slug(url)
        if not slug:
            raise ValueError(f"Could not extract slug from: {url}")

        log.info("Envato slug=%s", slug)

        self.session.headers["Referer"] = "https://elements.envato.com/"
        page_resp = self.session.get(url, timeout=30)
        page_resp.raise_for_status()

        item_id = _re_first(
            page_resp.text,
            [
                r'"item_id"\s*:\s*"?(\w+)"?',
                r'"itemId"\s*:\s*"?(\w+)"?',
                r'data-item-id=["\'](\w+)["\']',
            ],
        )
        csrf = _re_first(
            page_resp.text,
            [
                r'<meta\s+name=["\']csrf-token["\']\s+content=["\']([^"\']+)["\']',
                r'"csrfToken"\s*:\s*"([^"]+)"',
                r'"csrf_token"\s*:\s*"([^"]+)"',
            ],
        )
        title = _extract_page_title(page_resp.text) or slug

        if not item_id:
            raise ValueError(
                "Could not find item ID on page. "
                "Ensure cookies/envato.txt is present and valid."
            )

        log.info("Envato item_id=%s csrf=%s", item_id, "found" if csrf else "none")

        headers = {"X-Requested-With": "XMLHttpRequest"}
        if csrf:
            headers["X-CSRF-Token"] = csrf

        dl_resp = self.session.post(
            "https://elements.envato.com/api/v3/download",
            json={"item_id": item_id},
            headers=headers,
            timeout=60,
        )

        if dl_resp.status_code != 200:
            raise RuntimeError(
                f"Envato download API returned {dl_resp.status_code}. "
                "Check that cookies are valid and your subscription is active."
            )

        data = dl_resp.json()
        download_url = (
            data.get("download_url")
            or data.get("url")
            or (data.get("data") or {}).get("download_url")
        )
        if not download_url:
            raise RuntimeError(f"No download URL in Envato response: {data}")

        file_resp = self.session.get(download_url, stream=True, timeout=120, allow_redirects=True)
        file_resp.raise_for_status()

        filename = _extract_filename(file_resp, f"envato_{slug}")
        out_path = out_dir / filename
        _stream_to_file(file_resp, out_path)

        log.info("Saved %s (%d bytes)", out_path, out_path.stat().st_size)
        return out_path, title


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
_MAGNIFIC_RE = re.compile(r"https?://(?:www\.)?magnific\.ai/")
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


# ---------------------------------------------------------------------------
# Telegram handlers
# ---------------------------------------------------------------------------


async def cmd_start(update: Update, _ctx: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text(
        "*AssetBot*\n\n"
        "Send a Freepik/Magnific or Envato Elements URL to download the asset.\n\n"
        "Commands: /start /status /help",
        parse_mode="Markdown",
    )


async def cmd_help(update: Update, _ctx: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text(
        "*Supported URLs*\n"
        "• `freepik.com/free-psd/…`\n"
        "• `freepik.com/free-vector/…`\n"
        "• `freepik.com/free-photo/…`\n"
        "• `elements.envato.com/…`\n\n"
        "*Envato setup*\n"
        "Export cookies (Netscape format) from your logged-in browser "
        "and save to `cookies/envato.txt`.",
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
        loop = asyncio.get_event_loop()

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
                f"✅ *{title}*\n"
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
                    caption=f"*{title}*",
                    parse_mode="Markdown",
                )
            await status_msg.delete()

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
