import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../www/subtitles.js';

const { parse, serialize } = globalThis.CsmSubtitles;

test('parses SRT identifiers, comma milliseconds, and markup', () => {
  assert.deepEqual(parse('1\n00:00:01,050 --> 00:00:02,500\n<i>Hello</i> world\n'), [
    { start: 1.05, end: 2.5, text: 'Hello world' },
  ]);
});

test('parses WebVTT timestamps, cue settings, and multi-line text', () => {
  assert.deepEqual(parse('WEBVTT\n\n00:01.250 --> 00:02.5 align:start\nবাংলা\nsubtitle\n'), [
    { start: 1.25, end: 2.5, text: 'বাংলা subtitle' },
  ]);
});

test('parses adjacent cues without requiring blank separator lines', () => {
  assert.deepEqual(parse('00:00:00,000 --> 00:00:01,000\nFirst\n00:00:01,000 --> 00:00:02,000\nSecond'), [
    { start: 0, end: 1, text: 'First' },
    { start: 1, end: 2, text: 'Second' },
  ]);
});

test('rejects malformed and overlapping subtitle cues', () => {
  assert.throws(() => parse('WEBVTT\n\n00:bad --> 00:02.000\nbroken'), /ভুল subtitle time/);
  assert.throws(() => parse('00:00:00,000 --> 00:00:02,000\na\n\n00:00:01,000 --> 00:00:03,000\nb'), /overlap/);
});

test('serializes valid cues as SRT and WebVTT', () => {
  const cues = [{ start: 1.25, end: 2.5, text: 'বাংলা subtitle' }];
  assert.equal(serialize(cues), '1\n00:00:01,250 --> 00:00:02,500\nবাংলা subtitle\n');
  assert.equal(serialize(cues, 'vtt'), 'WEBVTT\n\n00:00:01.250 --> 00:00:02.500\nবাংলা subtitle\n');
});
