# Lead Profiling & Route Optimization

> Rounds · Executive and workflow documentation · Reviewed against updated `main` (`5aeb2db`) · 26 December 2026

## 1. Purpose & Current Progress

Find suitable nearby businesses and help a sales manager decide **who visits which business, on which day, and in what order**. A sales representative, or “rep”, is a team member who makes these visits.

| Completed | Current result |
| --- | --- |
| Business discovery | Google Places search integration |
| Lead selection | Location and business eligibility rules |
| Data storage | Original Places responses and structured leads |
| Read-only export | 7 collections; 1,201 total records |
| Final CSV preparation | 400 leads; 12 columns |
| Sales planning | Daily visit schedules for a selected team |
| Visit follow-up | Outcomes, notes and replanning of remaining days |

**The updated main branch includes connected screens, business scoring, route planning, visit tracking and replanning.** This document explains the implementation found in the code. The application was not run during this documentation update.

---

---

---

## 2. Architecture — How Everything Works Together

**We find businesses, save suitable ones, and use their details to plan sales visits.** A “lead” means a business the sales team could visit. Exporting a CSV is a separate way to use a copy of that data.

```mermaid
flowchart TD
    A[1. Find business details] --> B[2. Choose suitable businesses]
    B --> C[3. Save the business list]
    C --> D[Export and clean a CSV copy]
    C --> E[Choose team members and working dates]
    E --> F[Planner chooses visits and their order]
    F --> G[Daily schedule for each team member]
    G --> H[Record visit outcomes and notes]
    H --> I[Replan remaining work when needed]
```

| Step | What happens in simple words |
| --- | --- |
| **1. Find** | Use previously saved business details first. Ask Google Places for more when needed. |
| **2. Choose** | Keep operating businesses within 4 km of the office. Exclude courier and shipping services. Give packaging and cleaning businesses priority. |
| **3. Save** | Keep the selected businesses in a database: the project's stored business list. Keep original Google details separately for reference. |
| **4. Export** | Read the saved list and make a CSV copy that can open in Excel. |
| **5. Clean** | Remove unwanted columns and combine each business's weekly opening hours into one column. |
| **6. Plan visits** | The planning engine uses saved business details, team members, dates and working rules to build daily schedules. The application saves the resulting plan and daily routes. |

**Example:** Google returns a packaging shop → it passes our checks → we save it → its details become one row in the final CSV.

**Which tool does what?**

- **Google Places:** supplies business details.
- **Next.js application:** provides the screens and server actions.
- **Planning engine:** calculates business scores, visit assignments and daily routes.
- **MongoDB database:** stores the information; Prisma helps the application access it.
- **Python script:** exports the stored information. Local CSV processing prepares the final file.

**The export and cleaning steps only read the database. They change local files, not database records.**

---

---

---

## 3. How We Collect Businesses

Collection uses **Google Places Text Search**, rather than scraping website pages.

1. Start from **NEPA Works, Jaya Bageshwori Road, Kathmandu**.
2. Cover the surrounding area with a **3 × 3 map grid**.
3. Run eight business searches across the cells.
4. Store valid responses with their search labels.
5. When a search returns 20 results, split its cell into four smaller cells, up to three levels.

| Search group | Queries |
| --- | --- |
| General trade | Wholesale store; distributor |
| Pantry | Grocery wholesaler; FMCG distributor |
| Packaging | Packaging supplier; plastic bag wholesaler |
| Cleaning | Cleaning supplies wholesaler; cleaning products supplier |

Collected details include name, address, coordinates, phone, website, Maps link, ratings and opening hours.

**Coverage limit:** results are relevance-ranked and capped per search; grid subdivision improves discovery but does not guarantee every business is found.

---

---

---

## 4. How We Choose Businesses & Decide Which Come First

**We check each business before adding it to the sales team's list.**

```mermaid
flowchart TD
    A[Business details from Google] --> B{Does it have a Google business ID and map location?}
    B -->|No| X[Leave it out of the sales list]
    B -->|Yes| C{Does Google list the business as still running?}
    C -->|No: closed or status missing| X
    C -->|Yes| D{Is it a courier or shipping service?}
    D -->|Yes| X
    D -->|No| E{Is it within 4 km of our office?}
    E -->|No| X
    E -->|Yes| F[Keep it as a business the sales team could visit]
```

