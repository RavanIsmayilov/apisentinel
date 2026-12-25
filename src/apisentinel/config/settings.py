from __future__ import annotations

from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_environment: str = "development"
    app_host: str = "0.0.0.0"
    app_port: int = 8000
    # 0 turns the metrics listener off.
    metrics_port: int = 0

    frontend_dir: str | None = None

    database_url: str

    jwt_secret_key: str
    jwt_algorithm: str = "HS256"
    jwt_access_token_minutes: int = 15
    jwt_refresh_token_days: int = 30

    encryption_key: str

    cors_allow_origins: str = "http://localhost:3000"
    trusted_hosts: str = "localhost,127.0.0.1"

    monitoring_max_concurrency: int = 20
    monitoring_min_interval_seconds: int = 30

    http_connection_limit: int = 100
    http_connection_keepalive: int = 20
    http_default_timeout_seconds: int = 10
    http_max_response_bytes: int = 1_048_576
    http_max_request_body_bytes: int = 65_536

    ssrf_allow_private_networks: bool = False
    ssrf_allowed_ports: str = "80,443,8000-8999"
    ssrf_max_redirects: int = 3

    notification_max_attempts: int = 5
    notification_initial_backoff_seconds: int = 2
    notification_timeout_seconds: int = 10

    rate_limit_auth_per_minute: int = 10
    rate_limit_check_per_minute: int = 20

    log_level: str = "INFO"

    @field_validator("jwt_secret_key")
    @classmethod
    def validate_jwt_secret(cls, value: str) -> str:
        if len(value) < 16:
            raise ValueError("jwt_secret_key must be at least 16 characters")
        return value

    @property
    def is_production(self) -> bool:
        return self.app_environment == "production"

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_allow_origins.split(",") if origin.strip()]

    @property
    def trusted_hosts_list(self) -> list[str]:
        return [host.strip() for host in self.trusted_hosts.split(",") if host.strip()]

    @property
    def allowed_ports_ranges(self) -> list[tuple[int, int]]:
        ranges: list[tuple[int, int]] = []
        for chunk in self.ssrf_allowed_ports.split(","):
            chunk = chunk.strip()
            if not chunk:
                continue
            if "-" in chunk:
                low, high = chunk.split("-", 1)
                ranges.append((int(low), int(high)))
            else:
                port = int(chunk)
                ranges.append((port, port))
        return ranges

    def validate_production_secrets(self) -> None:
        if not self.is_production:
            return
        if self.jwt_secret_key.startswith("change-me") or len(self.jwt_secret_key) < 32:
            raise ValueError("a strong jwt_secret_key is required in production")
        if self.encryption_key.startswith("change-me"):
            raise ValueError("a real encryption_key is required in production")
        if self.ssrf_allow_private_networks:
            raise ValueError("ssrf_allow_private_networks must be disabled in production")


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.validate_production_secrets()
    return settings
