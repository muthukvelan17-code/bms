"""Tests for the standalone GitHub Actions 24/7 monitor runner."""

import json
from unittest.mock import patch
from ci_monitor import run_ci_monitor
from monitoring.adapter import AdapterResponse, BookingDataAdapter


def test_ci_monitor_notifies_once_when_dec10_opens(tmp_path):
    targets_file = tmp_path / "monitor_targets.json"
    state_file = tmp_path / "monitor_state.json"

    targets_file.write_text(
        json.dumps(
            [
                {
                    "movie_name": "Rakki Cinemas: OMR, Kelambakkam",
                    "booking_url": "https://in.bookmyshow.com/cinemas/CHEN/rakki-cinemas-omr-kelambakkam/buytickets/RAKK/20261207",
                    "city": "Chennai",
                    "theatre": "Rakki Cinemas: OMR, Kelambakkam",
                    "watch_after_date": "2026-12-09",
                    "enabled": True,
                }
            ]
        ),
        encoding="utf-8",
    )

    class ToggleAdapter(BookingDataAdapter):
        def __init__(self):
            self.dec10_open = False

        def fetch(self, url: str, timeout: int = 15) -> AdapterResponse:
            dec10_attr = (
                'tabindex="0" aria-pressed="false"'
                if self.dec10_open
                else 'tabindex="-1" aria-disabled="true"'
            )
            html = f"""
            <html><body>
              <div role="button" tabindex="0" aria-pressed="true">Mon 07 Dec</div>
              <div role="button" tabindex="0" aria-pressed="false">Tue 08 Dec</div>
              <div role="button" tabindex="0" aria-pressed="false">Wed 09 Dec</div>
              <div role="button" {dec10_attr}>Thu 10 Dec</div>
              <div>10:10 PM</div>
            </body></html>
            """
            return AdapterResponse(ok=True, status_code=200, html=html, source="test")

    adapter = ToggleAdapter()

    with patch("ci_monitor.send_email_notification") as mock_email:
        mock_email.return_value = (True, "Sent")

        # Run 1: Dec 7-9 open -> no alert
        res1 = run_ci_monitor(targets_path=targets_file, state_path=state_file, adapter_override=adapter)
        assert res1[0]["notified"] is False
        assert mock_email.call_count == 0

        # Run 2: Dec 10 opens -> emails once
        adapter.dec10_open = True
        res2 = run_ci_monitor(targets_path=targets_file, state_path=state_file, adapter_override=adapter)
        assert res2[0]["notified"] is True
        assert mock_email.call_count == 1

        # Run 3: Dec 10 still open -> no duplicate email
        res3 = run_ci_monitor(targets_path=targets_file, state_path=state_file, adapter_override=adapter)
        assert res3[0]["notified"] is False
        assert mock_email.call_count == 1
