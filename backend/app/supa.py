"""Thin async client for Supabase PostgREST + Storage.

Every request is made with the *user's own* access token, so Postgres Row
Level Security is enforced for all data the backend touches. The service
role key is used only for permanent account deletion.
"""
from __future__ import annotations

from typing import Any
from urllib.parse import quote

import httpx
from fastapi import HTTPException

from .config import get_settings

_client: httpx.AsyncClient | None = None


def http() -> httpx.AsyncClient:
    global _client
    if _client is None:
        _client = httpx.AsyncClient(timeout=httpx.Timeout(30.0))
    return _client


async def close_http() -> None:
    global _client
    if _client is not None:
        await _client.aclose()
        _client = None


def _raise(resp: httpx.Response, what: str) -> None:
    if resp.status_code >= 400:
        detail = resp.text[:300]
        status = 404 if resp.status_code == 404 else 502
        if resp.status_code in (401, 403):
            status = resp.status_code
        raise HTTPException(status, f"Supabase {what} failed: {detail}")


class Supa:
    def __init__(self, token: str):
        s = get_settings()
        self.base = s.supabase_url.rstrip("/")
        self.headers = {"apikey": s.supabase_anon_key, "Authorization": f"Bearer {token}"}

    # ---------------- PostgREST ----------------
    async def select(self, table: str, params: dict[str, str] | None = None) -> list[dict[str, Any]]:
        p = {"select": "*", **(params or {})}
        r = await http().get(f"{self.base}/rest/v1/{table}", params=p, headers=self.headers)
        _raise(r, f"select {table}")
        return r.json()

    async def select_one(self, table: str, params: dict[str, str]) -> dict[str, Any] | None:
        rows = await self.select(table, {**params, "limit": "1"})
        return rows[0] if rows else None

    async def insert(self, table: str, rows: dict | list[dict], upsert_on: str | None = None) -> list[dict]:
        headers = {**self.headers, "Prefer": "return=representation"}
        params = {}
        if upsert_on:
            headers["Prefer"] += ",resolution=merge-duplicates"
            params["on_conflict"] = upsert_on
        r = await http().post(f"{self.base}/rest/v1/{table}", json=rows, headers=headers, params=params)
        _raise(r, f"insert {table}")
        return r.json()

    async def update(self, table: str, filters: dict[str, str], values: dict) -> list[dict]:
        headers = {**self.headers, "Prefer": "return=representation"}
        r = await http().patch(f"{self.base}/rest/v1/{table}", params=filters, json=values, headers=headers)
        _raise(r, f"update {table}")
        return r.json()

    async def rpc(self, fn: str, args: dict) -> Any:
        r = await http().post(f"{self.base}/rest/v1/rpc/{fn}", json=args, headers=self.headers)
        _raise(r, f"rpc {fn}")
        return r.json() if r.content else None

    # ---------------- Storage ----------------
    async def download(self, bucket: str, path: str, max_bytes: int) -> bytes:
        url = f"{self.base}/storage/v1/object/authenticated/{bucket}/{quote(path)}"
        r = await http().get(url, headers=self.headers)
        _raise(r, "storage download")
        if len(r.content) > max_bytes:
            raise HTTPException(413, "Image is too large")
        return r.content

    async def upload(self, bucket: str, path: str, data: bytes, content_type: str) -> str:
        url = f"{self.base}/storage/v1/object/{bucket}/{quote(path)}"
        headers = {**self.headers, "Content-Type": content_type, "x-upsert": "true"}
        r = await http().post(url, content=data, headers=headers)
        _raise(r, "storage upload")
        return path

    async def list_objects(self, bucket: str, prefix: str) -> list[dict]:
        url = f"{self.base}/storage/v1/object/list/{bucket}"
        r = await http().post(url, json={"prefix": prefix, "limit": 1000}, headers=self.headers)
        _raise(r, "storage list")
        return r.json()

    async def remove_objects(self, bucket: str, paths: list[str]) -> None:
        if not paths:
            return
        url = f"{self.base}/storage/v1/object/{bucket}"
        r = await http().request("DELETE", url, json={"prefixes": paths}, headers=self.headers)
        _raise(r, "storage delete")


async def admin_delete_user(user_id: str) -> None:
    s = get_settings()
    if not s.supabase_service_role_key:
        raise HTTPException(503, "Account deletion is not configured on the server (missing service role key).")
    headers = {"apikey": s.supabase_service_role_key, "Authorization": f"Bearer {s.supabase_service_role_key}"}
    r = await http().delete(f"{s.supabase_url.rstrip('/')}/auth/v1/admin/users/{user_id}", headers=headers)
    _raise(r, "delete user")
