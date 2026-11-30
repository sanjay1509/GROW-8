"""Public organization profile shown to contributors."""

from pydantic import BaseModel

from app.schemas.common import UtcDateTime
from app.schemas.organization import OrganizationRead


class OrganizationProfileCounts(BaseModel):
    total_opportunities: int
    in_progress_opportunities: int
    reported_opportunities: int
    completed_opportunities: int


class OrganizationProfileFeedback(BaseModel):
    author_name: str
    opportunity_title: str
    rating: int
    comment: str | None
    created_at: UtcDateTime


class OrganizationProfileRead(BaseModel):
    organization: OrganizationRead
    counts: OrganizationProfileCounts
    feedback: list[OrganizationProfileFeedback]
