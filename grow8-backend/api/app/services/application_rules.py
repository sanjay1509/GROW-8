"""Pure application rules (no DB, no HTTP) so they are easy to unit test.

The same rules are enforced again by triggers in db/init/001_schema.sql; these
checks exist to give a clear error before the write is attempted (ADR 0006).
"""

from datetime import datetime

from grow8_common.models import ApplicationStatus, OpportunityStatus

ACTIVE = frozenset({ApplicationStatus.PENDING, ApplicationStatus.ACCEPTED})


def apply_refusal(
    status: OpportunityStatus,
    deadline: datetime | None,
    _limit: int | None,
    _active_applications: int,
    now: datetime,
) -> str | None:
    """Error code for why a new application can't be submitted, or None if it can.

    Pending applications are not limited; applicant_limit caps accepted applicants."""
    if status != OpportunityStatus.OPEN:
        return "OPPORTUNITY_NOT_OPEN"
    if deadline is not None and now > deadline:
        return "APPLICATION_DEADLINE_PASSED"
    return None


def accept_refusal(limit: int | None, accepted_applications: int) -> str | None:
    """Error code when accepting would exceed an opportunity's applicant limit."""
    if limit is not None and accepted_applications >= limit:
        return "APPLICANT_LIMIT_REACHED"
    return None


def can_decide(status: ApplicationStatus) -> bool:
    """A creator decides each application once, while it is pending."""
    return status == ApplicationStatus.PENDING


def can_withdraw(status: ApplicationStatus) -> bool:
    """A contributor may withdraw while the application still holds a place
    (pending or accepted). Work already submitted is checked separately."""
    return status in ACTIVE