| Check | What it means |
| --- | --- |
| **Business ID and location** | Google must provide an ID to identify the business and a location to measure its distance. |
| **Still running** | Google must mark the business as operating, rather than temporarily or permanently closed. This does **not** mean the shop is open at the current time. |
| **Business type** | Leave out courier and shipping services. They may match packaging searches because they pack parcels, without selling packaging supplies. |
| **Distance from our office** | Keep businesses within 4 km of NEPA Works. Measure directly across the map; actual road travel can be longer. |
| **Already on our list** | Use the Google business ID to avoid adding the same business twice. |

**Which businesses come first?**

1. Businesses found through **packaging or cleaning supply searches** come first.
2. Within each priority group, businesses **closer to the office** come first.
3. Other businesses that pass the checks can also be added, including pantry suppliers and general wholesalers.

**Example:** A packaging supplier 2 km away passes the checks and gets priority. A courier company 1 km away is left out, even though it is closer.

**How we label products:** a business found through a packaging search gets a packaging label. This is a clue from Google's search results; we have not checked the shop's actual stock.

---

---

---

## 5. How We Control Cost & Resume Work

| Control | Behavior |
| --- | --- |
| Reuse | Stored eligible places are considered before new API searches |
| Progress tracking | Completed tasks are skipped on later runs |
| Search order | Product-focused searches, wider cells, then nearer cells |
| Request limit | Accept 1–200 requested leads |
| Search budget | Stop after 25 completed search calls; HTTP retries can add requests |
| Concurrency | One active discovery request, protected by a three-minute lock |
| Temporary API errors | Retry HTTP 429, 500 and 503 after 2 and 4 seconds |

Each request reports leads added, total leads, calls used and its stopping reason: target reached, budget reached, no more tasks, or search failure.

---

---

---

## 6. How We Prepare Opening Hours

**Google periods → daily windows → one weekly JSON object**

- Convert times to 24-hour `HH:MM` format.
- Split overnight periods across the relevant days.
- Keep the longest opening window per day; ties keep the earlier window.
- Represent all-day opening as `00:00`–`23:59`.
- Combine the seven daily values into `opening_closing hour` in the final CSV.

```json
{
  "mon": { "opens": "09:00", "closes": "18:00" },
  "tue": { "opens": "09:00", "closes": "18:00" },
  "wed": { "opens": "09:00", "closes": "18:00" },
  "thu": { "opens": "09:00", "closes": "18:00" },
  "fri": { "opens": "09:00", "closes": "18:00" },
  "sat": null,
  "sun": null
}
```

*Illustrative example. A null day has no retained opening window. In the CSV, this can mean closed or unavailable; it should not be assumed to confirm closure.*

**Simplification:** multiple opening shifts are reduced to one daily window. Original API responses remain available in the raw export.

---

---

---

## 7. How We Export & Clean

```mermaid
flowchart LR
    A[Database URL from local .env] --> B[Read collections]
    B --> C[Raw CSV + BSON-aware JSONL]
    C --> D[Local text normalization]
    D --> E[Remove metadata columns]
    E --> F[Combine daily hours into JSON]
    F --> G[Validate final CSV]
```

| Step | Applied rule |
| --- | --- |
| Export | Read database records; preserve raw copies |
| Text cleaning | Trim surrounding whitespace; normalize Unicode and line endings |
| Metadata removal | Remove `_id`, `createdAt` and `updatedAt` from the final CSV |
| Hours consolidation | Replace flattened hours columns with one seven-day JSON column |
| Missing values | Keep CSV blanks; use JSON null for absent daily hours |
| Preservation | Keep all 400 lead rows; do not guess values or delete duplicates |

No text values needed normalization in the exported dataset. The final cleanup changed its structure, while preserving the supplied business details and opening times.

**Database safety:** only collection listing and document reads were used. Cleaning happened in local files.

---

---

---

## 8. Validation & Earlier Export Results

These counts describe the earlier export, not a fresh database check of this branch.

| Collection | Exported records |
| --- | ---: |
| Scraped places | 644 |
| Leads | 400 |
| Search tasks | 156 |
| Search lock | 1 |
| Plans, route days and sales representatives | 0 |
| **Total** | **1,201** |

- Reopened generated CSV files and checked their row counts.
- Checked repeated IDs, empty supplied names/Place IDs, coordinate ranges, rating ranges and nonnegative review counts.
- Found **zero issues under those checks**; this does not verify business details against real-world conditions.
- Verified all 400 final rows and all seven days of opening-hour values after restructuring.
- Read collections sequentially; the export is not a single point-in-time database snapshot.

---

---

---

