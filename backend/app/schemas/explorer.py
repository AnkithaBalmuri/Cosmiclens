from datetime import date as DateType
from datetime import datetime
from datetime import time as TimeType
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

Category = Literal["Galaxies", "Nebulae", "Stars", "Planets", "Black Holes", "Supernovae",
                   "Exoplanets", "Constellations", "Solar System", "Deep Space", "Unclassified"]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PossibleIdentification(Strict):
    name: str
    source: str
    note: str


class Analysis(Strict):
    category: Category
    visual_description: str = Field(min_length=1, max_length=2000)
    explanation: str = Field(min_length=1, max_length=2000)
    uncertainty: str = Field(min_length=1, max_length=1000)
    method: Literal["vision_model", "local_pixel_analysis"]
    possible_identification: PossibleIdentification | None = None


class LocationFields(Strict):
    place: str = Field(default="", max_length=120)
    city: str = Field(default="", max_length=100)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    location_source: Literal["exif", "gps", "map", "search", "manual"] | None = None

    @model_validator(mode="after")
    def coordinates_together(self):
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("Latitude and longitude must be supplied together")
        return self


class DiscoveryView(Strict):
    id: str
    analysis: Analysis | None
    saved: bool
    created_at: datetime
    kind: Literal["analysis", "memory"] = "analysis"
    memory: "MemoryFields | None" = None
    metadata: dict | None = None
    location: LocationFields | None = None


class MemoryFields(LocationFields):
    title: str = Field(default="Untitled sky memory", min_length=1, max_length=120)
    date: DateType | None = None
    time: TimeType | None = None
    place: str = Field(default="", max_length=120)
    city: str = Field(default="", max_length=100)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    description: str = Field(default="", max_length=4000)
    notes: str = Field(default="", max_length=4000)
    tags: list[str] = Field(default_factory=list, max_length=20)
    mood: str = Field(default="", max_length=60)
    occasion: str = Field(default="", max_length=120)


DiscoveryView.model_rebuild()


class AskRequest(Strict):
    question: str = Field(min_length=3, max_length=2000)
    conversation_id: str | None = None
    discovery_id: str | None = None
    theory_slug: str | None = Field(default=None, max_length=80)


class Citation(Strict):
    id: str
    title: str
    page: int | None = None
    url: str | None = None
    excerpt: str


class Answer(Strict):
    conversation_id: str
    answer: str
    citations: list[Citation]
    mode: Literal["groq", "local_retrieval"]


class DocumentView(Strict):
    id: str
    title: str
    created_at: datetime
    chunk_count: int
