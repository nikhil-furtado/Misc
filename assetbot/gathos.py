#!/usr/bin/env python3
"""Python client for the Gathos image generation API (https://gathos.com/docs)."""

import base64
import os
import time

import requests
from dotenv import load_dotenv

load_dotenv()

DEFAULT_API_URL = "https://gathos.com/api/v1"


class GathosError(RuntimeError):
    def __init__(self, status_code: int, message: str, retry_after_seconds: float | None = None):
        self.status_code = status_code
        self.retry_after_seconds = retry_after_seconds
        suffix = f" Retry after {retry_after_seconds}s." if retry_after_seconds else ""
        super().__init__(f"Gathos API {status_code}: {message}.{suffix}")


class GathosClient:
    """Client for Gathos's async job-based image generation API."""

    def __init__(self, api_key: str | None = None, base_url: str = DEFAULT_API_URL):
        self.api_key = api_key or os.environ.get("GATHOS_IMAGE_API_KEY", "")
        if not self.api_key:
            raise ValueError(
                "Gathos API key not set. Pass api_key= or set GATHOS_IMAGE_API_KEY."
            )
        self.base_url = base_url.rstrip("/")
        self.session = requests.Session()
        self.session.headers.update({"Authorization": f"Bearer {self.api_key}"})

    def _request(self, method: str, path: str, **kwargs) -> dict:
        resp = self.session.request(method, f"{self.base_url}{path}", timeout=30, **kwargs)
        try:
            data = resp.json()
        except ValueError:
            data = {}
        if not resp.ok:
            raise GathosError(
                resp.status_code,
                data.get("error", resp.text),
                data.get("retry_after_seconds"),
            )
        return data

    def submit_image_job(
        self,
        prompt: str,
        *,
        width: int = 1024,
        height: int = 1024,
        guidance_scale: float = 1.0,
        steps: int = 8,
        use_prompt_enhancer: bool = True,
        seed: int | None = None,
    ) -> dict:
        """Submit an image generation job. Returns the job status payload (includes job_id)."""
        body = {
            "prompt": prompt,
            "width": width,
            "height": height,
            "guidance_scale": guidance_scale,
            "steps": steps,
            "use_prompt_enhancer": use_prompt_enhancer,
        }
        if seed is not None:
            body["seed"] = seed
        return self._request("POST", "/image-generation", json=body)

    def get_image_job(self, job_id: str) -> dict:
        """Fetch the current status/result of an image generation job."""
        return self._request("GET", f"/image-generation/jobs/{job_id}")

    def generate_image(
        self,
        prompt: str,
        *,
        poll_interval: float = 3.0,
        timeout: float = 300.0,
        **submit_kwargs,
    ) -> bytes:
        """Submit a job and poll until it completes, returning the raw PNG bytes."""
        job = self.submit_image_job(prompt, **submit_kwargs)
        job_id = job["job_id"]

        deadline = time.monotonic() + timeout
        while True:
            data = self.get_image_job(job_id)
            status = data["status"]
            if status == "completed":
                return base64.b64decode(data["result"]["image_base64"])
            if status == "failed":
                raise GathosError(200, data.get("error") or "job failed")
            if time.monotonic() > deadline:
                raise TimeoutError(f"Gathos job {job_id} did not complete within {timeout}s")
            time.sleep(poll_interval)
