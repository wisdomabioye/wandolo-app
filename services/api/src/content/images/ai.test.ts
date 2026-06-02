import { describe, expect, it, vi } from 'vitest';
import {
  buildCaptionMessages,
  buildVisionMessages,
  parseCaptionResponse,
  parseVisionResponse,
  rankByVision,
  understandCaption,
  type AiClient,
} from './ai.js';

function stubClient(reply: string, over: Partial<AiClient> = {}): AiClient {
  return {
    textModel: 'text-model',
    visionModel: 'vision-model',
    chat: vi.fn(async () => reply),
    ...over,
  };
}

describe('buildCaptionMessages', () => {
  it('puts the country + caption in the user message under a system instruction', () => {
    const msgs = buildCaptionMessages('Lions at Maasai Mara', 'Kenya');
    expect(msgs[0]!.role).toBe('system');
    expect(msgs[1]).toEqual({ role: 'user', content: 'Country: Kenya\nCaption: Lions at Maasai Mara' });
  });
});

describe('parseCaptionResponse', () => {
  it('parses a clean JSON reply', () => {
    expect(parseCaptionResponse('{"query":"African penguin Boulders Beach","altQueries":["penguin","Boulders Beach"]}')).toEqual(
      { query: 'African penguin Boulders Beach', altQueries: ['penguin', 'Boulders Beach'] },
    );
  });
  it('tolerates prose / a markdown fence around the JSON', () => {
    const reply = 'Sure!\n```json\n{ "query": "Maasai Mara lion", "altQueries": [] }\n```\n';
    expect(parseCaptionResponse(reply)?.query).toBe('Maasai Mara lion');
  });
  it('drops non-string altQueries and returns null without a usable query', () => {
    expect(parseCaptionResponse('{"query":"x","altQueries":["a",2,""," b "]}')).toEqual({
      query: 'x',
      altQueries: ['a', 'b'],
    });
    expect(parseCaptionResponse('{"query":"   "}')).toBeNull();
    expect(parseCaptionResponse('no json here')).toBeNull();
    expect(parseCaptionResponse('{not: valid, json}')).toBeNull(); // braces but unparseable
  });
});

describe('understandCaption', () => {
  it('calls the client with the text model and returns the parsed query', async () => {
    const client = stubClient('{"query":"Nairobi skyline","altQueries":["Nairobi"]}');
    const out = await understandCaption(client, 'The Nairobi skyline at dusk', 'Kenya');
    expect(out).toEqual({ query: 'Nairobi skyline', altQueries: ['Nairobi'] });
    expect(client.chat).toHaveBeenCalledWith(expect.any(Array), 'text-model');
  });
  it('returns null when the model reply is unusable', async () => {
    expect(await understandCaption(stubClient('garbage'), 'x', 'Kenya')).toBeNull();
  });
});

describe('buildVisionMessages', () => {
  it('interleaves a numbered text label + image_url part per candidate', () => {
    const msgs = buildVisionMessages('a lion', ['http://a.jpg', 'http://b.jpg']);
    const parts = msgs[1]!.content as Array<Record<string, unknown>>;
    expect(parts[0]).toMatchObject({ type: 'text' }); // the instruction
    expect(parts).toContainEqual({ type: 'text', text: 'Image 0:' });
    expect(parts).toContainEqual({ type: 'image_url', image_url: { url: 'http://a.jpg' } });
    expect(parts).toContainEqual({ type: 'image_url', image_url: { url: 'http://b.jpg' } });
  });
});

describe('parseVisionResponse', () => {
  it('parses a pick + clamps confidence to 0..1', () => {
    expect(parseVisionResponse('{"bestIndex":2,"confidence":0.9,"reason":"clear lion"}', 5)).toEqual({
      bestIndex: 2,
      confidence: 0.9,
      reason: 'clear lion',
    });
    expect(parseVisionResponse('{"bestIndex":0,"confidence":5}', 3)?.confidence).toBe(1);
  });
  it('coerces an out-of-range / -1 / non-integer index to -1 (reject all)', () => {
    expect(parseVisionResponse('{"bestIndex":-1,"confidence":0}', 3)?.bestIndex).toBe(-1);
    expect(parseVisionResponse('{"bestIndex":9,"confidence":0.5}', 3)?.bestIndex).toBe(-1); // out of range
    expect(parseVisionResponse('{"bestIndex":1.5,"confidence":0.5}', 3)?.bestIndex).toBe(-1);
  });
  it('returns null when there is no numeric bestIndex', () => {
    expect(parseVisionResponse('{"confidence":0.5}', 3)).toBeNull();
    expect(parseVisionResponse('not json', 3)).toBeNull();
  });
});

describe('rankByVision', () => {
  it('returns null (and does not call the model) with no candidates', async () => {
    const client = stubClient('{"bestIndex":0,"confidence":1}');
    expect(await rankByVision(client, 'a lion', [])).toBeNull();
    expect(client.chat).not.toHaveBeenCalled();
  });
  it('calls the client with the vision model and returns the verdict', async () => {
    const client = stubClient('{"bestIndex":1,"confidence":0.8}');
    const out = await rankByVision(client, 'a lion', ['http://a.jpg', 'http://b.jpg']);
    expect(out).toEqual({ bestIndex: 1, confidence: 0.8, reason: undefined });
    expect(client.chat).toHaveBeenCalledWith(expect.any(Array), 'vision-model');
  });
});
