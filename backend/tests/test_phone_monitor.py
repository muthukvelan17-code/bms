"""Tests for the lightweight Termux phone_monitor runner."""

import json
from unittest.mock import patch
from phone_monitor import check_once


def test_phone_monitor_notifies_once_after_watch_date(tmp_path):
    targets_file = tmp_path / "monitor_targets.json"
    state_file = tmp_path / "phone_state.json"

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

    state_flag = {"dec10": False}

    def fake_fetch(_url):
        dec10_attr = (
            'tabindex="0" aria-pressed="false"'
            if state_flag["dec10"]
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
        return 200, html

    with patch("phone_monitor.send_smtp_email") as mock_mail:
        mock_mail.return_value = (True, "Sent")

        r1 = check_once(targets_path=targets_file, state_path=state_file, fetcher=fake_fetch)
        assert r1[0]["notified"] is False
        assert mock_mail.call_count == 0

        state_flag["dec10"] = True
        r2 = check_once(targets_path=targets_file, state_path=state_file, fetcher=fake_fetch)
        assert r2[0]["notified"] is True
        assert mock_mail.call_count == 1

        r3 = check_once(targets_path=targets_file, state_path=state_file, fetcher=fake_fetch)
        assert r3[0]["notified"] is False
        assert mock_mail.call_count == 1
