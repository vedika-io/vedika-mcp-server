# @vedika-io/mcp-server

MCP server for the [Vedika Intelligence API](https://vedika.io) — astrology, divination and Vastu capabilities across Vedic, Western, KP, Chinese, Tarot, I Ching, Human Design, Numerology, and Ayurvedic domains, exposed as semantic tools for AI agents.

The server calls the documented Vedika API operations. Calculation and interpretation coverage varies by tool and account plan.

## Discovery metadata

The `server.json` descriptor identifies this package as `io.vedika/vedika-mcp-server` and uses standard input/output transport. It declares `VEDIKA_API_KEY` as a required secret environment variable. Supply your key in your MCP client's private environment settings; the descriptor contains no key value.

## Quick Start

Nothing to install: point your MCP client at `https://mcp.vedika.io/mcp` (streamable HTTP) and send your key as
`Authorization: Bearer vk_live_your_key_here`. This server runs version 2.3.0.

To run it on your own machine, install the npm package. Its newest version is 2.2.1.

```bash
npm install -g @vedika-io/mcp-server
```

Get your API key at [vedika.io/pricing](https://vedika.io/pricing) (starts at $12/mo). No free tier — every query costs money.

## Configuration

> **Where the key goes matters more than which client you use.**
>
> - Put it in the **gitignored** local settings file for your client, never the
>   shared one. A key in a committed config is a key you have published.
> - **Pin the version.** The examples below pin `@2.2.1`. `npx -y @vedika-io/mcp-server`
>   with no version resolves whatever npm currently tags `latest` on *every start*, so
>   a bad or hijacked release runs the moment it is published, with nothing recording
>   which version you were on.
> - Versions **before 2.0.4** send your key to whatever `VEDIKA_BASE_URL` names and
>   follow a redirect while carrying it. Do not pin below 2.0.4.
> - The key is a payment credential: every query costs money. Treat it like a card
>   number, not like a setting.


### Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "vedika": {
      "command": "npx",
      "args": ["-y", "@vedika-io/mcp-server@2.2.1"],
      "env": {
        "VEDIKA_API_KEY": "vk_live_your_key_here"
      }
    }
  }
}
```

### Claude Code

Add to `.claude/settings.local.json`:

> **Not `.claude/settings.json`.** That file is the shared, checked-in one — a key
> put there is committed, pushed, and in your history for good. `settings.local.json`
> is gitignored and stays on your machine. This README said `settings.json` until
> 2026-09-07, and the published 2.0.3 package still does.

```json
{
  "mcpServers": {
    "vedika": {
      "command": "npx",
      "args": ["-y", "@vedika-io/mcp-server@2.2.1"],
      "env": {
        "VEDIKA_API_KEY": "vk_live_your_key_here"
      }
    }
  }
}
```

### Cursor

Add to `~/.cursor/mcp.json` for all your projects, or to `.cursor/mcp.json` inside one project:

```json
{
  "mcpServers": {
    "vedika": {
      "command": "npx",
      "args": ["-y", "@vedika-io/mcp-server@2.2.1"],
      "env": {
        "VEDIKA_API_KEY": "YOUR_API_KEY"
      }
    }
  }
}
```

### Devin Desktop (Windsurf)

Add to `~/.config/devin/mcp_config.json` (on Windows `%APPDATA%\devin\mcp_config.json`; an older Windsurf reads `~/.codeium/windsurf/mcp_config.json`):

```json
{
  "mcpServers": {
    "vedika": {
      "command": "npx",
      "args": ["-y", "@vedika-io/mcp-server@2.2.1"],
      "env": {
        "VEDIKA_API_KEY": "vk_live_your_key_here"
      }
    }
  }
}
```

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `VEDIKA_API_KEY` | Yes | — | Your API key (format: `vk_live_*`). Sent as `Authorization: Bearer`. |
| `VEDIKA_BASE_URL` | No | `https://api.vedika.io` | Only `https://api.vedika.io` and the free sandbox `https://api.vedika.io/sandbox` are accepted. Any other value stops the server at startup, so a key cannot be routed to another host. |

---

## Tools

