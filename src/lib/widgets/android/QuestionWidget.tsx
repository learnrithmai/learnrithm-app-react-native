/**
 * Android "Question of the day" widget: the question and four answer rows.
 * Tapping a row answers it from the widget (WIDGET_CLICK → widgetTaskHandler
 * posts the answer in headless JS) and the widget redraws with the verdict
 * and the streak. ONLY require after hasAndroidWidgetNative().
 */
import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { LETTERS, resultLine, streakLine } from '../../qotd/copy';
import type { QotdState } from '../../qotd/types';

export const QOTD_ANSWER_CLICK = 'QOTD_ANSWER';
export const QOTD_REFRESH_CLICK = 'QOTD_REFRESH';

const INDIGO = '#4F46E5';
const GREEN = '#059669';
const AMBER = '#B45309';
const OPEN_APP = { clickAction: 'OPEN_URI' as const, clickActionData: { uri: 'learnrithm://dashboard' } };

const shell = {
  height: 'match_parent' as const,
  width: 'match_parent' as const,
  backgroundColor: '#FFFFFF' as const,
  borderRadius: 16,
  padding: 12,
  flexDirection: 'column' as const,
};

function Header({ topic }: { topic?: string }) {
  return (
    <TextWidget
      text={topic ? `QUESTION OF THE DAY · ${topic.toUpperCase()}` : 'QUESTION OF THE DAY'}
      maxLines={1}
      truncate="END"
      style={{ fontSize: 10, fontWeight: 'bold', color: INDIGO }}
    />
  );
}

export function QuestionWidget({
  state,
  message,
}: {
  state: QotdState | null;
  /** Shown instead of the question (signed out, offline, nothing to ask). */
  message?: string;
}) {
  if (!state || state.question.options.length !== 4) {
    return (
      <FlexWidget {...OPEN_APP} style={{ ...shell, justifyContent: 'center' }}>
        <Header />
        <TextWidget
          text={message ?? "Open Learnrithm to get today's question."}
          style={{ fontSize: 14, color: '#374151', marginTop: 6 }}
        />
        <FlexWidget clickAction={QOTD_REFRESH_CLICK} style={{ marginTop: 8 }}>
          <TextWidget text="Refresh" style={{ fontSize: 12, fontWeight: 'bold', color: INDIGO }} />
        </FlexWidget>
      </FlexWidget>
    );
  }

  const { question, result } = state;
  if (result) {
    return (
      <FlexWidget {...OPEN_APP} style={{ ...shell, justifyContent: 'center' }}>
        <Header topic={question.topic} />
        <TextWidget
          text={result.correct ? 'Correct!' : resultLine(result, question.options)}
          maxLines={3}
          truncate="END"
          style={{ fontSize: 17, fontWeight: 'bold', color: result.correct ? GREEN : AMBER, marginTop: 6 }}
        />
        {result.streakDays > 0 ? (
          <TextWidget text={`🔥 ${streakLine(result.streakDays)}`} style={{ fontSize: 13, color: '#111827', marginTop: 4 }} />
        ) : null}
        <TextWidget
          text={result.correct ? 'New question tomorrow' : 'Tap to see why'}
          style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}
        />
      </FlexWidget>
    );
  }

  return (
    <FlexWidget style={shell}>
      <Header topic={question.topic} />
      <TextWidget
        text={question.question}
        maxLines={3}
        truncate="END"
        style={{ fontSize: 14, fontWeight: 'bold', color: '#111827', marginTop: 4, marginBottom: 4 }}
      />
      {question.options.map((option, index) => (
        <FlexWidget
          key={index}
          clickAction={QOTD_ANSWER_CLICK}
          clickActionData={{ id: question.id, index }}
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: '#EEF2FF',
            borderRadius: 10,
            paddingHorizontal: 10,
            paddingVertical: 6,
            marginTop: 4,
          }}
        >
          <TextWidget text={LETTERS[index]} style={{ fontSize: 13, fontWeight: 'bold', color: INDIGO }} />
          <TextWidget
            text={`  ${option}`}
            maxLines={1}
            truncate="END"
            style={{ fontSize: 13, color: '#111827' }}
          />
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}
