"""String enums shared by the assistant, without runtime dependencies."""

from enum import StrEnum


# design pattern
class TextEnum(StrEnum):
    pass


def parse_enum[E: TextEnum](enum_type: type[E], value: object, default: E | None = None) -> E:
    if isinstance(value, str):
        try:
            return enum_type(value)
        except ValueError:
            pass
    if default is not None:
        return default
    raise ValueError(enum_type.__name__) from None