## 9. Final Dataset & Deliverables

**Final structure: 400 rows × 12 columns**

| Group | Columns |
| --- | --- |
| Identity | `googlePlaceId`, `name`, `categories` |
| Location | `address`, `lat`, `lng`, `mapsUrl` |
| Contact | `phone`, `website` |
| Reputation | `rating`, `reviewCount` |
| Availability | `opening_closing hour` |

The following links point to local export files. Those data files are excluded from Git and are not included with this documentation.

- [Updated final CSV](../data/export_20261226T104053924160Z/final_data_cleaning.updated.csv)
- [Raw exports and collection CSVs](../data/export_20261226T104053924160Z/)
- [Cleaning report](../data/export_20261226T104053924160Z/cleaning_report.json)
- [Quality-check results](../data/export_20261226T104053924160Z/data_quality_issues.csv)

**File status:** `final_data_cleaning.updated.csv` contains the completed restructuring. Windows blocked replacement of `final_data_cleaning.csv`, which still has its original 36 columns.

---

---

---

## 10. What Is Included in Main

| Area | What the implementation provides |
| --- | --- |
| Business discovery | Search Google, reuse stored places and save suitable leads |
| Lead book | Searchable table, map, priority filters and business details |
| Team management | Add, edit, activate, deactivate and remove sales representatives |
| Planning | Create weekly or monthly schedules for selected active representatives |
| Plan workspace | Calendar, route map, daily timeline, coverage and unplanned businesses |
| Field itinerary | One person's visits, directions, contact actions and outcome recording |
| Follow-up | Save notes, record results and replan remaining days |
| Settings | Explain office, shift rules and scoring; change appearance |

**Example workflow:** find businesses → add the team → create a plan → review each day's stops → record what happened → replan unfinished work.

---

---

---

## 11. How We Score a Business

**A score helps decide where the team's limited visiting time should go.** Each business receives 0–10 points.

| Signal | Points | Plain meaning |
| --- | ---: | --- |
| Packaging match | +3 | Its saved category or name suggests packaging products |
| Cleaning match | +3 | Its saved category or name suggests cleaning products |
| Google reviews | Up to +3 | +1 at 1 review, another +1 at 5, another +1 at 20 |
| Phone number | +1 | A contact number is available |
| Rating below 3.5 | Subtract 1 from review points | Reduces the review contribution; it cannot fall below zero |

| Final score | Priority | Used for automatic visit planning? |
| --- | --- | --- |
| 6–10 | High | Yes |
| 3–5 | Medium | Yes |
| 0–2 | Low | No; the business stays in the stored list |

**Example:** a packaging supplier with 5 reviews, a rating of 4.2 and a phone number gets **3 + 2 + 1 = 6 points**, so it has high priority.

These are fixed rules written in code, not an AI prediction of sales. Search matches, name keywords and reviews provide clues; they do not prove product stock or likely revenue.

---

---

---

## 12. What the Planner Needs

The planner needs **business details + team members + working dates + working rules**. It uses structured records, not the cleaned CSV as a required input.

| Setting | Current rule |
| --- | --- |
| Office | NEPA Works; each daily route starts and ends here |
| Morning shift | 09:00–12:00; at most 5 visits per person per day |
| Full-day shift | 09:00–17:00; at most 12 visits per person per day |
| Visit length | 20 minutes per business |
| Travel estimate | 5 minutes per estimated kilometre |
| One-week plan | Next 5 Monday–Friday working days, starting on or after the selected date |
| One-month plan | Monday–Friday dates until the same date next month; shorter months are adjusted |

**Example:** a weekly plan starting on Wednesday covers Wednesday, Thursday, Friday, Monday and Tuesday.

These are built-in defaults. Settings explains the office and shift rules; the office pin and rule values are changed in code. Choose the morning or full-day preset when creating a plan. The calendar skips Saturdays and Sundays; it does not include a public-holiday calendar.

---

---

---

## 13. How We Build the Visit Plan

```mermaid
flowchart TD
    A[Take high and medium priority businesses] --> B[Check which businesses fit the working hours]
    B --> C[Divide nearby businesses among team members]
    C --> D[Choose a day and position for each visit]
    D --> E[Try changes to improve the plan]
    E --> F[Choose the visiting order for each day]
    F --> G[Return daily schedules and businesses left unplanned]
```

