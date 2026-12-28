from datetime import datetime
from hmac import compare_digest
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    SecretStr,
    field_validator,
    model_validator,
)


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class RegisterRequest(StrictModel):
    email: EmailStr
    password: SecretStr = Field(min_length=12, max_length=128)
    confirm_password: SecretStr = Field(min_length=12, max_length=128)
    display_name: str = Field(min_length=1, max_length=80)

    @field_validator("confirm_password")
    @classmethod
    def matching_passwords(cls, value: SecretStr, info) -> SecretStr:
        password = info.data.get("password")
        if password and not compare_digest(password.get_secret_value().encode(), value.get_secret_value().encode()):
            raise ValueError("Passwords do not match")
        return value

    @field_validator("display_name")
    @classmethod
    def trim_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Display name cannot be blank")
        return value


class LoginRequest(StrictModel):
    email: EmailStr
    password: SecretStr = Field(min_length=1, max_length=128)


class PasswordChange(StrictModel):
    current_password: SecretStr = Field(min_length=1, max_length=128)
    new_password: SecretStr = Field(min_length=12, max_length=128)


class Preferences(StrictModel):
    theme: Literal["system", "light", "dark"] = "dark"
    distance_unit: Literal["km", "mi"] = "km"


class PreferencesPatch(StrictModel):
    theme: Literal["system", "light", "dark"] | None = None
    distance_unit: Literal["km", "mi"] | None = None

    @model_validator(mode="after")
    def no_nulls(self) -> "PreferencesPatch":
        if any(getattr(self, key) is None for key in self.model_fields_set):
            raise ValueError("Preference values cannot be null")
        return self


class UserPatch(StrictModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=80)
    bio: str | None = Field(default=None, max_length=500)
    preferences: PreferencesPatch | None = None

    @model_validator(mode="after")
    def validate_patch(self) -> "UserPatch":
        if not self.model_fields_set:
            raise ValueError("Provide at least one field")
        if "display_name" in self.model_fields_set:
            if not self.display_name or not self.display_name.strip():
                raise ValueError("Display name cannot be blank")
            self.display_name = self.display_name.strip()
        if "preferences" in self.model_fields_set and self.preferences is None:
            raise ValueError("Preferences cannot be null")
        return self


class UserView(StrictModel):
    id: str
    email: EmailStr
    display_name: str
    bio: str | None
    preferences: Preferences
    created_at: datetime
    updated_at: datetime


class AuthView(StrictModel):
    user: UserView
    csrf_token: str
