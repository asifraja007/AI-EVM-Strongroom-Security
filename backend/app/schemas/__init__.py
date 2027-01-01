from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints, field_validator, model_validator
from vision.geometry import valid

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Identifier = Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9_-]{1,60}$")]
Role = Literal["Administrator", "Security Officer", "Auditor"]
Status = Literal["New", "Acknowledged", "Investigating", "Resolved", "False Positive"]
Severity = Literal["Low", "Medium", "High", "Critical"]
Coord = Annotated[float, Field(ge=0, le=1, allow_inf_nan=False)]
Clock = Annotated[str, Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]


class Email(BaseModel):
    email: str = Field(max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

    @field_validator("email")
    @classmethod
    def lower(cls, value):
        return value.lower()


class Login(Email):
    password: str = Field(min_length=1, max_length=256)
    remember: bool = False
    otp: str | None = Field(default=None, max_length=6)


class Reset(BaseModel):
    token: str = Field(min_length=24, max_length=128)
    password: str = Field(min_length=12, max_length=256)


class Account(Email):
    name: Name
    role: Role
    enabled: bool
    site: Name | None = None


class Camera(BaseModel):
    name: Name
    site: Name
    area: Name
    location: str = Field(default="", max_length=120)
    source: Identifier | None = None
    enabled: bool = False
    state: Literal[
        "Offline",
        "Online",
        "Maintenance",
        "Connecting",
        "Reconnecting",
        "Frozen stream",
        "Stream unavailable",
        "Degraded",
    ] = "Offline"


class Zone(BaseModel):
    id: Identifier
    camera: Identifier
    name: Name
    points: list[tuple[Coord, Coord]] = Field(min_length=2, max_length=64)
    severity: Severity
    enabled: bool
    kind: Literal["Polygon", "Line"] = "Polygon"
    direction: Literal["Both", "Entry", "Exit"] = "Both"
    tolerance: float = Field(default=0.005, ge=0, le=0.1)
    dwell: int = Field(default=0, ge=0, le=86400)
    start: Clock | None = None
    end: Clock | None = None
    revision: int | None = None

    @model_validator(mode="after")
    def check(self):
        if (
            not valid(self.points, self.kind)
            or bool(self.start) != bool(self.end)
            or (self.start and self.start == self.end)
            or (self.kind == "Line" and self.dwell)
        ):
            raise ValueError("Invalid boundary or schedule")
        return self


class Update(BaseModel):
    status: Status
    assignee: Annotated[str, Field(max_length=60)] | None = None
    version: int = Field(ge=1)
    note: str = Field(max_length=1000)


class Policy(BaseModel):
    retentionDays: int = Field(ge=0, le=3650)
    escalateMinutes: int = Field(ge=0, le=1440)
