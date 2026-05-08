# PlatePicker Catalog

Public dish catalog data consumed by the [PlatePicker](https://github.com/Patrick-Nanzer/platepicker) Flutter app.

The app fetches `dishes.json`, `ingredients.json`, and per-dish images from the `main` branch of this repo via `raw.githubusercontent.com`. Updates land on user devices the next time the app refreshes the catalog (on launch or on pull-to-refresh) — no app store release required.

## Layout

```
catalog/
  dishes.json          List of catalog dishes (metadata + ingredients + tags).
  ingredients.json     Ingredient dictionary with localized names and allergen flags.
  images/
    <id>.webp          One image per dish, named after the dish id.
```

## Schemas

### `dishes.json`

Top-level: an array of dish objects. Required fields per dish:

| Field | Type | Notes |
|---|---|---|
| `id` | string | Stable slug, immutable. Pattern `^[a-z0-9_]+$`. Must match the image filename: `images/<id>.webp`. |
| `updatedAt` | string (`YYYY-MM-DD`) | Bump whenever any field on this dish changes. The app uses this to invalidate cached images. |
| `nameEn` | string | English display name. |
| `nameDe` | string | German display name. |

Other fields (groupKey, effort, rating, categories, seasons, tags, nutritionTags, ingredients, notes, recipeLink, prepFriendly, servings, costTier, calories, sugarG, therapeuticTags, cuisine, digestibility, dishForm, verifiedByNutritionist, verificationDate, verifierNote, plus per-locale name overrides like `nameEs`, `nameFr`, …) are documented in the app's `CatalogDish` model.

### `ingredients.json`

Top-level: an array of ingredient objects keyed by `id`. The schema follows the existing dictionary shape used by the app's `IngredientSeeder`.

## Adding or updating a dish

1. Drop a 16:9 WebP image into `catalog/images/`. Filename must match the dish `id` (lowercase, snake_case).
2. Add or edit the entry in `catalog/dishes.json`. Set `updatedAt` to today's date (`YYYY-MM-DD`) — this is what tells deployed apps to refresh the cached image.
3. Open a PR. CI runs `.github/scripts/validate_catalog.js`, which checks:
   - JSON parses cleanly.
   - Every dish has a unique, well-formed `id`.
   - Every dish has a parseable `updatedAt`.
   - Every `id` has a matching `images/<id>.webp` (and vice versa — no orphans).
   - No image exceeds 300 KB.

## How the app consumes this

- **First launch:** A bundled seed of `dishes.json` + `ingredients.json` (without images) ships in the app. It serves until a network fetch populates the on-device cache, then is never used again.
- **Subsequent launches:** Cached JSON + cached images on disk. A background refresh runs on app start and on Dish Catalog screen open, throttled to one fetch per 6 hours.
- **Manual refresh:** Pull-to-refresh on the Dish Catalog screen always fetches.
- **Conditional GETs:** Both JSON files are fetched with `If-None-Match`, so unchanged catalogs return 304.
- **Image cache invalidation:** When `updatedAt` increases for a dish, the app deletes that dish's cached image. The next time it's rendered, it re-downloads.

See `docs/superpowers/specs/2026-05-07-remote-catalog-design.md` in the app repo for the full spec.

## License

Pending. (To be set by the repo owner.)
