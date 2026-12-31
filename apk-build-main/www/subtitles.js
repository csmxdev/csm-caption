(function (root) {
  'use strict';

  function timestamp(value) {
    const match = /^(?:(\d+):)?([0-5]?\d):([0-5]\d)(?:[,.](\d{1,3}))?$/.exec(value.trim());
    if (!match) throw new Error(`ভুল subtitle time: ${value}`);
    const hours = Number(match[1] || 0), minutes = Number(match[2]), seconds = Number(match[3]);
    const milliseconds = Number((match[4] || '').padEnd(3, '0'));
    return hours * 3600 + minutes * 60 + seconds + milliseconds / 1000;
  }

  function parse(source) {
    if (typeof source !== 'string') throw new TypeError('Subtitle content text হতে হবে');
    const lines = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
    const cues = [];
    for (let index = 0; index < lines.length; index++) {
      const arrow = lines[index].indexOf('-->');
      if (arrow < 0) continue;
      const start = timestamp(lines[index].slice(0, arrow));
      const end = timestamp(lines[index].slice(arrow + 3).trim().split(/\s+/, 1)[0]);
      const text = [];
      for (index++; index < lines.length && lines[index].trim() && !lines[index].includes('-->'); index++) {
        text.push(lines[index]);
      }
      if (index < lines.length && lines[index].includes('-->')) index--;
      const value = text.join(' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
      if (end <= start || !value) throw new Error('Subtitle cue-এর সময় বা text ঠিক নেই');
      cues.push({ start, end, text: value });
    }
    if (!cues.length) throw new Error('কোনো SRT / VTT subtitle cue পাওয়া যায়নি');
    cues.sort((a, b) => a.start - b.start || a.end - b.end);
    for (let index = 1; index < cues.length; index++) {
      if (cues[index].start < cues[index - 1].end) throw new Error('একসঙ্গে overlap করা subtitle cue সমর্থিত নয়');
    }
    return cues;
  }

  function formatTime(seconds, separator) {
    const millis = Math.max(0, Math.round(seconds * 1000));
    const hours = Math.floor(millis / 3600000);
    const minutes = Math.floor(millis / 60000) % 60;
    const wholeSeconds = Math.floor(millis / 1000) % 60;
    const fraction = millis % 1000;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(wholeSeconds).padStart(2, '0')}${separator}${String(fraction).padStart(3, '0')}`;
  }

  function serialize(cues, format = 'srt') {
    const vtt = format.toLowerCase() === 'vtt';
    const entries = cues.map(({ start, end, text }, index) => {
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || !String(text).trim()) {
        throw new Error('Subtitle cue-এর সময় বা text ঠিক নেই');
      }
      return `${vtt ? '' : `${index + 1}\n`}${formatTime(start, vtt ? '.' : ',')} --> ${formatTime(end, vtt ? '.' : ',')}\n${String(text).trim()}`;
    });
    if (!entries.length) throw new Error('Export করার মতো subtitle নেই');
    return `${vtt ? 'WEBVTT\n\n' : ''}${entries.join('\n\n')}\n`;
  }

  root.CsmSubtitles = Object.freeze({ parse, serialize });
})(globalThis);
