'use strict';

/** Set all products in the requested plant and greenwall collections to INR 1.
 * Defaults to a dry run. Pass --apply to write prices to MongoDB.
 */
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const { Collection, Product } = require('../models');

const APPLY = process.argv.includes('--apply');
const TARGET_SLUGS = [
  'plants',
  'bushes',
  'bushes-collection-0325',
  'hanging',
  'creepers',
  'hanging-creepers',
  'premium-greenwall',
  'x-clusive-greenwall',
  'economy-greenwall',
];

async function run() {
  await connectDB();
  const collections = await Collection.find({ slug: { $in: TARGET_SLUGS } }).select('_id name slug').lean();
  const foundSlugs = new Set(collections.map((collection) => collection.slug));
  const missing = TARGET_SLUGS.filter((slug) => !foundSlugs.has(slug));
  const ids = collections.map((collection) => collection._id);
  const count = ids.length ? await Product.countDocuments({ collection: { $in: ids } }) : 0;

  console.log(`Target collections: ${collections.map(({ name, slug }) => `${name} (${slug})`).join(', ') || 'none found'}`);
  if (missing.length) console.log(`Collections not found: ${missing.join(', ')}`);
  console.log(`Products that would be set to INR 1: ${count}`);

  if (!APPLY) {
    console.log('Dry run only. Pass --apply to save the price changes.');
    return;
  }

  if (ids.length) {
    const result = await Product.updateMany({ collection: { $in: ids } }, { $set: { price: 1 } });
    console.log(`Updated ${result.modifiedCount} products to INR 1.`);
  }
}

run()
  .catch((error) => {
    console.error('[collection pricing] failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
