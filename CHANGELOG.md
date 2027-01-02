# Changelog

Newest first. Each release is `## [version] - date`.

## [2.3.0] - 2027-01-02

### Added
- The server speaks the MCP version of 2026-07-28. Clients of the 2025 versions work as before: the first message a client sends decides.
- `vastu_operation` checks a length and a width by the traditional Ayadi sums (`POST /v2/vastu/plot/ayadi`).
- The entry in the official MCP registry shows the Vedika logo.

### Changed
- A call to a tool that does not exist is answered with the protocol error `-32602`, not with a tool result marked as an error.
- Tool schemas are written in JSON Schema 2020-12, the form the protocol expects. They were draft-07.
- Some refusals of wrong arguments are worded differently.
- Installing the package brings 4 other packages, not 94: the protocol library no longer comes with a web server.

### Fixed
- The hosted server takes a request of up to 10 MiB. It refused a recording for `vedika_voice_ask` above 4 MiB, which the API accepts.
- `vedika_tarot_daily` no longer takes `date` or `deck`, and `vedika_tarot_draw` no longer takes `deck`. The API read none of them and charged for today's Rider-Waite answer.
- `vastu_declination` says what it returns: the World Magnetic Model 2025 for any place. It still described the India-only estimate that the API replaced in September 2026.

## [2.2.2] - 2026-12-30

### Changed
- `vedika_ai_chat` `maxTokens` is the most tokens the model may write, its thinking included, and is sent as you set it.
- The official MCP registry lists this package and the hosted server in one entry, `io.vedika/vedika-mcp-server`.

### Fixed
- `vedika_ai_chat` takes as many `stop` sequences as the API does; it refused a fifth.

## [2.2.1] - 2026-12-26

### Added
- `vedika_ai_chat` takes `model`: `pro-ultra-max` has the stronger of the two models answer.
- `vedika_ai_chat` takes `thinking`: `{"type": "disabled"}` answers without thinking first on Pro Ultra. `effort` also takes `xhigh`.
- `show` also takes `file` (the content of a sheet or document the person asked for) and `questions` (up to three next questions).
- `vedika_numerology` takes the types `chaldean-name` and `chaldean-life-path`.
- `vastu_operation` can read a floor plan and make the Vastu report from it in one call (`POST /v2/vastu/plan/instant-report`). It needs an idempotency key you keep.

### Changed
- `vedika_ai_chat` names the two models, Vedika Pro Ultra and Vedika Pro Ultra Max, chosen with `model`. `speed` belongs to retired levels: older calls keep working, and Vedika Pro Ultra answers them, at its price.
- `vedika_memory_replace` takes up to 102,400 bytes, not 6,000 characters.

### Removed
- `system` on `vedika_numerology` and `vedika_numerology_complete`. The other numbers are counted with the Pythagorean table only, and the API refuses `chaldean` on them.
- `currentName` on `vedika_numerology_complete`: the API never read it.

### Fixed
- `vedika_ai_chat` waits 120 s for an answer, not 90 s: an answer may take 110 s.
- The plan table in the README shows the rate limit each plan has: 50, 200, 500 and 1,000 requests a minute.

## [2.2.0] - 2026-12-25

### Added
- `vedika_ai_chat` takes everything a question to the API can: `webSearch`, `attachments` (PDF or text files, or a link to a PDF), `show` (`chart`, `art`, `card`), `memoryUserId`, `effort`, `detail`, `maxTokens`, `promptSystem`, `systemPrompt`, `responseSchema`, the `json_schema` and `spoken` formats, and `system: "vastu"`.
- `vedika_ai_chat` also takes `stop`, `vastuContext` (a Vastu report the question is about) and `idempotencyKey`, your own retry key.
- A chart the answer draws comes back as an SVG file, not as text in the chat.
- `vedika_memory_read`, `vedika_memory_replace` and `vedika_memory_delete`: what is saved across chats for one end user.
- A refused file, a wrong `show` or `effort`, memory that is off and memory that is empty each reach the agent with a fixed message that says what to do.

### Fixed
- A question longer than 5,000 characters is no longer refused here: the API's own limit applies (262,144 bytes on Pro Ultra).
- `language` no longer says that English is the default: without it the answer follows the question.
- Tool descriptions and the README no longer state per-call prices; the typed-in figures were higher than what is charged. Prices are at vedika.io/pricing.

## [2.1.0] - 2026-12-16

### Added
- `vedika_report_catalog` and `vedika_report`: the Vedika reports, with the janam kundli returned as a PDF file.
- `vedika_voice_ask`: ask by recording and get a spoken answer. Not in the store list.
- Every tool has a `title`, from the same manifest as its behaviour hints; a tool with no title fails at start-up.
- `registerAllTools(server, client, { profile: 'store' })`: the list for plugin and app stores. Reading, extending and deleting conversations are three tools in place of `vedika_conversation`, and `vastu_operation` is left out. The default list is unchanged.

