"""Creator access to the profile and public history of an applicant."""

from grow8_common.models import UserAccount
from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError
from app.repositories import application_repository, feedback_repository
from app.schemas.applicant_profile import ApplicantProfileRead, ProfileFeedbackRead
from app.services import contributor_profile_service, experience_service


def get_for_application(
    session: Session, creator: UserAccount, application_id: int
) -> ApplicantProfileRead:
    """Return profile information only when the creator owns the applied opportunity."""
    application = application_repository.get(session, application_id)
    if (
        application is None
        or application.opportunity.organization.owner_user_id != creator.user_id
    ):
        raise NotFoundError("Application not found", code="APPLICATION_NOT_FOUND")

    contributor = application.contributor.user
    feedback = feedback_repository.approved_received_by_user(
        session, contributor.user_id
    )
    return ApplicantProfileRead(
        profile=contributor_profile_service.get_for_creator(session, contributor),
        experience=experience_service.get_for_creator(session, contributor.user_id),
        feedback=[
            ProfileFeedbackRead(
                author_name=item.author.full_name,
                opportunity_title=item.application.opportunity.title,
                rating=item.rating,
                comment=item.comment,
                created_at=item.created_at,
            )
            for item in feedback
        ],
    )
