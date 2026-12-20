(function () {
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  // Event types, in legend order. "on: false" types start hidden; people can
  // turn them on in the legend and the choice is remembered on their device.
  var TYPES = [
    { id: "sunday", label: "Sundays", on: true },
    { id: "ward", label: "Ward", on: true },
    { id: "temple", label: "Temple", on: true },
    { id: "stake", label: "Stake", on: true },
    { id: "holiday", label: "Holidays", on: true }
  ];
  var shown = {};
  try { shown = JSON.parse(localStorage.getItem("wardcal-types") || "{}"); } catch (e) {}
  TYPES.forEach(function (t) { if (!(t.id in shown)) shown[t.id] = t.on; });

  // Sacrament meeting times. It moves to 11:30 AM in January 2027.
  var SERVICE = [
    { from: "2000-01-01", start: "10:00", end: "12:00" },
    { from: "2027-01-01", start: "11:30", end: "13:30" }
  ];
  var all = [], events = [], view;

  function parse(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function key(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function short(d) { return MONTHS[d.getMonth()].slice(0, 3) + " " + d.getDate(); }
  function fmtTime(t) { if (!t) return ""; var h = +t.slice(0, 2), m = t.slice(3); return (h % 12 || 12) + (m === "00" ? "" : ":" + m) + (h < 12 ? " AM" : " PM"); }
  function when(e) {
    if (e.allDay) return e.endDate ? "Through " + short(parse(e.endDate)) : "All day";
    return fmtTime(e.start) + (e.end ? " to " + (e.endDate && e.endDate !== e.date ? short(parse(e.endDate)) + ", " : "") + fmtTime(e.end) : "");
  }
  function chipTime(e) {
    var a = fmtTime(e.start).replace(" ", "").toLowerCase();
    if (!e.end || (e.endDate && e.endDate !== e.date)) return a;
    var b = fmtTime(e.end).replace(" ", "").toLowerCase();
    if (a.slice(-2) === b.slice(-2)) a = a.slice(0, -2);
    return a + "–" + b;
  }
  function el(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }
  function last(e) { return e.endDate || e.date; }
  function onDay(k) { return events.filter(function (e) { return e.date <= k && last(e) >= k; }); }

  function item(e, showDate) {
    var li = el("li", "ev t-" + e.type);
    var d = parse(e.date);
    li.appendChild(el("div", "when", (showDate ? DAYS[d.getDay()] + " " + short(d) + " · " : "") + when(e)));
    var what = el("div", "what", e.title);
    if (e.source === "stake") what.appendChild(el("span", "src", "Stake calendar"));
    li.appendChild(what);
    if (e.details) li.appendChild(el("div", "details muted", e.details));
    if (e.location) li.appendChild(el("div", "where muted small", "📍 " + e.location));
    return li;
  }

  function applyFilter() {
    events = all.filter(function (e) { return shown[e.type] !== false; });
    renderWeek(); renderSundays(); renderMonth();
  }

  function renderService() {
    var now = new Date(), d = new Date(now); d.setHours(0, 0, 0, 0);
    d = addDays(d, (7 - d.getDay()) % 7);
    var k = key(d), t = SERVICE.filter(function (s) { return s.from <= k; }).pop();
    if (d.getDay() === now.getDay() && now.getHours() * 60 + now.getMinutes() >= +t.end.slice(0, 2) * 60 + +t.end.slice(3)) {
      d = addDays(d, 7); k = key(d); t = SERVICE.filter(function (s) { return s.from <= k; }).pop();
    }
    // "Sacrament meeting only" Sundays are one hour (e.g. 10 to 11 AM) instead of two.
    var only = all.some(function (e) { return e.date === k && /sacrament meeting only/i.test(e.title + " " + (e.details || "")); });
    var endT = only ? String(+t.start.slice(0, 2) + 1).padStart(2, "0") + t.start.slice(2) : t.end;
    document.getElementById("service-when").textContent = "Sunday, " + short(d) + ", " + fmtTime(t.start) + " – " + fmtTime(endT);
    var ul = document.getElementById("service-notes"); ul.innerHTML = "";
    all.filter(function (e) { return e.date === k && e.type === "sunday"; }).forEach(function (e) {
      ul.appendChild(el("li", null, e.title));
    });
  }

  function renderLegend() {
    var box = document.getElementById("legend"); box.innerHTML = "";
    TYPES.forEach(function (t) {
      var b = el("button", "tag t-" + t.id + (shown[t.id] ? "" : " off"), t.label);
      b.type = "button";
      b.setAttribute("aria-pressed", shown[t.id] ? "true" : "false");
      b.onclick = function () {
        shown[t.id] = !shown[t.id];
        try { localStorage.setItem("wardcal-types", JSON.stringify(shown)); } catch (e) {}
        renderLegend(); applyFilter();
      };
      box.appendChild(b);
    });
  }

  function renderWeek() {
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var end = addDays(today, 6);
    document.getElementById("week-range").textContent = short(today) + " to " + short(end);
    var ul = document.getElementById("week-events"); ul.innerHTML = "";
    var list = events.filter(function (e) { return last(e) >= key(today) && e.date <= key(end); });
    if (!list.length) ul.appendChild(el("li", "empty muted", "Nothing scheduled this week."));
    list.forEach(function (e) { ul.appendChild(item(e, true)); });
  }

  function renderSundays() {
    var ul = document.getElementById("sunday-list"); ul.innerHTML = "";
    var d = new Date(); d.setHours(0, 0, 0, 0); d = addDays(d, (7 - d.getDay()) % 7);
    for (var i = 0; i < 5; i++, d = addDays(d, 7)) {
      var k = key(d);
      var li = el("li");
      li.appendChild(el("div", "when", "Sun " + short(d)));
      var list = onDay(k).filter(function (e) { return !(e.endDate && e.date < k && e.type !== "stake"); });
      if (!list.length) li.appendChild(el("div", "muted small", "Regular Sunday meetings."));
      var u2 = el("ul", "mini");
      list.forEach(function (e) {
        var x = el("li", "t-" + e.type, (e.allDay ? "" : when(e) + " · ") + e.title);
        u2.appendChild(x);
      });
      li.appendChild(u2);
      ul.appendChild(li);
    }
  }

  function renderMonth() {
    var y = view.getFullYear(), m = view.getMonth();
    document.getElementById("month-title").textContent = MONTHS[m] + " " + y;
    var grid = document.getElementById("grid"); grid.innerHTML = "";
    DAYS.forEach(function (d) { grid.appendChild(el("div", "dow", d)); });
    var first = new Date(y, m, 1), start = addDays(first, -first.getDay());
    var todayKey = key(new Date());
    for (var i = 0; i < 42; i++) {
      var d = addDays(start, i);
      if (i >= 35 && d.getMonth() !== m) break;
      var cell = el("div", "cell" + (d.getMonth() !== m ? " other" : "") + (key(d) === todayKey ? " today" : ""));
      cell.appendChild(el("div", "num", d.getDate()));
      onDay(key(d)).forEach(function (e) {
        var c = el("div", "chip t-" + e.type, (e.allDay ? "" : chipTime(e) + " ") + e.title);
        c.title = e.title + " · " + when(e) + (e.location ? " · " + e.location : "");
        cell.appendChild(c);
      });
      grid.appendChild(cell);
    }
    var ul = document.getElementById("month-list"); ul.innerHTML = "";
    var mk = y + "-" + String(m + 1).padStart(2, "0");
    var list = events.filter(function (e) { return e.date.slice(0, 7) <= mk && last(e).slice(0, 7) >= mk; });
    if (!list.length) ul.appendChild(el("li", "empty muted", "Nothing on the calendar this month yet."));
    list.forEach(function (e) { ul.appendChild(item(e, true)); });
  }

  function hhmm(t, addMin) { var m = +t.slice(0, 2) * 60 + +t.slice(3) + addMin; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }

  // Adds the regular Sunday meetings (with start and end times) to every Sunday,
  // except conference weekends. "Sacrament meeting only" Sundays are one hour.
  // A ward note like "Christmas sacrament meeting" becomes that Sunday's title.
  function addSundayMeetings(list) {
    var out = list.slice(), d = parse("2026-11-01"), stop = parse("2028-01-31");
    for (; d <= stop; d = addDays(d, 7)) {
      var k = key(d), day = list.filter(function (e) { return e.date <= k && last(e) >= k; });
      if (day.some(function (e) { return /General Conference|Stake Conference/i.test(e.title); })) continue;
      var t = SERVICE.filter(function (s) { return s.from <= k; }).pop();
      var only = day.some(function (e) { return /sacrament meeting only/i.test(e.title + " " + (e.details || "")); });
      var named = day.filter(function (e) { return e.type === "sunday" && /sacrament meeting/i.test(e.title) && !/only|now starts/i.test(e.title); })[0];
      var mid = hhmm(t.start, 60);
      out.push({
        date: k, start: t.start, end: only ? mid : t.end, type: "sunday",
        title: named ? named.title : (only ? "Sacrament meeting" : "Sunday meetings"),
        details: only ? "Sacrament meeting only." : "Sacrament meeting " + fmtTime(t.start) + " to " + fmtTime(mid) + ", then classes until " + fmtTime(t.end) + ".",
        location: "Arlington Stake Center"
      });
    }
    out = out.filter(function (e) {
      if (e.title === "Sacrament meeting only") return false;
      if (e.type === "sunday" && e.allDay && /sacrament meeting/i.test(e.title) && !/only|now starts/i.test(e.title)) return false;
      return true;
    });
    return out.sort(function (a, b) {
      return (a.date + (a.allDay ? "" : a.start || "")).localeCompare(b.date + (b.allDay ? "" : b.start || ""));
    });
  }

  // Ward events that the stake calendar
  // also lists carry "alsoStake": a word from the stake event's title. When the
  // live stake feed has a matching event that day, the stake copy wins (it has
  // the real time and place), so the event isn't shown twice.
  function merge(ward, stake) {
    var keep = ward.filter(function (w) {
      if (!w.alsoStake) return true;
      var needle = w.alsoStake.toLowerCase();
      return !stake.some(function (s) {
        return s.date <= last(w) && last(s) >= w.date && s.title.toLowerCase().indexOf(needle) !== -1;
      });
    });
    return keep.concat(stake).sort(function (a, b) {
      return (a.date + (a.allDay ? "" : a.start || "")).localeCompare(b.date + (b.allDay ? "" : b.start || ""));
    });
  }

  document.getElementById("prev").onclick = function () { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); renderMonth(); };
  document.getElementById("next").onclick = function () { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); renderMonth(); };
  var now = new Date(); view = new Date(now.getFullYear(), now.getMonth(), 1);
  renderLegend();

  function getJSON(url, fallback) {
    return fetch(url, { cache: "no-store" }).then(function (r) { return r.json(); }).catch(function () { return fallback; });
  }

  Promise.all([getJSON("data/events.json", null), getJSON("data/stake.json", { events: [] })]).then(function (res) {
    if (!res[0]) { document.getElementById("week-range").textContent = "Couldn't load the calendar. Please refresh."; return; }
    all = addSundayMeetings(merge(res[0], res[1].events || []));
    if (res[1].updated) {
      var u = new Date(res[1].updated);
      document.getElementById("stake-updated").textContent = "Stake events last changed " + short(u) + ", " + u.getFullYear() + ". The site checks the stake calendar for changes every few hours.";
    }
    applyFilter();
    renderService();
  });

  getJSON("data/supplements.json", []).then(function (items) {
    var box = document.getElementById("flyers"), today = key(new Date());
    items = items.filter(function (f) { return !f.until || f.until >= today; })
      .sort(function (a, b) { return (b.posted || "").localeCompare(a.posted || ""); });
    if (!items.length) { box.appendChild(el("p", "muted", "No flyers right now.")); return; }
    items.forEach(function (f) {
      // A supplement can be a flyer (image) or a text-only notice.
      var fig = el("figure", "flyer" + (f.image ? "" : " note"));
      if (f.image) {
        var a = el("a"); a.href = f.image; a.target = "_blank"; a.rel = "noopener";
        var img = el("img"); img.src = f.image; img.alt = f.title; img.loading = "lazy";
        a.appendChild(img); fig.appendChild(a);
      }
      var cap = el("figcaption");
      cap.appendChild(el("div", "what", f.title));
      if (f.details) cap.appendChild(el("div", "details muted", f.details));
      if (f.email) { var m = el("a", "mail", f.email); m.href = "mailto:" + f.email; cap.appendChild(m); }
      (f.links || (f.link ? [{ url: f.link, text: f.linkText }] : [])).forEach(function (l) {
        var b = el("a", "btn small", l.text || "Open link"); b.href = l.url; b.target = "_blank"; b.rel = "noopener"; cap.appendChild(b);
      });
      fig.appendChild(cap); box.appendChild(fig);
    });
  });
})();