### Changed
- `openWorldHint` is now true only for tools that can reach beyond the Vedika API: `vedika_ai_chat` (it can fetch an image link) and `vastu_operation`.
- README examples pin `@2.1.0`.

## [2.0.11] - 2026-12-09

### Added
- Every tool now declares all four behaviour hints (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`); 43 of the 48 tools had none. Calls that neither store nor charge are read-only; a charged call is not, so a client that asks before a write also asks before a charge. `vedika_conversation` (delete), `vastu_operation` (delete) and `vastu_job_cancel` are destructive; `vastu_reference` is billed, so it is not read-only. The hints come from one manifest, `src/tool-annotations.ts`, and a tool with no entry fails at start-up.
- `vedika_ai_chat` tells the agent what to do when an answer lists questions for the user: ask the user, then call again with the same `conversationId`.
- `vedika_ai_chat` takes `images` (up to 5 photos: data URL, base64 or https URL; JPEG, PNG, WebP or GIF, 5 MB each) and `speed: "pro-ultra"`, which photo reading needs. The image 400 codes (`IMAGE_INPUT_REQUIRES_PRO_ULTRA`, `_TOO_MANY`, `_TOO_LARGE`, `_UNSUPPORTED_TYPE`, `_INVALID`, `_INVALID_URL`) now reach the agent with a fixed message instead of the generic "Invalid request".
- `server.json` lists the hosted server (`https://mcp.vedika.io/mcp`, Streamable HTTP) under `remotes`, next to the npm package.

### Changed
- README examples pin `@2.0.11`.
- This file is one list, newest first, in one heading style (it mixed two).

## [2.0.10] - 2026-12-04

- Sends the tool name and a per-process session id with each request so per-tool usage can be measured; no tool arguments or results are sent.

## [2.0.9] - 2026-10-29

Discovery metadata, tool descriptions and pinned installation examples changed; API request and response behaviour is unchanged.

## [2.0.8] - 2026-10-16

- Send the API key only as `Authorization: Bearer`. The legacy `x-api-key` header is no longer sent alongside it. The API accepts both, so nothing changes for you.

## [2.0.7] - 2026-10-13

- Typed `vastu_job_submit`, `vastu_job_status`, `vastu_job_results`, `vastu_job_cancel` and `vastu_job_artifact` tools, with input/output schemas and completed-artifact MCP resources.
- Bulk plan-analyze and plan-report workflow, retained idempotency keys, maximum quotes and exact per-item billing receipts.
- Refreshed Vastu operation inventory. Publication is recorded separately after registry readback.
- Stop sending an automatic `x-request-id` on every request. The API reads a caller-sent `x-request-id` on `/v2` as an idempotency claim and answers 422 `IDEMPOTENCY_NOT_SUPPORTED` on endpoints that are not certified for idempotency. The header is now sent only when a tool is given an explicit `idempotencyKey`, and then it equals that key.
- A billed POST is no longer retried on 5xx or a dropped connection unless it carries a caller `idempotencyKey`, so a failed call cannot charge twice. GET requests keep their single retry.
- Tool errors now carry the detail an agent needs: 402 `INSUFFICIENT_BALANCE*` reports required, available and deficit and says not to retry; 429 is classified by the body `code` (`DAILY_LIMIT_EXCEEDED` is not retryable, `RATE_LIMIT_EXCEEDED` reports `retryAfter`); 422 `IDEMPOTENCY_NOT_SUPPORTED` says to resend without a key. Upstream text is still never echoed.
- `vedika_matrimony_match` called `/v2/astrology/matrimony/match`, which does not exist (404). It now calls `/v2/matrimony/unified-match`, or `/v2/matrimony/south-match` with `southIndian`, with the `male`/`female` body the API takes. The unused `includeRemedies` input is gone.
- `vedika_daily_bundle` described a horoscope, panchang and transits bundle. The API returns tarot, angel number, crystal, mantra, moon phase, rune and I Ching, and reads only `date` and `lang`. The tool now matches.
- `VEDIKA_BASE_URL` may also be `https://api.vedika.io/sandbox` for the free sandbox. Any other value is still refused at startup.
- README: current tool inventory (including Vastu), `VEDIKA_BASE_URL`, error handling, retry and idempotency behaviour.
- Raise the `fast-uri` override from 3.1.6 to 3.1.8: 3.1.6 is inside the vulnerable range and `npm audit` reported two high findings; it now reports none.

## [2.0.6] - 2026-09-17

### Changed
- `vastu_operation` states the size of the Vastu surface from the operation list
  it ships with: 93 operations. It said 92.
- `vastu_mandala_project` describes the 81-pada plan as the API now returns it:
  each cell carries its Brihat Samhita 53.43-48 square number and, where the verse
  names one, the devata seated there (28 squares have none).

## [2.0.5] - 2026-09-16

See the npm version history for 2.0.5 and earlier releases.
