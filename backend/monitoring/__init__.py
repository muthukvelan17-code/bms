"""Monitoring package exporting detection, adapters, checking, and scheduling."""

from .detector import (
    DetectionResult,
    STATUS_ACCESS_BLOCKED,
    STATUS_CLOSED,
    STATUS_NO_SHOWS,
    STATUS_OPEN,
    STATUS_UNKNOWN,
    VALID_STATUSES,
    detect_booking_status,
)
from .adapter import (
    AdapterResponse,
    BookingDataAdapter,
    BookMyShowHttpAdapter,
    MockFixtureAdapter,
    OptionalPlaywrightAdapter,
    clear_mock_overrides,
    get_adapter_for_url,
    set_mock_scenario,
)
from .checker import check_booking_availability, monitor_all_movies, save_monitoring_history
from .scheduler import (
    get_scheduler_status,
    init_scheduler,
    reschedule_monitor_job,
    shutdown_scheduler,
)

__all__ = [
    "AdapterResponse",
    "BookingDataAdapter",
    "BookMyShowHttpAdapter",
    "DetectionResult",
    "MockFixtureAdapter",
    "OptionalPlaywrightAdapter",
    "STATUS_ACCESS_BLOCKED",
    "STATUS_CLOSED",
    "STATUS_NO_SHOWS",
    "STATUS_OPEN",
    "STATUS_UNKNOWN",
    "VALID_STATUSES",
    "check_booking_availability",
    "clear_mock_overrides",
    "detect_booking_status",
    "get_adapter_for_url",
    "get_scheduler_status",
    "init_scheduler",
    "monitor_all_movies",
    "reschedule_monitor_job",
    "save_monitoring_history",
    "set_mock_scenario",
    "shutdown_scheduler",
]
