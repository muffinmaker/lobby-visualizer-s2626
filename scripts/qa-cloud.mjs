#!/usr/bin/env node
/**
 * The quality check for a machine without a graphics card (the nightly cloud run).
 *
 *   node scripts/qa-cloud.mjs [the same options as qa.mjs]
 *
 * Runs scripts/qa.mjs unchanged, but the browser draws a quarter as many pixels each way. The page keeps its
 * size and layout. At full size a software-drawn picture is so slow that clicks time out halfway,
 * and at half size Spirograph alone makes the check take most of an hour.
 * QA_SCALE sets another scale. Speed numbers are only comparable with other runs of this script at the same scale.
 */
import { chromium } from 'playwright';

const SCALE = Number(process.env.QA_SCALE) || 0.25;
const launch = chromium.launch.bind(chromium);
chromium.launch = async (options) => {
  const browser = await launch(options);
  const newContext = browser.newContext.bind(browser);
  browser.newContext = (context = {}) =>
    newContext({ ...context, deviceScaleFactor: (context.deviceScaleFactor ?? 1) * SCALE });
  return browser;
};

await import('./qa.mjs');
