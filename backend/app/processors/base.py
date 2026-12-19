"""Shared processor contract."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class OutputFile:
    path: Path
    name: str
    content_type: str


@dataclass(frozen=True)
class Output:
    files: tuple[OutputFile, ...]

    @property
    def primary(self) -> OutputFile:
        return self.files[0]

    @classmethod
    def single(cls, path: Path, name: str, content_type: str) -> "Output":
        return cls((OutputFile(path, name, content_type),))

    @classmethod
    def many(cls, files: list[OutputFile]) -> "Output":
        if not files:
            raise ValueError("The operation produced no files.")
        return cls(tuple(files))
