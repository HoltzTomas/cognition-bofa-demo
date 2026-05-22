from dataclasses import asdict, dataclass
from datetime import datetime, timezone


@dataclass(frozen=True)
class AuditEvent:
    event_type: str
    actor_id: str
    resource_id: str
    outcome: str
    created_at: datetime


def serialize_event(event: AuditEvent) -> dict[str, str]:
    payload = asdict(event)
    created_at = event.created_at.astimezone(timezone.utc)
    payload["created_at"] = created_at.isoformat()
    return payload
