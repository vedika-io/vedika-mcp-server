# @vedika-io/mcp-server

MCP server for the [Vedika Intelligence API](https://vedika.io) — astrology, divination and Vastu capabilities across Vedic, Western, KP, Chinese, Tarot, I Ching, Human Design, Numerology, and Ayurvedic domains, exposed as semantic tools for AI agents.

The server calls the documented Vedika API operations. Calculation and interpretation coverage varies by tool and account plan.

## Discovery metadata

The `server.json` descriptor identifies this package as `io.github.vedika-io/vedika-mcp-server` and uses standard input/output transport. It declares `VEDIKA_API_KEY` as a required secret environment variable. Supply your key in your MCP client's private environment settings; the descriptor contains no key value.

## Quick Start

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

Add to Cursor Settings > MCP Servers:

```json
{
  "vedika": {
    "command": "npx",
    "args": ["-y", "@vedika-io/mcp-server@2.2.1"],
    "env": {
      "VEDIKA_API_KEY": "vk_live_your_key_here"
    }
  }
}
```

### Windsurf

Add to `~/.windsurf/mcp_config.json`:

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
| `vedika_tarot_draw` | Draw tarot cards in single, three-card, celtic-cross, horseshoe, relationship, or career spreads. Rider-Waite, Thoth, or Marseille decks. |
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
| `vastu_declination` | Coarse magnetic-declination reference estimate |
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

### vedika_birth_chart (type: "kundli")

```json
{
  "ascendant": { "sign": "Virgo", "degree": 14.23, "nakshatra": "Hasta", "pada": 2 },
  "planets": [
    { "name": "Sun", "sign": "Taurus", "house": 9, "degree": 0.85, "nakshatra": "Krittika", "pada": 4, "retrograde": false, "dignity": "Neutral" },
    { "name": "Moon", "sign": "Cancer", "house": 11, "degree": 22.14, "nakshatra": "Ashlesha", "pada": 3, "retrograde": false, "dignity": "Own" },
    { "name": "Mars", "sign": "Pisces", "house": 7, "degree": 6.52, "nakshatra": "Uttara Bhadrapada", "pada": 2, "retrograde": false, "dignity": "Neutral" }
  ],
  "houses": [
    { "house": 1, "sign": "Virgo", "degree": 14.23, "lord": "Mercury" },
    { "house": 2, "sign": "Libra", "degree": 12.15, "lord": "Venus" }
  ]
}
```

### vedika_dasha (system: "vimshottari")

```json
{
  "currentDasha": {
    "mahadasha": { "planet": "Jupiter", "start": "2020-03-15", "end": "2036-03-15" },
    "antardasha": { "planet": "Saturn", "start": "2024-09-01", "end": "2027-03-15" },
    "pratyantar": { "planet": "Mercury", "start": "2025-11-20", "end": "2026-04-30" }
  },
  "dashaTimeline": [
    { "planet": "Ketu", "start": "1990-06-15", "end": "1997-06-15", "years": 7 },
    { "planet": "Venus", "start": "1997-06-15", "end": "2017-06-15", "years": 20 },
    { "planet": "Sun", "start": "2017-06-15", "end": "2023-06-15", "years": 6 }
  ]
}
```

### vedika_tarot_draw (spread: "three-card")

```json
{
  "spread": "three-card",
  "cards": [
    { "position": "past", "card": "The Tower", "number": 16, "suit": "major", "reversed": false, "meaning": "Sudden upheaval, revelation, awakening" },
    { "position": "present", "card": "Two of Cups", "number": 2, "suit": "cups", "reversed": false, "meaning": "Partnership, harmony, mutual attraction" },
    { "position": "future", "card": "The Star", "number": 17, "suit": "major", "reversed": false, "meaning": "Hope, renewal, inspiration, serenity" }
  ],
  "deck": "rider-waite"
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

```json
{
  "totalScore": 26,
  "maxScore": 36,
  "recommendation": "Good match",
  "factors": [
    { "name": "Varna", "score": 1, "maxScore": 1, "description": "Spiritual compatibility" },
    { "name": "Vashya", "score": 2, "maxScore": 2, "description": "Mutual attraction" },
    { "name": "Tara", "score": 3, "maxScore": 3, "description": "Birth star compatibility" },
    { "name": "Yoni", "score": 3, "maxScore": 4, "description": "Physical compatibility" },
    { "name": "Graha Maitri", "score": 5, "maxScore": 5, "description": "Mental compatibility" },
    { "name": "Gana", "score": 5, "maxScore": 6, "description": "Temperament" },
    { "name": "Bhakoot", "score": 7, "maxScore": 7, "description": "Health & wealth" },
    { "name": "Nadi", "score": 0, "maxScore": 8, "description": "Genetic compatibility" }
  ],
  "mangalDosha": { "male": false, "female": true, "compatible": true }
}
```

### vedika_panchang (element: "full")

```json
{
  "date": "2026-03-13",
  "vara": { "name": "Friday", "deity": "Shukra" },
  "tithi": { "name": "Krishna Chaturdashi", "deity": "Shiva", "endTime": "2026-03-13T18:45:00+05:30" },
  "nakshatra": { "name": "Purva Bhadrapada", "lord": "Jupiter", "endTime": "2026-03-13T22:10:00+05:30" },
  "yoga": { "name": "Siddha", "endTime": "2026-03-13T15:30:00+05:30" },
  "karana": { "name": "Vanija", "endTime": "2026-03-13T18:45:00+05:30" },
  "sunrise": "06:28:00+05:30",
  "sunset": "18:22:00+05:30"
}
```

### vedika_ai_chat

```json
{
  "response": "Based on your birth chart, Jupiter is currently transiting your 7th house...",
  "conversationId": "conv_abc123",
  "tokens": { "input": 1250, "output": 480 },
  "cost": 0.012,
  "system": "vedic"
}
```

### vedika_predictions (period: "daily")

```json
{
  "sign": "aries",
  "period": "daily",
  "date": "2026-03-13",
  "prediction": {
    "overall": "A favorable day for career decisions...",
    "career": "Professional growth opportunities emerge...",
    "love": "Venus influence brings harmony...",
    "health": "Focus on physical activity...",
    "finance": "Avoid impulsive spending..."
  },
  "luckyNumber": 7,
  "luckyColor": "Red"
}
```

### vedika_western_transits (type: "aspects")

```json
{
  "transitAspects": [
    {
      "transitPlanet": "Saturn",
      "transitSign": "Pisces",
      "transitDegree": 22.5,
      "natalPlanet": "Moon",
      "natalSign": "Gemini",
      "natalDegree": 24.1,
      "aspect": "Square",
      "orb": 1.6,
      "applying": true,
      "influence": "challenging"
    }
  ]
}
```

### vedika_usage (action: "wallet")

```json
{
  "walletBalance": 5456,
  "currency": "USD",
  "displayBalance": "$54.56",
  "plan": "professional",
  "subscriptionEndDate": "2026-04-01T00:00:00Z"
}
```

> **Note:** `walletBalance` is in USD cents. Divide by 100 to display as dollars.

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
- **Dependencies**: `@modelcontextprotocol/sdk`, `zod` (zero other runtime deps)
- **HTTP**: Native `fetch` (no axios)
- **Idempotency**: Every call carries one `Idempotency-Key`; Vastu scan operations carry their identity in the body and send none. A tool that takes an explicit `idempotencyKey` (`vedika_ai_chat`, Vastu batch, jobs and `vastu_operation`) sends yours, also as `x-request-id`.
- **Retry**: One retry with 1s backoff on 5xx or a dropped connection, under the same key, so a paid call is charged once. 4xx responses, including 402 and 429, are never retried.
- **Timeouts**: AI chat 120s, POST computation 30s, GET endpoints 15s
- **Module format**: This package is ESM-only (`"type": "module"`). Running it
  via `npx`/the `vedika-mcp-server` bin (the normal MCP-client setup above)
  works regardless of your own project's module format. If you instead import
  it as a library from a CommonJS project, plain `require('@vedika-io/mcp-server')`
  will throw — use a dynamic import instead:
  ```js
  const { VedikaApiClient } = await import('@vedika-io/mcp-server');
  ```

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
