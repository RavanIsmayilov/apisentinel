from __future__ import annotations

from typing import Generic, TypeVar

from pydantic import BaseModel

T = TypeVar("T")


class PageParams(BaseModel):
    page: int = 1
    page_size: int = 20

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size

    @property
    def limit(self) -> int:
        return self.page_size


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int

    @property
    def pages(self) -> int:
        if self.page_size == 0:
            return 0
        return (self.total + self.page_size - 1) // self.page_size


def build_sort_clause(sort: str | None, allowlist: dict[str, object], default: object) -> object:
    if not sort:
        return default
    descending = sort.startswith("-")
    key = sort[1:] if descending else sort
    column = allowlist.get(key)
    if column is None:
        return default
    return column.desc() if descending else column.asc()
