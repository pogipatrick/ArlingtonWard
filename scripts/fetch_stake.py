"""Download the Arlington Stake calendar (iCal) and write data/stake.json.

Run by .github/workflows/stake-calendar.yml on a schedule, so the site always
shows the stake calendar as it is published on churchofjesuschrist.org.

    pip install icalendar recurring-ical-events
    python scripts/fetch_stake.py            # fetch from the live feed
    python scripts/fetch_stake.py feed.ics   # or read a saved .ics file
"""
import datetime as dt
import json
import pathlib
import re
import sys
import urllib.request
from zoneinfo import ZoneInfo

FEED = ("https://churchofjesuschrist.org/church-calendar/services/ext/v3.0/"
        "export/ical/group/82389641292e45c0a6e44708dd70669b")
TZ = ZoneInfo("America/Los_Angeles")
OUT = pathlib.Path(__file__).resolve().parent.parent / "data" / "stake.json"
PAST_DAYS, FUTURE_DAYS = 60, 550

# Leadership-only stake meetings. This is a public site, so they are left out.
LEADER_ONLY = re.compile(
    r"High Council|Stake Council|Committee|Leadership|Missionary Meeting|"
    r"Family History Meeting|Planning|zone conference|Organization Training|"
    r"Parent'?s meeting", re.I)
# Youth events are left out too; this calendar is for the ward as a whole.
YOUTH = re.compile(r"\bYouth\b|Anchor|Seminary|Jr\./Sr\.|Priesthood Commemoration Campout|Temple Trip Kickoff", re.I)
STAKE_CENTER = re.compile(r"17222 43rd Ave", re.I)


def tidy_title(summary):
    # "Anchor - Arlington Washington Stake - Stake Activities" -> "Anchor"
    title = re.split(r"\s+-\s+Arlington Washington Stake\b", summary)[0]
    return re.sub(r"[\[\]]+$", "", title).strip()


def tidy_location(loc):
    loc = re.sub(r"\s*\n\s*", ", ", (loc or "").strip())
    if not loc:
        return ""
    if STAKE_CENTER.search(loc):
        return "Arlington Stake Center"
    return re.sub(r",?\s*UNITED STATES$", "", loc).title()


def kind(title):
    if YOUTH.search(title):
        return "youth"
    if LEADER_ONLY.search(title):
        return "stakelead"
    if re.search(r"Ward Conference", title) and not title.startswith("Arlington Ward"):
        return "stakelead"  # other wards' conferences
    return "stake"


def normalize(summary, location, description, start, end, all_day):
    """start/end are date (all-day, end exclusive) or aware datetimes."""
    title = tidy_title(summary)
    e = {"date": None, "title": title, "type": kind(title), "source": "stake"}
    if all_day:
        e["date"] = start.isoformat()
        e["allDay"] = True
        last = (end - dt.timedelta(days=1)) if end else start
        if last > start:
            e["endDate"] = last.isoformat()
    else:
        s, f = start.astimezone(TZ), (end or start).astimezone(TZ)
        e["date"] = s.date().isoformat()
        e["start"] = s.strftime("%H:%M")
        if f > s:
            e["end"] = f.strftime("%H:%M")
            if f.date() != s.date():
                e["endDate"] = f.date().isoformat()
    details = (description or "").strip()
    if details and details != title:
        e["details"] = re.sub(r"\n{3,}", "\n\n", details)
    where = tidy_location(location)
    if where:
        e["location"] = where
    return e


def from_ics(raw):
    import icalendar
    import recurring_ical_events

    cal = icalendar.Calendar.from_ical(raw)
    today = dt.date.today()
    lo, hi = today - dt.timedelta(days=PAST_DAYS), today + dt.timedelta(days=FUTURE_DAYS)
    out = []
    for ev in recurring_ical_events.of(cal).between(lo, hi):
        if str(ev.get("STATUS", "")).upper() == "CANCELLED":
            continue
        start = ev.decoded("DTSTART")
        end = ev.decoded("DTEND") if ev.get("DTEND") else None
        all_day = not isinstance(start, dt.datetime)
        if not all_day and start.tzinfo is None:
            start = start.replace(tzinfo=TZ)
            end = end.replace(tzinfo=TZ) if end else None
        out.append(normalize(str(ev.get("SUMMARY", "")), str(ev.get("LOCATION", "")),
                             str(ev.get("DESCRIPTION", "")), start, end, all_day))
    return out


def write(events):
    events.sort(key=lambda e: (e["date"], e.get("start", ""), e["title"]))
    seen, unique = set(), []
    for e in events:
        k = (e["date"], e.get("start"), e["title"])
        if k not in seen:
            seen.add(k)
            unique.append(e)
    if OUT.exists():
        try:
            if json.loads(OUT.read_text()).get("events") == unique:
                print("stake calendar unchanged")
                return
        except ValueError:
            pass
    doc = {"updated": dt.datetime.now(TZ).isoformat(timespec="minutes"), "events": unique}
    OUT.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {len(unique)} stake events to {OUT}")


def main():
    if len(sys.argv) > 1:
        raw = pathlib.Path(sys.argv[1]).read_bytes()
    else:
        req = urllib.request.Request(FEED, headers={"User-Agent": "Mozilla/5.0 (ward-calendar)"})
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
    events = [e for e in from_ics(raw) if e["type"] not in ("stakelead", "youth")]
    if not events:
        sys.exit("feed returned no events; keeping the old data/stake.json")
    write(events)


if __name__ == "__main__":
    main()
