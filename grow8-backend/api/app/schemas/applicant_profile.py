"""A creator's view of a contributor who applied to their opportunity."""

from pydantic import BaseModel

from app.schemas.common import UtcDateTime
from app.schemas.contributor_profile import ContributorProfileRead
from app.schemas.experience import ExperienceRead


class ProfileFeedbackRead(BaseModel):
    author_name: str
    opportunity_title: str
    rating: int
    comment: str | None
    created_at: UtcDateTime


class ApplicantProfileRead(BaseModel):
    profile: ContributorProfileRead
    experience: ExperienceRead
    feedback: list[ProfileFeedbackRead]
