#!/usr/bin/env node
// Validates the catalog data on every PR.
// Exits with non-zero code on any failure; collects all issues before exiting.

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const CATALOG = path.join(ROOT, 'catalog');
const DISHES_PATH = path.join(CATALOG, 'dishes.json');
const INGREDIENTS_PATH = path.join(CATALOG, 'ingredients.json');
const IMAGES_DIR = path.join(CATALOG, 'images');

const ID_PATTERN = /^[a-z0-9_]+$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_IMAGE_BYTES = 300 * 1024;

const errors = [];
const fail = (msg) => errors.push(msg);

function parseJson(filePath, label) {
  let raw;
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch (e) {
    fail(`${label}: cannot read file (${e.message})`);
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch (e) {
    fail(`${label}: invalid JSON (${e.message})`);
    return null;
  }
}

function validateDishes(dishes) {
  if (!Array.isArray(dishes)) {
    fail('dishes.json: top-level value must be an array');
    return;
  }
  const seenIds = new Set();
  dishes.forEach((dish, idx) => {
    const where = `dishes[${idx}]${dish.nameEn ? ` (${dish.nameEn})` : ''}`;
    if (typeof dish.id !== 'string') {
      fail(`${where}: missing or non-string "id"`);
    } else {
      if (!ID_PATTERN.test(dish.id)) {
        fail(`${where}: id "${dish.id}" must match ${ID_PATTERN}`);
      }
      if (seenIds.has(dish.id)) {
        fail(`${where}: duplicate id "${dish.id}"`);
      }
      seenIds.add(dish.id);
    }
    if (typeof dish.updatedAt !== 'string' || !ISO_DATE_PATTERN.test(dish.updatedAt)) {
      fail(`${where}: missing or malformed "updatedAt" (expected YYYY-MM-DD)`);
    } else if (Number.isNaN(Date.parse(dish.updatedAt))) {
      fail(`${where}: "updatedAt" is not a real date: ${dish.updatedAt}`);
    }
    if (typeof dish.nameEn !== 'string' || !dish.nameEn.trim()) {
      fail(`${where}: missing or empty "nameEn"`);
    }
    if (typeof dish.nameDe !== 'string' || !dish.nameDe.trim()) {
      fail(`${where}: missing or empty "nameDe"`);
    }
  });
  return seenIds;
}

function validateIngredients(ingredients) {
  if (!Array.isArray(ingredients)) {
    fail('ingredients.json: top-level value must be an array');
    return;
  }
  const seenIds = new Set();
  ingredients.forEach((ing, idx) => {
    const where = `ingredients[${idx}]`;
    if (typeof ing.id !== 'string' || !ing.id.trim()) {
      fail(`${where}: missing or non-string "id"`);
      return;
    }
    if (seenIds.has(ing.id)) {
      fail(`${where}: duplicate id "${ing.id}"`);
    }
    seenIds.add(ing.id);
    if (typeof ing.name_en !== 'string' || !ing.name_en.trim()) {
      fail(`${where} (${ing.id}): missing "name_en"`);
    }
    if (typeof ing.name_de !== 'string' || !ing.name_de.trim()) {
      fail(`${where} (${ing.id}): missing "name_de"`);
    }
  });
}

function validateImages(dishIds) {
  if (!fs.existsSync(IMAGES_DIR)) {
    fail('catalog/images/ directory does not exist');
    return;
  }
  const files = fs.readdirSync(IMAGES_DIR).filter((f) => f.endsWith('.webp'));
  const imageIds = new Set(files.map((f) => f.replace(/\.webp$/, '')));

  for (const id of dishIds || []) {
    if (!imageIds.has(id)) {
      fail(`Image missing for dish id "${id}" — expected images/${id}.webp`);
    }
  }
  for (const imageId of imageIds) {
    if (dishIds && !dishIds.has(imageId)) {
      fail(`Orphan image: images/${imageId}.webp has no referencing dish`);
    }
  }
  for (const file of files) {
    const fullPath = path.join(IMAGES_DIR, file);
    const { size } = fs.statSync(fullPath);
    if (size > MAX_IMAGE_BYTES) {
      fail(`images/${file}: ${size} bytes exceeds the ${MAX_IMAGE_BYTES}-byte limit`);
    }
  }
}

const dishes = parseJson(DISHES_PATH, 'dishes.json');
const ingredients = parseJson(INGREDIENTS_PATH, 'ingredients.json');

let dishIds;
if (dishes !== null) dishIds = validateDishes(dishes);
if (ingredients !== null) validateIngredients(ingredients);
validateImages(dishIds);

if (errors.length > 0) {
  console.error(`Found ${errors.length} validation issue${errors.length === 1 ? '' : 's'}:`);
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}
console.log('Catalog validation passed.');
