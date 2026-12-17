"""入力規則。登録日時はCSV取り込み時に限り指定できる。"""

from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints, field_validator


def validate_month(value: str) -> str:
    date.fromisoformat(value + "-01")
    return value


Month = Annotated[
    str,
    Field(pattern=r"^[0-9]{4}-(0[1-9]|1[0-2])$"),
    AfterValidator(validate_month),
]


class RecordInput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    date: str = Field(pattern=r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$")
    type: Literal["income", "expense"]
    category: Annotated[str, StringConstraints(
        strip_whitespace=True, min_length=1, max_length=50, pattern=r"^[^\x00\r\n]+$"
    )]
    amount: int = Field(ge=1, le=999_999_999)
    memo: str = Field(default="", max_length=2000, pattern=r"^[^\x00]*$")

    @field_validator("date")
    @classmethod
    def valid_date(cls, value: str) -> str:
        return date.fromisoformat(value).isoformat()


class ImportedRecord(RecordInput):
    created_at: str = Field(default="", pattern=r"^(|[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2})$")

    @field_validator("created_at")
    @classmethod
    def valid_created_at(cls, value: str) -> str:
        if value:
            datetime.fromisoformat(value)
        return value


class ImportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    records: list[ImportedRecord] = Field(min_length=1, max_length=500)
