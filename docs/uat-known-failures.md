# Known UAT failures (board vs product)

Track cases where the test board expectation does not match Preview 2 behavior. Playwright may automate the **actual** path while annotating the board gap.

| ID | Board says | Observed (Preview 2) | Status |
|----|------------|----------------------|--------|
| **B2.1.1** | Small **pencil** beside template name on **hover** | Hover SVG + **Rename this template** tooltip not reliably assertable in automation yet | **Skipped** (commented in spec) |
| **B2.3.2** (drag) | Logo moves; **edge distance tag in inches** while dragging | Readout shows in browser (`" from left … from bottom`); **not exposed** consistently to Playwright during synthetic drag | **Partial** — resize to 11% only; drag+tag commented in spec |
| **B2.3.4** (edge tag) | Alt-drag; inch readout; no center snap | Same readout **getByText** gap as B2.3.2 | **Partial** — Alt-drag to **bottom-left** + no center snap; inch tag TODO |
| **B2.3.3** | Center snap guides while dragging | Skipped in spec — centering logo over **Attendee name** blocks logo handle clicks for B2.3.4 | **Skipped** (commented) |
| **B2.3.6** (replace) | **Replace** logo with another PNG | **Replace** click opens OS **Image Files** dialog; no dashed-zone `input[type=file]` while logo is loaded | **Partial** — **Remove** only; replace commented in spec |
| **B2.1.2** | After typing the name, **press Enter** to save | Name **saves on blur** or **Badge templates** back **without Enter** | **Fail** |
| **B2.1.3** | Without **Enter**, original name (**New badge template 18**) remains on the list after back + reopen | List shows **Uat badge1** / **Uat badge1s**; **template 18 row gone** | **Fail** |

Rename attempt uses **`uat badge1`** (distinct from **UAT Badge** row). Continue B2.2+ on whatever name is on the list after B2.1 (often **`Uat badge1s`** in Preview 2).

| ID | Board says | Observed (Preview 1) | Status |
|----|------------|----------------------|--------|
| **B5.3.1** (legacy event) | Generate modal **N** matches Participants **select all** count | On **Event_20260507-100158**: grid **11 selected**, modal **1 badge** | **N/A for B5** — B5 uses **Test event decouple 20261030072513**; export/count asserted in `b5BadgeEventSteps` |
| **B6.1.4** | Non-admin registrants: no Generate Badges when rows selected | Participants grid ready marker timeouts for limited user on Preview 1 | **Skipped** (`b6PermissionSteps` — normal user only) |
| **B2.5.7** | PDF from Registrants (color + faded image) | Generate badges iframe/menu from Participants in serial B1 (`generateBadgesForSelection`) | **Skipped** (`b1-badge-templates-list.spec.ts`; use `npm run test:b5` when fixed) |
| **B3.4.1** (text color) | Organization line blue **#1155cc** via Text color picker | Prod/CI: swatch visible but Playwright click blocked; `formatOrganizationLine` may skip color assert and continue | **Partial** — try/catch in `BadgeDesignerPage.ts`; fix swatch click later |