1. **Choose candidates.** Use high and medium priority businesses. Check whether each could fit as a single visit on at least one working day.
2. **Divide the area.** Split businesses around the office into areas, like slices of a pie. Aim for a similar total business score per person.
3. **Place visits.** Give attention to businesses with few suitable slots. When visit slots are scarce, favor stronger scores. Place each visit where it fits with little extra travel.
4. **Improve the draft.** Remove and rearrange small groups of visits, keeping changes that improve the plan. Favor more total points, then shorter travel and earlier visits to stronger businesses.
5. **Finish each day.** Improve stop order, offer unplaced businesses to other team members, and move stronger days earlier when opening hours allow.

**Small example:** one person may cover shops east of the office, while another covers shops west of it. A shop that closes early may need to be visited first, even if another shop is closer.

The main method is **regret insertion followed by ruin-and-recreate improvement**: place visits that are hard to fit, then repeatedly rearrange parts of the schedule. It is a practical search for a good plan, not a guarantee of the best possible overall plan.

For a day's selected businesses, the engine tries every possible visiting order up to 7 stops. For larger days it uses faster insertion and route-reversal improvements. The overall improvement search defaults to 6,000 rounds or about 2.5 seconds; timing can affect the result.

---

---

---

## 14. How We Check That a Day Fits

A route must allow the person to **travel, wait if needed, finish every visit and return to the office before the shift ends**.

| Situation | Planner behavior |
| --- | --- |
| Arrive before a shop opens | Wait until opening time |
| Visit would finish after closing | Do not place that visit there |
| Shop is closed that weekday | Try another working day |
| Entire weekly hours record is missing | Assume the business is available during the shift |
| A day is missing within a known weekly hours record | Treat that weekday as closed |
| Too many visits for one day | Try another day or leave the business unplanned |
| Return to office would be too late | Reject that arrangement |

**Example:** arriving at 09:50 when a shop opens at 10:00 adds 10 minutes of waiting. A 20-minute visit then finishes at 10:20.

Unknown hours are an assumption to confirm before travelling. The final CSV uses null for both missing and absent daily windows, so it should not be used to infer confirmed opening days without checking the original record.

---

---

---

## 15. How We Estimate Travel

**Business collection and route planning use different distance calculations.**

| Purpose | Calculation |
| --- | --- |
| Check the 4 km collection radius | Direct distance across the map |
| Estimate travel between planned stops | East–west distance plus north–south distance |
| Estimate travel time | Estimated kilometres × 5 minutes, rounded up per journey |

**Example:** a shop 2 km east and 1 km north has a planning distance of **3 km**, giving an estimated **15-minute journey**.

This is a simple street-grid approximation. It does not account for actual roads, traffic, one-way streets or road closures.

The map asks the **OSRM directions service** for a road path through the selected stops, in their planned order, and back to the office. A successful path is saved on the daily route for reuse. If the service fails, the map joins the stops with straight lines and can retry later.

**A road-shaped map line does not mean road-based scheduling.** The planner still uses its grid-distance and fixed-speed estimates for timing and totals.

---

---

---

## 16. What a Plan Produces

| Output | What the manager learns |
| --- | --- |
| Person and date | Who makes the visits and when |
| Ordered stops | Which business to visit first, second and so on |
| Visit times | Arrival, visit start and finish |
| Waiting time | How long the person waits for businesses to open |
| Daily totals | Visits, points, estimated distance, travel time and office return time |
| Unplanned businesses | Which suitable businesses could not be fitted, and why |

**Why might a business be left unplanned?**

- **Travel takes too long:** even a single visit cannot fit the shift and return journey.
- **Opening hours do not fit:** the business cannot be visited during the selected working dates and times.
- **No room remains:** it could fit on its own, but the final schedule has no suitable slot for it.

Low-priority businesses are excluded before scheduling; they are not counted as these unplanned high/medium businesses. A business is scheduled at most once within a generated plan.

---

---

---

## 17. How We Compare Plans & Team Sizes

The engine includes three ways to help explain its output:

| Comparison | What it means |
| --- | --- |
| Nearest-business-first plan | A simple comparison plan that repeatedly chooses the nearest business that fits |
| Points ceiling | An optimistic total from filling available visit slots with the strongest individually reachable businesses; it ignores combined travel and timing conflicts |
| Team-size comparison | Rebuild the plan for 1–6 people and compare visits, points and coverage |

**Coverage** means the percentage of high/medium businesses included in the plan.

**Example:** scheduling 60 of 100 high/medium businesses gives 60% coverage. Comparing team sizes can show whether another person helps reach more businesses.

These are calculated comparisons. No measured performance results from a live run of this branch are claimed here.

