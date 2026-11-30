from typing import Annotated

from fastapi import APIRouter, Path

from app.dependencies.auth import CurrentContributor, DbSession
from app.schemas.organization_profile import OrganizationProfileRead
from app.services import organization_profile_service

router = APIRouter(prefix="/organizations", tags=["organization profiles"])
OrganizationId = Annotated[int, Path(ge=1)]


@router.get("/{organization_id}/profile", response_model=OrganizationProfileRead)
def get_organization_profile(
    organization_id: OrganizationId,
    session: DbSession,
    contributor: CurrentContributor,
) -> OrganizationProfileRead:
    """Organization details and public opportunity counts for contributors."""
    return organization_profile_service.get_profile(session, organization_id)
