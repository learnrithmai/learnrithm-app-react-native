/**
 * Guards the pieces that only fail inside an Xcode build or in App Store
 * Connect: ids in the setup doc must match the catalogue, and Game Center
 * must stay opt-in.
 */
import * as fs from 'fs';
import * as path from 'path';
import { ACHIEVEMENTS } from '../catalogue';
import { LEADERBOARD_LONGEST_STREAK, LEADERBOARD_WEEKLY_XP, platformAchievementId } from '../platformIds';

const root = path.resolve(__dirname, '../../../..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

describe('Game Center sources', () => {
  it('documents every achievement and leaderboard id with its points', () => {
    const doc = read('docs/achievements-setup.md');
    ACHIEVEMENTS.forEach((a) => {
      const row = doc.split('\n').find((line) => line.includes(`\`${platformAchievementId(a.id)}\``));
      expect(row).toBeDefined();
      expect(row).toContain(a.title);
      expect(row).toContain(`| ${a.points} |`);
    });
    expect(doc).toContain(LEADERBOARD_WEEKLY_XP);
    expect(doc).toContain(LEADERBOARD_LONGEST_STREAK);
  });

  it('keeps GameKit behind the build flag', () => {
    const swift = read('modules/learnrithm-game-center/ios/LearnrithmGameCenterModule.swift');
    expect(swift.indexOf('#if LEARNRITHM_GAME_CENTER')).toBeLessThan(swift.indexOf('import GameKit'));
    expect(swift.split('Name("LearnrithmGameCenter")').length).toBe(3);
    const podspec = read('modules/learnrithm-game-center/ios/LearnrithmGameCenter.podspec');
    expect(podspec).toContain("ENV['EXPO_PUBLIC_ENABLE_GAME_CENTER'] == 'true'");
  });

  it('adds the entitlement only when enabled', () => {
    expect(JSON.parse(read('app.json')).plugins).toContain('./plugins/withGameCenter.js');
    const plugin = read('plugins/withGameCenter.js');
    expect(plugin).toContain("process.env.EXPO_PUBLIC_ENABLE_GAME_CENTER === 'true'");
    expect(plugin).toContain('if (!isGameCenterEnabled()) return config;');
    expect(plugin).toContain("'com.apple.developer.game-center'");
  });
});