---

---

---

## 18. How to Use the Application

| Screen | What you can do |
| --- | --- |
| **Overview** | See lead/team counts and the current plan. View today's routes, or the next day with visits when today has none. |
| **Leads** | Search by business name or address. Switch between table and map. Open a business to see contact details, hours, score reasons and visit history. |
| **Reps** | Add or edit a person's name, optional phone and map colour. Switch availability on/off or remove the person. |
| **Plans** | Create a plan or open an existing one. Review dates, team members, visit counts and progress. |
| **Plan detail** | Select a person and day to inspect the route and timeline. Open Coverage to see workload, team-size comparisons and businesses left unplanned. |
| **Itinerary** | Follow one person's daily stops, call a business, open directions, save notes and record outcomes. |
| **Settings** | See the office, radius, time zone, shift rules and scoring explanation. Change the appearance. |

**Lead filters:** high/medium/low priority, packaging/cleaning/pantry, phone available, opening hours listed, open now, and within 1, 2 or 3 km. Filters narrow the screen's displayed list; plan creation loads stored leads and applies the planner's own rules.

Filters and selected views are kept in the page address, so links can reopen the same view. Names, priority, distance, ratings and date added can be used for sorting.

**Time:** “today” and “open now” use the office's Kathmandu time zone. Open-now results depend on the saved hours being accurate.

**Create a plan:** choose a start date, week or month, morning or full day, and at least one active team member. An optional name can be filled automatically. Plans can later be renamed or deleted.

The desktop workspace combines calendar, map and a day panel. The phone layout focuses on one person and day. Loading, empty and failure states are included in the screens.

---

---

---

## 19. How We Record Visit Results

| Outcome | Meaning |
| --- | --- |
| **Planned** | The visit is still scheduled |
| **Visited** | The person completed the visit |
| **Skipped** | The visit did not happen and may need another slot |
| **Not interested** | The business declined |

A note can explain the outcome, such as “owner asked us to call next week.” Outcome changes and notes are saved to that stop in the database.

**Example:** Sita visits a supplier, marks it Visited and saves a note. The application's progress figures can then reflect the recorded outcome. Recording a visit does not automatically move the rest of the schedule.

The itinerary has a daily map and timeline. Selecting a marker highlights its business; selecting a stop connects it to the map. Call and directions links help the representative reach the business.

---

---

---

## 20. How We Replan Unfinished Work

Use **Re-plan remaining days** when the remaining schedule needs to change.

```mermaid
flowchart TD
    A[Manager requests a replan] --> B[Keep past days and days already started]
    B --> C[Collect businesses still needing a visit]
    C --> D[Use active team members and remaining dates]
    D --> E[Build and save new schedules for those days]
    E --> F[Show visits moved and businesses newly added]
```

| Keep unchanged | Reconsider |
| --- | --- |
| Days before today | Today and future days that have not started |
| A person's whole day if any stop is Visited or Not interested | Planned stops on days being rebuilt |
| Businesses already visited or marked Not interested | Skipped businesses, when another slot is possible |
| Planned stops on a day being kept | Other eligible businesses not already covered |

Inactive or removed representatives receive no new visits. Their unfinished, unstarted days can be cleared and the work reassigned.

**Example:** Aarav has already completed one visit today. His whole day stays as planned. Sita has not started, so her day can be rebuilt along with future days.

The application saves rebuilt days and updated totals together in a database transaction. If stop order changes, it clears the saved road path so a new path can be requested. The original comparison-plan figures and points ceiling remain as the plan's initial reference.

A recreated stop starts as Planned with no note. Notes and outcomes on days kept unchanged remain intact. A skipped stop on a kept day stays as history, while its business may receive a new visit elsewhere in the same plan.

---

---

---

## 21. What We Store & Why

| Stored information | Why we need it |
| --- | --- |
| **Original places** | Keep Google details and the search labels that found each business |
| **Leads** | Keep the selected businesses used by screens and the planner |
| **Search tasks** | Remember which map-cell searches are pending or finished |
| **Search lock** | Prevent two discovery requests from running together |
| **Sales representatives** | Keep name, phone, colour and active status |
| **Plans** | Keep dates, selected team, office, rules, totals and unplanned businesses |
| **Daily routes** | Keep one person's ordered visits on one date, times, outcomes, notes and road path |

Each plan keeps a copy of its office and working rules. Changing the defaults later does not rewrite those saved values.