Prices per call: [vedika.io/pricing](https://vedika.io/pricing).

### Reports and voice (3 tools)

| Tool | Description |
|------|-------------|
| `vedika_report_catalog` | The report types the API can produce |
| `vedika_report` | One report; the janam kundli comes back as a PDF file |
| `vedika_voice_ask` | Ask by recording and get a spoken answer (not in the store list) |

### Core

| Tool | Description |
|------|-------------|
| `vedika_ai_chat` | Natural-language questions with Vedic, Western or KP selection and follow-up conversations. Operation and language availability depend on the route and account plan. [Current billing terms](https://vedika.io/pricing). |
| `vedika_conversation` | List, get, delete, or extend multi-turn conversations. |
| `vedika_memory_read`, `vedika_memory_replace`, `vedika_memory_delete` | What is saved across chats for one of your end users. Free. |

Vedika Pro Ultra answers unless `model` is `"pro-ultra-max"`, the stronger model, which costs more. `vedika_ai_chat` also takes:

| Input | What it does |
|-------|--------------|
| `webSearch` | Lets the answer search the web and read pages. The reply lists its `sources`. |
| `images` | Up to 600 photos, such as a kundli or a palm: data URL, base64 or https link; 10 MB each as base64, in a request of at most 25 MB. |
| `attachments` | Files (`title`, `mediaType`, `data` or `url`): PDF as base64 or https link, or text, CSV, Markdown or JSON as text. No limit on files or pages beyond the 25 MB request body. |
| `vastuContext` | A Vastu report the question is about: `{"report": …}`, or `{"reportRef": {"type": "upload", "id": …}}` for an uploaded PDF. |
| `show` | `chart` and `art` come back as SVG files, `card` as data beside the answer. |
| `memoryUserId` | Uses what is saved for this end user, when cross-chat memory is on for the key. |
| `responseSchema` | With `responseFormat: "json_schema"`, the answer is JSON in your shape. |

It also takes `stop` (one stop sequence, or up to 4) and `idempotencyKey`: the same key with the same question within 6 hours returns the first answer, free.

`speed` chose between levels that are retired. Older calls keep working: Vedika Pro Ultra answers them, at its price.

Your own tools stay in your agent: it can call them itself, before or after it asks Vedika.

### Vedic Computation

| Tool | Types |
|------|-------|
| `vedika_birth_chart` | kundli, birth-chart, planetary-positions, house-cusps, ascendant, birth-details |
| `vedika_dasha` | vimshottari, mahadasha, antardasha, pratyantardasha, yogini |
| `vedika_doshas` | mangal, kaal-sarp, pitru, nadi, all, sade-sati, sade-sati-advanced |
| `vedika_compatibility` | guna-milan, kundali, nakshatra-porutham, thirumana-porutham |
| `vedika_panchang` | full, tithi, nakshatra, yoga, karana |
| `vedika_muhurta` | choghadiya, hora, rahu-kaal, gulika-kaal, yamaghanta, abhijit, brahma, durmuhurta, combined, auspicious |
| `vedika_divisional_charts` | D2-D60 (15 charts: Hora, Drekkana, Chaturthamsa, Saptamsa, Navamsa, Dashamsa, Dwadashamsa, Shodasamsa, Vimsamsa, Chaturvimsamsa, Bhamsa, Trimsamsa, Khavedamsa, Akshavedamsa, Shashtiamsa) |
| `vedika_predictions` | daily, weekly, monthly, quarterly, yearly |
| `vedika_ashtakavarga` | planet (Bhinnashtakavarga), sarva (Sarvashtakavarga) |

### Western Astrology

| Tool | Types |
|------|-------|
| `vedika_western_transits` | chart, positions, aspects |
| `vedika_western_progressions` | chart, positions, aspects |
| `vedika_western_solar_return` | chart, positions, aspects |
| `vedika_western_relationship` | synastry, synastry-aspects, composite, composite-aspects |

### Cross-System (3 tools)

| Tool | Types |
|------|-------|
| `vedika_horoscope` | Vedic daily/weekly/monthly; Western daily or advanced daily |
| `vedika_numerology` | life-path, destiny, personality, soul-urge, personal-year, complete, compatibility, chaldean-name, chaldean-life-path |
| `vedika_varshaphal` | Vedic annual solar return (Tajaka system) |

### Supplementary

| Tool | Types |
|------|-------|
| `vedika_strength` | chandra-bala, tara-bala, upagraha, planet-relationship, shadbala |
| `vedika_calendar` | ritu, solstice, anandadi-yoga, auspicious-yoga, auspicious-period, inauspicious-period, gowri-nalla-neram, disha-shool, planet-transit, chandrashtama, chandrashtama-periods |

### Tarot & Divination

| Tool | Description |
|------|-------------|
| `vedika_tarot_draw` | Draw tarot cards in single, three-card, celtic-cross, horseshoe, relationship, or career spreads, from the Rider-Waite deck. |
| `vedika_tarot_daily` | Card of the day with meanings, keywords, and daily guidance. Cached per day. |
| `vedika_iching_cast` | Cast an I Ching hexagram (yarrow or coin method). Primary hexagram + changing lines + transformed hexagram. |

### Chinese Astrology

| Tool | Description |
|------|-------------|
| `vedika_chinese_zodiac` | Chinese zodiac animal, element, yin/yang, lucky numbers/colors, compatible/incompatible animals. Accounts for Chinese New Year dates. |
| `vedika_chinese_bazi` | Basic Ba Zi chart from a timezone-free datetime: Year/Month/Day/Hour pillars, Day Master, dominant element, and Five Element balance. Timezone-bearing input is held while accepted civil, zoned, or solar-time semantics remain unresolved. |

### Alternative Systems

| Tool | Description |
|------|-------------|
| `vedika_human_design_chart` | Human Design BodyGraph: Type, Strategy, Authority, Profile, defined/undefined Centers, Channels, Gates. |
| `vedika_crystals_recommend` | Crystal and gemstone recommendations by zodiac sign, planet, or need. Vedic ratna-shastra + modern crystal healing. |

### Vedic Extended

| Tool | Description |
|------|-------------|
| `vedika_matrimony_match` | Kundali matching: 36-point Ashtakoota, Dashakoot summary, dosha cancellations and overall verdict. `southIndian: true` for Porutham. |
| `vedika_dasha_ashtottari` | Ashtottari 108-year dasha cycle (alternative to Vimshottari). 8 planets, Mahadasha/Antardasha/Pratyantardasha depth. |
| `vedika_lalkitab_remedies` | Lal Kitab remedies for afflicted planets. Unique totkas (practical remedies) distinct from classical BPHS. Optional debt (rina) analysis. |
| `vedika_spiritual_mantra` | Personalized mantra recommendations from classical texts. Sanskrit + IAST transliteration, japa count, muhurta, mala material. |

### Spiritual & Wellness

| Tool | Description |
|------|-------------|
| `vedika_spiritual_deity` | Ishta Devata (personal deity) from Atmakaraka in Navamsa. Also Dharma, Palana, and Guru Devata. Per BPHS Ch.33. |
| `vedika_health_ayurvedic` | Ayurvedic Prakriti (constitution) analysis from birth chart. Vata/Pitta/Kapha balance, diet, herbs, seasonal recommendations. |

### Bundles

| Tool | Description |
|------|-------------|
| `vedika_daily_bundle` | The day's general content in one call: tarot card, angel number, crystal, mantra, moon phase, rune and I Ching. Not a per-sign horoscope. |
| `vedika_numerology_complete` | Full numerology report: Life Path, Destiny, Soul Urge, Personality, Maturity, Pinnacles, Challenges, Karmic Debt/Lessons. Pythagorean. |

### Utility

| Tool | Description |
|------|-------------|
| `vedika_usage` | Check wallet balance, usage history, summary, model breakdown (free) |

### Vastu

| Tool | Description |
|------|-------------|
| `vastu_reference` | Static Vastu reference tables (mandala grids, directions, defects, remedies, colours, materials, gate obstructions) |
| `vastu_audit_floor_plan` | Audit a room list against the compass zones it occupies |
| `vastu_room_placement` | Placement guidance for one room type in one zone |
| `vastu_mandala_project` | Project a Vastu Purusha Mandala grid onto a plot polygon |
| `vastu_generate_plan` | Generate a Vastu-compliant plan from a plot and room programme |
| `vastu_declination` | Degrees a compass points from true north at a place (World Magnetic Model 2025) |
| `vastu_operation` | Call any other Vastu operation by path suffix. `assessments/batch` requires a retained `idempotencyKey` |
| `vastu_job_submit`, `vastu_job_status`, `vastu_job_results`, `vastu_job_cancel`, `vastu_job_artifact` | Bulk Vastu jobs and artifacts (see below) |

---

## Input Patterns

### Birth Details (required by most Vedic/Western tools)

```json
{
  "datetime": "1990-06-15T14:30:00",
  "latitude": 28.6139,
  "longitude": 77.2090,
  "timezone": "+05:30",
  "ayanamsa": "lahiri"
}
```

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `datetime` | string | Yes | ISO 8601 format. Time is required for accurate house/ascendant. |
| `latitude` | number | Yes | -90 to 90. Polar latitudes >66.5 are rejected (unreliable houses). |
| `longitude` | number | Yes | -180 to 180. |
| `timezone` | string | Yes | UTC offset preferred (`+05:30`). IANA names also accepted (`Asia/Kolkata`). |
| `ayanamsa` | string | No | Default: `lahiri`. Options: `lahiri`, `kp`, `raman`, `yukteshwar`, `fagan-bradley`, `true-chitra`, `true-revati`, `ss-citra`. Only for Vedic -- Western tools ignore this. |

### Vedic Compatibility (male/female)

```json
{
  "type": "guna-milan",
  "male": { "datetime": "1992-03-15T10:30:00", "latitude": 28.61, "longitude": 77.20, "timezone": "+05:30" },
  "female": { "datetime": "1994-07-22T08:15:00", "latitude": 19.07, "longitude": 72.87, "timezone": "+05:30" }
}
```

### Western Relationship (person1/person2 -- gender-neutral)

```json
{
  "type": "synastry",
  "person1": { "datetime": "1990-01-15T14:30:00", "latitude": 40.71, "longitude": -74.00, "timezone": "-05:00" },
  "person2": { "datetime": "1992-08-22T09:45:00", "latitude": 34.05, "longitude": -118.24, "timezone": "-08:00" }
}
```

### Location-Only (panchang, muhurta)

```json
{
  "type": "choghadiya",
  "latitude": 28.6139,
  "longitude": 77.2090,
  "timezone": "+05:30"
}
```

All location fields are optional -- defaults to Delhi (28.6139, 77.2090, +05:30).

### Zodiac Signs (predictions, horoscope)

Accepts both English and Hindi (Roman transliteration):

| English | Hindi |
|---------|-------|
| aries | mesha |
| taurus | vrishabha |
| gemini | mithuna |
| cancer | karka |
| leo | simha |
| virgo | kanya |
| libra | tula |
| scorpio | vrishchika |
| sagittarius | dhanu |
| capricorn | makara |
| aquarius | kumbha |
| pisces | meena |

### Tarot Spreads

```json
{
  "spread": "celtic-cross",
  "question": "What should I focus on this month?",
  "deck": "rider-waite"
}
```

### Chinese Ba Zi

```json
{
  "datetime": "1990-06-15T14:30:00"
}
```

### Matrimony Match (bride/groom)

```json
{
  "bride": { "datetime": "1994-07-22T08:15:00", "latitude": 19.07, "longitude": 72.87, "timezone": "+05:30", "gender": "female" },
  "groom": { "datetime": "1992-03-15T10:30:00", "latitude": 28.61, "longitude": 77.20, "timezone": "+05:30", "gender": "male" }
}
```

---

## Output Examples

A tool returns the whole answer of the API as JSON. These samples are real answers cut short, and for the
calculations they show a part of `data`. The birth is 15 June 1990, 10:30 in New Delhi
(14:30 for the Ba Zi chart).

### vedika_birth_chart (type: "kundli")

```json
{
  "ascendant": {"sign": "Leo", "degree": 6.01, "nakshatra": {"name": "Magha", "lord": "Ketu", "pada": 2}},
  "planets": [
    {"name": "Sun", "sign": "Gemini", "house": 11, "degree": 0.12, "nakshatra": {"name": "Mrigashira", "lord": "Mars", "pada": 3}, "isRetrograde": false},
    {"name": "Moon", "sign": "Aquarius", "house": 7, "degree": 17.75, "nakshatra": {"name": "Shatabhisha", "lord": "Rahu", "pada": 4}, "isRetrograde": false},
    {"name": "Mars", "sign": "Pisces", "house": 8, "degree": 17.1, "nakshatra": {"name": "Revati", "lord": "Mercury", "pada": 1}, "isRetrograde": false}
  ],
  "houses": [
    {"number": 1, "sign": "Leo", "lord": "Sun"},
    {"number": 2, "sign": "Virgo", "lord": "Mercury"}
  ]
}
```

### vedika_dasha (system: "vimshottari")

```json
{
  "current_dasha": {
    "maha_dasha": {"planet": "Saturn", "start_date": "2009-06-29", "end_date": "2028-06-29"},
    "antar_dasha": {"planet": "Jupiter", "start_date": "2025-12-17", "end_date": "2028-06-29"},
    "pratyantar_dasha": {"planet": "Mercury", "start_date": "2026-09-12", "end_date": "2027-01-22"}
  },
  "maha_dasha": [
    {"planet": "Rahu", "start_date": "1990-06-15", "end_date": "1993-06-29", "duration_years": 3.04},
    {"planet": "Jupiter", "start_date": "1993-06-29", "end_date": "2009-06-29", "duration_years": 16.0},
    {"planet": "Saturn", "start_date": "2009-06-29", "end_date": "2028-06-29", "duration_years": 19.0}
  ]
}
```

### vedika_tarot_draw (spread: "three-card")

```json
{
  "reading": {
    "cards": [
      { "position": { "name": "Past" }, "card": { "name": "Ace of Wands" }, "isReversed": true, "message": { "meaning": "A good idea with no fuel under it yet." } },
      { "position": { "name": "Present" }, "card": { "name": "Ten of Pentacles" }, "isReversed": false, "message": { "meaning": "Family, home and wealth that last beyond one life." } },
      { "position": { "name": "Future" }, "card": { "name": "Six of Swords" }, "isReversed": false, "message": { "meaning": "A crossing from rough water into calm." } }
    ],
    "summary": "The reading opens with Ace of Wands and closes with Six of Swords."
  }
}
```

### vedika_chinese_bazi

```json
{
  "system": "chinese",
  "chart": {
    "yearPillar": { "stem": { "name": "Geng", "chinese": "庚", "element": "Metal", "polarity": "Yang" }, "branch": { "name": "Wu", "chinese": "午", "animal": "Horse", "element": "Fire", "polarity": "Yang" }, "label": "Geng Wu" },
    "monthPillar": { "stem": { "name": "Ren", "chinese": "壬", "element": "Water", "polarity": "Yang" }, "branch": { "name": "Wu", "chinese": "午", "animal": "Horse", "element": "Fire", "polarity": "Yang" }, "label": "Ren Wu" },
    "dayPillar": { "stem": { "name": "Xin", "chinese": "辛", "element": "Metal", "polarity": "Yin" }, "branch": { "name": "Hai", "chinese": "亥", "animal": "Pig", "element": "Water", "polarity": "Yin" }, "label": "Xin Hai" },
    "hourPillar": { "stem": { "name": "Yi", "chinese": "乙", "element": "Wood", "polarity": "Yin" }, "branch": { "name": "Wei", "chinese": "未", "animal": "Goat", "element": "Earth", "polarity": "Yin" }, "label": "Yi Wei" },
    "dayMaster": { "name": "Xin", "chinese": "辛", "element": "Metal", "polarity": "Yin" },
    "dominantElement": "Water",
    "elementBalance": { "Wood": 1, "Fire": 2, "Earth": 1, "Metal": 2, "Water": 2 }
  }
}
```

### vedika_compatibility (type: "guna-milan")

For the couple in "Matrimony Match" above.

```json
{
  "total_points": 13.5,
  "maximum_points": 36,
  "match_result": "Not Compatible",
  "gunaDetails": {
    "bhakoot": {"score": 0.0, "maxPoints": 7},
    "gana": {"score": 6.0, "maxPoints": 6},
    "grahaMaitri": {"score": 4.0, "maxPoints": 5},
    "nadi": {"score": 0.0, "maxPoints": 8},
    "tara": {"score": 1.5, "maxPoints": 3},
    "varna": {"score": 1.0, "maxPoints": 1},
    "vasya": {"score": 1.0, "maxPoints": 2},
    "yoni": {"score": 0.0, "maxPoints": 4}
  },
  "doshas": [
    {"doshaName": "Mangal Dosha", "present": true, "cancelled": true},
    {"doshaName": "Nadi Dosha", "present": true, "cancelled": false},
    {"doshaName": "Bhakoot Dosha", "present": true, "cancelled": false}
  ]
}
```

### vedika_panchang (element: "full")

For 13 March 2026 in New Delhi.

```json
{
  "vara": {"lord": "Venus", "name": "Friday"},
  "tithi": {"name": "Dashami", "paksha": {"name": "Krishna"}, "endsAt": "2026-03-14T08:11:27+05:30"},
  "nakshatra": {"name": "Purva Ashadha", "lord": "Venus", "endsAt": "2026-03-14T03:03:17+05:30"},
  "yoga": {"name": "Vyatipata", "endsAt": "2026-03-13T10:31:45+05:30"},
  "karana": {"name": "Vanija", "endsAt": "2026-03-13T19:24:36+05:30"},
  "sunMoon": {"sunrise": "2026-03-13T06:33:15+05:30", "sunset": "2026-03-13T18:28:29+05:30"}
}
```

### vedika_ai_chat

```json
{
  "response": "You have Cancer rising, with the Sun in Taurus in your eleventh house...",
  "metadata": { "usage": { "input_tokens": 5120, "output_tokens": 640 }, "cost": { "costUsd": 0.01, "currency": "USD" } },
  "followUps": ["Which months this year are most favourable for a job change?"],
  "conversationId": "conv_8f3a21"
}
```

### vedika_predictions (period: "daily")

```json
{
  "period": "daily",
  "periodStart": "2027-01-02",
  "prediction": "It is a warm day for couples and for business partners.",
  "predictions": {
    "career": {"score": 79, "sentiment": "positive", "tip": "Document your achievements today - they matter for future reviews."}
  },
  "luckyElements": {"luckyColor": "White", "luckyNumber": 33}
}
```

### vedika_western_transits (type: "aspects")

`planet1` is the planet in the sky, `planet2` the one in the birth chart.

```json
{
  "aspects": [
    {
      "planet1": {"name": "Sun"},
      "aspect": {"angle": 60, "name": "Sextile"},
      "planet2": {"name": "Moon"},
      "orb": 0.3736,
      "is_applying": false,
      "exact_time": "2027-01-02T03:10:59Z",
      "natalHouse": 5
    }
  ]
}
```

### vedika_usage (action: "wallet")

```json
{
  "balance": 2200,
  "balanceUnit": "cents",
  "balanceUsd": "22.00",
  "currency": "USD"
}
```

> **Note:** `balance` is in USD cents. `balanceUsd` is the same amount in dollars.

---

## Error Handling

All errors are returned as MCP tool errors with descriptive messages:

| Status | Meaning | Message Example |
|--------|---------|-----------------|
| 400 | Invalid input | `Bad Request: datetime is required` |
| 401 | Bad API key | `Invalid API key. Get one at https://vedika.io/pricing -- format: vk_live_*` |
| 402 | No balance | `Insufficient wallet balance (required $0.016, available $0.005, deficit $0.011). Add funds at https://vedika.io/dashboard. Do not retry until the wallet is topped up.` Never retried. |
| 403 | Inactive sub | `Subscription inactive or endpoint not included in your plan.` |
| 429 | Rate limited | Classified by the response body `code`. `RATE_LIMIT_EXCEEDED`: `Rate limited. Retry after 5s.` `DAILY_LIMIT_EXCEEDED`: `Daily call limit reached. Do not retry until the limit resets...` Never retried automatically. |
| 5xx | Server error | Retried once with 1s backoff. Every call carries one `Idempotency-Key` that the retry repeats (Vastu scan operations carry their identity in the body), so a paid call is charged once. |
| Timeout | Too slow | `Request timed out after 30s -- /v2/astrology/kundli` |

### Timeout Configuration

| Request Type | Timeout | Retries |
|-------------|---------|---------|
| AI chat (`vedika_ai_chat`) | 120s | No retry (already long) |
| POST computation endpoints | 30s | 1 retry on 5xx |
| GET endpoints | 15s | 1 retry on 5xx |

---

## Pricing

No free tier. Every query costs money. Free sandbox with mock data: set `VEDIKA_BASE_URL=https://api.vedika.io/sandbox`. See also [vedika.io/sandbox](https://vedika.io/sandbox).

| Plan | Price | Wallet Credits/mo | Rate Limit |
|------|-------|-------------------|------------|
| Starter | $12/mo | $12 | 50 requests a minute |
| Professional | $60/mo | $60 | 200 requests a minute |
| Business | $120/mo | $120 | 500 requests a minute |
| Enterprise | $240/mo | $240 | 1,000 requests a minute |

Get your API key at [vedika.io/pricing](https://vedika.io/pricing).

---

## Technical Details

- **Runtime**: Node.js 20+
- **Transport**: stdio (MCP standard)
- **Protocol versions**: `2026-07-28`, and `2025-11-25` and older for clients that open with `initialize`. The
  client's first message decides.
- **Dependencies**: `@modelcontextprotocol/server`, `zod` (zero other runtime deps)
- **HTTP**: Native `fetch` (no axios)
- **Idempotency**: Every call carries one `Idempotency-Key`; Vastu scan operations carry their identity in the body and send none. A tool that takes an explicit `idempotencyKey` (`vedika_ai_chat`, Vastu batch, jobs and `vastu_operation`) sends yours, also as `x-request-id`.
- **Retry**: One retry with 1s backoff on 5xx or a dropped connection, under the same key, so a paid call is charged once. 4xx responses, including 402 and 429, are never retried.
- **Timeouts**: AI chat 120s, POST computation 30s, GET endpoints 15s
- **Use**: the package is a program, not a library. Start it with `npx` or the `vedika-mcp-server` command, as in
  the setup above, whatever module format your own project has. To call the API from your own code, use
  [`@vedika-io/sdk`](https://www.npmjs.com/package/@vedika-io/sdk).

## Links

- [API Documentation](https://vedika.io/docs)
- [API Reference](https://vedika.io/api-reference)
- [Pricing](https://vedika.io/pricing)
- [Dashboard](https://vedika.io/dashboard)
- [MCP Server Page](https://vedika.io/mcp)
- [Support](mailto:support@vedika.io)

## License

MIT

### Vastu jobs and artifacts

Call `vastu_job_submit` with `request.operation` set to `assessments`, `plan-analyze` or `plan-report`, `request.items` containing unique `{id, input}` objects, and a caller-retained `idempotencyKey`. For a report handoff, use `input.format: "html"`; JSON reports and plan analyses expose JSON artifacts. Submission returns a stable `jobId` and `maxCharge` quote. Each successful item uses the existing single-item price, with no extra job fee; invalid items do not charge.

Use `vastu_job_status` to poll counts and charges, `vastu_job_results` to read pages (`nextCursor: null` ends pagination), and `vastu_job_artifact` with `jobId` and `itemId` to retrieve the exact deliverable and receipt. The same artifact is a read-only resource at `vedika://vastu/jobs/{jobId}/items/{itemId}`; URL-encode the item ID. Results and artifacts expire after seven days. `vastu_job_cancel` stops unstarted items; an in-flight item can complete and charge. Use package version 2.0.7 or later for these tools, and confirm that jobs are available on your account. The keyless sandbox returns stateless previews; it cannot retain a job for status or artifact retrieval.
