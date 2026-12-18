/**
 * Android "Streak & daily goal" widget (react-native-android-widget).
 * ONLY require this file after hasAndroidWidgetNative() — importing the
 * library without its native module throws.
 */
import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetData } from '../types';
import { dailyDoneToday, examLine, streakDoneToday } from '../widgetData';

const INDIGO = '#4F46E5';
const FLAME = '#F97316';

function ringSvg(fraction: number): string {
  const r = 22;
  const c = 2 * Math.PI * r;
  const dash = Math.max(0, Math.min(1, fraction)) * c;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56">
  <circle cx="28" cy="28" r="${r}" fill="none" stroke="#E0E7FF" stroke-width="6"/>
  <circle cx="28" cy="28" r="${r}" fill="none" stroke="${INDIGO}" stroke-width="6" stroke-linecap="round"
    stroke-dasharray="${dash.toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 28 28)"/>
</svg>`;
}

export function StreakGoalWidget({ data }: { data: WidgetData }) {
  const done = dailyDoneToday(data);
  const goal = data.dailyGoal;
  const fraction = goal > 0 ? done / goal : 0;
  const dayWord = data.streak === 1 ? 'day' : 'days';
  const exam = data.signedIn ? examLine(data) : '';

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnrithm://dashboard' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 12,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
        <TextWidget text="🔥" style={{ fontSize: 20, color: data.streak > 0 ? FLAME : '#9CA3AF' }} />
        <TextWidget
          text={` ${data.streak}`}
          style={{ fontSize: 26, fontWeight: 'bold', color: '#111827' }}
        />
        <TextWidget text={` ${dayWord}`} style={{ fontSize: 12, color: '#6B7280' }} />
      </FlexWidget>
      {exam ? (
        <TextWidget text={exam} maxLines={1} truncate="END" style={{ fontSize: 11, fontWeight: 'bold', color: INDIGO }} />
      ) : null}
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
        <SvgWidget svg={ringSvg(fraction)} style={{ height: 48, width: 48 }} />
        <FlexWidget style={{ flexDirection: 'column', marginLeft: 8 }}>
          <TextWidget
            text={goal > 0 ? `${done}/${goal}` : '–'}
            style={{ fontSize: 14, fontWeight: 'bold', color: INDIGO }}
          />
          <TextWidget
            text={!data.signedIn ? 'Sign in' : fraction >= 1 ? 'Goal done!' : streakDoneToday(data) ? 'streak done' : 'study today'}
            style={{ fontSize: 11, color: '#6B7280' }}
          />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
