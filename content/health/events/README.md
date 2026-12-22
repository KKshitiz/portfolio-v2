# Races and events

Each finished event is one YAML file here, shown in the "Races & events"
section of /health, newest first. Name files `YYYY-MM-DD-short-name.yaml`.

Photos go in `public/health/events/<file name without .yaml>/`. Three to five
works best (up to 8); the first is the large one on the card. JPG or WebP,
about 2000 px on the long side, is plenty: the site resizes them.

```yaml
name: Devils Circuit
date: "2026-11-15"
kind: ocr            # ocr, run, half-marathon, marathon, ultra, triathlon, cycling, other
location: Pune       # optional
distanceKm: 5        # optional; adds pace
finishTime: "42:18"  # optional, H:MM:SS or MM:SS
obstacles: { done: 12, total: 15 }   # optional, obstacle races
category: Men 25–29  # optional
rank: 38 / 612       # optional, free text
url: https://…       # optional link to the official result
notes: One or two lines about the race.   # optional
splits:              # optional
  - { label: First 2.5 km, time: "19:40" }
  - { label: Last 2.5 km, time: "22:38" }
photos:
  - { src: /health/events/2026-11-15-devils-circuit/1.jpg, caption: Start line }
  - { src: /health/events/2026-11-15-devils-circuit/2.jpg, alt: Climbing the rope wall }
  - { src: /health/events/2026-11-15-devils-circuit/3.jpg }
```

Only `name` and `date` are required. The card's big number is the finish
time, else obstacles cleared, else the distance.
