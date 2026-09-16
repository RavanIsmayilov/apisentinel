from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

_TOKEN_PATTERN = re.compile(r"[^.\[\]]+|\[\d+\]")


class JsonPathError(Exception):
    pass


def _tokenize(path: str) -> list[str]:
    tokens = _TOKEN_PATTERN.findall(path)
    if not tokens:
        raise JsonPathError(f"invalid json path: {path}")
    return tokens


def resolve_json_path(document: Any, path: str) -> Any:
    current = document
    for token in _tokenize(path):
        if token.startswith("[") and token.endswith("]"):
            index = int(token[1:-1])
            if not isinstance(current, list):
                raise JsonPathError(f"expected list at token {token}")
            if index >= len(current) or index < -len(current):
                raise JsonPathError(f"index out of range: {token}")
            current = current[index]
        else:
            if not isinstance(current, dict):
                raise JsonPathError(f"expected object at token {token}")
            if token not in current:
                raise JsonPathError(f"missing key: {token}")
            current = current[token]
    return current


@dataclass(frozen=True)
class AssertionOutcome:
    passed: bool
    reason: str | None = None


def evaluate_substring_assertion(body_text: str | None, expected_substring: str | None) -> AssertionOutcome:
    if not expected_substring:
        return AssertionOutcome(passed=True)
    if body_text is not None and expected_substring in body_text:
        return AssertionOutcome(passed=True)
    return AssertionOutcome(passed=False, reason="response body did not contain expected substring")


def evaluate_json_path_assertion(
    parsed_json: Any, path: str | None, expected_value: str | None
) -> AssertionOutcome:
    if not path:
        return AssertionOutcome(passed=True)
    try:
        actual = resolve_json_path(parsed_json, path)
    except JsonPathError as exc:
        return AssertionOutcome(passed=False, reason=str(exc))
    if str(actual) == expected_value:
        return AssertionOutcome(passed=True)
    return AssertionOutcome(
        passed=False, reason=f"json path {path} was {actual!r}, expected {expected_value!r}"
    )
