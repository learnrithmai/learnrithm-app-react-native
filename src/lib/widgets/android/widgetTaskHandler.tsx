/**
 * Headless task the Android launcher runs to (re)draw our widgets
 * (WIDGET_ADDED / WIDGET_UPDATE / WIDGET_RESIZED) and to answer the question
 * of the day from its widget (WIDGET_CLICK). Reads the last data the app
 * saved to AsyncStorage. Registered from index.js only when the native widget
 * module is linked.
 */
import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { ANDROID_WIDGETS } from '../constants';
import { readStoredWidgetData, updateWidgetData } from '../widgetData';
import { QotdApiError } from '../../qotd/api';
import { fetchQotd, loadQotdState, localDayKey, submitQotdAnswer } from '../../qotd/store';
import type { QotdState } from '../../qotd/types';
import { StreakGoalWidget } from './StreakGoalWidget';
import { ContinueLearningWidget } from './ContinueLearningWidget';
import { QOTD_ANSWER_CLICK, QOTD_REFRESH_CLICK, QuestionWidget } from './QuestionWidget';

function failureMessage(error: unknown): string {
  if (error instanceof QotdApiError && error.kind === 'auth') return 'Sign in to Learnrithm to get today\'s question.';
  return "Couldn't reach Learnrithm. Tap Refresh to try again.";
}

/** Today's question for the widget: stored copy, else the network. */
export async function loadQuestionForWidget(force = false): Promise<{ state: QotdState | null; message?: string }> {
  try {
    const state = await fetchQotd({ force });
    return state ? { state } : { state: null, message: 'Take a quiz or start a course to get a daily question.' };
  } catch (error) {
    const stored = await loadQotdState();
    if (stored && stored.dayKey === localDayKey()) return { state: stored };
    return { state: null, message: failureMessage(error) };
  }
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  const name = props.widgetInfo.widgetName;
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      if (name === ANDROID_WIDGETS.question) {
        const { state, message } = await loadQuestionForWidget();
        props.renderWidget(<QuestionWidget state={state} message={message} />);
        break;
      }
      const data = await readStoredWidgetData();
      if (name === ANDROID_WIDGETS.streak) {
        props.renderWidget(<StreakGoalWidget data={data} />);
      } else if (name === ANDROID_WIDGETS.continueLearning) {
        props.renderWidget(<ContinueLearningWidget data={data} />);
      }
      break;
    }
    case 'WIDGET_CLICK': {
      if (name !== ANDROID_WIDGETS.question) break;
      if (props.clickAction === QOTD_REFRESH_CLICK) {
        const { state, message } = await loadQuestionForWidget(true);
        props.renderWidget(<QuestionWidget state={state} message={message} />);
        break;
      }
      if (props.clickAction !== QOTD_ANSWER_CLICK) break;
      const id = String(props.clickActionData?.id ?? '');
      const index = Number(props.clickActionData?.index);
      if (!id || !Number.isInteger(index)) break;
      try {
        const { state, result } = await submitQotdAnswer(id, index);
        props.renderWidget(<QuestionWidget state={state} />);
        if (result.streakDays > 0) {
          // Flip the streak widget to "done" too.
          await updateWidgetData({ streak: result.streakDays, streakDayKey: localDayKey() }, { immediate: true });
        }
      } catch (error) {
        props.renderWidget(<QuestionWidget state={null} message={failureMessage(error)} />);
      }
      break;
    }
    default:
      // Other clicks use OPEN_URI (handled natively); nothing to do on delete.
      break;
  }
}