Removing a representative leaves existing routes readable with a “Removed rep” label. Deleting a plan also removes its daily routes. Business scores are calculated from lead details when needed, rather than treated as confirmed sales results.

**Read versus write:** viewing business lists reads saved information. Finding more leads, managing the team, creating/replanning/deleting plans and recording outcomes write database records. Loading a road map can also save the fetched road path. The earlier CSV export was a separate read-only task.

---

---

---

## 22. How the App Keeps Screens Updated

**A user action goes to the server, the server checks it, then the database is updated and related screens are refreshed.**

```mermaid
flowchart LR
    A[User submits an action] --> B[Server checks the values]
    B --> C[Read or update the database]
    C --> D[Refresh affected saved screen data]
    D --> E[Show the result or a helpful error]
```

- Forms check names, phone formats, dates, plan options and record IDs.
- Invalid fields receive readable messages so the user can correct them.
- Repeated reads are cached: the application temporarily reuses results to avoid unnecessary database work.
- Actions refresh the relevant lead, representative or plan data after changes.
- A search failure can still leave some leads added; the application refreshes lead data in that case too.
- A successful road path is reused; a failed directions request falls back to straight lines.

**External services:** Google Places supplies businesses, OpenStreetMap supplies map tiles, and OSRM supplies road-path shapes. The planner itself runs in TypeScript using fixed rules and search algorithms; it does not call an AI model.

---

---

---

## 23. Setup & Source Guide

| Requirement | Purpose |
| --- | --- |
| `DATABASE_URL` in local `.env` | Connect Prisma to MongoDB |
| `GOOGLE_API_KEY` in local `.env` | Enable business discovery through Google Places |
| Installed project dependencies | Run Next.js, Prisma and the existing tests |
| Available external map services | Load map tiles and road-path shapes |

The example environment file lists the two variable names. Keep their actual values private.

For development, install the locked dependencies with `npm ci`, then use `npm run dev -- --port 3200`. Reuse the existing server if port 3200 is already occupied. Dependency installation runs Prisma client generation.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the existing automated tests |
| `npm run lint` | Check code with ESLint |
| `npm run build` | Create a production build |
| `npm start` | Start the production application after building |

Database schema deployment is a separate write operation. It was not performed for this documentation task.

| Source location | What to look for |
| --- | --- |
| `src/lib/config.ts` | Office, radius, Kathmandu time zone and shift presets |
| `src/lib/leads/` | Google requests, search progress, business selection and hours conversion |
| `src/lib/engine/` | Scores, working dates, route timing, assignments and improvements |
| `src/server/data/` | Database reads/writes, plan saving, replanning and directions requests |
| `src/server/` | Actions, cached reads, dates and response messages |
| `src/components/` | Lead book, team screens, planning workspace, itinerary and maps |
| `src/app/(app)/` | Pages and supporting routes |
| `prisma/schema.prisma` | Structure of the stored information |
| `scripts/export_clean_csv.py` | Local export and initial cleaning script |

The final CSV column restructuring was performed separately from the export script. Running that script again creates fresh collection exports; it does not automatically produce the final 12-column layout.

---

---

---

## 24. Verification, Assumptions & Remaining Limits

| Evidence | What is established |
| --- | --- |
| Main branch pull | Local `main` fast-forwarded to `5aeb2db` |
| Source inspection | Connected screens and supporting server files are present |
| Earlier CSV checks | 400 lead rows preserved; updated final CSV has 12 columns |
| Existing test source | Includes scoring, calendars, timing, plan validity, replanning, input validation and map-related checks |

**This documentation update:** reviewed files and checked the document's structure and links. It did not run the app, install dependencies, execute tests, create a live plan or change database data. Presence of tests is not a claim that they passed in this session.

**Practical limits to understand:**

- Google search results are incomplete and business details can become outdated.
- Product matches and review scores are clues, not verified inventory or sales forecasts.
- Unknown opening hours are assumed available by the planner and should be confirmed before a visit.
- Travel times are estimates without traffic, actual road distances or a lunch-break rule.
- Working days are Monday–Friday; public holidays are not modeled.
- Office, radius and rule values are configured in code; Settings currently explains them rather than editing them.
- The full plan is a heuristic result, so it is not guaranteed to be the best possible schedule.
- Separate plans can include the same business; the no-repeat rule applies within a generated plan.

**Next validation:** run the existing checks, verify a full discovery-to-visit workflow in the application, and compare estimated journeys with actual travel. No live workflow success is claimed by this document.

---

---

---
