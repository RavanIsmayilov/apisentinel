from __future__ import annotations

import hashlib
import hmac


def sign_payload(secret: str, payload_bytes: bytes) -> str:
    digest = hmac.new(secret.encode(), payload_bytes, hashlib.sha256).hexdigest()
    return f"sha256={digest}"


def verify_signature(secret: str, payload_bytes: bytes, signature: str) -> bool:
    expected = sign_payload(secret, payload_bytes)
    return hmac.compare_digest(expected, signature)
