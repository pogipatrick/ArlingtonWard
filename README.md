# Arlington Ward Calendar

One page with the ward calendar, the stake calendar, upcoming Sundays, and flyers. Built the same way as the Arlington Young Men site.

## Where the events come from

- **Stake events** (`data/stake.json`) update on their own. A GitHub Action (`.github/workflows/stake-calendar.yml`) downloads the Arlington Stake calendar from churchofjesuschrist.org every 4 hours and commits any changes. To update right away, open the **Actions** tab, pick **Update stake calendar**, and press **Run workflow**. Don't edit this file by hand; the next run replaces it.
- **Ward events** (`data/events.json`) are entered by hand. Only add public events; leadership meetings don't belong on this public site. Fields: `date`, `start`/`end` (24h) or `allDay` (+ `endDate`), `title`, `details`, `location`, `type`.
  - `type` is one of: `sunday`, `ward`, `temple`, `stake`, `holiday`. Youth events are kept off this calendar on purpose (the stake feed skips them too).
  - `alsoStake` (optional): a word from the matching stake event's title, like `"Anchor"`. If the stake calendar has that event the same day, the site shows only the stake version (with its real time and place), so nothing appears twice.
- **Flyers** (`data/supplements.json` + `flyers/`): same as the Young Men site. Only `title` and `image` are required; a flyer hides itself after its `until` date.

## Legend

The colored buttons above the calendar show or hide each kind of event. Leadership-only stake meetings (high council, stake council, committees, other wards' conferences) are left out on purpose, since this is a public site. Each person's choice is remembered on their device.

## QR code

`qr/` has a QR code that opens the site: `arlington-ward-calendar-qr-labeled.png` (with title, for posters and the bulletin), `arlington-ward-calendar-qr.png` (code only, 1640 px), and `arlington-ward-calendar-qr.svg` (scales to any size for print).
