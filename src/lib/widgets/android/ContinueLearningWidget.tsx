/**
 * Android "Continue learning" widget. ONLY require after
 * hasAndroidWidgetNative() (see StreakGoalWidget.tsx).
 */
import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetData } from '../types';
import { courseDeepLink } from '../constants';
import { examLine, examTodayLine, nextLessonLine } from '../widgetData';

const INDIGO = '#4F46E5';

export function ContinueLearningWidget({ data }: { data: WidgetData }) {
  const course = data.course;
  const uri = course?.id ? courseDeepLink(course.id) : 'learnrithm://dashboard';
  const pct = Math.max(0, Math.min(100, course?.progress ?? 0));
  const exam = data.signedIn ? [examLine(data), examTodayLine(data)].filter(Boolean).join(' · ') : '';

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'center',
      }}
    >
      <FlexWidget
        style={{
          height: 56,
          width: 56,
          borderRadius: 14,
          backgroundColor: '#EEF2FF',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <TextWidget text="📘" style={{ fontSize: 26 }} />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'column', marginLeft: 12, flex: 1 }}>
        <TextWidget
          text="CONTINUE LEARNING"
          style={{ fontSize: 10, fontWeight: 'bold', color: INDIGO }}
        />
        <TextWidget
          text={course ? course.title : data.signedIn ? 'Create your first course' : 'Sign in to Learnrithm'}
          maxLines={2}
          truncate="END"
          style={{ fontSize: 15, fontWeight: 'bold', color: '#111827' }}
        />
        <TextWidget
          text={course ? nextLessonLine(course) : 'Your next lesson will show up here.'}
          style={{ fontSize: 12, color: '#6B7280' }}
        />
        {exam ? (
          <TextWidget text={exam} maxLines={1} truncate="END" style={{ fontSize: 11, fontWeight: 'bold', color: INDIGO, marginTop: 2 }} />
        ) : null}
        {course ? (
          <FlexWidget
            style={{ height: 4, width: 'match_parent', backgroundColor: '#E5E7EB', borderRadius: 2, marginTop: 6, flexDirection: 'row' }}
          >
            <FlexWidget style={{ height: 4, flex: Math.max(pct, 0.01), backgroundColor: INDIGO, borderRadius: 2 }} />
            <FlexWidget style={{ height: 4, flex: Math.max(100 - pct, 0.01) }} />
          </FlexWidget>
        ) : null}
      </FlexWidget>
    </FlexWidget>
  );
}
