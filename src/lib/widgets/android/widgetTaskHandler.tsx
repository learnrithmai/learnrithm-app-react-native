/**
 * Headless task the Android launcher runs to (re)draw our widgets
 * (WIDGET_ADDED / WIDGET_UPDATE / WIDGET_RESIZED). Reads the last data the
 * app saved to AsyncStorage. Registered from index.js only when the native
 * widget module is linked.
 */
import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { ANDROID_WIDGETS } from '../constants';
import { readStoredWidgetData } from '../widgetData';
import { StreakGoalWidget } from './StreakGoalWidget';
import { ContinueLearningWidget } from './ContinueLearningWidget';

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      const data = await readStoredWidgetData();
      if (props.widgetInfo.widgetName === ANDROID_WIDGETS.streak) {
        props.renderWidget(<StreakGoalWidget data={data} />);
      } else if (props.widgetInfo.widgetName === ANDROID_WIDGETS.continueLearning) {
        props.renderWidget(<ContinueLearningWidget data={data} />);
      }
      break;
    }
    default:
      // Clicks use OPEN_URI (handled natively); nothing to do on delete.
      break;
  }
}
