import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGoogleMapsUrl, isSafeHttpUrl } from './mapsParser';
import { calculateCountdown, padTwo, formatMongolianEventDate } from './countdown';
import { createGuestSlug, transliterateCyrillic, validateGuestInput } from './slug';
import {
  INVITATION_SCENES,
  getNextSceneIndex,
  getPrevSceneIndex,
  isFirstScene,
  isLastScene,
  shouldAutoAdvanceScene,
} from './sceneTransitions';

test('mapsParser blocks unsafe URLs and handles standard Google Maps URLs', () => {
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('https://maps.google.com/?q=47.9126,106.9248'), true);

  const fromCoords = parseGoogleMapsUrl('47.9126, 106.9248');
  assert.equal(fromCoords.isValid, true);
  assert.ok(fromCoords.embedUrl.includes('output=embed'));
  assert.ok(fromCoords.embedUrl.includes('47.9126%2C106.9248'));

  const fromPlaceUrl = parseGoogleMapsUrl(
    'https://www.google.com/maps/place/Shangri-La+Hotel/@47.9126,106.9248,17z'
  );
  assert.equal(fromPlaceUrl.isValid, true);
  assert.ok(fromPlaceUrl.embedUrl.includes('output=embed'));
  assert.equal(
    fromPlaceUrl.openUrl,
    'https://www.google.com/maps/place/Shangri-La+Hotel/@47.9126,106.9248,17z'
  );

  const fromUnsafe = parseGoogleMapsUrl('javascript:alert(1)', 'Шангри-Ла');
  assert.equal(fromUnsafe.isValid, false);
  assert.ok(fromUnsafe.openUrl.startsWith('https://www.google.com/maps/'));
});

test('countdown computes days, hours, minutes, seconds accurately', () => {
  const now = new Date('2026-12-14T12:00:00Z').getTime();
  const target = '2026-12-16T15:30:45Z';
  const result = calculateCountdown(target, now);
  assert.equal(result.isInvalid, false);
  assert.equal(result.isStarted, false);
  assert.equal(result.days, 2);
  assert.equal(result.hours, 3);
  assert.equal(result.minutes, 30);
  assert.equal(result.seconds, 45);

  const past = calculateCountdown('2026-12-01T00:00:00Z', now);
  assert.equal(past.isStarted, true);
  assert.equal(past.days, 0);

  assert.equal(padTwo(5), '05');
  assert.ok(formatMongolianEventDate('2026-12-28T18:30:00').includes('2026 оны 12-р сарын 28-ны'));
});

test('slug transliterates Cyrillic Mongolian names and validates input', () => {
  assert.equal(transliterateCyrillic('Бат-Эрдэнэ'), 'bat-erdene');
  const slug = createGuestSlug('Д. Сарангэрэл', 'Шар Нарст', 'a1b2');
  assert.equal(slug, 'sharnarst-d-sarangerel-a1b2');

  assert.equal(validateGuestInput('Б', 'Уулс Заамар').valid, false);
  assert.equal(validateGuestInput('Б. Тэмүүлэн', 'Буруу').valid, false);
  assert.equal(validateGuestInput('Б. Тэмүүлэн', 'Уулс Заамар').valid, true);
});

test('sceneTransitions clamps at boundaries without looping and pauses auto-advance on last slide', () => {
  assert.equal(INVITATION_SCENES.length, 3);
  assert.equal(INVITATION_SCENES[0].id, 'hero');
  assert.equal(INVITATION_SCENES[1].id, 'director_message');
  assert.equal(INVITATION_SCENES[2].id, 'details_location');
  assert.equal(INVITATION_SCENES[0].autoAdvanceMs, 16000);
  assert.equal(INVITATION_SCENES[1].autoAdvanceMs, 18000);

  assert.equal(isFirstScene(0), true);
  assert.equal(isFirstScene(1), false);
  assert.equal(isLastScene(1), false);
  assert.equal(isLastScene(2), true);

  assert.equal(getNextSceneIndex(0), 1);
  assert.equal(getNextSceneIndex(1), 2);
  assert.equal(getNextSceneIndex(2), 2); // Never loops back to 0
  assert.equal(getPrevSceneIndex(0), 0); // Never wraps to 2
  assert.equal(getPrevSceneIndex(2), 1);

  assert.equal(shouldAutoAdvanceScene(0, true, false), true);
  assert.equal(shouldAutoAdvanceScene(1, true, false), true);
  assert.equal(shouldAutoAdvanceScene(0, false, false), false);
  assert.equal(shouldAutoAdvanceScene(0, true, true), false);
  assert.equal(shouldAutoAdvanceScene(2, true, false), false); // Last slide stays pinned
});
