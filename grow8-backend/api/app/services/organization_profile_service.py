"""Contributor-facing organization profile and opportunity totals."""

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError
from app.repositories import feedback_repository
from app.schemas.organization import OrganizationRead
from app.schemas.organization_profile import (
    OrganizationProfileCounts,
    OrganizationProfileFeedback,
    OrganizationProfileRead,
)
from grow8_common.models import CreatorOrganization


def get_profile(session: Session, organization_id: int) -> OrganizationProfileRead:
    organization = session.get(CreatorOrganization, organization_id)
    if organization is None:
        raise NotFoundError("Organization not found", code="ORGANIZATION_NOT_FOUND")

    row = session.execute(
        text(
            "SELECT "
            "  COUNT(CASE WHEN o.status <> 'draft' THEN 1 END) AS total_opportunities, "
            "  SUM(CASE WHEN o.status <> 'draft' "
            "    AND EXISTS (SELECT 1 FROM application a "
            "      WHERE a.opportunity_id = o.opportunity_id AND a.status = 'accepted') "
            "    AND EXISTS (SELECT 1 FROM application a "
            "      LEFT JOIN work_submission ws ON ws.application_id = a.application_id "
            "      LEFT JOIN work_verification wv ON wv.submission_id = ws.submission_id "
            "      WHERE a.opportunity_id = o.opportunity_id AND a.status = 'accepted' "
            "        AND (wv.verification_id IS NULL OR wv.decision <> 'approved')) "
            "    THEN 1 ELSE 0 END) AS in_progress_opportunities, "
            "  SUM(CASE WHEN o.status <> 'draft' "
            "    AND EXISTS (SELECT 1 FROM application a "
            "      WHERE a.opportunity_id = o.opportunity_id AND a.status = 'accepted') "
            "    AND NOT EXISTS (SELECT 1 FROM application a "
            "      LEFT JOIN work_submission ws ON ws.application_id = a.application_id "
            "      LEFT JOIN work_verification wv ON wv.submission_id = ws.submission_id "
            "      WHERE a.opportunity_id = o.opportunity_id AND a.status = 'accepted' "
            "        AND (wv.verification_id IS NULL OR wv.decision <> 'approved')) "
            "    THEN 1 ELSE 0 END) AS completed_opportunities, "
            "  SUM(CASE WHEN o.status <> 'draft' "
            "    AND EXISTS (SELECT 1 FROM opportunity_report r "
            "      WHERE r.opportunity_id = o.opportunity_id) "
            "    THEN 1 ELSE 0 END) AS reported_opportunities "
            "FROM opportunity o WHERE o.organization_id = :organization_id"
        ),
        {"organization_id": organization_id},
    ).one()

    feedback = feedback_repository.approved_received_by_user(
        session, organization.owner_user_id
    )
    return OrganizationProfileRead(
        organization=OrganizationRead.model_validate(organization),
        counts=OrganizationProfileCounts(
            total_opportunities=int(row.total_opportunities or 0),
            in_progress_opportunities=int(row.in_progress_opportunities or 0),
            reported_opportunities=int(row.reported_opportunities or 0),
            completed_opportunities=int(row.completed_opportunities or 0),
        ),
        feedback=[
            OrganizationProfileFeedback(
                author_name=item.author.full_name,
                opportunity_title=item.application.opportunity.title,
                rating=item.rating,
                comment=item.comment,
                created_at=item.created_at,
            )
            for item in feedback
        ],
    )
