import { describe, it, expect } from 'vitest';
import {
  exportFcpxml110,
  exportJianYingDraftJson,
} from '@/tree/video/cn-cinema-director';
import { createStarterAffiliateFlowProject } from '../scenebuilder-starter-project';
import { buildCinemaTimelineFromSceneBuilder } from '../scenebuilder-pro-draft-bar';

describe('SceneBuilder Pro Draft Export (CapCut/JianYing & FCPXML 1.10)', () => {
  it('converts a SceneBuilderProject into valid CapCut draft_content.json and FCPXML 1.10', () => {
    const project = createStarterAffiliateFlowProject('en');
    const timeline = buildCinemaTimelineFromSceneBuilder(project);

    expect(timeline.width).toBe(1080);
    expect(timeline.height).toBe(1920);
    expect(timeline.fps).toBe(30);
    expect(timeline.videoTracks.length).toBe(project.beats.length);
    expect(timeline.subtitleCues.length).toBeGreaterThan(0);

    const draft = exportJianYingDraftJson(timeline);
    expect(draft.canvas_config.width).toBe(1080);
    expect(draft.canvas_config.height).toBe(1920);
    expect(draft.materials.videos.length).toBe(project.beats.length);

    const xml = exportFcpxml110(timeline);
    expect(xml).toContain('<fcpxml version="1.10">');
    expect(xml).toContain('1080');
    expect(xml).toContain('1920');
  });

  it('preserves HTTPS screenVideoUrl when present and falls back safely for blob: URLs', () => {
    const base = createStarterAffiliateFlowProject('vi');
    const withBlob = {
      ...base,
      ingredients: { ...base.ingredients, screenVideoUrl: 'blob:https://aff.mekongmind.com/abc' },
    };
    const timelineBlob = buildCinemaTimelineFromSceneBuilder(withBlob);
    expect(timelineBlob.videoTracks[0].sourceUri).toMatch(/^https:\/\/aff\.mekongmind\.com\//);

    const withHttps = {
      ...base,
      ingredients: { ...base.ingredients, screenVideoUrl: 'https://cdn.linear.app/demo.mp4' },
    };
    const timelineHttps = buildCinemaTimelineFromSceneBuilder(withHttps);
    expect(timelineHttps.videoTracks[0].sourceUri).toBe('https://cdn.linear.app/demo.mp4');
  });
});
